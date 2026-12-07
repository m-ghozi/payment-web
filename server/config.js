import process from "node:process";

try {
  // Node 20.12+ / 21.7+. Safe to ignore when .env does not exist.
  process.loadEnvFile?.();
} catch {
  // no .env file — defaults below are used
}

const isProduction = process.env.NODE_ENV === "production";

export const config = {
  isProduction,
  port: Number(process.env.PORT || 4000),
  jwtSecret:
    process.env.JWT_SECRET ||
    "sagara-dev-secret-change-me-before-deploying-8f3a9c2e",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  // Origin publik yang dipakai iPaymu untuk return/cancel/callback URL.
  // iPaymu menolak URL localhost, jadi isi dengan URL tunnel saat pengembangan.
  publicUrl: (
    process.env.PUBLIC_URL ||
    process.env.CLIENT_ORIGIN ||
    "http://localhost:5173"
  ).replace(/\/$/, ""),
  cookieName: "sagara_session",
  sessionDays: 7,
  demoEmail: "demo@sagara.id",
  demoPassword: "sagara123",
  demoPin: "123456",
  ipaymu: {
    va: (process.env.IPAYMU_VA || "").trim(),
    apiKey: (process.env.IPAYMU_API_KEY || "").trim(),
    isProduction: process.env.IPAYMU_IS_PRODUCTION === "true",
    // Siapa yang menanggung biaya layanan iPaymu: "BUYER" (default iPaymu)
    // atau "MERCHANT" (pembeli membayar tepat sebesar tagihan).
    feeDirection:
      (process.env.IPAYMU_FEE_DIRECTION || "BUYER").toUpperCase() === "MERCHANT"
        ? "MERCHANT"
        : "BUYER",
    baseUrl:
      process.env.IPAYMU_IS_PRODUCTION === "true"
        ? "https://my.ipaymu.com/api/v2"
        : "https://sandbox.ipaymu.com/api/v2",
    checkoutBaseUrl:
      process.env.IPAYMU_IS_PRODUCTION === "true"
        ? "https://my.ipaymu.com/payment"
        : "https://sandbox.ipaymu.com/payment",
  },
};

if (
  isProduction &&
  config.jwtSecret ===
    "sagara-dev-secret-change-me-before-deploying-8f3a9c2e"
) {
  console.warn(
    "[sagara] PERINGATAN: JWT_SECRET default dipakai di production. Set JWT_SECRET di environment.",
  );
}
