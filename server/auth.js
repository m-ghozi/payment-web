import jwt from "jsonwebtoken";
import { billingMonths, findPlan, planPrice } from "./plans.js";
import { config } from "./config.js";
import { getDb, getUserById } from "./store.js";
import { HttpError, LEGACY_DEMO_ID } from "./utils.js";

export function signSession(userId) {
  return jwt.sign({ sub: userId }, config.jwtSecret, {
    expiresIn: `${config.sessionDays}d`,
  });
}

export function setSessionCookie(res, token) {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    maxAge: config.sessionDays * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(config.cookieName, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
  });
}

export function hasDashboardAccess(user, now = Date.now()) {
  if (user.role !== "subscriber") return true;

  const payments = getDb().invoices
    .filter((invoice) =>
      invoice.kind === "langganan" &&
      invoice.subscriberId === user.id &&
      invoice.status === "lunas" &&
      Number.isFinite(Date.parse(invoice.paidAt)),
    )
    .sort((left, right) => Date.parse(left.paidAt) - Date.parse(right.paidAt));

  let expiresAt = 0;
  for (const invoice of payments) {
    const paidAt = Date.parse(invoice.paidAt);
    if (paidAt > now) break;
    if (invoice.billingCycle === "once") {
      const plan = findPlan(invoice.planId);
      if (plan && planPrice(plan, "once") > 0) return true;
    }
    const months = billingMonths(invoice.billingCycle);
    if (!months) continue;
    const end = new Date(Math.max(expiresAt, paidAt));
    const day = end.getUTCDate();
    end.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + months);
    const lastDay = new Date(end);
    lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
    end.setUTCDate(Math.min(day, lastDay.getUTCDate()));
    expiresAt = end.getTime();
  }
  return expiresAt > now;
}

export function requireAuth(req, _res, next) {
  const bearer = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : null;
  const token = req.cookies?.[config.cookieName] || bearer;

  if (!token) {
    next(new HttpError(401, "Silakan masuk terlebih dahulu.", "UNAUTHENTICATED"));
    return;
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = getUserById(payload.sub);
    if (!user) {
      next(new HttpError(401, "Sesi tidak valid.", "UNAUTHENTICATED"));
      return;
    }
    if (user.id === LEGACY_DEMO_ID) {
      next(new HttpError(401, "Sesi tidak valid.", "UNAUTHENTICATED"));
      return;
    }
    if (!hasDashboardAccess(user)) {
      next(new HttpError(403, "Langganan belum aktif atau sudah berakhir."));
      return;
    }
    req.user = user;
    req.userId = user.id;
    next();
  } catch {
    next(new HttpError(401, "Sesi berakhir. Silakan masuk kembali.", "UNAUTHENTICATED"));
  }
}
