import { Router } from "express";
import { z } from "zod";
import { midtrans } from "../services/midtrans.js";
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

function formatPaymentType(type) {
  if (!type) return "Midtrans";
  const map = {
    qris: "QRIS (Midtrans)",
    gopay: "GoPay (Midtrans)",
    shopeepay: "ShopeePay (Midtrans)",
    bank_transfer: "Virtual Account (Midtrans)",
    echannel: "Mandiri Bill (Midtrans)",
    credit_card: "Kartu Kredit/Debit (Midtrans)",
    cstore: "Retail Outlet (Midtrans)",
    akulaku: "Akulaku PayLater (Midtrans)",
    kredivo: "Kredivo (Midtrans)",
  };
  return map[type] || `Midtrans (${type.replace(/_/g, " ")})`;
}

/**
 * Helper untuk memproses notifikasi pembayaran yang berhasil
 */
export function applyPaymentSuccess({ orderId, amount, paymentType, transactionTime }) {
  const db = getDb();

  // 1. Cek apakah ini Invoice
  const invoice =
    findInvoiceByCode(orderId) ||
    db.invoices.find(
      (inv) =>
        inv.code === orderId ||
        orderId.startsWith(inv.code) ||
        inv.midtransOrderId === orderId,
    );

  if (invoice) {
    if (invoice.status === "lunas") {
      return { handled: true, type: "invoice", invoice, status: "ALREADY_PAID" };
    }

    invoice.status = "lunas";
    invoice.paidAt = transactionTime || nowIso();
    invoice.paymentMethod = formatPaymentType(paymentType);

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
      note: `Dibayar via Gateway Midtrans (${paymentType || "online"})`,
      reference: invoice.code,
      meta: {
        invoiceId: invoice.id,
        orderId,
        paymentType,
        gateway: "midtrans",
      },
    });

    addNotification(invoice.userId, {
      title: "Invoice dibayar via Midtrans",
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
      item.id === orderId ||
      item.midtransOrderId === orderId ||
      orderId.startsWith(item.id) ||
      (item.reference && orderId.includes(item.reference)),
  );

  if (topup) {
    if (topup.status === "berhasil") {
      return { handled: true, type: "topup", topup, status: "ALREADY_PAID" };
    }

    topup.status = "berhasil";
    topup.paidAt = transactionTime || nowIso();
    topup.paymentMethod = formatPaymentType(paymentType);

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
      tx.method = formatPaymentType(paymentType);
      tx.note = "Pembayaran via Midtrans berhasil";
      tx.createdAt = nowIso();
    } else {
      addTransaction(topup.userId, {
        type: "topup",
        direction: "in",
        title: "Top up saldo via Midtrans",
        counterparty: "Midtrans Payment Gateway",
        category: "topup",
        method: formatPaymentType(paymentType),
        amount: topup.amount,
        status: "berhasil",
        note: "Pembayaran Midtrans berhasil",
        reference: `TOP-${topup.id.slice(-6).toUpperCase()}`,
        meta: { topupId: topup.id, orderId, gateway: "midtrans" },
      });
    }

    addNotification(topup.userId, {
      title: "Top up Midtrans berhasil",
      body: `Saldo Anda bertambah ${formatIdr(topup.amount)}.`,
      type: "success",
      href: "/app/transaksi",
    });

    saveDb(db);
    return { handled: true, type: "topup", topup, balance: account?.balance };
  }

  return { handled: false };
}

/**
 * Webhook handler dari Midtrans (HTTP Notification)
 * Endpoint: POST /api/webhooks/midtrans
 */
