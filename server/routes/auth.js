import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import {
  clearSessionCookie,
  hasDashboardAccess,
  requireAuth,
  setSessionCookie,
  signSession,
} from "../auth.js";
import { getAccount, getDb, getUserById, saveDb } from "../store.js";
import {
  HttpError,
  LEGACY_DEMO_EMAIL,
  LEGACY_DEMO_ID,
  asyncHandler,
  publicUser,
  validate,
} from "../utils.js";

const router = Router();

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Alamat email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const payload = validate(loginSchema, req.body);
    const db = getDb();
    const user = db.users.find(
      (item) => item.email.toLowerCase() === payload.email,
    );
    if (
      user &&
      (user.id === LEGACY_DEMO_ID ||
        user.email.toLowerCase() === LEGACY_DEMO_EMAIL)
    ) {
      throw new HttpError(401, "Email atau kata sandi tidak sesuai.");
    }
    if (!user || !(await bcrypt.compare(payload.password, user.passwordHash))) {
      throw new HttpError(401, "Email atau kata sandi tidak sesuai.");
    }
    if (!hasDashboardAccess(user)) {
      throw new HttpError(403, "Langganan belum aktif atau sudah berakhir.");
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
