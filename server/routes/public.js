import bcrypt from "bcryptjs";
import { Router } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { config } from "../config.js";
import { BILLING_CYCLES, PLANS, findPlan, planPrice, planLabel } from "../plans.js";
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

function canPayWithIpaymu(invoice) {
  const plan = findPlan(invoice.planId);
  return (
    invoice.kind === "langganan" &&
    plan &&
    planPrice(plan, invoice.billingCycle) > 0 &&
    invoice.amount > 0
  );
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
      canPayWithIpaymu: canPayWithIpaymu(invoice),
      hasSubscriberAccount: Boolean(invoice.subscriberId),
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

    if (!canPayWithIpaymu(invoice)) {
      throw new HttpError(403, "iPaymu hanya tersedia untuk pembayaran langganan Sagara.");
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
  password: z.string().min(12, "Kata sandi minimal 12 karakter.").refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Kata sandi maksimal 72 byte.",
  ),
  planId: z.enum(PLANS.map((plan) => plan.id)),
  billing: z.enum(Object.keys(BILLING_CYCLES)).default("monthly"),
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
    if (amount === null) {
      throw new HttpError(400, "Periode pembayaran tidak tersedia untuk paket ini.");
    }
    if (amount <= 0) {
      throw new HttpError(400, "Paket gratis tidak memerlukan pembayaran.");
    }

    const db = getDb();
    const owner = db.users.find((user) => user.role === "owner");
    if (!owner) {
      throw new HttpError(
        503,
        "Merchant belum siap menerima pembayaran. Hubungi administrator.",
      );
    }

    const passwordHash = await bcrypt.hash(payload.password, 10);
    let subscriber = db.users.find((user) => user.email.toLowerCase() === payload.email);
    if (subscriber) {
      if (subscriber.role !== "subscriber" || !(await bcrypt.compare(payload.password, subscriber.passwordHash))) {
        throw new HttpError(409, "Email atau kata sandi akun langganan tidak sesuai.");
      }
    } else {
      subscriber = {
        id: uid("usr"),
        name: payload.name,
        company: payload.name,
        email: payload.email,
        phone: payload.phone || "",
        role: "subscriber",
        avatarColor: "#c9f26b",
        createdAt: nowIso(),
        passwordHash,
        settings: {
          emailReceipts: true,
          weeklySummary: true,
          productUpdates: false,
          language: "id",
          timezone: "Asia/Jakarta",
        },
      };
      db.users.push(subscriber);
      db.accounts.push({
        userId: subscriber.id,
        balance: 0,
        pending: 0,
        target: 0,
        targetLabel: "Target penerimaan",
      });
    }

    const invoice = {
      id: uid("inv"),
      userId: owner.id,
      subscriberId: subscriber.id,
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
    invoice.paymentReference = referenceId;
    invoice.paymentReferences = [referenceId];
    db.invoices.unshift(invoice);
    saveDb(db);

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

    invoice.paymentSessionId = checkout.sessionId || null;
    invoice.paymentUrl = checkout.url || null;
    invoice.paymentMethod = paymentMethodLabel(payload.method);
    invoice.payerName = payload.name;
    invoice.payerEmail = payload.email;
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

const demoCheckoutSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  email: z.string().trim().toLowerCase().email("Email tidak valid."),
});

/**
 * Uji integrasi pembayaran publik (tanpa invoice).
 *
 * Membuat sesi Redirect Payment iPaymu dengan nominal tetap Rp 1.000 tanpa
 * membuat invoice. Endpoint uji integrasi gateway; halaman /uji-pembayaran
 * memakai alur langganan (/api/public/subscribe).
 */
router.post(
  "/demo-checkout",
  asyncHandler(async (req, res) => {
    if (config.isProduction || config.ipaymu.isProduction) {
      throw new HttpError(404, "Halaman tidak ditemukan.");
    }
    const payload = validate(demoCheckoutSchema, req.body || {});
    const referenceId = `DEMO-${Date.now().toString(36).toUpperCase()}`;
    const checkout = await ipaymu.createPayment({
      referenceId,
      amount: 1_000,
      description: "Uji integrasi pembayaran Sagara via iPaymu",
      customer: { name: payload.name, email: payload.email },
      returnUrl: `${config.publicUrl}/uji-pembayaran?status=finish`,
      notifyUrl: `${config.publicUrl}/api/webhooks/ipaymu`,
      cancelUrl: `${config.publicUrl}/uji-pembayaran?status=cancel`,
    });

    res.json({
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
