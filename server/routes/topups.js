import { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { requireAuth } from "../auth.js";
import { ipaymu } from "../services/ipaymu.js";
import { applyPaymentSuccess } from "./webhooks.js";
import {
  addNotification,
  addTransaction,
  getAccount,
  getDb,
  saveDb,
} from "../store.js";
import {
  HttpError,
  asyncHandler,
  formatIdr,
  nowIso,
  uid,
  validate,
} from "../utils.js";

const router = Router();
router.use(requireAuth);

const METHODS = {
  ipaymu: { label: "iPaymu Payment Gateway", bank: null },
  va_bca: { label: "BCA Virtual Account", bank: "BCA" },
  va_mandiri: { label: "Mandiri Virtual Account", bank: "Mandiri" },
  va_bni: { label: "BNI Virtual Account", bank: "BNI" },
  va_bri: { label: "BRI Virtual Account", bank: "BRI" },
  va_permata: { label: "Permata Virtual Account", bank: "Permata" },
  qris: { label: "QRIS", bank: null },
  ewallet: { label: "GoPay / OVO / DANA", bank: null },
};

function gatewayMethod(topup) {
  if (topup.method === "qris") return "qris";
  if (topup.method === "ewallet") return "ewallet";
  if (topup.method.startsWith("va_")) return "va";
  return undefined;
}

function recalcPending(db, userId) {
  const account = getAccount(userId);
  if (!account) return;
  account.pending = db.topups
    .filter((item) => item.userId === userId && item.status === "menunggu")
    .reduce((total, item) => total + item.amount, 0);
}

/**
 * Tandai top up yang melewati batas waktu sebagai kedaluwarsa agar saldo
 * pending tidak terus bertambah untuk pembayaran yang tidak akan datang.
 */
function expirePendingTopups(db, userId) {
  const now = Date.now();
  let changed = false;
  for (const topup of db.topups) {
    if (topup.userId !== userId || topup.status !== "menunggu") continue;
    if (!topup.expiresAt) continue;
    if (new Date(topup.expiresAt).getTime() >= now) continue;
    topup.status = "kedaluwarsa";
    topup.expiredAt = nowIso();
    const tx = db.transactions.find((item) => item.meta?.topupId === topup.id);
    if (tx && tx.status === "menunggu") {
      tx.status = "gagal";
      tx.note = "Pembayaran kedaluwarsa";
    }
    changed = true;
  }
  if (changed) {
    recalcPending(db, userId);
    saveDb(db);
  }
  return changed;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const db = getDb();
    expirePendingTopups(db, req.userId);
    const topups = db.topups
      .filter((item) => item.userId === req.userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(topups);
  }),
);

const createSchema = z.object({
  amount: z.coerce
    .number()
    .int()
    .min(10_000, "Minimal top up Rp 10.000.")
    .max(50_000_000, "Maksimal top up Rp 50.000.000."),
  method: z.enum(Object.keys(METHODS)),
});

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const payload = validate(createSchema, req.body);
    const db = getDb();
    const method = METHODS[payload.method];
    const topup = {
      id: uid("top"),
      userId: req.userId,
      amount: payload.amount,
      method: payload.method,
      methodLabel: method.label,
      vaNumber: null,
      status: "menunggu",
      createdAt: nowIso(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };
    db.topups.unshift(topup);

    const transaction = addTransaction(req.userId, {
      type: "topup",
      direction: "in",
      title: "Top up saldo",
      counterparty: method.label,
      category: "topup",
      method: method.bank ? "Virtual Account" : method.label,
      amount: payload.amount,
      status: "menunggu",
      note: "Menunggu pembayaran",
      reference: `TOP-${topup.id.slice(-6).toUpperCase()}`,
      meta: { topupId: topup.id },
    });

    addNotification(req.userId, {
      title: "Instruksi top up dibuat",
      body: `Selesaikan pembayaran ${formatIdr(payload.amount)} via ${method.label} dalam 24 jam.`,
      type: "info",
      href: "/app/topup",
    });
    recalcPending(db, req.userId);
    saveDb(db);
    res.status(201).json({ topup, transaction });
  }),
);

