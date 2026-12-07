import { Router } from "express";
import { config } from "../config.js";
import { ipaymu } from "../services/ipaymu.js";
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
} from "../utils.js";
import { findInvoiceByCode } from "./invoices.js";

const router = Router();

/**
 * iPaymu mengirim waktu dalam format "YYYY-MM-DD HH:mm:ss" (WIB, UTC+7).
 * Normalisasi ke ISO agar konsisten di seluruh aplikasi.
 */
function normalizeTransactionTime(value) {
  if (!value) return null;
  const match = String(value).match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/,
  );
  if (!match) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  const [, y, mo, d, h, mi, s] = match;
  return new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}+07:00`).toISOString();
}

/**
 * Helper untuk memproses notifikasi pembayaran yang berhasil
 */
export function applyPaymentSuccess({ referenceId, amount, paymentType, transactionTime, transactionId }) {
  const db = getDb();

  // 1. Cek apakah ini Invoice. Prioritaskan paymentReference (unik per sesi
  // checkout), lalu kode invoice.
  const invoice =
    db.invoices.find((inv) => inv.paymentReference === referenceId) ||
    findInvoiceByCode(referenceId) ||
    db.invoices.find((inv) =>
      referenceId.startsWith(`${inv.code}-`),
    );

  if (invoice) {
    if (invoice.status === "lunas") {
      return { handled: true, type: "invoice", invoice, status: "ALREADY_PAID" };
    }

    invoice.status = "lunas";
    invoice.paidAt = transactionTime || nowIso();
    invoice.paymentMethod = paymentType || "iPaymu";
    if (transactionId) invoice.paymentTrxId = String(transactionId);

    const account = getAccount(invoice.userId);
    if (account) {
      account.balance += invoice.amount;
    }

    const transaction = addTransaction(invoice.userId, {
      type: "invoice",
      direction: "in",
      title: `Pembayaran invoice ${invoice.code}`,
      counterparty: invoice.clientName,
      category: "pendapatan",
      method: invoice.paymentMethod,
      amount: invoice.amount,
      status: "berhasil",
      note: `Dibayar via iPaymu (${paymentType || "online"})`,
      reference: invoice.code,
      meta: {
        invoiceId: invoice.id,
        referenceId,
        paymentType,
        gateway: "ipaymu",
      },
    });

    addNotification(invoice.userId, {
      title: "Invoice dibayar via iPaymu",
      body: `${invoice.code} sebesar ${formatIdr(invoice.amount)} telah dibayar oleh ${invoice.clientName}.`,
      type: "success",
      href: "/app/invoice",
    });

    saveDb(db);
    return { handled: true, type: "invoice", invoice, transactionId: transaction.id };
  }

  // 2. Cek apakah ini Topup
  const topup = db.topups.find(
    (item) =>
      item.paymentReference === referenceId ||
      item.id === referenceId ||
      referenceId.startsWith(`${item.id}-`) ||
      (item.reference && referenceId.includes(item.reference)),
  );

  if (topup) {
    if (topup.status === "berhasil") {
      return { handled: true, type: "topup", topup, status: "ALREADY_PAID" };
    }

    topup.status = "berhasil";
    topup.paidAt = transactionTime || nowIso();
    topup.paymentMethod = paymentType || "iPaymu";
    if (transactionId) topup.paymentTrxId = String(transactionId);

    const account = getAccount(topup.userId);
    if (account) {
      account.balance += topup.amount;
      account.pending = db.topups
        .filter((item) => item.userId === topup.userId && item.status === "menunggu")
        .reduce((sum, item) => sum + item.amount, 0);
    }

    const tx = db.transactions.find((t) => t.meta?.topupId === topup.id);
    if (tx) {
      tx.status = "berhasil";
      tx.method = topup.paymentMethod;
      tx.note = "Pembayaran via iPaymu berhasil";
      tx.createdAt = nowIso();
    } else {
      addTransaction(topup.userId, {
        type: "topup",
        direction: "in",
        title: "Top up saldo via iPaymu",
        counterparty: "iPaymu Payment Gateway",
        category: "topup",
        method: topup.paymentMethod,
        amount: topup.amount,
        status: "berhasil",
        note: "Pembayaran iPaymu berhasil",
        reference: `TOP-${topup.id.slice(-6).toUpperCase()}`,
        meta: { topupId: topup.id, referenceId, gateway: "ipaymu" },
      });
    }

    addNotification(topup.userId, {
      title: "Top up iPaymu berhasil",
      body: `Saldo Anda bertambah ${formatIdr(topup.amount)}.`,
      type: "success",
      href: "/app/transaksi",
    });

    saveDb(db);
    return { handled: true, type: "topup", topup, balance: account?.balance };
  }

  return { handled: false };
}

function findPaymentTarget(referenceId) {
  const db = getDb();
  const invoice =
    db.invoices.find((inv) => inv.paymentReference === referenceId) ||
    findInvoiceByCode(referenceId) ||
    db.invoices.find((inv) => referenceId.startsWith(`${inv.code}-`));
  if (invoice) return { type: "invoice", target: invoice };

  const topup = db.topups.find(
    (item) =>
      item.paymentReference === referenceId ||
      item.id === referenceId ||
      referenceId.startsWith(`${item.id}-`),
  );
  if (topup) return { type: "topup", target: topup };
  return null;
}

/**
 * Callback / HTTP Notification dari iPaymu
 * Endpoint: POST /api/webhooks/ipaymu
 */
router.post(
  "/ipaymu",
  asyncHandler(async (req, res) => {
    const payload = req.body || {};
    const referenceId = payload.reference_id || payload.referenceId;

    if (!referenceId) {
      throw new HttpError(400, "Payload callback iPaymu tidak lengkap.");
    }

    const signature = req.headers["x-signature"] || payload.signature;
    if (!ipaymu.verifyCallbackSignature({ payload, signature })) {
      console.warn(
        `[ipaymu-callback] Signature TIDAK VALID untuk reference_id: ${referenceId}`,
      );
      throw new HttpError(401, "Signature iPaymu tidak valid.");
    }

    // iPaymu mengirim `sub_total` sebagai nominal tagihan bersih, sedangkan
    // `total`/`amount` sudah termasuk biaya layanan yang dibebankan ke pembeli.
    // Validasi memakai sub_total agar tidak salah tolak saat fee dibebankan ke buyer.
    const amount = Number(
      payload.sub_total ?? payload.total ?? payload.amount ?? 0,
    );
    const paymentTarget = findPaymentTarget(referenceId);

    // Pastikan nominal callback cocok dengan tagihan yang tersimpan.
    if (
      paymentTarget &&
      Number.isFinite(amount) &&
      Math.abs(Number(paymentTarget.target.amount) - amount) > 0.01
    ) {
      console.warn(
        `[ipaymu-callback] Nominal tidak cocok untuk ${referenceId}: callback ${amount}, tagihan ${paymentTarget.target.amount}`,
      );
      throw new HttpError(400, "Nominal pembayaran tidak sesuai tagihan.");
    }

    const paymentType = ipaymu.formatPaymentType(payload.via, payload.channel);
    const normalized = ipaymu.mapStatus(
      payload.status_code ?? payload.transaction_status_code,
      payload.status,
    );

    const db = getDb();
    db.paymentLogs = db.paymentLogs || [];
    db.paymentLogs.unshift({
      id: uid("log"),
      provider: "ipaymu",
      orderId: referenceId,
      transactionId: payload.trx_id || null,
      transactionStatus: payload.status || String(payload.status_code ?? ""),
      grossAmount: Number.isFinite(amount) ? amount : null,
      paymentType,
      createdAt: nowIso(),
      signatureValid: true,
      verifiedVia: "signature",
    });
    if (db.paymentLogs.length > 500) {
      db.paymentLogs.length = 500;
    }

    if (normalized === "PAID") {
      const result = applyPaymentSuccess({
        referenceId,
        amount,
        paymentType,
        transactionTime: normalizeTransactionTime(payload.paid_at) || nowIso(),
        transactionId: payload.trx_id || undefined,
      });

      if (!result.handled) {
        console.warn(
          `[ipaymu-callback] Reference ID tidak cocok dengan invoice/topup mana pun: ${referenceId}`,
        );
      }
    } else if (normalized === "EXPIRED" || normalized === "CANCELLED" || normalized === "FAILED") {
      const topup = db.topups.find(
        (item) =>
          item.paymentReference === referenceId ||
          item.id === referenceId ||
          referenceId.startsWith(`${item.id}-`),
      );
      if (topup && topup.status === "menunggu") {
        topup.status = normalized === "EXPIRED" ? "kedaluwarsa" : "dibatalkan";
      }
    }

    saveDb(db);
    // iPaymu menghentikan retry hanya bila menerima HTTP 200.
    res.json({ ok: true, status: normalized });
  }),
);

/**
 * Simulator Callback (untuk testing lokal tanpa callback eksternal).
 * SECURITY: tidak pernah aktif di production — endpoint ini dapat menandai
 * invoice/top up lunas tanpa pembayaran.
 * Endpoint: POST /api/webhooks/ipaymu/simulate
 */
router.post(
  "/ipaymu/simulate",
  asyncHandler(async (req, res) => {
    if (config.isProduction) {
      throw new HttpError(404, "Endpoint tidak ditemukan.", "NOT_FOUND");
    }
    const {
      referenceId,
      orderId,
      status = "berhasil",
      via = "qris",
      channel = "",
    } = req.body || {};
    const reference = referenceId || orderId;
    if (!reference) {
      throw new HttpError(400, "referenceId wajib diisi.");
    }

    const normalized = ipaymu.mapStatus(undefined, status);
    if (normalized === "PAID") {
      const result = applyPaymentSuccess({
        referenceId: reference,
        amount: undefined,
        paymentType: ipaymu.formatPaymentType(via, channel),
        transactionTime: nowIso(),
      });
      res.json({ ok: true, simulated: true, result });
      return;
    }

    res.json({ ok: true, simulated: true, status: normalized });
  }),
);

export default router;
