import jwt from "jsonwebtoken";
import { config } from "./config.js";
import { getUserById } from "./store.js";
import { HttpError } from "./utils.js";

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
    if (config.isProduction && user.id === "usr_demo") {
      next(new HttpError(401, "Sesi demo tidak tersedia.", "UNAUTHENTICATED"));
      return;
    }
    req.user = user;
    req.userId = user.id;
    next();
  } catch {
    next(new HttpError(401, "Sesi berakhir. Silakan masuk kembali.", "UNAUTHENTICATED"));
  }
}
