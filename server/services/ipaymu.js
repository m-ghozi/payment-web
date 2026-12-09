import crypto from "node:crypto";
import { config } from "../config.js";
import { HttpError } from "../utils.js";

/**
 * iPaymu Payment Gateway Integration Service
 * Mendukung Redirect Payment API V2, verifikasi callback, pengecekan status
 * transaksi, serta mode Simulator/Fallback untuk pengujian lokal tanpa kredensial.
 *
 * Dokumentasi: https://docs.ipaymu.com/id/docs
 */

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function timestamp() {
  return new Date().toISOString().replace(/\D/g, "").slice(0, 14);
}

function isPublicHttpUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    return !["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(url.hostname);
  } catch {
    return false;
  }
}

function sortedJson(payload) {
  const sorted = Object.keys(payload)
    .sort((a, b) => a.localeCompare(b))
    .reduce((result, key) => {
      result[key] = payload[key];
      return result;
    }, {});
  // iPaymu mengikuti json_encode PHP yang meng-escape garis miring.
  return JSON.stringify(sorted).replace(/\//g, "\\/");
}

function normalizeCallback(payload) {
  const result = {};
  for (const [key, raw] of Object.entries(payload)) {
    if (key === "signature") continue;
    if (key === "is_escrow") {
      result[key] = raw === true || raw === 1 || raw === "1" || raw === "true";
    } else if (
      ["trx_id", "status_code", "transaction_status_code", "paid_off"].includes(key)
    ) {
      const parsed = Number.parseInt(raw, 10);
      result[key] = Number.isFinite(parsed) ? parsed : 0;
    } else if (key === "additional_info") {
      result[key] = raw === "[]" || (Array.isArray(raw) && raw.length === 0) ? [] : raw;
    } else {
      result[key] = String(raw);
    }
  }
  if (!Object.hasOwn(result, "additional_info")) result.additional_info = [];
  return result;
}

export const ipaymu = {
  isConfigured() {
    return Boolean(config.ipaymu.va && config.ipaymu.apiKey);
  },

  getPublicConfig() {
    return {
      provider: "ipaymu",
      configured: this.isConfigured(),
      isProduction: config.ipaymu.isProduction,
    };
  },

  /**
   * Signature request API V2:
   * HMAC-SHA256(`${method}:${va}:${sha256(body)}:${apiKey}`, apiKey)
   */
  sign(method, bodyString) {
    const stringToSign = `${method.toUpperCase()}:${config.ipaymu.va}:${sha256(bodyString)}:${config.ipaymu.apiKey}`;
    return crypto
      .createHmac("sha256", config.ipaymu.apiKey)
      .update(stringToSign)
      .digest("hex");
  },

  async request(pathname, method = "POST", payload = {}) {
    const body = method.toUpperCase() === "GET" ? "{}" : JSON.stringify(payload);
    let res;
    try {
      res = await fetch(`${config.ipaymu.baseUrl}${pathname}`, {
        method: method.toUpperCase(),
        // Jangan biarkan request menggantung tanpa batas; iPaymu yang lambat
        // tidak boleh menahan request checkout/webhook.
        signal: AbortSignal.timeout(30_000),
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          va: config.ipaymu.va,
          signature: this.sign(method, body),
          timestamp: timestamp(),
        },
        body: method.toUpperCase() === "GET" ? undefined : body,
      });
    } catch (error) {
      if (error?.name === "TimeoutError" || error?.name === "AbortError") {
        throw new HttpError(
          504,
          "iPaymu tidak merespons tepat waktu. Silakan coba lagi.",
          "IPAYMU_TIMEOUT",
        );
      }
      throw new HttpError(
        502,
        "Tidak dapat terhubung ke iPaymu. Periksa koneksi server.",
        "IPAYMU_NETWORK",
      );
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || (data.Status && Number(data.Status) >= 400)) {
      const message =
        data.Message || data.message || `iPaymu API Error (${res.status})`;
      throw new HttpError(
        res.status === 401 ? 401 : 502,
        `Gagal menghubungi iPaymu: ${message}`,
        "IPAYMU_ERROR",
      );
    }
    return data;
  },

  /**
   * Membuat sesi pembayaran Redirect (hosted checkout iPaymu).
   */
  async createPayment({
    referenceId,
    amount,
    customer,
    description,
    returnUrl,
    notifyUrl,
    cancelUrl,
    paymentMethod,
    expiredHours = 24,
  }) {
    if (!this.isConfigured()) {
      if (config.isProduction) {
        throw new HttpError(
          503,
          "Payment gateway iPaymu belum dikonfigurasi. Hubungi administrator.",
          "IPAYMU_NOT_CONFIGURED",
        );
      }
      return {
        referenceId,
        sessionId: null,
        url: null,
        isSimulated: true,
        warning:
          "Kredensial iPaymu belum diisi. Pembayaran berjalan dalam mode simulasi lokal.",
      };
    }

    const amountValue = String(Math.round(amount));
    for (const [label, url] of [
      ["returnUrl", returnUrl],
      ["notifyUrl", notifyUrl],
      ["cancelUrl", cancelUrl],
    ]) {
      if (!isPublicHttpUrl(url)) {
        throw new HttpError(
          400,
          `iPaymu membutuhkan ${label} berupa URL publik (http/https), bukan localhost. Jalankan tunnel (mis. Cloudflare Tunnel/ngrok) dan set PUBLIC_URL di .env.`,
          "IPAYMU_PUBLIC_URL_REQUIRED",
        );
      }
    }
    const payload = {
      product: [description || `Pembayaran Sagara #${referenceId}`],
      qty: ["1"],
      price: [amountValue],
      description: [description || `Pembayaran Sagara #${referenceId}`],
      returnUrl,
      notifyUrl,
      cancelUrl,
      referenceId,
      expired: expiredHours,
      feeDirection: config.ipaymu.feeDirection,
    };

    if (customer?.name) payload.buyerName = customer.name;
    if (customer?.email) payload.buyerEmail = customer.email;
    if (customer?.phone) payload.buyerPhone = customer.phone;
    if (paymentMethod) payload.paymentMethod = paymentMethod;

    try {
      const data = await this.request("/payment", "POST", payload);
      const sessionId = data?.Data?.SessionID || null;
      const url = data?.Data?.Url || (sessionId ? `${config.ipaymu.checkoutBaseUrl}/${sessionId}` : null);
      if (!url) {
        throw new HttpError(502, "iPaymu tidak mengembalikan URL pembayaran.", "IPAYMU_ERROR");
      }
      return { referenceId, sessionId, url, isSimulated: false };
    } catch (error) {
      if (error.status === 401 && !config.isProduction) {
        console.warn(
          `[sagara-ipaymu] Kredensial ditolak (401). Menggunakan mode simulasi lokal.`,
        );
        return {
          referenceId,
          sessionId: null,
          url: null,
          isSimulated: true,
          warning:
            "Kredensial iPaymu ditolak (401 Unauthorized). Menggunakan mode simulasi lokal.",
        };
      }
      throw error;
    }
  },

  /**
   * Validasi signature callback.
   * iPaymu mengirim header X-Signature (atau field signature) berisi
   * HMAC-SHA256 dari payload terurut dengan Nomor VA sebagai secret.
   */
  verifyCallbackSignature({ payload, signature }) {
    // Fail closed: tanpa kredensial, kita tidak punya secret untuk memverifikasi
    // dan tidak boleh menerima callback apa pun. Endpoint simulator punya jalur
    // terpisah yang hanya aktif di luar production.
    if (!this.isConfigured()) return false;
    if (!signature) return false;

    const candidates = [];
    const normalized = normalizeCallback(payload);
    candidates.push(sortedJson(normalized));

    const raw = { ...payload };
    delete raw.signature;
    if (!Object.hasOwn(raw, "additional_info")) raw.additional_info = [];
    candidates.push(sortedJson(raw));

    const received = String(signature).toLowerCase();
    return candidates.some((body) => {
      const expected = crypto
        .createHmac("sha256", config.ipaymu.va)
        .update(body)
        .digest("hex");
      try {
        const a = Buffer.from(expected, "hex");
        const b = Buffer.from(received, "hex");
        return a.length === b.length && crypto.timingSafeEqual(a, b);
      } catch {
        return false;
      }
    });
  },

  /**
   * Cek status transaksi berdasarkan Transaction ID iPaymu.
   */
  async checkTransaction(transactionId) {
    if (!this.isConfigured() || !transactionId) {
      return { normalizedStatus: "PENDING", isSimulated: !this.isConfigured() };
    }
    const data = await this.request("/transaction", "POST", {
      transactionId: String(transactionId),
    });
    const detail = data.Data || {};
    return {
      transactionId: detail.TransactionId,
      referenceId: detail.ReferenceId,
      amount: Number(detail.Amount),
      statusCode: detail.Status,
      statusDesc: detail.StatusDesc,
      paymentType: detail.TypeDesc,
      normalizedStatus: this.mapStatus(detail.Status, detail.StatusDesc),
      paidAt: detail.SuccessDate || null,
      paidOff: detail.PaidOff ?? detail.paid_off ?? null,
      raw: detail,
    };
  },

  /**
   * Ambil riwayat transaksi (POST /history). Dipakai job rekonsiliasi untuk
   * mencocokkan pembayaran yang callback-nya tidak sampai ke server.
   */
  async history(filters = {}) {
    if (!this.isConfigured()) return [];
    const data = await this.request("/history", "POST", filters);
    return Array.isArray(data?.Data?.Results) ? data.Data.Results : [];
  },

  async testConnection() {
    if (!this.isConfigured()) {
      return {
        ok: false,
        status: "UNCONFIGURED",
        message: "IPAYMU_VA dan IPAYMU_API_KEY belum diisi di file .env.",
      };
    }

    try {
      const data = await this.request("/payment-channels", "GET");
      return {
        ok: true,
        status: "CONNECTED",
        environment: config.ipaymu.isProduction ? "Production" : "Sandbox",
        message: "Koneksi ke iPaymu berhasil! Kredensial aktif dan valid.",
        channels: Array.isArray(data.Data) ? data.Data.length : 0,
      };
    } catch (error) {
      return {
        ok: false,
        status: error.status === 401 ? "UNAUTHORIZED" : "ERROR",
        statusCode: error.status,
        message:
          error.status === 401
            ? "Kredensial iPaymu ditolak (401 Unauthorized). Pastikan IPAYMU_VA & IPAYMU_API_KEY berasal dari environment yang sama dengan IPAYMU_IS_PRODUCTION (kredensial Sandbox dan Production berbeda), lalu pastikan domain/IP server sudah terdaftar di dashboard iPaymu."
            : error.message,
      };
    }
  },

  mapStatus(statusCode, statusText) {
    const code = Number(statusCode);
    if (code === 1 || code === 6 || code === 7) return "PAID";
    if (code === 0) return "PENDING";
    if (code === -2) return "EXPIRED";
    if (code === 2) return "CANCELLED";
    if (code === 4 || code === 5) return "FAILED";

    const text = String(statusText || "").toLowerCase();
    if (["berhasil", "success", "paid", "settlement"].includes(text)) return "PAID";
    if (["expired", "kedaluwarsa"].includes(text)) return "EXPIRED";
    if (["batal", "cancelled", "canceled"].includes(text)) return "CANCELLED";
    if (["gagal", "failed", "deny", "error"].includes(text)) return "FAILED";
    return "PENDING";
  },

  formatPaymentType(via, channel) {
    const method = String(via || "").toLowerCase();
    const bank = String(channel || "").toUpperCase();
    if (method === "qris") return "QRIS (iPaymu)";
    if (method === "va") return bank ? `Virtual Account ${bank} (iPaymu)` : "Virtual Account (iPaymu)";
    if (method === "ewallet") return bank ? `E-Wallet ${bank} (iPaymu)` : "E-Wallet (iPaymu)";
    if (method === "cc") return "Kartu Kredit/Debit (iPaymu)";
    if (method === "cstore") return "Retail Outlet (iPaymu)";
    return bank ? `iPaymu (${bank})` : "iPaymu";
  },
};
