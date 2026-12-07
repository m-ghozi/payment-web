import { ipaymu } from "./services/ipaymu.js";
import { getDb } from "./store.js";
import { applyPaymentSuccess } from "./routes/webhooks.js";
import { nowIso } from "./utils.js";

/**
 * Job rekonsiliasi ringan: bila callback iPaymu hilang/tertunda, cocokkan
 * invoice/top up yang masih menunggu dengan riwayat transaksi iPaymu.
 * Hanya transaksi berstatus sukses (1), sukses belum settlement (6), atau
 * escrow (7) yang diproses.
 */
const PAID_STATUSES = new Set([1, 6, 7]);
const PAGE_SIZE = 20;
const MAX_PAGES = 5;
let running = false;

function toIsoTimestamp(value) {
  if (!value) return nowIso();
  const text = String(value);
  const match = text.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})$/);
  if (match) {
    const parsed = new Date(`${match[1]}T${match[2]}+07:00`);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? nowIso() : parsed.toISOString();
}

function paidOffFrom(entry) {
  const amount = Number(entry.Amount);
  const fee = Number(entry.Fee);
  if (!Number.isFinite(amount)) return undefined;
  if (!Number.isFinite(fee) || fee < 0 || fee > amount) return amount;
  return amount - fee;
}

function referencesFor(target) {
  return [
    ...new Set(
      [target.paymentReference, ...(target.paymentReferences || [])]
        .filter(Boolean)
        .map(String),
    ),
  ];
}

async function fetchRecentPaid() {
  const results = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const items = await ipaymu.history({
      page,
      limit: PAGE_SIZE,
      orderBy: "id",
      order: "DESC",
    });
    results.push(...items);
    if (items.length < PAGE_SIZE) break;
  }
  return results.filter((item) => PAID_STATUSES.has(Number(item.Status)));
}

export async function reconcilePendingPayments() {
  if (running || !ipaymu.isConfigured()) return { skipped: true, matched: 0 };
  running = true;
  try {
    const db = getDb();
    const targets = [
      ...(db.invoices || [])
        .filter(
          (invoice) =>
            ["menunggu", "jatuh tempo"].includes(invoice.status) &&
            referencesFor(invoice).length > 0,
        )
        .map((target) => ({ type: "invoice", target })),
      ...(db.topups || [])
        .filter(
          (topup) =>
            topup.status === "menunggu" &&
            referencesFor(topup).length > 0,
        )
        .map((target) => ({ type: "topup", target })),
    ];
    if (!targets.length) return { matched: 0 };

    const paid = await fetchRecentPaid();
    const byReference = new Map();
    for (const entry of paid) {
      const reference =
        entry.ReferenceId || entry.ReferenceID || entry.referenceId;
      if (reference) byReference.set(String(reference), entry);
    }

    let matched = 0;
    for (const { target } of targets) {
      const reference = referencesFor(target).find((ref) =>
        byReference.has(ref),
      );
      if (!reference) continue;
      // Bisa saja webhook sudah memproses target ini saat kita menunggu
      // respons riwayat iPaymu; jangan proses ulang.
      if (target.status !== "menunggu" && target.status !== "jatuh tempo") {
        continue;
      }
      const entry = byReference.get(reference);
      const result = applyPaymentSuccess({
        referenceId: reference,
        amount: target.amount,
        paymentType: entry.TypeDesc || "iPaymu",
        transactionTime: toIsoTimestamp(entry.CreatedDate),
        transactionId: entry.TransactionId,
        paidOff: paidOffFrom(entry),
        isEscrow: Number(entry.Status) === 7,
      });
      if (result.handled) matched += 1;
    }

    if (matched > 0) {
      console.log(
        `[sagara] Rekonsiliasi: ${matched} pembayaran dicocokkan dari riwayat iPaymu.`,
      );
    }
    return { matched };
  } catch (error) {
    console.error("[sagara] Rekonsiliasi pembayaran gagal:", error.message);
    return { error: error.message, matched: 0 };
  } finally {
    running = false;
  }
}
