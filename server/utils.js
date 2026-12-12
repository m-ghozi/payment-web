import { randomUUID } from "node:crypto";

/** Identitas akun demo lama; hanya dipakai untuk memblokir akses, bukan fitur. */
export const LEGACY_DEMO_ID = "usr_demo";
export const LEGACY_DEMO_EMAIL = "demo@sagara.id";

export class HttpError extends Error {
  constructor(status, message, code = undefined) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export function validate(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, issue?.message || "Data tidak valid", "VALIDATION");
  }
  return result.data;
}

export const uid = (prefix) => `${prefix}_${randomUUID().replaceAll("-", "").slice(0, 16)}`;

export const nowIso = () => new Date().toISOString();

export function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function startOfMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatIdr(value, { compact = false } = {}) {
  if (compact) {
    if (Math.abs(value) >= 1_000_000_000) {
      return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(value / 1_000_000_000)} M`;
    }
    if (Math.abs(value) >= 1_000_000) {
      return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(value / 1_000_000)} jt`;
    }
    if (Math.abs(value) >= 1_000) {
      return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(value / 1_000)} rb`;
    }
  }
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export const monthLabel = (date) => MONTHS_SHORT[new Date(date).getMonth()];
export const MONTHS = MONTHS_SHORT;

export const DAYS_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export function generateVa(bank = "BCA") {
  const digits = Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join("");
  const prefix = bank === "Mandiri" ? "8950" : bank === "BNI" ? "8808" : "3901";
  return `${prefix}${digits}`.slice(0, 14);
}

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    company: user.company,
    role: user.role,
    avatarColor: user.avatarColor,
    createdAt: user.createdAt,
    settings: user.settings,
  };
}

export function toCsv(rows) {
  const header = [
    "Tanggal",
    "Judul",
    "Pihak",
    "Kategori",
    "Arah",
    "Metode",
    "Status",
    "Nominal",
    "Referensi",
  ];
  const escape = (value) => {
    const text = String(value ?? "");
    return /[";\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const lines = rows.map((tx) =>
    [
      new Date(tx.createdAt).toLocaleString("id-ID"),
      tx.title,
      tx.counterparty,
      tx.category,
      tx.direction === "in" ? "Masuk" : "Keluar",
      tx.method,
      tx.status,
      tx.amount,
      tx.reference,
    ]
      .map(escape)
      .join(";"),
  );
  return `\uFEFF${header.join(";")}\n${lines.join("\n")}`;
}


export function cashEntryDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, "Tanggal transaksi tidak valid.");
  }
  const date = new Date(`${value}T05:00:00.000Z`);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(new Date());
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value || value > today) {
    throw new HttpError(400, "Tanggal transaksi harus valid dan tidak boleh di masa depan.");
  }
  return date.toISOString();
}
