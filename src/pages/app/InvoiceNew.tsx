import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, Copy, FileText, Sparkles } from "lucide-react";
import { Field, Input, Modal, PageHeader, Spinner } from "../../components/ui";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { copyText, formatDate, formatIDR, parseDigits } from "../../lib/format";
import { usePageMeta } from "../../lib/hooks";
import type { Invoice } from "../../lib/types";

function defaultDueDate() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return date.toISOString().slice(0, 10);
}

export function InvoiceNew() {
  usePageMeta("Invoice baru — Sagara");
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    clientName: "",
    clientEmail: "",
    description: "",
    amount: "",
    dueDate: defaultDueDate(),
  });
  const [error, setError] = useState("");
  const [created, setCreated] = useState<Invoice | null>(null);

  const create = useMutation({
    mutationFn: api.invoices.create,
    onSuccess: (invoice) => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      setCreated(invoice);
      toast.success("Invoice dibuat", `${invoice.code} siap dibagikan.`);
    },
    onError: (caught) => setError((caught as ApiError).message),
  });

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    create.mutate({
      clientName: form.clientName,
      clientEmail: form.clientEmail,
      description: form.description,
      amount: parseDigits(form.amount),
      dueDate: form.dueDate,
    });
  }

  async function share() {
    if (!created) return;
    const ok = await copyText(`${window.location.origin}/i/${created.publicToken || created.code}`);
    toast[ok ? "success" : "error"](ok ? "Tautan tersalin" : "Gagal menyalin");
  }

  return (
    <div className="page-invoice-new">
      <PageHeader
        eyebrow="Invoice / Baru"
        title="Buat invoice"
        description="Isi detail tagihan dan lihat pratinjau yang akan diterima klien Anda."
        actions={
          <Link className="btn btn--outline" to="/app/invoice">
            <ArrowLeft size={16} /> Kembali
          </Link>
        }
      />

      <div className="invoice-new-layout">
        <form className="panel panel--white" onSubmit={handleSubmit}>
          <header className="panel__header">
            <div>
              <div className="panel__title">Detail invoice</div>
              <div className="panel__subtitle">Informasi ini tampil di halaman pembayaran klien</div>
            </div>
          </header>
          <div className="panel__body stack" style={{ gap: 20 }}>
            <div className="form-grid">
              <Field label="Nama klien" htmlFor="clientName">
                <Input
                  id="clientName"
                  placeholder="Contoh: Nusa Retail Group"
                  value={form.clientName}
                  onChange={(event) => update("clientName", event.target.value)}
                  required
                />
              </Field>
              <Field label="Email klien" optional htmlFor="clientEmail">
                <Input
                  id="clientEmail"
                  type="email"
                  placeholder="finance@perusahaan.id"
                  value={form.clientEmail}
                  onChange={(event) => update("clientEmail", event.target.value)}
                />
              </Field>
            </div>
            <Field label="Deskripsi" htmlFor="description">
              <textarea
                id="description"
                className="textarea"
                placeholder="Jelaskan layanan atau produk yang ditagihkan…"
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
                required
              />
            </Field>
            <div className="form-grid">
              <Field label="Nominal" htmlFor="invoiceAmount">
                <Input
                  id="invoiceAmount"
                  inputMode="numeric"
                  placeholder="Rp 0"
                  value={form.amount ? new Intl.NumberFormat("id-ID").format(parseDigits(form.amount)) : ""}
                  onChange={(event) => update("amount", event.target.value)}
                  required
                />
              </Field>
              <Field label="Jatuh tempo" htmlFor="dueDate">
                <Input
                  id="dueDate"
                  type="date"
                  value={form.dueDate}
                  onChange={(event) => update("dueDate", event.target.value)}
                  required
                />
              </Field>
            </div>
            {error && <div className="form-error">{error}</div>}
            <div className="form-actions">
              <Link className="btn btn--outline" to="/app/invoice">Batal</Link>
              <button className="btn" type="submit" disabled={create.isPending}>
                {create.isPending ? <Spinner /> : <FileText size={16} />}
                {create.isPending ? "Membuat…" : "Buat invoice"}
                {!create.isPending && <ArrowRight size={16} />}
              </button>
            </div>
          </div>
        </form>

        <aside className="invoice-preview-wrap">
          <div className="section-label">
            <h2>Pratinjau klien</h2>
            <span className="muted" style={{ fontSize: 11 }}><Sparkles size={13} /> Diperbarui otomatis</span>
          </div>
          <div className="invoice-preview">
            <div className="invoice-preview__head">
              <div>
                <span className="invoice-preview__brand">sagara</span>
                <small>Pencatatan invoice</small>
              </div>
              <span className="badge badge--warning">Menunggu</span>
            </div>
            <div className="invoice-preview__title">
              <span>Invoice</span>
              <strong>INV-{new Date().getFullYear()}-0143</strong>
            </div>
            <dl className="detail-list">
              <div><dt>Ditujukan</dt><dd>{form.clientName || "Nama klien"}</dd></div>
              <div><dt>Email</dt><dd>{form.clientEmail || "—"}</dd></div>
              <div><dt>Jatuh tempo</dt><dd>{form.dueDate ? formatDate(form.dueDate, "long") : "—"}</dd></div>
              <div><dt>Deskripsi</dt><dd>{form.description || "Deskripsi invoice"}</dd></div>
            </dl>
            <div className="invoice-preview__total">
              <span>Total tagihan</span>
              <strong>{formatIDR(parseDigits(form.amount))}</strong>
            </div>
            <div className="invoice-preview__methods">
              <span>QRIS</span><span>Virtual Account</span><span>E-wallet</span>
            </div>
            <p className="invoice-preview__note">
              Diterbitkan oleh {user?.company || "Sagara Merchant"}
            </p>
          </div>
        </aside>
      </div>

      <Modal
        open={Boolean(created)}
        onClose={() => navigate("/app/invoice")}
        title="Invoice siap dibagikan"
        description={created ? `${created.code} untuk ${created.clientName}` : undefined}
      >
        {created && (
          <div className="receipt">
            <span className="receipt__icon"><CheckCircle2 size={30} /></span>
            <strong>{formatIDR(created.amount)}</strong>
            <p>Jatuh tempo {formatDate(created.dueDate, "long")}</p>
            <div className="va-box va-box--large">
              <span>Tautan pembayaran publik</span>
              <code>{window.location.origin}/i/{created.code}</code>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn--outline" onClick={share}>
                <Copy size={16} /> Salin tautan
              </button>
              <a className="btn" href={`/i/${created.publicToken || created.code}`} target="_blank" rel="noreferrer">
                Lihat halaman
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
