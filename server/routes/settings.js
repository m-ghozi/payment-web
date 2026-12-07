import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { config } from "../config.js";
import { ipaymu } from "../services/ipaymu.js";
import { requireAuth } from "../auth.js";
import { getAccount, getDb, saveDb } from "../store.js";
import {
  HttpError,
  asyncHandler,
  publicUser,
  validate,
} from "../utils.js";

const router = Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json({
      user: publicUser(req.user),
      account: getAccount(req.userId),
    });
  }),
);

const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80),
  email: z.string().trim().toLowerCase().email("Email tidak valid."),
  phone: z.string().trim().max(24).optional().default(""),
  company: z.string().trim().max(100).optional().default(""),
});

router.put(
  "/profile",
  asyncHandler(async (req, res) => {
    const payload = validate(profileSchema, req.body);
    const db = getDb();
    const emailTaken = db.users.some(
      (user) =>
        user.id !== req.userId &&
        user.email.toLowerCase() === payload.email.toLowerCase(),
    );
    if (emailTaken) throw new HttpError(409, "Email sudah digunakan akun lain.");
    Object.assign(req.user, payload);
    saveDb(db);
    res.json({ user: publicUser(req.user) });
  }),
);

router.put(
  "/notifications",
  asyncHandler(async (req, res) => {
    const payload = validate(
      z.object({
        emailReceipts: z.boolean().optional(),
        transferAlerts: z.boolean().optional(),
        weeklySummary: z.boolean().optional(),
        productUpdates: z.boolean().optional(),
      }),
      req.body,
    );
    req.user.settings = { ...req.user.settings, ...payload };
    saveDb(getDb());
    res.json({ settings: req.user.settings });
  }),
);

router.put(
  "/security/pin",
  asyncHandler(async (req, res) => {
    const payload = validate(
      z.object({
        currentPin: z.string().regex(/^\d{6}$/, "PIN saat ini harus 6 digit."),
        newPin: z.string().regex(/^\d{6}$/, "PIN baru harus 6 digit."),
      }),
      req.body,
    );
    if (payload.currentPin === payload.newPin) {
      throw new HttpError(400, "PIN baru harus berbeda dari PIN saat ini.");
    }
    if (req.user.pinHash) {
      const valid = await bcrypt.compare(payload.currentPin, req.user.pinHash);
      if (!valid) throw new HttpError(401, "PIN saat ini tidak sesuai.");
    }
    req.user.pinHash = await bcrypt.hash(payload.newPin, 10);
    saveDb(getDb());
    res.json({ ok: true });
  }),
);

router.put(
  "/security/password",
  asyncHandler(async (req, res) => {
    const payload = validate(
      z.object({
        currentPassword: z.string().min(1, "Kata sandi saat ini wajib diisi."),
        newPassword: z.string().min(8, "Kata sandi baru minimal 8 karakter."),
      }),
      req.body,
    );
    const valid = await bcrypt.compare(
      payload.currentPassword,
      req.user.passwordHash,
    );
    if (!valid) throw new HttpError(401, "Kata sandi saat ini tidak sesuai.");
    req.user.passwordHash = await bcrypt.hash(payload.newPassword, 10);
    saveDb(getDb());
    res.json({ ok: true });
  }),
);

router.put(
  "/security/two-factor",
  asyncHandler(async (req, res) => {
    const { enabled } = validate(
      z.object({ enabled: z.boolean() }),
      req.body,
    );
    req.user.settings = { ...req.user.settings, twoFactor: enabled };
    saveDb(getDb());
    res.json({ settings: req.user.settings });
  }),
);

router.get(
  "/gateway",
  asyncHandler(async (_req, res) => {
    const isConfigured = ipaymu.isConfigured();
    const va = config.ipaymu.va || "";
    const apiKey = config.ipaymu.apiKey || "";

    const maskKey = (key) => {
      if (!key || key.length < 8) return "";
      return `${key.slice(0, 4)}...${key.slice(-4)}`;
    };

    res.json({
      provider: "ipaymu",
      isConfigured,
      isProduction: config.ipaymu.isProduction,
      vaMasked: maskKey(va),
      apiKeyMasked: maskKey(apiKey),
      webhookUrl: `${config.publicUrl}/api/webhooks/ipaymu`,
      supportedMethods: [
        "QRIS (semua aplikasi pembayaran)",
        "BCA Virtual Account",
        "Mandiri Virtual Account",
        "BNI Virtual Account",
        "BRI Virtual Account",
        "Permata Virtual Account",
        "GoPay / OVO / DANA / ShopeePay",
        "Kartu Kredit / Debit (Visa, Mastercard)",
        "Convenience Store (Indomaret, Alfamart)",
      ],
    });
  }),
);

router.post(
  "/gateway/test",
  asyncHandler(async (_req, res) => {
    const result = await ipaymu.testConnection();
    res.json(result);
  }),
);

export default router;
