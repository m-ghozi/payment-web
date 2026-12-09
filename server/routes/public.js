import { Router } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { config } from "../config.js";
import { findPlan, planPrice, planLabel } from "../plans.js";
import { ipaymu } from "../services/ipaymu.js";
import { applyPaymentSuccess } from "./webhooks.js";
import { getDb, getUserById, saveDb } from "../store.js";
import { HttpError, asyncHandler, nowIso, uid, validate } from "../utils.js";
import { findPublicInvoice, nextInvoiceCode } from "./invoices.js";

const router = Router();

const PAYMENT_METHODS = ["qris", "va", "ewallet"];

/**
 * Bentuk invoice yang boleh dilihat publik. Jangan pernah mengembalikan objek
 * invoice mentah: objek itu memuat userId, email pembeli, reference pembayaran,
 * session ID, dan transaction ID.
 */
function publicInvoiceView(invoice) {
  return {
    code: invoice.code,
    clientName: invoice.clientName,
    description: invoice.description,
    amount: invoice.amount,
    status: invoice.status,
    dueDate: invoice.dueDate,
    createdAt: invoice.createdAt,
    paidAt: invoice.paidAt || null,
    paymentMethod: invoice.paymentMethod || null,
  };
}

function paymentMethodLabel(method) {
  if (method === "qris") return "QRIS (iPaymu)";
  if (method === "va") return "Virtual Account (iPaymu)";
  if (method === "ewallet") return "E-Wallet (iPaymu)";
  return "iPaymu";
}

router.get(
  "/invoices/:code",
  asyncHandler(async (req, res) => {
    const invoice = findPublicInvoice(req.params.code);
    if (!invoice || invoice.status === "dibatalkan") {
      throw new HttpError(404, "Invoice tidak ditemukan.");
    }
    const owner = getUserById(invoice.userId);
    res.json({
      invoice: publicInvoiceView(invoice),
      merchant: {
        name: owner?.company || "Sagara Merchant",
        ownerName: owner?.name || "",
      },
      paymentGateway: ipaymu.getPublicConfig(),
    });
  }),
);

router.get(
  "/payment-config",
  asyncHandler(async (_req, res) => {
    res.json(ipaymu.getPublicConfig());
  }),
);

router.get(
  "/app-config",
  asyncHandler(async (_req, res) => {
    res.json({
      simulatorEnabled: !config.isProduction,
    });
  }),
);

const checkoutSchema = z.object({
  method: z.enum(PAYMENT_METHODS).default("qris"),
  payerName: z.string().trim().max(100).optional(),
  payerEmail: z.string().trim().email().optional().or(z.literal("")),
  payerPhone: z.string().trim().max(20).optional().or(z.literal("")),
});

router.post(
  "/invoices/:code/checkout",
  asyncHandler(async (req, res) => {
    const payload = validate(checkoutSchema, req.body || {});
    const db = getDb();
    const invoice = findPublicInvoice(req.params.code);
    if (!invoice || invoice.status === "dibatalkan" || invoice.status === "refund") {
      throw new HttpError(404, "Invoice tidak ditemukan.");
    }
    if (invoice.status === "lunas") {
      throw new HttpError(409, "Invoice ini sudah lunas.");
    }

    const publicId = invoice.publicToken || invoice.code;
    const referenceId = `${invoice.code}-${Date.now().toString(36)}`;
    const checkout = await ipaymu.createPayment({
      referenceId,
      amount: invoice.amount,
      description: `${invoice.code} - ${invoice.description}`,
      customer: {
        name: payload.payerName || invoice.clientName,
        email: payload.payerEmail || invoice.clientEmail || undefined,
        phone: payload.payerPhone || undefined,
      },
      paymentMethod: payload.method,
      returnUrl: `${config.publicUrl}/i/${publicId}?status=finish`,
      notifyUrl: `${config.publicUrl}/api/webhooks/ipaymu`,
      cancelUrl: `${config.publicUrl}/i/${publicId}?status=cancel`,
    });

    invoice.paymentReference = referenceId;
    invoice.paymentReferences = [
      ...(invoice.paymentReferences || []),
      referenceId,
    ].slice(-10);
    invoice.paymentSessionId = checkout.sessionId || null;
    invoice.paymentUrl = checkout.url || null;
    invoice.paymentMethod = paymentMethodLabel(payload.method);
    invoice.payerName = payload.payerName || invoice.payerName || "";
    invoice.payerEmail = payload.payerEmail || invoice.payerEmail || "";
    saveDb(db);

    res.json({
      ...checkout,
      referenceId,
      paymentGateway: ipaymu.getPublicConfig(),
    });
  }),
);

