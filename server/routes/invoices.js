import { Router } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { requireAuth } from "../auth.js";
import {
  addNotification,
  addTransaction,
  getAccount,
  getDb,
  getUserById,
  saveDb,
} from "../store.js";
import {
  HttpError,
  asyncHandler,
  cashEntryDate,
  formatIdr,
  nowIso,
  uid,
  validate,
} from "../utils.js";

const router = Router();
router.use(requireAuth);

const invoiceSchema = z.object({
  clientName: z.string().trim().min(2, "Nama klien minimal 2 karakter.").max(100),
  clientEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Email klien tidak valid.")
    .optional()
    .or(z.literal("")),
  description: z.string().trim().min(3, "Deskripsi minimal 3 karakter.").max(200),
  amount: z.coerce
    .number()
    .int()
    .min(10_000, "Nominal minimal Rp 10.000.")
    .max(1_000_000_000, "Nominal terlalu besar."),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal jatuh tempo tidak valid."),
});

/**
 * Tandai invoice yang sudah lewat jatuh tempo agar status tidak selamanya
 * "menunggu". Invoice tetap bisa dibayar sampai dibatalkan.
 */
function markOverdueInvoices(db, userId) {
  const today = new Date().toISOString().slice(0, 10);
  let changed = false;
  for (const invoice of db.invoices) {
    if (invoice.userId !== userId || invoice.status !== "menunggu") continue;
    if (invoice.dueDate && invoice.dueDate < today) {
      invoice.status = "jatuh tempo";
      changed = true;
    }
  }
  if (changed) saveDb(db);
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const db = getDb();
    markOverdueInvoices(db, req.userId);
    const invoices = db.invoices
      .filter((invoice) => invoice.userId === req.userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const outstanding = invoices
      .filter((invoice) => ["menunggu", "jatuh tempo"].includes(invoice.status))
      .reduce((total, invoice) => total + invoice.amount, 0);
    const paid = invoices
      .filter((invoice) => invoice.status === "lunas")
      .reduce((total, invoice) => total + invoice.amount, 0);

    res.json({
      items: invoices,
      summary: {
        outstanding,
        paid,
        total: invoices.length,
        unpaidCount: invoices.filter((invoice) =>
          ["menunggu", "jatuh tempo"].includes(invoice.status),
        ).length,
      },
    });
  }),
);

/**
 * Nomor invoice harus unik secara global karena halaman publik dan callback
 * iPaymu hanya memakai `code` (tanpa userId). Penomoran per-user menyebabkan
 * dua merchant mendapat kode yang sama dan pembayaran masuk ke invoice salah.
 */
export function nextInvoiceCode(db, year = new Date().getFullYear()) {
  const prefix = `INV-${year}-`;
  const used = new Set(db.invoices.map((invoice) => invoice.code));
  const numbers = db.invoices
    .map((invoice) => invoice.code)
    .filter((code) => code.startsWith(prefix))
    .map((code) => Number(code.slice(prefix.length)))
    .filter((value) => Number.isFinite(value));
  let next = (numbers.length ? Math.max(...numbers) : 142) + 1;
  while (used.has(`${prefix}${String(next).padStart(4, "0")}`)) {
    next += 1;
  }
  return `${prefix}${String(next).padStart(4, "0")}`;
}

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const payload = validate(invoiceSchema, req.body);
    const db = getDb();
    const invoice = {
      id: uid("inv"),
      userId: req.userId,
      code: nextInvoiceCode(db),
      // Token acak untuk link publik. Kode invoice tetap berurutan untuk
      // kebutuhan internal, tetapi tidak boleh menjadi satu-satunya kunci
      // halaman publik.
      publicToken: randomBytes(16).toString("hex"),
      clientName: payload.clientName,
      clientEmail: payload.clientEmail || "",
      description: payload.description,
      amount: payload.amount,
      status: "menunggu",
      dueDate: payload.dueDate,
      createdAt: nowIso(),
    };
    db.invoices.unshift(invoice);
    addNotification(req.userId, {
      title: "Invoice dibuat",
      body: `${invoice.code} untuk ${invoice.clientName} senilai ${formatIdr(invoice.amount)}.`,
      type: "success",
      href: "/app/invoice",
    });
    saveDb(db);
    res.status(201).json(invoice);
  }),
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const invoice = getDb().invoices.find(
      (item) => item.id === req.params.id && item.userId === req.userId,
    );
    if (!invoice) throw new HttpError(404, "Invoice tidak ditemukan.");
    res.json(invoice);
  }),
);

