import { Router } from "express";
import { config } from "../config.js";
import { computeRefundAmount, computeSettlement } from "../finance.js";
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
 * Catat biaya layanan gateway sebagai transaksi keluar agar saldo akhir sama
 * dengan dana bersih (paid_off) yang benar-benar diterima merchant.
 */
function recordGatewayFee(userId, { fee, reference, targetKey, targetId, referenceId }) {
  if (!fee || fee <= 0) return null;
  return addTransaction(userId, {
    type: "fee",
    direction: "out",
    title: `Biaya layanan iPaymu ${reference}`,
    counterparty: "iPaymu Payment Gateway",
    category: "biaya",
    method: "iPaymu",
    amount: fee,
    status: "berhasil",
    note: `Biaya gateway untuk ${reference}`,
    reference,
    meta: {
      gateway: "ipaymu",
      referenceId,
      [targetKey]: targetId,
    },
  });
}

function sameTransaction(target, transactionId) {
  return Boolean(
    transactionId &&
      target.paymentTrxId &&
      String(target.paymentTrxId) === String(transactionId),
  );
}

/**
 * Catat pembayaran yang tidak boleh dikreditkan lagi: pembayaran kedua untuk
 * invoice/top up yang sudah lunas, pembayaran setelah refund, atau pembayaran
 * untuk invoice yang sudah dibatalkan. Dana tetap diterima iPaymu, jadi harus
 * tercatat agar bisa ditindaklanjuti dengan refund manual.
 */
function recordOverpayment(
  db,
  { type, target, referenceId, amount, paidOff, transactionId, paymentType, reason },
) {
  db.overpayments = db.overpayments || [];
  const key = transactionId
    ? `trx:${transactionId}`
    : `${type}:${target.id}:${referenceId}:${amount}`;
  const existing = db.overpayments.find((item) => item.key === key);
  if (existing) return existing;

  const record = {
    id: uid("ovp"),
    key,
    type,
    targetId: target.id,
    targetCode: target.code || null,
    userId: target.userId,
    referenceId,
    amount: Number.isFinite(Number(amount)) ? Number(amount) : null,
    paidOff: Number.isFinite(Number(paidOff)) ? Number(paidOff) : null,
    transactionId: transactionId ? String(transactionId) : null,
    paymentType: paymentType || null,
    reason,
    createdAt: nowIso(),
  };
  db.overpayments.unshift(record);
  if (db.overpayments.length > 1000) db.overpayments.length = 1000;

  addNotification(target.userId, {
    title: "Pembayaran ganda terdeteksi",
    body: `Pembayaran ${formatIdr(record.amount || target.amount)} untuk ${target.code || target.id} tidak dikreditkan otomatis. Periksa dan proses refund manual.`,
    type: "warning",
    href: "/app/transaksi",
  });
  return record;
}

/**
 * Helper untuk memproses notifikasi pembayaran yang berhasil.
 *
 * `paidOff` adalah dana bersih yang diterima merchant setelah biaya gateway.
 * Saldo dikredit sebesar dana bersih, sedangkan selisihnya dicatat sebagai
 * transaksi biaya sehingga ledger dan saldo tetap konsisten.
 */
