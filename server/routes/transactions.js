import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../auth.js";
import { addTransaction, getAccount, getDb, saveDb } from "../store.js";
import { HttpError, asyncHandler, cashEntryDate, toCsv, validate } from "../utils.js";

const router = Router();
router.use(requireAuth);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const entry = validate(z.object({
      entryId: z.string().uuid(),
      direction: z.enum(["in", "out"]),
      title: z.string().trim().min(2).max(100),
      amount: z.number().int().min(1).max(1_000_000_000),
      date: z.string(),
      method: z.enum(["Transfer bank", "Tunai", "Lainnya"]),
    }), req.body);
    const db = getDb();
    const previous = db.transactions.find((item) =>
      item.userId === req.userId && item.meta?.entryId === entry.entryId,
    );
    if (previous) {
      res.json(previous);
      return;
    }

    const createdAt = cashEntryDate(entry.date);
    const account = getAccount(req.userId);
    if (!account) throw new HttpError(409, "Akun pencatatan belum tersedia.");
    const transaction = addTransaction(req.userId, {
      type: "manual",
      direction: entry.direction,
      title: entry.title,
      amount: entry.amount,
      method: entry.method,
      category: entry.direction === "in" ? "pendapatan" : "pengeluaran",
      counterparty: "",
      note: "",
      createdAt,
      meta: { entryId: entry.entryId },
    });
    account.balance += entry.direction === "in" ? entry.amount : -entry.amount;
    saveDb(db);
    res.status(201).json(transaction);
  }),
);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = validate(
      z.object({
        q: z.string().trim().max(80).optional().default(""),
        direction: z.enum(["in", "out"]).optional(),
        status: z
          .enum(["berhasil", "menunggu", "gagal"])
          .optional(),
        category: z.string().trim().max(40).optional(),
        page: z.coerce.number().int().min(1).optional().default(1),
        limit: z.coerce.number().int().min(1).max(100).optional().default(12),
      }),
      req.query,
    );

    const all = getDb()
      .transactions.filter((tx) => tx.userId === req.userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const search = query.q.toLowerCase();
    const filtered = all.filter((tx) => {
      if (query.direction && tx.direction !== query.direction) return false;
      if (query.status && tx.status !== query.status) return false;
      if (query.category && tx.category !== query.category) return false;
      if (search) {
        const haystack = `${tx.title} ${tx.counterparty} ${tx.reference} ${tx.note}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const pages = Math.max(1, Math.ceil(total / query.limit));
    const page = Math.min(query.page, pages);
    const items = filtered.slice((page - 1) * query.limit, page * query.limit);
    const successful = filtered.filter((tx) => tx.status === "berhasil");
    const income = successful
      .filter((tx) => tx.direction === "in")
      .reduce((sum, tx) => sum + tx.amount, 0);
    const expense = successful
      .filter((tx) => tx.direction === "out")
      .reduce((sum, tx) => sum + tx.amount, 0);

    res.json({
      items,
      total,
      page,
      pages,
      limit: query.limit,
      summary: {
        income,
        expense,
        net: income - expense,
        count: total,
      },
      categories: [...new Set(all.map((tx) => tx.category))].sort(),
    });
  }),
);

router.get(
  "/export",
  asyncHandler(async (req, res) => {
    const all = getDb()
      .transactions.filter((tx) => tx.userId === req.userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="sagara-transaksi.csv"',
    );
    res.send(toCsv(all));
  }),
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const tx = getDb().transactions.find(
      (item) => item.id === req.params.id && item.userId === req.userId,
    );
    if (!tx) throw new HttpError(404, "Transaksi tidak ditemukan.");
    res.json(tx);
  }),
);

export default router;
