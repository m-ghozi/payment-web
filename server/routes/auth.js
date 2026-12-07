import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { config } from "../config.js";
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signSession,
} from "../auth.js";
import { getAccount, getDb, getUserById, saveDb } from "../store.js";
import {
  HttpError,
  asyncHandler,
  isDemoUser,
  nowIso,
  publicUser,
  uid,
  validate,
} from "../utils.js";

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80),
  email: z.string().trim().toLowerCase().email("Alamat email tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(128),
  company: z.string().trim().max(100).optional().default(""),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Alamat email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

const AVATAR_COLORS = [
  "#c9f26b",
  "#f4b860",
  "#9ad6c2",
  "#b9c7f7",
  "#e6a4a4",
  "#c9b7ec",
];

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const payload = validate(registerSchema, req.body);
    if (
      config.isProduction &&
      payload.email === config.demoEmail.toLowerCase()
    ) {
      throw new HttpError(409, "Email tidak dapat digunakan.");
    }
    const db = getDb();
    const exists = db.users.some(
      (user) => user.email.toLowerCase() === payload.email,
    );
    if (exists) {
      throw new HttpError(409, "Email sudah terdaftar. Silakan masuk.");
    }

    const user = {
      id: uid("usr"),
      name: payload.name,
      email: payload.email,
      phone: "",
      company: payload.company,
      role: "owner",
      avatarColor: AVATAR_COLORS[db.users.length % AVATAR_COLORS.length],
      passwordHash: await bcrypt.hash(payload.password, 10),
      pinHash: null,
      createdAt: nowIso(),
      settings: {
        emailReceipts: true,
        transferAlerts: true,
        weeklySummary: true,
        productUpdates: false,
        twoFactor: false,
        language: "id",
        timezone: "Asia/Jakarta",
      },
    };
    db.users.push(user);
    db.accounts.push({
      userId: user.id,
      balance: 0,
      pending: 0,
      target: 0,
      targetLabel: "Target kas pertama",
    });
    db.notifications.unshift({
      id: uid("ntf"),
      userId: user.id,
      title: `Selamat datang, ${user.name.split(" ")[0]}!`,
      body: "Akun Anda siap. Top up saldo atau buat invoice pertama untuk mulai menerima pembayaran.",
      type: "success",
      read: false,
      href: "/app/topup",
      createdAt: nowIso(),
    });
    saveDb(db);

    const token = signSession(user.id);
    setSessionCookie(res, token);
    res.status(201).json({
      user: publicUser(user),
      account: getAccount(user.id),
    });
  }),
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const payload = validate(loginSchema, req.body);
    const db = getDb();
    const user = db.users.find(
      (item) => item.email.toLowerCase() === payload.email,
    );
    if (
      config.isProduction &&
      (user?.id === "usr_demo" || user?.email === config.demoEmail.toLowerCase())
    ) {
      throw new HttpError(401, "Email atau kata sandi tidak sesuai.");
    }
    if (!user || !(await bcrypt.compare(payload.password, user.passwordHash))) {
      throw new HttpError(401, "Email atau kata sandi tidak sesuai.");
    }
    const token = signSession(user.id);
    setSessionCookie(res, token);
    res.json({ user: publicUser(user), account: getAccount(user.id) });
  }),
);

router.post(
  "/demo",
  asyncHandler(async (_req, res) => {
    if (config.isProduction) {
      throw new HttpError(404, "Endpoint tidak ditemukan.", "NOT_FOUND");
    }
    const user = getDb().users.find(
      (item) => item.email.toLowerCase() === config.demoEmail,
    );
    if (!user) {
      throw new HttpError(503, "Akun demo tidak tersedia.");
    }
    const token = signSession(user.id);
    setSessionCookie(res, token);
    res.json({ user: publicUser(user), account: getAccount(user.id) });
  }),
);

router.post(
  "/logout",
  asyncHandler(async (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  }),
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({
      user: publicUser(req.user),
      account: getAccount(req.user.id),
      demo: isDemoUser(req.user),
    });
  }),
);

router.get(
  "/demo-credentials",
  asyncHandler(async (_req, res) => {
    if (config.isProduction) {
      throw new HttpError(404, "Endpoint tidak ditemukan.", "NOT_FOUND");
    }
    res.json({
      email: config.demoEmail,
      password: config.demoPassword,
      pin: config.demoPin,
    });
  }),
);

router.patch(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(80).optional(),
      phone: z.string().trim().max(24).optional(),
      company: z.string().trim().max(100).optional(),
    });
    const payload = validate(schema, req.body);
    const db = getDb();
    const user = getUserById(req.userId);
    Object.assign(user, payload);
    saveDb(db);
    res.json({ user: publicUser(user) });
  }),
);

export default router;