export function applyPaymentSuccess({
  referenceId,
  amount,
  paymentType,
  transactionTime,
  transactionId,
  sessionId,
  paidOff,
  settlementStatus,
  isEscrow,
}) {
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
      if (!transactionId || sameTransaction(invoice, transactionId)) {
        return { handled: true, type: "invoice", invoice, status: "ALREADY_PAID" };
      }
      const overpayment = recordOverpayment(db, {
        type: "invoice",
        target: invoice,
        referenceId,
        amount,
        paidOff,
        transactionId,
        paymentType,
        reason: "DUPLICATE_PAYMENT",
      });
      saveDb(db);
      return {
        handled: true,
        type: "invoice",
        invoice,
        status: "OVERPAYMENT",
        overpayment,
      };
    }

    if (invoice.status === "refund" || invoice.status === "dibatalkan") {
      const overpayment = recordOverpayment(db, {
        type: "invoice",
        target: invoice,
        referenceId,
        amount,
        paidOff,
        transactionId,
        paymentType,
        reason:
          invoice.status === "refund"
            ? "PAYMENT_AFTER_REFUND"
            : "PAYMENT_FOR_CANCELLED_INVOICE",
      });
      saveDb(db);
      return {
        handled: true,
        type: "invoice",
        invoice,
        status: "OVERPAYMENT",
        overpayment,
      };
    }

    const settlement = computeSettlement({
      amount: invoice.amount,
      paidOff,
    });

    invoice.status = "lunas";
    invoice.paidAt = transactionTime || nowIso();
    invoice.paymentMethod = paymentType || "iPaymu";
    invoice.settledAmount = settlement.net;
    invoice.gatewayFee = settlement.fee;
    invoice.settlementStatus = settlementStatus || null;
    invoice.isEscrow = Boolean(isEscrow);
    if (transactionId) invoice.paymentTrxId = String(transactionId);
    if (sessionId) invoice.paymentSessionId = String(sessionId);

    const account = getAccount(invoice.userId);
    if (account) {
      account.balance += settlement.net;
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

    const feeTransaction = recordGatewayFee(invoice.userId, {
      fee: settlement.fee,
      reference: invoice.code,
      targetKey: "invoiceId",
      targetId: invoice.id,
      referenceId,
    });

    addNotification(invoice.userId, {
      title: "Invoice dibayar via iPaymu",
      body: `${invoice.code} sebesar ${formatIdr(invoice.amount)} telah dibayar oleh ${invoice.clientName}.`,
      type: "success",
      href: "/app/invoice",
    });

    saveDb(db);
    return {
      handled: true,
      type: "invoice",
      invoice,
      transactionId: transaction.id,
      feeTransactionId: feeTransaction?.id,
      creditedAmount: settlement.net,
      gatewayFee: settlement.fee,
    };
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
      if (!transactionId || sameTransaction(topup, transactionId)) {
        return { handled: true, type: "topup", topup, status: "ALREADY_PAID" };
      }
      const overpayment = recordOverpayment(db, {
        type: "topup",
        target: topup,
        referenceId,
        amount,
        paidOff,
        transactionId,
        paymentType,
        reason: "DUPLICATE_PAYMENT",
      });
      saveDb(db);
      return {
        handled: true,
        type: "topup",
        topup,
        status: "OVERPAYMENT",
        overpayment,
      };
    }

    if (topup.status === "refund") {
      const overpayment = recordOverpayment(db, {
        type: "topup",
        target: topup,
        referenceId,
        amount,
        paidOff,
        transactionId,
        paymentType,
        reason: "PAYMENT_AFTER_REFUND",
      });
      saveDb(db);
      return {
        handled: true,
        type: "topup",
        topup,
        status: "OVERPAYMENT",
        overpayment,
      };
    }

    const settlement = computeSettlement({
      amount: topup.amount,
      paidOff,
    });

    topup.status = "berhasil";
    topup.paidAt = transactionTime || nowIso();
    topup.paymentMethod = paymentType || "iPaymu";
    topup.settledAmount = settlement.net;
    topup.gatewayFee = settlement.fee;
    topup.settlementStatus = settlementStatus || null;
    topup.isEscrow = Boolean(isEscrow);
    if (transactionId) topup.paymentTrxId = String(transactionId);
    if (sessionId) topup.paymentSessionId = String(sessionId);

    const account = getAccount(topup.userId);
    if (account) {
      account.balance += settlement.net;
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

    const feeTransaction = recordGatewayFee(topup.userId, {
      fee: settlement.fee,
      reference: `TOP-${topup.id.slice(-6).toUpperCase()}`,
      targetKey: "topupId",
      targetId: topup.id,
      referenceId,
    });

    addNotification(topup.userId, {
      title: "Top up iPaymu berhasil",
      body: `Saldo Anda bertambah ${formatIdr(settlement.net)}.`,
      type: "success",
      href: "/app/transaksi",
    });

    saveDb(db);
    return {
      handled: true,
      type: "topup",
      topup,
      balance: account?.balance,
      feeTransactionId: feeTransaction?.id,
      creditedAmount: settlement.net,
      gatewayFee: settlement.fee,
    };
  }

  return { handled: false };
}

/**
 * Proses pembalikan dana (refund) dari iPaymu. Idempoten: callback refund
 * berulang tidak mengurangi saldo dua kali.
 */
