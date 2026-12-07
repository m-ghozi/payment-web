import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import { getDb, migrateDb } from "./store.js";
import { HttpError, LEGACY_DEMO_EMAIL, LEGACY_DEMO_ID } from "./utils.js";
import authRoutes from "./routes/auth.js";
import overviewRoutes from "./routes/overview.js";
import transactionRoutes from "./routes/transactions.js";
import transferRoutes from "./routes/transfers.js";
import topupRoutes from "./routes/topups.js";
import billRoutes from "./routes/bills.js";
import invoiceRoutes from "./routes/invoices.js";
import publicRoutes from "./routes/public.js";
import analyticsRoutes from "./routes/analytics.js";
import cardRoutes from "./routes/cards.js";
import settingsRoutes from "./routes/settings.js";
import notificationRoutes from "./routes/notifications.js";
import webhookRoutes from "./routes/webhooks.js";
import { reconcilePendingPayments } from "./reconcile.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "..", "dist");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);
app.use(compression());
app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(cookieParser());

if (!config.isProduction) {
  app.use(
    cors({
      origin: [config.clientOrigin, "http://127.0.0.1:5173"],
      credentials: true,
    }),
  );
}

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Terlalu banyak permintaan. Coba lagi nanti." },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Terlalu banyak percobaan masuk. Coba lagi nanti." },
});
const payLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Terlalu banyak percobaan pembayaran." },
});

app.use("/api", globalLimiter);
app.use("/api/auth", authLimiter);
app.use("/api/public/invoices", payLimiter);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "sagara-api",
    environment: config.isProduction ? "production" : "development",
  });
});

app.use("/api/public", publicRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/overview", overviewRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api", transferRoutes);
app.use("/api/topups", topupRoutes);
app.use("/api/bills", billRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/cards", cardRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/notifications", notificationRoutes);

app.use("/api", (_req, _res, next) => {
  next(new HttpError(404, "Endpoint API tidak ditemukan.", "NOT_FOUND"));
});

if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      index: false,
      maxAge: "1h",
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    }),
  );

  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    if (req.path.startsWith("/api")) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error("[sagara] Unhandled error:", err);
  }
  if (err.type === "entity.parse.failed") {
    res.status(400).json({ message: "Format JSON tidak valid." });
    return;
  }
  res.status(status).json({
    message:
      status >= 500
        ? "Terjadi kesalahan pada server. Silakan coba lagi."
        : err.message || "Permintaan tidak dapat diproses.",
    code: err.code,
  });
});

const db = getDb();
migrateDb();

if (config.isProduction) {
  const legacyDemo = db.users.find(
    (user) =>
      user.id === LEGACY_DEMO_ID ||
      user.email?.toLowerCase() === LEGACY_DEMO_EMAIL,
  );
  if (legacyDemo) {
    throw new Error(
      "[sagara] Store masih berisi akun demo lama (usr_demo). Cadangkan lalu hapus server/data/store.json (atau hapus akun demo) sebelum menjalankan production.",
    );
  }
}

app.listen(config.port, () => {
  console.log(
    `[sagara] API berjalan di http://localhost:${config.port} (${config.isProduction ? "production" : "development"})`,
  );
  if (!fs.existsSync(distDir)) {
    console.log(
      "[sagara] dist/ belum ada. Jalankan `npm run dev` untuk Vite atau `npm run build` untuk produksi.",
    );
  }

  // Jaring pengaman bila callback iPaymu hilang: cocokkan invoice/top up yang
  // masih menunggu dengan riwayat transaksi iPaymu secara berkala.
  const reconcileInterval = Number(
    process.env.RECONCILE_INTERVAL_MS ?? 5 * 60 * 1000,
  );
  if (Number.isFinite(reconcileInterval) && reconcileInterval > 0) {
    setTimeout(() => {
      void reconcilePendingPayments();
    }, 15_000).unref?.();
    const timer = setInterval(() => {
      void reconcilePendingPayments();
    }, reconcileInterval);
    timer.unref?.();
  }
});
