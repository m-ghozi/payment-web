import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  ArrowUpRight,
  FileText,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { PageHeader, Skeleton, StatusBadge } from "../../components/ui";
import {
  TransactionDetailModal,
  TxIcon,
} from "../../components/app/TransactionUI";
import { api } from "../../lib/api";
import {
  categoryLabel,
  firstName,
  formatDate,
  formatIDR,
  greeting,
  signedAmount,
} from "../../lib/format";
import { usePageMeta } from "../../lib/hooks";
import type { CashflowPoint, Overview as OverviewData } from "../../lib/types";

interface TooltipProps {
  active?: boolean;
  payload?: { dataKey?: string | number; value?: number; color?: string }[];
  label?: string;
}

const LABELS: Record<string, string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  net: "Arus kas bersih",
};

function FlowTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((entry) => (
        <span key={String(entry.dataKey)}>
          {LABELS[String(entry.dataKey)] || String(entry.dataKey)}
          <b>{formatIDR(Number(entry.value || 0), { compact: true })}</b>
        </span>
      ))}
    </div>
  );
}

export function Overview() {
  usePageMeta("Ringkasan — Sagara");
  const { data, isLoading } = useQuery({
    queryKey: ["overview"],
    queryFn: api.overview.get,
  });
  const [detailId, setDetailId] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<"flow" | "net">("flow");

  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });

  return (
    <div className="page-overview">
      <PageHeader
        eyebrow={today}
        title={`${greeting()}, ${firstName(data?.user?.name || "kami")}`}
        description="Ini gambaran singkat kondisi keuangan bisnis Anda hari ini."
        actions={
          <>
            <Link className="btn btn--outline" to="/app/invoice">
              <FileText size={16} /> Lihat invoice
            </Link>
            <Link className="btn" to="/app/invoice/baru">
              <FileText size={16} /> Buat invoice
            </Link>
          </>
        }
      />

      {isLoading || !data ? (
        <div className="overview-grid">
          <Skeleton height={280} className="span-2" />
          <Skeleton height={280} />
          <Skeleton height={340} className="span-2" />
          <Skeleton height={340} />
        </div>
      ) : (
        <OverviewContent
          data={data}
          chartMode={chartMode}
          onChartMode={setChartMode}
          onSelectTx={setDetailId}
        />
      )}
      <TransactionDetailModal id={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}

function OverviewContent({
  data,
  chartMode,
  onChartMode,
  onSelectTx,
}: {
  data: OverviewData;
  chartMode: "flow" | "net";
  onChartMode: (mode: "flow" | "net") => void;
  onSelectTx: (id: string) => void;
}) {
  const balancePct = Math.min(
    100,
    Math.round((data.account.balance / Math.max(1, data.account.target)) * 100),
  );

  return (
    <div className="overview-grid">
      <section className="balance-card">
        <div className="balance-card__pattern" aria-hidden="true">
          <svg viewBox="0 0 400 220" preserveAspectRatio="none">
            <path d="M-20 120 C 80 60, 150 180, 250 110 S 380 70, 430 120" />
            <path d="M-20 150 C 80 90, 150 210, 250 140 S 380 100, 430 150" />
            <path d="M-20 180 C 80 120, 150 240, 250 170 S 380 130, 430 180" />
          </svg>
        </div>
        <div className="balance-card__head">
          <span>Total diterima</span>
          <span className="badge badge--dark">Tersinkron dengan iPaymu</span>
        </div>
        <strong className="balance-card__amount">
          {formatIDR(data.account.balance)}
        </strong>
        <div className="balance-card__sub">
          <span><FileText size={14} /> {data.currentMonth.count} transaksi bulan ini</span>
          <span><FileText size={14} /> {data.pending.count} invoice menunggu</span>
        </div>
        {data.account.target > 0 && (
          <div className="balance-card__target">
            <div className="row row--between">
              <span>{data.account.targetLabel}</span>
              <strong>{balancePct}%</strong>
            </div>
            <div className="balance-card__progress">
              <i style={{ width: `${balancePct}%` }} />
            </div>
            <small>Target {formatIDR(data.account.target, { compact: true })}</small>
          </div>
        )}
      </section>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-card__head">
            Pemasukan bulan ini
            <span className="stat-card__icon"><TrendingUp size={16} /></span>
          </div>
          <strong>{formatIDR(data.currentMonth.income, { compact: true })}</strong>
          <span className={data.currentMonth.incomeDelta >= 0 ? "delta delta--up" : "delta delta--down"}>
            {data.currentMonth.incomeDelta >= 0 ? "↑" : "↓"} {Math.abs(data.currentMonth.incomeDelta)}%
            <span className="delta__suffix"> vs bulan lalu</span>
          </span>
        </div>
        <div className="stat-card">
          <div className="stat-card__head">
            Pengeluaran
            <span className="stat-card__icon"><TrendingDown size={16} /></span>
          </div>
          <strong>{formatIDR(data.currentMonth.expense, { compact: true })}</strong>
          <span className={data.currentMonth.expenseDelta >= 0 ? "delta delta--down" : "delta delta--up"}>
            {data.currentMonth.expenseDelta >= 0 ? "↑" : "↓"} {Math.abs(data.currentMonth.expenseDelta)}%
            <span className="delta__suffix"> vs bulan lalu</span>
          </span>
        </div>
        <div className="stat-card">
          <div className="stat-card__head">
            Arus kas bersih
            <span className="stat-card__icon"><TrendingUp size={16} /></span>
          </div>
          <strong className={data.currentMonth.net >= 0 ? "positive" : "negative"}>
            {formatIDR(data.currentMonth.net, { compact: true })}
          </strong>
          <small>{data.currentMonth.label}</small>
        </div>
        <div className="stat-card">
          <div className="stat-card__head">
            Tingkat keberhasilan
            <span className="stat-card__icon"><Sparkles size={16} /></span>
          </div>
          <strong>{data.successRate}%</strong>
          <small>
            {data.pending.count} transaksi menunggu · {formatIDR(data.pending.amount, { compact: true })}
          </small>
        </div>
      </div>

      <section className="panel panel--white cashflow-panel">
        <header className="panel__header">
          <div>
            <div className="panel__title">Pergerakan arus kas</div>
            <div className="panel__subtitle">Enam bulan terakhir</div>
          </div>
          <div className="filter-tabs">
            <button
              type="button"
              className={chartMode === "flow" ? "is-active" : ""}
              onClick={() => onChartMode("flow")}
            >
              Masuk & keluar
            </button>
            <button
              type="button"
              className={chartMode === "net" ? "is-active" : ""}
              onClick={() => onChartMode("net")}
            >
              Bersih
            </button>
          </div>
        </header>
        <div className="panel__body">
          <div className="chart-frame">
            {chartMode === "flow" ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.cashflow} barGap={4} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e6e2d5" strokeDasharray="3 4" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#8a928b" }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#8a928b" }} tickFormatter={(value: number) => formatIDR(value, { compact: true })} />
                  <Tooltip content={<FlowTooltip />} cursor={{ fill: "rgba(11,27,23,0.04)" }} />
                  <Bar dataKey="income" name="Pemasukan" fill="#1f8a70" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="expense" name="Pengeluaran" fill="#c9f26b" radius={[6, 6, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.cashflow} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="overviewNetFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1f8a70" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="#1f8a70" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#e6e2d5" strokeDasharray="3 4" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#8a928b" }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#8a928b" }} tickFormatter={(value: number) => formatIDR(value, { compact: true })} />
                  <Tooltip content={<FlowTooltip />} />
                  <Area dataKey="net" name="Arus kas bersih" type="monotone" stroke="#1f8a70" strokeWidth={3} fill="url(#overviewNetFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      <section className="panel panel--white recent-panel">
        <header className="panel__header">
          <div>
            <div className="panel__title">Transaksi terbaru</div>
            <div className="panel__subtitle">Aktivitas terkini di akun Anda</div>
          </div>
          <Link className="text-link" to="/app/transaksi">
            Lihat semua <ArrowRight size={15} />
          </Link>
        </header>
        <div className="panel__body recent-panel__body">
          {data.recent.map((tx) => (
            <button
              type="button"
              className="recent-row"
              key={tx.id}
              onClick={() => onSelectTx(tx.id)}
            >
              <TxIcon category={tx.category} direction={tx.direction} />
              <span className="recent-row__copy">
                <strong>{tx.title}</strong>
                <small>{tx.counterparty} · {formatDate(tx.createdAt, "short")}</small>
              </span>
              <span className="recent-row__meta">
                <strong className={tx.direction === "in" ? "positive" : ""}>
                  {signedAmount(tx.amount, tx.direction)}
                </strong>
                <StatusBadge status={tx.status} />
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="side-stack">
        {data.insight && (
          <section className="insight-card">
            <span className="insight-card__icon"><Sparkles size={18} /></span>
            <span className="eyebrow eyebrow--light">Wawasan bulan ini</span>
            <h3>
              {categoryLabel(data.insight.category)} menyumbang {data.insight.share}% pengeluaran
            </h3>
            <p>
              {formatIDR(data.insight.amount, { compact: true })} terpakai untuk kategori ini.
              {data.insight.expenseDelta > 0
                ? " Pengeluaran naik dibanding bulan lalu—pertimbangkan untuk meninjau ulang."
                : " Pengeluaran terjaga dibanding bulan lalu."}
            </p>
            <Link to="/app/analitik">Buka analitik <ArrowUpRight size={14} /></Link>
          </section>
        )}
      </div>
    </div>
  );
}

export type { CashflowPoint };