export function applyPaymentRefund({ referenceId, transactionTime, amount, transactionId }) {
  const db = getDb();
  const invoice =
    db.invoices.find((inv) => inv.paymentReference === referenceId) ||
    findInvoiceByCode(referenceId) ||
    db.invoices.find((inv) => referenceId.startsWith(`${inv.code}-`));

  if (invoice) {
    if (invoice.status === "refund") {
      return { handled: true, type: "invoice", invoice, status: "ALREADY_REFUNDED" };
    }
    if (invoice.status !== "lunas") {
      return { handled: false, type: "invoice", invoice, status: "NOT_PAID" };
    }

    invoice.refundIds = invoice.refundIds || [];
    if (transactionId && invoice.refundIds.includes(String(transactionId))) {
      return { handled: true, type: "invoice", invoice, status: "ALREADY_REFUNDED" };
    }

    const credited = Number(invoice.settledAmount ?? invoice.amount);
    const refundedBefore = Number(invoice.refundedAmount || 0);
    const refundAmount = computeRefundAmount(credited, refundedBefore, amount);
    if (refundAmount <= 0) {
      return { handled: true, type: "invoice", invoice, status: "ALREADY_REFUNDED" };
    }
    if (transactionId) invoice.refundIds.push(String(transactionId));

    const account = getAccount(invoice.userId);
    if (account) account.balance -= refundAmount;
    invoice.refundedAmount = refundedBefore + refundAmount;
    if (invoice.refundedAmount >= credited) {
      invoice.status = "refund";
    }
    invoice.refundedAt = transactionTime || nowIso();
    addTransaction(invoice.userId, {
      type: "refund",
      direction: "out",
      title: `Refund invoice ${invoice.code}`,
      counterparty: invoice.clientName,
      category: "refund",
      method: invoice.paymentMethod || "iPaymu",
      amount: refundAmount,
      status: "berhasil",
      note: "Dana dikembalikan ke pembeli via iPaymu",
      reference: invoice.code,
      meta: { invoiceId: invoice.id, referenceId, gateway: "ipaymu" },
    });
    addNotification(invoice.userId, {
      title: "Invoice direfund",
      body: `${invoice.code} sebesar ${formatIdr(refundAmount)} telah dikembalikan ke pembeli.`,
      type: "info",
      href: "/app/invoice",
    });
    saveDb(db);
    return {
      handled: true,
      type: "invoice",
      invoice,
      status: "REFUNDED",
      refundedAmount: refundAmount,
    };
  }

  const topup = db.topups.find(
    (item) =>
      item.paymentReference === referenceId ||
      item.id === referenceId ||
      referenceId.startsWith(`${item.id}-`),
  );

  if (topup) {
    if (topup.status === "refund") {
      return { handled: true, type: "topup", topup, status: "ALREADY_REFUNDED" };
    }
    if (topup.status !== "berhasil") {
      return { handled: false, type: "topup", topup, status: "NOT_PAID" };
    }

    topup.refundIds = topup.refundIds || [];
    if (transactionId && topup.refundIds.includes(String(transactionId))) {
      return { handled: true, type: "topup", topup, status: "ALREADY_REFUNDED" };
    }

    const credited = Number(topup.settledAmount ?? topup.amount);
    const refundedBefore = Number(topup.refundedAmount || 0);
    const refundAmount = computeRefundAmount(credited, refundedBefore, amount);
    if (refundAmount <= 0) {
      return { handled: true, type: "topup", topup, status: "ALREADY_REFUNDED" };
    }
    if (transactionId) topup.refundIds.push(String(transactionId));

    const account = getAccount(topup.userId);
    if (account) account.balance -= refundAmount;
    topup.refundedAmount = refundedBefore + refundAmount;
    if (topup.refundedAmount >= credited) {
      topup.status = "refund";
    }
    topup.refundedAt = transactionTime || nowIso();
    addTransaction(topup.userId, {
      type: "refund",
      direction: "out",
      title: "Refund top up saldo",
      counterparty: "iPaymu Payment Gateway",
      category: "refund",
      method: topup.paymentMethod || "iPaymu",
      amount: refundAmount,
      status: "berhasil",
      note: "Dana top up dikembalikan via iPaymu",
      reference: `TOP-${topup.id.slice(-6).toUpperCase()}`,
      meta: { topupId: topup.id, referenceId, gateway: "ipaymu" },
    });
    addNotification(topup.userId, {
      title: "Top up direfund",
      body: `Saldo Anda berkurang ${formatIdr(refundAmount)} karena refund iPaymu.`,
      type: "info",
      href: "/app/transaksi",
    });
    saveDb(db);
    return {
      handled: true,
      type: "topup",
      topup,
      status: "REFUNDED",
      refundedAmount: refundAmount,
    };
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

    // Pastikan callback benar-benar milik merchant dan environment yang sama.
    const merchant = String(payload.merchant || "").trim();
    if (merchant && merchant !== config.ipaymu.va) {
      console.warn(
        `[ipaymu-callback] Merchant tidak cocok untuk reference_id: ${referenceId}`,
      );
      throw new HttpError(401, "Merchant callback tidak cocok.");
    }
    if (
      Object.hasOwn(payload, "is_sandbox") &&
      payload.is_sandbox !== undefined &&
      payload.is_sandbox !== null
    ) {
      const isSandbox =
        payload.is_sandbox === true ||
        String(payload.is_sandbox).toLowerCase() === "true" ||
        String(payload.is_sandbox) === "1";
      if (isSandbox === config.ipaymu.isProduction) {
        console.warn(
          `[ipaymu-callback] Environment callback tidak cocok untuk reference_id: ${referenceId}`,
        );
        throw new HttpError(401, "Environment callback tidak cocok.");
      }
    }

    // Refund membalik saldo; tidak divalidasi terhadap nominal tagihan karena
    // payload refund dapat hanya membawa nominal yang dikembalikan.
    const isRefund =
      payload.is_refund === true ||
      payload.is_refund === 1 ||
      String(payload.is_refund) === "1" ||
      String(payload.status || "").toLowerCase() === "refund";
    if (isRefund) {
      const result = applyPaymentRefund({
        referenceId,
        transactionTime: normalizeTransactionTime(payload.paid_at) || nowIso(),
        amount: Number(
          payload.sub_total ?? payload.total ?? payload.amount ?? 0,
        ),
        transactionId: payload.trx_id || undefined,
      });
      console.log(
        `[ipaymu-callback] Refund ${referenceId}: ${result.status || "UNHANDLED"}`,
      );
      res.json({ ok: true, status: "REFUND", result });
      return;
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
      sessionId: payload.sid || null,
      merchant: merchant || null,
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
        sessionId: payload.sid || undefined,
        paidOff: payload.paid_off,
        settlementStatus: payload.settlement_status,
        isEscrow: payload.is_escrow,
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