router.post(
  "/:id/simulate",
  asyncHandler(async (req, res) => {
    if (config.isProduction) {
      throw new HttpError(404, "Endpoint tidak ditemukan.", "NOT_FOUND");
    }
    const db = getDb();
    const topup = db.topups.find(
      (item) => item.id === req.params.id && item.userId === req.userId,
    );
    if (!topup) throw new HttpError(404, "Top up tidak ditemukan.");
    if (topup.status === "berhasil") {
      throw new HttpError(409, "Top up ini sudah dibayar.");
    }
    if (new Date(topup.expiresAt) < new Date()) {
      topup.status = "kedaluwarsa";
      saveDb(db);
      throw new HttpError(410, "Virtual Account sudah kedaluwarsa. Buat top up baru.");
    }

    topup.status = "berhasil";
    topup.paidAt = nowIso();

    const account = getAccount(req.userId);
    account.balance += topup.amount;

    const transaction = db.transactions.find(
      (tx) => tx.meta?.topupId === topup.id,
    );
    if (transaction) {
      transaction.status = "berhasil";
      transaction.createdAt = nowIso();
      transaction.note = "Pembayaran berhasil";
    }

    addNotification(req.userId, {
      title: "Top up berhasil",
      body: `Saldo Anda bertambah ${formatIdr(topup.amount)}.`,
      type: "success",
      href: "/app/transaksi",
    });
    recalcPending(db, req.userId);
    saveDb(db);
    res.json({ topup, transaction, balance: account.balance });
  }),
);

router.post(
  "/:id/checkout",
  asyncHandler(async (req, res) => {
    const db = getDb();
    expirePendingTopups(db, req.userId);
    const topup = db.topups.find(
      (item) => item.id === req.params.id && item.userId === req.userId,
    );
    if (!topup) throw new HttpError(404, "Top up tidak ditemukan.");
    if (topup.status === "berhasil") {
      throw new HttpError(409, "Top up ini sudah lunas.");
    }

    const referenceId = `${topup.id}-${Date.now().toString(36)}`;
    const user = db.users.find((u) => u.id === req.userId);

    const checkout = await ipaymu.createPayment({
      referenceId,
      amount: topup.amount,
      description: `Top Up Saldo Sagara #${topup.id}`,
      customer: {
        name: user?.name || "Pengguna Sagara",
        email: user?.email || undefined,
        phone: user?.phone || undefined,
      },
      paymentMethod: gatewayMethod(topup),
      returnUrl: `${config.publicUrl}/app/topup?status=finish`,
      notifyUrl: `${config.publicUrl}/api/webhooks/ipaymu`,
      cancelUrl: `${config.publicUrl}/app/topup?status=cancel`,
    });

    topup.paymentReference = referenceId;
    topup.paymentReferences = [
      ...(topup.paymentReferences || []),
      referenceId,
    ].slice(-10);
    topup.paymentSessionId = checkout.sessionId || null;
    topup.paymentUrl = checkout.url || null;
    saveDb(db);

    res.json({
      ...checkout,
      referenceId,
      paymentGateway: ipaymu.getPublicConfig(),
    });
  }),
);

router.get(
  "/:id/payment-status",
  asyncHandler(async (req, res) => {
    const db = getDb();
    expirePendingTopups(db, req.userId);
    const topup = db.topups.find(
      (item) => item.id === req.params.id && item.userId === req.userId,
    );
    if (!topup) throw new HttpError(404, "Top up tidak ditemukan.");

    if (topup.status === "berhasil") {
      res.json({ status: "berhasil", topup });
      return;
    }

    try {
      if (topup.paymentTrxId) {
        const statusRes = await ipaymu.checkTransaction(topup.paymentTrxId);
        if (statusRes.normalizedStatus === "PAID") {
          applyPaymentSuccess({
            referenceId: topup.paymentReference || topup.id,
            amount: topup.amount,
            paymentType: statusRes.paymentType || "iPaymu",
            transactionTime: statusRes.paidAt || nowIso(),
            transactionId: topup.paymentTrxId,
            paidOff: statusRes.paidOff,
          });
        }
        res.json({ status: topup.status, topup, gatewayStatus: statusRes });
        return;
      }
    } catch {
      // Abaikan kegagalan cek ke iPaymu; status lokal tetap dikembalikan.
    }

    res.json({ status: topup.status, topup });
  }),
);

export default router;
