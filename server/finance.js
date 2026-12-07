import { monthKey, monthLabel } from "./utils.js";

const asDate = (value) => new Date(value);
const isSuccessful = (tx) => tx.status === "berhasil";
const sum = (items) => items.reduce((total, item) => total + item.amount, 0);

/**
 * Hitung dana bersih merchant dari callback gateway.
 * iPaymu mengirim `paid_off` (dana bersih setelah biaya) dan `fee`.
 * Jika `paid_off` tidak ada/tidak masuk akal, kembalikan nilai bruto.
 */
export function computeSettlement({ amount, paidOff }) {
  const gross = Math.max(0, Math.round(Number(amount) || 0));
  const received = Number(paidOff);
  if (!Number.isFinite(received) || received <= 0 || received > gross) {
    return { gross, net: gross, fee: 0 };
  }
  const net = Math.round(received);
  return { gross, net, fee: Math.max(0, gross - net) };
}

/**
 * Hitung nominal refund yang masih boleh dikembalikan.
 * `requested` berasal dari callback iPaymu; jika tidak ada/ tidak valid,
 * kembalikan sisa penuh. Tidak pernah melebihi dana bersih yang pernah
 * dikreditkan dikurangi refund sebelumnya.
 */
export function computeRefundAmount(credited, refunded, requested) {
  const total = Math.max(0, Math.round(Number(credited) || 0));
  const already = Math.max(0, Math.round(Number(refunded) || 0));
  const remaining = Math.max(0, total - already);
  const wanted = Number(requested);
  if (Number.isFinite(wanted) && wanted > 0) {
    return Math.min(Math.round(wanted), remaining);
  }
  return remaining;
}

function rangeStats(transactions, from, to) {
  const inRange = transactions.filter((tx) => {
    const date = asDate(tx.createdAt);
    return date >= from && date < to;
  });
  const successful = inRange.filter(isSuccessful);
  const income = sum(successful.filter((tx) => tx.direction === "in"));
  const expense = sum(successful.filter((tx) => tx.direction === "out"));
  return { inRange, successful, income, expense, net: income - expense };
}

function percentDelta(current, previous) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

function monthBounds(offset = 0) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 1);
  return { start, end };
}

export function buildOverview(db, userId) {
  const transactions = db.transactions.filter((tx) => tx.userId === userId);
  const account = db.accounts.find((item) => item.userId === userId) || {
    balance: 0,
    pending: 0,
    target: 0,
  };

  const currentMonth = monthBounds(0);
  const previousMonth = monthBounds(-1);
  const current = rangeStats(transactions, currentMonth.start, currentMonth.end);
  const previous = rangeStats(
    transactions,
    previousMonth.start,
    previousMonth.end,
  );

  const cashflow = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const bounds = monthBounds(-offset);
    const stats = rangeStats(transactions, bounds.start, bounds.end);
    cashflow.push({
      label: monthLabel(bounds.start),
      key: monthKey(bounds.start),
      income: stats.income,
      expense: stats.expense,
      net: stats.net,
    });
  }

  const sparkline = [];
  const today = new Date();
  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date(today);
    day.setDate(day.getDate() - offset);
    day.setHours(0, 0, 0, 0);
    const nextDay = new Date(day);
    nextDay.setDate(nextDay.getDate() + 1);
    const stats = rangeStats(transactions, day, nextDay);
    sparkline.push({
      label: `${day.getDate()}`,
      income: stats.income,
      expense: stats.expense,
      net: stats.net,
    });
  }

  const categoryTotals = new Map();
  for (const tx of current.successful.filter((item) => item.direction === "out")) {
    categoryTotals.set(
      tx.category,
      (categoryTotals.get(tx.category) || 0) + tx.amount,
    );
  }
  const categories = [...categoryTotals.entries()]
    .map(([key, amount]) => ({ key, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);
  const topCategory = categories[0];

  const bills = db.bills
    .filter((bill) => bill.userId === userId && bill.status !== "lunas")
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  const pendingTxs = transactions.filter((tx) => tx.status === "menunggu");
  const recent = [...transactions]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 6);

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const last30 = transactions.filter(
    (tx) => new Date(tx.createdAt) >= thirtyDaysAgo,
  );
  const settled = last30.filter((tx) => tx.status !== "menunggu");
  const successRate = settled.length
    ? Math.round(
        (settled.filter(isSuccessful).length / settled.length) * 100,
      )
    : 100;

  return {
    account,
    user: {
      name: db.users.find((user) => user.id === userId)?.name || "Pengguna",
    },
    currentMonth: {
      label: currentMonth.start.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      }),
      income: current.income,
      expense: current.expense,
      net: current.net,
      incomeDelta: percentDelta(current.income, previous.income),
      expenseDelta: percentDelta(current.expense, previous.expense),
      count: current.successful.length,
    },
    pending: {
      count: pendingTxs.length,
      amount: sum(pendingTxs),
    },
    cashflow,
    sparkline,
    recent,
    categories,
    insight: topCategory
      ? {
          category: topCategory.key,
          amount: topCategory.amount,
          share: current.expense
            ? Math.round((topCategory.amount / current.expense) * 100)
            : 0,
          expenseDelta: percentDelta(current.expense, previous.expense),
        }
      : null,
    billsDue: bills.slice(0, 3),
    card: db.cards.find((card) => card.userId === userId) || null,
    notificationsUnread: db.notifications.filter(
      (notification) =>
        notification.userId === userId && !notification.read,
    ).length,
    successRate,
  };
}