const subscribeSchema = z.object({
  planId: z.enum(["mulai", "tumbuh", "skala"]),
  billing: z.enum(["monthly", "yearly"]).default("monthly"),
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  email: z.string().trim().toLowerCase().email("Email tidak valid."),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  method: z.enum(PAYMENT_METHODS).default("qris"),
});

/**
 * Checkout langganan publik dari halaman harga.
 *
 * Membuat invoice atas nama merchant tunggal (Sagara) lalu langsung membuat
 * sesi Redirect Payment iPaymu. Nominal dihitung di server dari katalog paket,
 * bukan dari body request, agar harga tidak bisa dimanipulasi.
 */
router.post(
  "/subscribe",
  asyncHandler(async (req, res) => {
    const payload = validate(subscribeSchema, req.body || {});
    const plan = findPlan(payload.planId);
    if (!plan) throw new HttpError(404, "Paket tidak ditemukan.");

    const amount = planPrice(plan, payload.billing);
    if (amount <= 0) {
      throw new HttpError(400, "Paket gratis tidak memerlukan pembayaran.");
    }

    const db = getDb();
    const owner = db.users.find((user) => user.role === "owner") || db.users[0];
    if (!owner) {
      throw new HttpError(
        503,
        "Merchant belum siap menerima pembayaran. Hubungi administrator.",
      );
    }

    const invoice = {
      id: uid("inv"),
      userId: owner.id,
      code: nextInvoiceCode(db),
      publicToken: randomBytes(16).toString("hex"),
      clientName: payload.name,
      clientEmail: payload.email,
      description: `Langganan Sagara ${planLabel(plan, payload.billing)}`,
      amount,
      status: "menunggu",
      dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10),
      createdAt: nowIso(),
      kind: "langganan",
      planId: plan.id,
      billingCycle: payload.billing,
    };

    const referenceId = `${invoice.code}-${Date.now().toString(36)}`;
    const checkout = await ipaymu.createPayment({
      referenceId,
      amount,
      description: `${invoice.code} - ${invoice.description}`,
      customer: {
        name: payload.name,
        email: payload.email,
        phone: payload.phone || undefined,
      },
      paymentMethod: payload.method,
      returnUrl: `${config.publicUrl}/i/${invoice.publicToken}?status=finish`,
      notifyUrl: `${config.publicUrl}/api/webhooks/ipaymu`,
      cancelUrl: `${config.publicUrl}/i/${invoice.publicToken}?status=cancel`,
    });

    invoice.paymentReference = referenceId;
    invoice.paymentReferences = [referenceId];
    invoice.paymentSessionId = checkout.sessionId || null;
    invoice.paymentUrl = checkout.url || null;
    invoice.paymentMethod = paymentMethodLabel(payload.method);
    invoice.payerName = payload.name;
    invoice.payerEmail = payload.email;
    db.invoices.unshift(invoice);
    saveDb(db);

    res.status(201).json({
      invoiceCode: invoice.code,
      publicToken: invoice.publicToken,
      referenceId,
      url: checkout.url,
      isSimulated: checkout.isSimulated,
      warning: checkout.warning,
      paymentGateway: ipaymu.getPublicConfig(),
    });
  }),
);

router.get(
  "/invoices/:code/payment-status",
  asyncHandler(async (req, res) => {
    const invoice = findPublicInvoice(req.params.code);
    if (!invoice) throw new HttpError(404, "Invoice tidak ditemukan.");

    if (invoice.status === "lunas") {
      res.json({ status: "lunas", invoice: publicInvoiceView(invoice) });
      return;
    }

    try {
      if (invoice.paymentTrxId) {
        const statusRes = await ipaymu.checkTransaction(invoice.paymentTrxId);
        if (statusRes.normalizedStatus === "PAID") {
          applyPaymentSuccess({
            referenceId: invoice.paymentReference || invoice.code,
            amount: invoice.amount,
            paymentType: statusRes.paymentType || "iPaymu",
            transactionTime: statusRes.paidAt || nowIso(),
            paidOff: statusRes.paidOff,
          });
        }
        res.json({ status: invoice.status, invoice: publicInvoiceView(invoice) });
        return;
      }
    } catch {
      // Abaikan kegagalan cek ke iPaymu; status lokal tetap dikembalikan.
    }

    res.json({ status: invoice.status, invoice: publicInvoiceView(invoice) });
  }),
);

router.get(
  "/health",
  asyncHandler(async (_req, res) => {
    res.json({
      ok: true,
      service: "sagara-api",
      time: nowIso(),
    });
  }),
);

export default router;