router.post(
  "/midtrans",
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const {
      order_id: orderId,
      status_code: statusCode,
      gross_amount: grossAmount,
      signature_key: signatureKey,
      transaction_status: transactionStatus,
      fraud_status: fraudStatus,
      payment_type: paymentType,
      transaction_time: transactionTime,
    } = body;

    // Notifikasi uji dari dashboard Midtrans memakai order_id berawalan
    // "payment_notif_test_" dan signature dummy. Cukup di-acknowledge agar
    // tombol "Test notification URL" berhasil, tanpa mengubah data transaksi.
    if (typeof orderId === "string" && orderId.startsWith("payment_notif_test_")) {
      console.log(`[midtrans-webhook] Notifikasi test diterima: ${orderId}`);
      res.json({ ok: true, test: true, message: "Test notification received." });
      return;
    }

    if (!orderId || !statusCode || !grossAmount) {
      throw new HttpError(400, "Payload notifikasi Midtrans tidak lengkap.");
    }

    // Verifikasi signature. Bila gagal (mis. key di .env berbeda dengan key yang
    // menandatangani notifikasi), verifikasi ulang secara server-to-server ke
    // Core API Midtrans. Tetap aman karena status dan nominal dicek langsung.
    let signatureValid = midtrans.verifySignature({
      orderId,
      statusCode,
      grossAmount,
      signatureKey,
    });
    let verifiedVia = "signature";
    let effectiveStatus = transactionStatus;
    let effectiveFraud = fraudStatus;
    let effectivePaymentType = paymentType;
    let effectiveTime = transactionTime;

    if (!signatureValid) {
      try {
        const remote = await midtrans.getTransactionStatus(orderId);
        const remoteAmount = Number(remote.grossAmount);
        const amountMatches =
          Number.isFinite(remoteAmount) &&
          Math.abs(remoteAmount - Number(grossAmount)) < 0.01;

        if (amountMatches) {
          signatureValid = true;
          verifiedVia = "core-api";
          effectiveStatus = remote.transactionStatus || effectiveStatus;
          effectiveFraud = remote.fraudStatus || effectiveFraud;
          effectivePaymentType = remote.paymentType || effectivePaymentType;
          effectiveTime =
            remote.settlementTime || remote.transactionTime || effectiveTime;
        }
      } catch (error) {
        console.warn(
          `[midtrans-webhook] Verifikasi Core API gagal untuk ${orderId}: ${error.message}`,
        );
      }
    }

    if (!signatureValid) {
      console.warn(
        `[midtrans-webhook] Verifikasi gagal (signature & Core API) untuk order_id: ${orderId}`,
      );
      throw new HttpError(401, "Signature Midtrans tidak valid.");
    }

    // Catat log webhook untuk audit
    const db = getDb();
    db.paymentLogs = db.paymentLogs || [];
    db.paymentLogs.unshift({
      id: uid("log"),
      provider: "midtrans",
      orderId,
      transactionStatus: effectiveStatus,
      fraudStatus: effectiveFraud || null,
      grossAmount,
      paymentType: effectivePaymentType,
      createdAt: nowIso(),
      signatureValid,
      verifiedVia,
    });
    // Batasi log maksimal 500 riwayat
    if (db.paymentLogs.length > 500) {
      db.paymentLogs.length = 500;
    }

    const normalized = midtrans.mapStatus(effectiveStatus, effectiveFraud);

    if (normalized === "PAID") {
      const result = applyPaymentSuccess({
        orderId,
        amount: Number(grossAmount),
        paymentType: effectivePaymentType,
        transactionTime: effectiveTime,
      });

      if (!result.handled) {
        console.warn(`[midtrans-webhook] Order ID tidak cocok dengan invoice/topup mana pun: ${orderId}`);
      }
    } else if (normalized === "EXPIRED" || normalized === "CANCELLED" || normalized === "FAILED") {
      // Tangani status batal atau kadaluwarsa
      const topup = db.topups.find(
        (item) =>
          item.id === orderId ||
          item.midtransOrderId === orderId ||
          orderId.startsWith(item.id),
      );
      if (topup && topup.status === "menunggu") {
        topup.status = normalized === "EXPIRED" ? "kedaluwarsa" : "dibatalkan";
        saveDb(db);
      }
    }

    saveDb(db);
    res.json({ ok: true, status: normalized });
  }),
);

/**
 * Simulator Webhook (untuk testing lokal tanpa memerlukan callback eksternal)
 * Endpoint: POST /api/webhooks/midtrans/simulate
 */
router.post(
  "/midtrans/simulate",
  asyncHandler(async (req, res) => {
    const { orderId, transactionStatus = "settlement", paymentType = "qris" } = req.body;
    if (!orderId) {
      throw new HttpError(400, "orderId wajib diisi.");
    }

    const normalized = midtrans.mapStatus(transactionStatus);
    if (normalized === "PAID") {
      const result = applyPaymentSuccess({
        orderId,
        paymentType,
        transactionTime: nowIso(),
      });
      res.json({ ok: true, simulated: true, result });
      return;
    }

    res.json({ ok: true, simulated: true, status: normalized });
  }),
);

export default router;

