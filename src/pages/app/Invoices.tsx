import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BellRing,
  CheckCircle2,
  Copy,
  ExternalLink,
  FilePlus2,
  FileText,
  Search,
  XCircle,
} from "lucide-react";
import {
  EmptyState,
  Modal,
  PageHeader,
  Skeleton,
  Spinner,
  StatusBadge,
} from "../../components/ui";
import { api } from "../../lib/api";
import { useToast } from "../../contexts/ToastContext";
import { cashDateToday, cashPaymentMethods, copyText, daysUntil, formatDate, formatIDR } from "../../lib/format";
import { usePageMeta } from "../../lib/hooks";
import type { Invoice } from "../../lib/types";

const TABS = [
  { value: "semua", label: "Semua" },
  { value: "menunggu", label: "Menunggu" },
  { value: "jatuh tempo", label: "Jatuh tempo" },
  { value: "lunas", label: "Lunas" },
];

export function Invoices() {
  usePageMeta("Invoice — Sagara");
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("semua");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Invoice | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["invoices"],
    queryFn: api.invoices.list,
  });

  const recordPayment = useMutation({
    mutationFn: ({ id, date, method }: { id: string; date: string; method: string }) =>
      api.invoices.recordPayment(id, { date, method }),
    onSuccess: (invoice) => {
      for (const key of ["invoices", "transactions", "overview", "analytics", "public-invoice"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      setSelected((current) => current?.id === invoice.id ? invoice : current);
      toast.success("Pelunasan tercatat", "Pemasukan sudah ditambahkan ke laporan.");
    },
    onError: (error) => toast.error("Pelunasan gagal dicatat", error.message),
  });

  const remind = useMutation({
    mutationFn: (id: string) => api.invoices.remind(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setSelected(null);
      toast.success("Pengingat dikirim", "Pengingat invoice sudah disiapkan.");
    },
    onError: (error) => toast.error("Gagal", (error as Error).message),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => api.invoices.cancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      setSelected(null);
      toast.info("Invoice dibatalkan", "Status invoice berubah menjadi dibatalkan.");
    },
    onError: (error) => toast.error("Gagal", (error as Error).message),
  });

  const invoices = data?.items || [];
  const visible = invoices.filter((invoice) => {
    const matchesTab = tab === "semua" || invoice.status === tab;
    const term = q.trim().toLowerCase();
    const matchesQuery =
      !term ||
      `${invoice.code} ${invoice.clientName} ${invoice.description}`.toLowerCase().includes(term);
    return matchesTab && matchesQuery;
  });

  async function share(invoice: Invoice) {
    const url = `${window.location.origin}/i/${invoice.publicToken || invoice.code}`;
    const ok = await copyText(url);
    toast[ok ? "success" : "error"](ok ? "Tautan tersalin" : "Gagal menyalin", ok ? url : "Coba lagi.");
  }

  return (
    <div className="page-invoices">
      <PageHeader
        eyebrow="Pembayaran"
        title="Invoice"
        description="Buat, kirim, dan pantau pembayaran klien dalam satu tempat."
        actions={
          <Link className="btn" to="/app/invoice/baru">
            <FilePlus2 size={16} /> Invoice baru
          </Link>
        }
      />

      <div className="stat-grid stat-grid--page">
        <div className="stat-card">
          <div className="stat-card__head">Menunggu dibayar <span className="stat-card__icon"><FileText size={16} /></span></div>
          <strong>{formatIDR(data?.summary.outstanding || 0, { compact: true })}</strong>
          <small>{data?.summary.unpaidCount || 0} invoice belum lunas</small>
        </div>
        <div className="stat-card">
          <div className="stat-card__head">Sudah dibayar <span className="stat-card__icon"><CheckCircle2 size={16} /></span></div>
          <strong className="positive">{formatIDR(data?.summary.paid || 0, { compact: true })}</strong>
          <small>Total penerimaan invoice</small>
        </div>
        <div className="stat-card">
          <div className="stat-card__head">Total invoice</div>
          <strong>{data?.summary.total || 0}</strong>
          <small>Semua status</small>
        </div>
      </div>

      <section className="panel panel--white">
        <header className="panel__header panel__header--stack">
          <div>
            <div className="panel__title">Daftar invoice</div>
            <div className="panel__subtitle">Bagikan tautan pembayaran langsung ke klien</div>
          </div>
          <div className="toolbar">
            <div className="input-group toolbar__search">
              <span className="input-group__icon"><Search /></span>
              <input
                className="input"
                placeholder="Cari kode atau klien…"
                value={q}
                onChange={(event) => setQ(event.target.value)}
              />
            </div>
            <div className="filter-tabs">
              {TABS.map((item) => (
                <button
                  type="button"
                  key={item.value}
                  className={tab === item.value ? "is-active" : ""}
                  onClick={() => setTab(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className="panel__body">
          {isLoading ? (
            <div className="stack" style={{ gap: 10 }}>
              {[0, 1, 2].map((item) => <Skeleton height={64} key={item} />)}
            </div>
          ) : visible.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada invoice"
              description="Buat invoice pertama Anda dan bagikan tautan pembayarannya ke klien."
              action={<Link className="btn btn--sm" to="/app/invoice/baru">Buat invoice</Link>}
            />
          ) : (
            <div className="invoice-list">
              {visible.map((invoice) => {
                const days = daysUntil(invoice.dueDate);
                return (
                  <article className="invoice-row" key={invoice.id}>
                    <span className="invoice-row__icon"><FileText size={19} /></span>
                    <div className="invoice-row__main">
                      <div className="row" style={{ gap: 8 }}>
                        <strong>{invoice.code}</strong>
                        <StatusBadge status={invoice.status} />
                      </div>
                      <span>{invoice.clientName} · {invoice.description}</span>
                    </div>
                    <div className="invoice-row__due">
                      <span>Jatuh tempo</span>
                      <strong>{formatDate(invoice.dueDate)}</strong>
                      {invoice.status !== "lunas" && invoice.status !== "dibatalkan" && invoice.status !== "refund" && (
                        <small className={days < 0 ? "negative" : ""}>
                          {days < 0 ? `Terlambat ${Math.abs(days)} hari` : `${days} hari lagi`}
                        </small>
                      )}
                    </div>
                    <strong className="invoice-row__amount">{formatIDR(invoice.amount)}</strong>
                    <div className="invoice-row__actions">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Salin tautan invoice"
                        aria-label="Salin tautan invoice"
                        onClick={() => share(invoice)}
                      >
                        <Copy size={16} />
                      </button>
                      <a
                        className="icon-btn"
                        href={`/i/${invoice.publicToken || invoice.code}`}
                        target="_blank"
                        rel="noreferrer"
                        title="Lihat halaman pembayaran"
                        aria-label="Lihat halaman pembayaran"
                      >
                        <ExternalLink size={16} />
                      </a>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setSelected(invoice)}
                        aria-label="Opsi invoice"
                      >
                        <span style={{ fontSize: 18, lineHeight: 1 }}>⋯</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Kelola invoice"
        description={selected ? `${selected.code} · ${selected.clientName}` : undefined}
      >
        {selected && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="confirm-summary">
              <span>Nominal invoice</span>
              <strong>{formatIDR(selected.amount)}</strong>
            </div>
            {selected.kind !== "langganan" && ["menunggu", "jatuh tempo"].includes(selected.status) && (
              <form
                key={selected.id}
                className="stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  recordPayment.mutate({
                    id: selected.id,
                    date: String(fields.get("date")),
                    method: String(fields.get("method")),
                  });
                }}
              >
                <p>Catat setelah pembayaran penuh diterima dari klien.</p>
                <label className="field">
                  <span className="field__label">Tanggal pembayaran</span>
                  <input className="input" type="date" name="date" defaultValue={cashDateToday()} max={cashDateToday()} required />
                </label>
                <label className="field">
                  <span className="field__label">Metode pembayaran</span>
                  <select className="input" name="method">
                    {cashPaymentMethods.map((method) => <option key={method}>{method}</option>)}
                  </select>
                </label>
                <button type="submit" className="btn" disabled={recordPayment.isPending}>
                  {recordPayment.isPending ? <Spinner /> : <CheckCircle2 size={16} />}
                  Catat pelunasan
                </button>
              </form>
            )}
            <div className="invoice-actions">
              <button type="button" onClick={() => share(selected)}>
                <Copy size={18} />
                <span><strong>Salin tautan invoice</strong><small>Kirim ke email klien</small></span>
              </button>
              <a href={`/i/${selected.publicToken || selected.code}`} target="_blank" rel="noreferrer">
                <ExternalLink size={18} />
                <span><strong>Lihat halaman klien</strong><small>Pratinjau tagihan</small></span>
              </a>
              {selected.status !== "lunas" && selected.status !== "dibatalkan" && selected.status !== "refund" && (
                <button
                  type="button"
                  onClick={() => remind.mutate(selected.id)}
                  disabled={remind.isPending}
                >
                  {remind.isPending ? <Spinner /> : <BellRing size={18} />}
                  <span><strong>Kirim pengingat</strong><small>{selected.lastReminderAt ? "Pengingat sudah pernah dikirim" : "Ingatkan klien tentang jatuh tempo"}</small></span>
                </button>
              )}
              {selected.status !== "lunas" && selected.status !== "dibatalkan" && selected.status !== "refund" && (
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => cancel.mutate(selected.id)}
                  disabled={cancel.isPending || recordPayment.isPending}
                >
                  <XCircle size={18} />
                  <span><strong>Batalkan invoice</strong><small>Tidak dapat dibatalkan setelah dibayar</small></span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
