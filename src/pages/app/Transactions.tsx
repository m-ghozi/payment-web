import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSearch,
  Search,
  Plus,
} from "lucide-react";
import { Modal, PageHeader, Skeleton, Spinner, StatusBadge } from "../../components/ui";
import {
  TransactionDetailModal,
  TxIcon,
} from "../../components/app/TransactionUI";
import { api } from "../../lib/api";
import {
  cashDateToday,
  cashPaymentMethods,
  categoryLabel,
  downloadBlob,
  formatDate,
  formatIDR,
  signedAmount,
} from "../../lib/format";
import { useDebouncedValue, usePageMeta } from "../../lib/hooks";
import { useToast } from "../../contexts/ToastContext";

export function Transactions() {
  usePageMeta("Transaksi — Sagara");
  const toast = useToast();
  const queryClient = useQueryClient();
  const [entryId, setEntryId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 350);
  const [direction, setDirection] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => setPage(1), [debouncedQ, direction, status, category]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["transactions", debouncedQ, direction, status, category, page],
    queryFn: () =>
      api.transactions.list({
        q: debouncedQ,
        direction: direction || undefined,
        status: status || undefined,
        category: category || undefined,
        page,
        limit: 12,
      }),
  });

  const record = useMutation({
    mutationFn: api.transactions.create,
    onSuccess: () => {
      for (const key of ["transactions", "overview", "analytics"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      setEntryId(null);
      toast.success("Transaksi tercatat");
    },
    onError: (error) => toast.error("Transaksi gagal dicatat", error.message),
  });

  const exportMutation = useMutation({
    mutationFn: api.transactions.exportCsv,
    onSuccess: (blob) => {
      downloadBlob(blob, `sagara-transaksi-${new Date().toISOString().slice(0, 10)}.csv`);
      toast.success("Transaksi diekspor", "File CSV siap diunduh.");
    },
    onError: () => toast.error("Gagal mengekspor transaksi"),
  });

  return (
    <div className="page-transactions">
      <PageHeader
        eyebrow="Riwayat & pencatatan"
        title="Transaksi"
        description="Telusuri semua uang yang masuk dan keluar, lalu unduh datanya kapan saja."
        actions={
          <>
          <button className="btn" type="button" onClick={() => setEntryId(crypto.randomUUID())}>
            <Plus size={16} /> Catat transaksi
          </button>
          <button
            className="btn btn--outline"
            type="button"
            onClick={() => exportMutation.mutate()}
            disabled={exportMutation.isPending}
          >
            {exportMutation.isPending ? <Spinner /> : <Download size={16} />}
            Ekspor CSV
          </button>
          </>
        }
      />

      <div className="stat-grid stat-grid--page">
        <div className="stat-card">
          <div className="stat-card__head">
            Total dana masuk
            <span className="stat-card__icon"><ArrowDownLeft size={16} /></span>
          </div>
          <strong className="positive">
            {formatIDR(data?.summary.income || 0, { compact: true })}
          </strong>
          <small>Dari transaksi berhasil pada filter ini</small>
        </div>
        <div className="stat-card">
          <div className="stat-card__head">
            Total dana keluar
            <span className="stat-card__icon"><ArrowUpRight size={16} /></span>
          </div>
          <strong>{formatIDR(data?.summary.expense || 0, { compact: true })}</strong>
          <small>Total pengeluaran pada filter ini</small>
        </div>
        <div className="stat-card">
          <div className="stat-card__head">Arus kas bersih</div>
          <strong className={(data?.summary.net || 0) >= 0 ? "positive" : "negative"}>
            {formatIDR(data?.summary.net || 0, { compact: true })}
          </strong>
          <small>{data?.summary.count || 0} transaksi ditemukan</small>
        </div>
      </div>

      <section className="panel panel--white transaction-panel">
        <header className="panel__header panel__header--stack">
          <div>
            <div className="panel__title">Semua transaksi</div>
            <div className="panel__subtitle">
              {data ? `${data.total} transaksi ditemukan` : "Memuat transaksi…"}
            </div>
          </div>
          <div className="toolbar">
            <div className="input-group toolbar__search">
              <span className="input-group__icon"><Search /></span>
              <input
                className="input"
                placeholder="Cari judul, lawan transaksi, atau referensi…"
                value={q}
                onChange={(event) => setQ(event.target.value)}
              />
            </div>
            <div className="filter-tabs">
              {[
                { value: "", label: "Semua" },
                { value: "in", label: "Masuk" },
                { value: "out", label: "Keluar" },
              ].map((item) => (
                <button
                  type="button"
                  key={item.value}
                  className={direction === item.value ? "is-active" : ""}
                  onClick={() => setDirection(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <select
              className="select"
              value={status}
              aria-label="Filter status"
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">Semua status</option>
              <option value="berhasil">Berhasil</option>
              <option value="menunggu">Menunggu</option>
              <option value="gagal">Gagal</option>
            </select>
            <select
              className="select"
              value={category}
              aria-label="Filter kategori"
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">Semua kategori</option>
              {(data?.categories || []).map((item) => (
                <option value={item} key={item}>
                  {categoryLabel(item)}
                </option>
              ))}
            </select>
          </div>
        </header>

        <div className="panel__body">
          {isLoading ? (
            <div className="stack" style={{ gap: 12 }}>
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} height={48} />
              ))}
            </div>
          ) : data && data.items.length > 0 ? (
            <>
              <div className={`table-wrap ${isFetching ? "is-fetching" : ""}`}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Transaksi</th>
                      <th>Kategori</th>
                      <th>Tanggal</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Nominal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((tx) => (
                      <tr
                        key={tx.id}
                        onClick={() => setDetailId(tx.id)}
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") setDetailId(tx.id);
                        }}
                        className="clickable-row"
                      >
                        <td>
                          <div className="tx-cell">
                            <TxIcon category={tx.category} direction={tx.direction} />
                            <div>
                              <strong>{tx.title}</strong>
                              <span>{tx.counterparty}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="category-pill">{categoryLabel(tx.category)}</span>
                        </td>
                        <td className="muted">{formatDate(tx.createdAt)}</td>
                        <td><StatusBadge status={tx.status} /></td>
                        <td className={`amount-cell ${tx.direction === "in" ? "is-in" : ""}`}>
                          {signedAmount(tx.amount, tx.direction)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination">
                <span>
                  Halaman {data.page} dari {data.pages} · menampilkan {data.items.length} dari{" "}
                  {data.total} transaksi
                </span>
                <div className="pagination__actions">
                  <button
                    type="button"
                    aria-label="Halaman sebelumnya"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Halaman berikutnya"
                    disabled={page >= data.pages}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <span className="empty-state__icon"><FileSearch /></span>
              <h3>Tidak ada transaksi yang cocok</h3>
              <p>Coba ubah kata kunci atau filter untuk melihat transaksi lainnya.</p>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => {
                  setQ("");
                  setDirection("");
                  setStatus("");
                  setCategory("");
                }}
              >
                Hapus filter
              </button>
            </div>
          )}
        </div>
      </section>
      <Modal open={Boolean(entryId)} onClose={() => { if (!record.isPending) setEntryId(null); }} title="Catat transaksi">
        {entryId && (
          <form className="stack" onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            record.mutate({
              entryId,
              direction: fields.get("direction") === "out" ? "out" : "in",
              title: String(fields.get("title")),
              amount: Number(fields.get("amount")),
              date: String(fields.get("date")),
              method: String(fields.get("method")),
            });
          }}>
            <label className="field">
              <span className="field__label">Jenis transaksi</span>
              <select className="input" name="direction">
                <option value="in">Pemasukan</option>
                <option value="out">Pengeluaran</option>
              </select>
            </label>
            <label className="field">
              <span className="field__label">Keterangan</span>
              <input className="input" name="title" minLength={2} maxLength={100} required />
            </label>
            <label className="field">
              <span className="field__label">Nominal (Rp)</span>
              <input className="input" name="amount" type="number" min={1} max={1_000_000_000} step={1} required />
            </label>
            <label className="field">
              <span className="field__label">Tanggal transaksi</span>
              <input className="input" name="date" type="date" defaultValue={cashDateToday()} max={cashDateToday()} required />
            </label>
            <label className="field">
              <span className="field__label">Metode pembayaran</span>
              <select className="input" name="method">
                {cashPaymentMethods.map((method) => <option key={method}>{method}</option>)}
              </select>
            </label>
            <p>Untuk pembayaran invoice, catat dari halaman Invoice agar pemasukan tercatat satu kali.</p>
            <button className="btn" type="submit" disabled={record.isPending}>Simpan transaksi</button>
          </form>
        )}
      </Modal>
      <TransactionDetailModal id={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}