function seriesForRange(transactions, range) {
  const now = new Date();
  const days = range === "30d" ? 30 : range === "90d" ? 90 : range === "6m" ? 182 : 365;
  const from = new Date(now);
  from.setDate(from.getDate() - days + 1);
  from.setHours(0, 0, 0, 0);

  const previousFrom = new Date(from);
  previousFrom.setDate(previousFrom.getDate() - days);
  const current = rangeStats(transactions, from, now);
  const previous = rangeStats(transactions, previousFrom, from);

  const series = [];
  if (range === "30d") {
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const day = new Date(now);
      day.setDate(day.getDate() - offset);
      day.setHours(0, 0, 0, 0);
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      const stats = rangeStats(transactions, day, next);
      series.push({
        label: day.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
        }),
        fullLabel: day.toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
        }),
        income: stats.income,
        expense: stats.expense,
        net: stats.net,
      });
    }
  } else if (range === "90d") {
    for (let week = 11; week >= 0; week -= 1) {
      const end = new Date(now);
      end.setDate(end.getDate() - week * 7 + 1);
      end.setHours(0, 0, 0, 0);
      const start = new Date(end);
      start.setDate(start.getDate() - 7);
      const stats = rangeStats(transactions, start, end);
      series.push({
        label: `${start.getDate()} ${start.toLocaleDateString("id-ID", { month: "short" })}`,
        fullLabel: `Minggu ${12 - week}`,
        income: stats.income,
        expense: stats.expense,
        net: stats.net,
      });
    }
  } else {
    const months = range === "6m" ? 6 : 12;
    for (let offset = months - 1; offset >= 0; offset -= 1) {
      const bounds = monthBounds(-offset);
      const stats = rangeStats(transactions, bounds.start, bounds.end);
      series.push({
        label: monthLabel(bounds.start),
        fullLabel: bounds.start.toLocaleDateString("id-ID", {
          month: "long",
          year: "numeric",
        }),
        income: stats.income,
        expense: stats.expense,
        net: stats.net,
      });
    }
  }

  return { from, days, current, previous, series };
}

export function buildAnalytics(db, userId, range = "30d") {
  const all = db.transactions.filter((tx) => tx.userId === userId);
  const { current, previous, series, days } = seriesForRange(all, range);

  const categoryTotals = new Map();
  for (const tx of current.successful.filter((item) => item.direction === "out")) {
    categoryTotals.set(
      tx.category,
      (categoryTotals.get(tx.category) || 0) + tx.amount,
    );
  }
  const categories = [...categoryTotals.entries()]
    .map(([key, amount]) => ({
      key,
      amount,
      share: current.expense ? Math.round((amount / current.expense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const settled = current.inRange.filter((tx) => tx.status !== "menunggu");
  const successRate = settled.length
    ? Math.round((settled.filter(isSuccessful).length / settled.length) * 100)
    : 100;

  const incoming = current.successful.filter((tx) => tx.direction === "in");
  const averageTicket = incoming.length ? Math.round(sum(incoming) / incoming.length) : 0;

  const busiest = [...series].sort((a, b) => b.income - a.income)[0];

  const topTransactions = [...current.successful]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const insights = [];
  if (current.income || current.expense) {
    const delta = percentDelta(current.net, previous.net);
    insights.push({
      tone: delta >= 0 ? "positive" : "warning",
      title:
        delta >= 0
          ? `Arus kas bersih naik ${Math.abs(delta)}%`
          : `Arus kas bersih turun ${Math.abs(delta)}%`,
      body:
        delta >= 0
          ? "Pertahankan ritme penerimaan dan tinjau pengeluaran terbesar Anda."
          : "Tinjau kategori pengeluaran terbesar untuk menjaga margin tetap sehat.",
    });
  }
  if (categories[0]) {
    insights.push({
      tone: "neutral",
      title: `Pengeluaran terbesar: ${categories[0].key}`,
      body: `Kategori ini menyerap ${categories[0].share}% dari total pengeluaran periode ini.`,
    });
  }
  insights.push({
    tone: successRate >= 95 ? "positive" : "warning",
    title: `Tingkat keberhasilan ${successRate}%`,
    body: `${settled.length} transaksi selesai dalam ${days} hari terakhir.`,
  });

  return {
    range,
    totals: {
      income: current.income,
      expense: current.expense,
      net: current.net,
      incomeDelta: percentDelta(current.income, previous.income),
      expenseDelta: percentDelta(current.expense, previous.expense),
      netDelta: percentDelta(current.net, previous.net),
      averageTicket,
      transactionCount: current.successful.length,
      successRate,
    },
    series,
    categories,
    topTransactions,
    busiest: busiest
      ? { label: busiest.fullLabel || busiest.label, income: busiest.income }
      : null,
    insights,
    days,
  };
}
