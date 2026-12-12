import clsx, { type ClassValue } from "clsx";

export const cx = (...values: ClassValue[]) => clsx(values);

const idr = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const idrCompact = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 1,
});

export function formatIDR(value: number, options?: { sign?: boolean; compact?: boolean }) {
  if (options?.compact) {
    const abs = Math.abs(value);
    const prefix = value < 0 ? "−" : options?.sign ? "+" : "";
    if (abs >= 1_000_000_000_000) return `${prefix}Rp ${idrCompact.format(abs / 1_000_000_000_000)} T`;
    if (abs >= 1_000_000_000) return `${prefix}Rp ${idrCompact.format(abs / 1_000_000_000)} M`;
    if (abs >= 1_000_000) return `${prefix}Rp ${idrCompact.format(abs / 1_000_000)} jt`;
    if (abs >= 1_000) return `${prefix}Rp ${idrCompact.format(abs / 1_000)} rb`;
    return `${prefix}Rp ${idrCompact.format(abs)}`;
  }
  const formatted = idr.format(Math.abs(value));
  if (value < 0) return `−${formatted}`;
  if (options?.sign && value > 0) return `+${formatted}`;
  return formatted;
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

export function signedAmount(amount: number, direction: "in" | "out") {
  return formatIDR(direction === "in" ? amount : -amount, { sign: true });
}

export function parseDigits(value: string) {
  return Number(value.replace(/\D/g, "")) || 0;
}

const TZ = "Asia/Jakarta";
export const cashDateToday = () => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date());
export const cashPaymentMethods = ["Transfer bank", "Tunai", "Lainnya"];

export function formatDate(value: string | Date, style: "short" | "medium" | "long" = "medium") {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  if (style === "short") {
    return date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      timeZone: TZ,
    });
  }
  if (style === "long") {
    return date.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: TZ,
    });
  }
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: TZ,
  });
}

export function formatDateTime(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  });
}

export function formatTime(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  });
}

export function relativeTime(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("id", { numeric: "auto" });
  const thresholds: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  for (const [unit, seconds] of thresholds) {
    if (Math.abs(diffSeconds) >= seconds) {
      return formatter.format(Math.round(diffSeconds / seconds), unit);
    }
  }
  return "baru saja";
}

export function greeting(date = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("id-ID", {
      hour: "numeric",
      hour12: false,
      timeZone: TZ,
    }).format(date),
  );
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 19) return "Selamat sore";
  return "Selamat malam";
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

export const CATEGORY_META: Record<string, { label: string; tone: string }> = {
  pendapatan: { label: "Pendapatan", tone: "teal" },
  invoice: { label: "Invoice", tone: "blue" },
  transfer: { label: "Transfer", tone: "violet" },
  topup: { label: "Top up", tone: "lime" },
  operasional: { label: "Operasional", tone: "amber" },
  gaji: { label: "Gaji & tim", tone: "rose" },
  pemasaran: { label: "Pemasaran", tone: "violet" },
  utilitas: { label: "Utilitas", tone: "blue" },
  pajak: { label: "Pajak", tone: "slate" },
  asuransi: { label: "Asuransi", tone: "teal" },
  komunikasi: { label: "Komunikasi", tone: "blue" },
  biaya: { label: "Biaya", tone: "slate" },
  lainnya: { label: "Lainnya", tone: "slate" },
};

export function categoryLabel(key: string) {
  return CATEGORY_META[key]?.label ?? key.replace(/^\w/, (char) => char.toUpperCase());
}

export const STATUS_META: Record<
  string,
  { label: string; variant: "success" | "warning" | "danger" | "neutral" }
> = {
  berhasil: { label: "Berhasil", variant: "success" },
  menunggu: { label: "Menunggu", variant: "warning" },
  gagal: { label: "Gagal", variant: "danger" },
  lunas: { label: "Lunas", variant: "success" },
  "belum dibayar": { label: "Belum dibayar", variant: "warning" },
  terlambat: { label: "Terlambat", variant: "danger" },
  "jatuh tempo": { label: "Jatuh tempo", variant: "danger" },
  dibatalkan: { label: "Dibatalkan", variant: "neutral" },
  refund: { label: "Dana dikembalikan", variant: "warning" },
};

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function maskAccount(value: string) {
  const digits = value.replace(/\s/g, "");
  if (digits.length <= 4) return digits;
  return `•••• ${digits.slice(-4)}`;
}

export function daysUntil(dateString: string) {
  const target = new Date(`${dateString}T23:59:59`);
  const now = new Date();
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function titleCase(value: string) {
  return value.replace(/\b\w/g, (char) => char.toUpperCase());
}
