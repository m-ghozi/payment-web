import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Info,
  LockKeyhole,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Avatar, Field, Input, Modal, PageHeader, Spinner } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { formatIDR, maskAccount, parseDigits } from "../../lib/format";
import { usePageMeta } from "../../lib/hooks";
import type { Contact, Transaction } from "../../lib/types";

const BANKS = ["BCA", "Mandiri", "BNI", "BRI", "Sagara", "CIMB Niaga", "Permata", "Lainnya"];

interface FormState {
  contactId: string;
  name: string;
  bank: string;
  accountNumber: string;
  amount: string;
  note: string;
}

const EMPTY: FormState = {
  contactId: "",
  name: "",
  bank: "",
  accountNumber: "",
  amount: "",
  note: "",
};

export function Transfer() {
  usePageMeta("Transfer — Sagara");
  const { account, patchAccount } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [pin, setPin] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{
    transaction: Transaction;
    contact: Contact;
    balance: number;
  } | null>(null);

  const { data: contacts } = useQuery({
    queryKey: ["contacts"],
    queryFn: api.contacts.list,
  });

  const transfer = useMutation({
    mutationFn: api.transfers.create,
    onSuccess: (result) => {
      patchAccount({ balance: result.balance });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setReceipt(result);
      setConfirmOpen(false);
      setForm(EMPTY);
      setPin("");
      toast.success("Transfer berhasil", `${formatIDR(result.transaction.amount)} terkirim ke ${result.contact.name}.`);
    },
    onError: (caught) => {
      setError((caught as Error).message);
    },
  });

  function update(key: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  }

  function selectContact(contact: Contact) {
    setForm((current) => ({
      ...current,
      contactId: contact.id,
      name: contact.name,
      bank: contact.bank,
      accountNumber: contact.accountNumber,
    }));
    setError("");
  }

  function handleContinue(event: FormEvent) {
    event.preventDefault();
    const amount = parseDigits(form.amount);
    if (!form.name.trim() || !form.bank || !form.accountNumber.trim()) {
      setError("Lengkapi data penerima terlebih dahulu.");
      return;
    }
    if (amount < 10_000) {
      setError("Nominal minimal Rp 10.000.");
      return;
    }
    if (amount > (account?.balance || 0)) {
      setError("Saldo tidak cukup untuk melakukan transfer ini.");
      return;
    }
    setError("");
    setConfirmOpen(true);
  }

  const amount = parseDigits(form.amount);

  return (
    <div className="page-transfer">
      <PageHeader
        eyebrow="Pembayaran"
        title="Kirim dana"
        description="Transfer ke rekening bisnis atau rekening pribadi dengan aman menggunakan PIN."
      />

      <div className="transfer-layout">
        <form className="panel panel--white transfer-form" onSubmit={handleContinue}>
          <header className="panel__header">
            <div>
              <div className="panel__title">Detail transfer</div>
              <div className="panel__subtitle">Periksa kembali rekening tujuan sebelum mengirim</div>
            </div>
            <span className="transfer-form__badge"><Send size={15} /> Baru</span>
          </header>
          <div className="panel__body stack" style={{ gap: 20 }}>
            <div>
              <div className="section-label">
                <h2>Penerima tersimpan</h2>
                <span className="muted" style={{ fontSize: 11 }}>{contacts?.length || 0} kontak</span>
              </div>
              <div className="contact-grid">
                {(contacts || []).map((contact) => (
                  <button
                    type="button"
                    key={contact.id}
                    className={`contact-chip ${form.contactId === contact.id ? "is-active" : ""}`}
                    onClick={() => selectContact(contact)}
                  >
                    <Avatar name={contact.name} color={contact.avatarColor} size="sm" />
                    <span>
                      <strong>{contact.name}</strong>
                      <small>{contact.bank} · {maskAccount(contact.accountNumber)}</small>
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  className="contact-chip contact-chip--new"
                  onClick={() => {
                    setForm(EMPTY);
                    setError("");
                  }}
                >
                  <span className="contact-chip__add">+</span>
                  <span><strong>Penerima baru</strong><small>Isi rekening manual</small></span>
                </button>
              </div>
            </div>

            <div className="form-grid">
              <Field label="Nama penerima" htmlFor="recipient">
                <Input
                  id="recipient"
                  placeholder="Nama sesuai rekening"
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                />
              </Field>
              <Field label="Bank tujuan" htmlFor="bank">
                <select
                  id="bank"
                  className="select"
                  value={form.bank}
                  onChange={(event) => update("bank", event.target.value)}
                >
                  <option value="">Pilih bank</option>
                  {BANKS.map((bank) => <option key={bank}>{bank}</option>)}
                </select>
              </Field>
              <Field label="Nomor rekening" htmlFor="accountNumber">
                <Input
                  id="accountNumber"
                  inputMode="numeric"
                  placeholder="Contoh: 8830 1129 441"
                  value={form.accountNumber}
                  onChange={(event) => update("accountNumber", event.target.value)}
                />
              </Field>
              <Field label="Catatan" optional htmlFor="note">
                <Input
                  id="note"
                  placeholder="Contoh: Pembayaran bahan baku"
                  value={form.note}
                  onChange={(event) => update("note", event.target.value)}
                />
              </Field>
            </div>

            <Field label="Nominal transfer" htmlFor="amount">
              <div className="amount-input">
                <span>Rp</span>
                <input
                  id="amount"
                  inputMode="numeric"
                  placeholder="0"
                  value={form.amount ? new Intl.NumberFormat("id-ID").format(amount) : ""}
                  onChange={(event) => update("amount", event.target.value)}
                />
              </div>
            </Field>

            {error && <div className="form-error">{error}</div>}

            <button className="btn btn--block btn--lg" type="submit" disabled={transfer.isPending}>
              Lanjutkan <ArrowRight size={17} />
            </button>
          </div>
        </form>

        <aside className="transfer-aside">
          <div className="balance-mini">
            <span>Saldo tersedia</span>
            <strong>{formatIDR(account?.balance || 0)}</strong>
            <small>
              <ShieldCheck size={14} /> Transaksi dilindungi PIN 6 digit
            </small>
          </div>

          <div className="panel panel--white">
            <header className="panel__header">
              <div className="panel__title">Info transfer</div>
            </header>
            <div className="panel__body info-list">
              <div><Info size={16} /><span>Transfer ke sesama bankSagara bersifat instan.</span></div>
              <div><CreditCard size={16} /><span>Biaya admin Rp 0 untuk semua transfer.</span></div>
              <div><Users size={16} /><span>Penerima baru otomatis disimpan ke daftar kontak.</span></div>
            </div>
          </div>

          <div className="aside-note">
            <LockKeyhole size={18} />
            <p>
              Kami tidak pernah meminta PIN melalui email atau telepon. PIN hanya
              dimasukkan di halaman konfirmasi.
            </p>
            <Link to="/app/pengaturan">Atur PIN keamanan <ArrowRight size={13} /></Link>
          </div>
        </aside>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setError("");
        }}
        title="Konfirmasi transfer"
        description="Pastikan detail di bawah sudah benar sebelum melanjutkan."
        footer={
          <>
            <button className="btn btn--outline" type="button" onClick={() => setConfirmOpen(false)}>
              Batal
            </button>
            <button
              className="btn"
              type="button"
              disabled={transfer.isPending || pin.length !== 6}
              onClick={() => transfer.mutate({
                contactId: form.contactId || undefined,
                name: form.name,
                bank: form.bank,
                accountNumber: form.accountNumber,
                amount,
                note: form.note,
                pin,
              })}
            >
              {transfer.isPending ? <Spinner /> : <Send size={16} />}
              {transfer.isPending ? "Mengirim…" : "Kirim sekarang"}
            </button>
          </>
        }
      >
        <div className="confirm-summary">
          <span>Nominal transfer</span>
          <strong>{formatIDR(amount)}</strong>
          <dl className="detail-list">
            <div><dt>Penerima</dt><dd>{form.name}</dd></div>
            <div><dt>Bank</dt><dd>{form.bank}</dd></div>
            <div><dt>Nomor rekening</dt><dd>{form.accountNumber}</dd></div>
            {form.note && <div><dt>Catatan</dt><dd>{form.note}</dd></div>}
          </dl>
          <Field
            label="PIN keamanan"
            htmlFor="pin"
          >
            <Input
              id="pin"
              className="input--pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="••••••"
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
            />
          </Field>
          {error && <div className="form-error">{error}</div>}
        </div>
      </Modal>

      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Transfer berhasil"
        description="Dana sudah dikirim ke rekening tujuan."
      >
        {receipt && (
          <div className="receipt">
            <span className="receipt__icon"><CheckCircle2 size={30} /></span>
            <strong>{formatIDR(receipt.transaction.amount)}</strong>
            <p>Terkirim ke {receipt.contact.name} · {receipt.contact.bank}</p>
            <dl className="detail-list">
              <div><dt>Nomor referensi</dt><dd>{receipt.transaction.reference}</dd></div>
              <div><dt>Waktu</dt><dd>{new Date(receipt.transaction.createdAt).toLocaleString("id-ID")}</dd></div>
              <div><dt>Sisa saldo</dt><dd>{formatIDR(receipt.balance)}</dd></div>
            </dl>
            <button className="btn btn--block" type="button" onClick={() => setReceipt(null)}>
              Selesai
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