router.post(
  "/:id/record-payment",
  asyncHandler(async (req, res) => {
    const db = getDb();
    const invoice = db.invoices.find((item) => item.id === req.params.id && item.userId === req.userId);
    if (!invoice) throw new HttpError(404, "Invoice tidak ditemukan.");
    if (invoice.kind === "langganan") {
      throw new HttpError(409, "Pembayaran paket dikonfirmasi oleh iPaymu.");
    }
    if (invoice.status === "lunas" && invoice.recordedManually) {
      res.json(invoice);
      return;
    }
    if (!["menunggu", "jatuh tempo"].includes(invoice.status)) {
      throw new HttpError(409, "Invoice ini tidak dapat dilunasi.");
    }

    const { date, method } = validate(z.object({
      date: z.string(),
      method: z.enum(["Transfer bank", "Tunai", "Lainnya"]),
    }), req.body);
    const paidAt = cashEntryDate(date);
    const account = getAccount(req.userId);
    if (!account) throw new HttpError(409, "Akun pencatatan belum tersedia.");

    invoice.status = "lunas";
    invoice.paidAt = paidAt;
    invoice.paymentMethod = method;
    invoice.recordedManually = true;
    account.balance += invoice.amount;
    addTransaction(req.userId, {
      type: "invoice",
      direction: "in",
      title: `Pelunasan invoice ${invoice.code}`,
      counterparty: invoice.clientName,
      category: "pendapatan",
      method,
      amount: invoice.amount,
      note: "Pelunasan dicatat oleh penerbit invoice.",
      reference: invoice.code,
      createdAt: paidAt,
      meta: { invoiceId: invoice.id },
    });
    saveDb(db);
    res.json(invoice);
  }),
);

router.post(
  "/:id/remind",
  asyncHandler(async (req, res) => {
    const db = getDb();
    const invoice = db.invoices.find(
      (item) => item.id === req.params.id && item.userId === req.userId,
    );
    if (!invoice) throw new HttpError(404, "Invoice tidak ditemukan.");
    if (invoice.status === "lunas") {
      throw new HttpError(409, "Invoice sudah dibayar.");
    }
    invoice.lastReminderAt = nowIso();
    addNotification(req.userId, {
      title: "Pengingat invoice dikirim",
      body: `Pengingat untuk ${invoice.code} telah disiapkan untuk ${invoice.clientName}.`,
      type: "info",
      href: "/app/invoice",
    });
    saveDb(db);
    res.json({ ok: true, invoice });
  }),
);

router.post(
  "/:id/cancel",
  asyncHandler(async (req, res) => {
    const db = getDb();
    const invoice = db.invoices.find(
      (item) => item.id === req.params.id && item.userId === req.userId,
    );
    if (!invoice) throw new HttpError(404, "Invoice tidak ditemukan.");
    if (invoice.status === "lunas") {
      throw new HttpError(409, "Invoice yang sudah dibayar tidak dapat dibatalkan.");
    }
    invoice.status = "dibatalkan";
    saveDb(db);
    res.json({ ok: true, invoice });
  }),
);

export function findInvoiceByCode(code) {
  return getDb().invoices.find(
    (invoice) => invoice.code.toLowerCase() === code.toLowerCase(),
  );
}

/**
 * Cari invoice dari identifier yang dipakai di link publik.
 * Utamakan `publicToken` acak; kode invoice hanya dipakai sebagai fallback
 * untuk data lama yang belum dimigrasi.
 */
export function findPublicInvoice(identifier) {
  const value = String(identifier || "").trim();
  if (!value) return null;
  return (
    getDb().invoices.find(
      (invoice) =>
        (invoice.publicToken && invoice.publicToken === value) ||
        (!invoice.publicToken &&
          invoice.code.toLowerCase() === value.toLowerCase()),
    ) || null
  );
}

export { getUserById };
export default router;
