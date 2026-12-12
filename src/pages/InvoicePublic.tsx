import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Landmark,
  LockKeyhole,
  QrCode,
  ReceiptText,
  Share2,
  ShieldCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { Field, Input, Skeleton, Spinner, StatusBadge } from "../components/ui";
import { api, ApiError } from "../lib/api";
import { startIpaymuCheckout } from "../lib/ipaymu";
import { useToast } from "../contexts/ToastContext";
import { copyText, formatDate, formatIDR } from "../lib/format";
import {
  buildReceiptPdf,
  downloadReceiptPdf,
  receiptFileName,
} from "../lib/receipt";
import { usePageMeta } from "../lib/hooks";
import type { InvoiceStatus } from "../lib/types";

const METHODS: {
  value: "qris" | "va" | "ewallet";
  label: string;
  note: string;
  icon: LucideIcon;
  badge?: string;
}[] = [
  {
    value: "qris",
    label: "QRIS",
    note: "Scan dari aplikasi pembayaran apa saja",
    icon: QrCode,
    badge: "Instan",
  },
  {
    value: "va",
    label: "Virtual Account",
    note: "BCA, Mandiri, BNI, BRI, Permata",
    icon: Landmark,
  },
  {
    value: "ewallet",
    label: "E-Wallet",
    note: "GoPay, OVO, DANA, ShopeePay",
    icon: Wallet,
  },
];

interface PaidResult {
  code: string;
  status: string;
  paidAt: string;
  paymentMethod: string;
  amount: number;
  clientName: string;
  description: string;
}

export function InvoicePublic() {
  const { code = "" } = useParams();
  usePageMeta(`Invoice ${code} — Sagara`);
  const toast = useToast();
  const [payerName, setPayerName] = useState("");
  const [payerEmail, setPayerEmail] = useState("");
  const [method, setMethod] = useState<(typeof METHODS)[number]["value"]>("qris");
  const [awaitingPayment, setAwaitingPayment] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState<"download" | "share" | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["public-invoice", code],
    queryFn: () => api.public.invoice(code),
  });

  const invoice = data?.invoice;

  /**
   * Rekonsiliasi status pembayaran, lalu ambil ulang data invoice.
   * Dipakai sebagai jaring pengaman bila callback belum/tidak sampai ke server.
   */
  const syncPaymentStatus = async () => {
    try {
      await api.public.invoicePaymentStatus(code);
    } catch {
      // Abaikan: tetap coba refetch data lokal di bawah.
    }
    await refetch();
  };

  // Saat pembayaran sedang diproses, cek status berkala sampai lunas.
  useEffect(() => {
    if (!awaitingPayment || invoice?.status === "lunas") return;
    const timer = window.setInterval(() => {
      void syncPaymentStatus();
    }, 5000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awaitingPayment, invoice?.status, code]);

  // Hentikan polling begitu invoice sudah lunas.
  useEffect(() => {
    if (invoice?.status === "lunas") setAwaitingPayment(false);
  }, [invoice?.status]);

  // Saat kembali dari halaman checkout iPaymu, mulai pantau status.
  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("status");
    if (status === "finish") {
      setAwaitingPayment(true);
      void syncPaymentStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const payGateway = useMutation({
    mutationFn: () =>
      api.public.invoiceCheckout(code, {
        method,
        payerName: payerName.trim() || invoice?.clientName,
        payerEmail: payerEmail.trim() || undefined,
      }),
    onSuccess: async (result) => {
      if (result.warning) {
        toast.info("Mode Simulasi", result.warning);
      } else {
        toast.info("Mengalihkan ke iPaymu", "Selesaikan pembayaran di halaman iPaymu.");
      }
      await startIpaymuCheckout(result, {
        onSuccess: async () => {
          toast.success("Pembayaran berhasil!", "Memperbarui status invoice...");
          setAwaitingPayment(true);
          await syncPaymentStatus();
        },
        onPending: async () => {
          toast.info("Pembayaran menunggu verifikasi", "Status akan diperbarui otomatis.");
          setAwaitingPayment(true);
          await syncPaymentStatus();
        },
        onError: () => {
          setAwaitingPayment(false);
          toast.error("Pembayaran dibatalkan atau gagal", "Silakan coba lagi.");
        },
        onClose: async () => {
          await syncPaymentStatus();
        },
      });
    },
    onError: (caught) => toast.error("Gagal memulai iPaymu", (caught as Error).message),
  });

  const success = invoice?.status === "lunas" ? {
    code: invoice.code,
    status: "lunas",
    paidAt: invoice.paidAt || "",
    paymentMethod: invoice.paymentMethod || "—",
    amount: invoice.amount,
    clientName: invoice.clientName,
    description: invoice.description,
  } : null;

  const buildReceipt = (result: PaidResult) => ({
    code: result.code,
    amount: result.amount,
    paidAt: result.paidAt,
    paymentMethod: result.paymentMethod,
    payerName: result.clientName,
    description: result.description,
    merchantName: data?.merchant.name,
    merchantOwner: data?.merchant.ownerName,
    verifyUrl: `${window.location.origin}/i/${code}`,
  });

  async function handleDownloadReceipt() {
    if (!success || receiptBusy) return;
    setReceiptBusy("download");
    try {
      await downloadReceiptPdf(buildReceipt(success));
      toast.success("Bukti bayar diunduh", `${receiptFileName(success.code)} tersimpan.`);
    } catch (caught) {
      toast.error("Gagal membuat bukti bayar", (caught as Error).message);
    } finally {
      setReceiptBusy(null);
    }
  }

  async function handleShareReceipt() {
    if (!success || receiptBusy) return;
    const receipt = buildReceipt(success);
    const title = `Bukti pembayaran ${success.code}`;
    const text = `Pembayaran ${success.code} sebesar ${formatIDR(success.amount)} telah LUNAS.`;
    setReceiptBusy("share");
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        let file: File | null = null;
        try {
          const blob = await buildReceiptPdf(receipt);
          file = new File([blob], receiptFileName(success.code), { type: "application/pdf" });
        } catch {
          file = null;
        }
        if (file && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title, text, files: [file] });
        } else {
          await navigator.share({ title, text, url: receipt.verifyUrl });
        }
        return;
      }
      const copied = await copyText(`${text}\n${receipt.verifyUrl}`);
      if (copied) {
        toast.info("Tautan bukti bayar disalin", "Tempel di WhatsApp atau email untuk dibagikan.");
      } else {
        toast.error("Gagal menyalin tautan", receipt.verifyUrl);
      }
    } catch (caught) {
      if ((caught as DOMException)?.name === "AbortError") return;
      toast.error("Gagal membagikan bukti bayar", (caught as Error).message);
    } finally {
      setReceiptBusy(null);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (payerName.trim().length < 2) {
      toast.error("Nama pembayar wajib diisi", "Minimal 2 karakter.");
      return;
    }
    payGateway.mutate();
  }

  return (
    <main className="invoice-public" id="main-content">
      <header className="invoice-public__header">
        <div className="container invoice-public__header-inner">
          <Logo />
          <span className="row" style={{ gap: 7, color: "var(--muted)", fontSize: 11 }}>
            <ShieldCheck size={15} /> Halaman pembayaran aman
          </span>
        </div>
      </header>

      <div className="container invoice-public__body">
        {isLoading ? (
          <div className="invoice-public__card stack" style={{ gap: 16 }}>
            <Skeleton height={40} />
            <Skeleton height={80} />
            <Skeleton height={240} />
          </div>
        ) : error || !invoice ? (
          <div className="invoice-public__card invoice-public__error">
            <span className="invoice-public__error-icon"><ReceiptText size={30} /></span>
            <h1>Invoice tidak ditemukan</h1>
            <p>{(error as ApiError | undefined)?.message || "Tautan ini tidak valid atau sudah tidak berlaku."}</p>
          </div>
        ) : success ? (
          <section className="invoice-public__card invoice-success">
            <span className="invoice-success__icon"><CheckCircle2 size={38} /></span>
            <span className="badge badge--success">LUNAS</span>
            <h1>Pembayaran berhasil</h1>
            <p>Terima kasih. Pembayaran Anda sudah tercatat dan invoice telah lunas.</p>
            <div className="invoice-success__amount">{formatIDR(success.amount)}</div>
            <dl className="detail-list">
              <div><dt>Nomor invoice</dt><dd>{success.code}</dd></div>
              <div><dt>Dibayar oleh</dt><dd>{success.clientName}</dd></div>
              <div><dt>Metode</dt><dd>{success.paymentMethod}</dd></div>
              {success.paidAt && <div><dt>Waktu bayar</dt><dd>{formatDate(success.paidAt)}</dd></div>}
              <div><dt>Keterangan</dt><dd>{success.description}</dd></div>
            </dl>
            <div className="invoice-success__actions">
              {data?.hasSubscriberAccount && (
                <Link className="btn btn--lg" to="/masuk">Masuk ke akun Sagara</Link>
              )}
              <button
                type="button"
                className="btn btn--lg"
                onClick={handleDownloadReceipt}
                disabled={receiptBusy !== null}
              >
                {receiptBusy === "download" ? <Spinner /> : <Download size={17} />}
                Unduh bukti bayar
              </button>
              <button
                type="button"
                className="btn btn--outline btn--lg"
                onClick={handleShareReceipt}
                disabled={receiptBusy !== null}
              >
                {receiptBusy === "share" ? <Spinner /> : <Share2 size={17} />}
                Bagikan
              </button>
            </div>
            <p className="invoice-success__hint">
              PDF resmi berisi rincian transaksi dan tautan verifikasi keaslian.
            </p>
            <div className="invoice-success__foot">
              <LockKeyhole size={14} /> Pembayaran diproses melalui Sagara
            </div>
          </section>
        ) : invoice.status === "refund" ? (
          <section className="invoice-public__card invoice-public__error">
            <span className="invoice-public__error-icon"><ReceiptText size={30} /></span>
            <h1>Dana telah dikembalikan</h1>
            <p>
              Pembayaran invoice ini sudah direfund. Hubungi merchant bila Anda
              membutuhkan informasi lebih lanjut.
            </p>
          </section>
        ) : (
          <div className="invoice-public__layout">
            <section className="invoice-public__card">
              <div className="invoice-summary__head">
                <div>
                  <span className="eyebrow">Invoice</span>
                  <h1>{invoice.code}</h1>
                </div>
                <StatusBadge status={invoice.status as InvoiceStatus} />
              </div>
              <div className="invoice-summary__merchant">
                <span className="invoice-summary__avatar">
                  {data?.merchant.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <strong>{data?.merchant.name}</strong>
                  <span>{data?.merchant.ownerName}</span>
                </div>
              </div>
              <dl className="detail-list invoice-summary__details">
                <div><dt>Untuk</dt><dd>{invoice.clientName}</dd></div>
                <div><dt>Keterangan</dt><dd>{invoice.description}</dd></div>
                <div><dt>Diterbitkan</dt><dd>{formatDate(invoice.createdAt)}</dd></div>
                <div><dt>Jatuh tempo</dt><dd>{formatDate(invoice.dueDate, "long")}</dd></div>
              </dl>
              <div className="invoice-summary__total">
                <span>Total tagihan</span>
                <strong>{formatIDR(invoice.amount)}</strong>
              </div>
            </section>

            {data?.canPayWithIpaymu ? (
              <section className="invoice-public__card invoice-checkout">
                <div className="invoice-checkout__head">
                  <span className="eyebrow">Pembayaran</span>
                  <h2>Selesaikan tagihan ini</h2>
                  <p>Pilih metode pembayaran dan isi data Anda untuk melanjutkan.</p>
                </div>
                <form className="stack" style={{ gap: 18 }} onSubmit={handleSubmit}>
                  <div>
                    <div className="section-label"><h3>Metode pembayaran</h3></div>
                    <div className="payment-method-grid">
                      {METHODS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            type="button"
                            className={`payment-method ${method === item.value ? "is-active" : ""}`}
                            key={item.value}
                            onClick={() => setMethod(item.value)}
                          >
                            <span className="payment-method__icon"><Icon size={18} /></span>
                            <span style={{ flex: 1 }}>
                              <span className="row" style={{ gap: 8, alignItems: "center" }}>
                                <strong>{item.label}</strong>
                                {item.badge && <span className="badge badge--success" style={{ fontSize: 10, padding: "2px 6px" }}>{item.badge}</span>}
                              </span>
                              <small>{item.note}</small>
                            </span>
                            <span className="payment-method__radio" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <Field label="Nama pembayar" htmlFor="payerName">
                    <Input
                      id="payerName"
                      placeholder="Nama Anda"
                      value={payerName}
                      onChange={(event) => setPayerName(event.target.value)}
                    />
                  </Field>
                  <Field label="Email" optional htmlFor="payerEmail">
                    <Input
                      id="payerEmail"
                      type="email"
                      placeholder="email@anda.com"
                      value={payerEmail}
                      onChange={(event) => setPayerEmail(event.target.value)}
                    />
                  </Field>
                  <button
                    className="btn btn--lg btn--block"
                    type="submit"
                    disabled={payGateway.isPending}
                  >
                    {payGateway.isPending ? <Spinner /> : <LockKeyhole size={17} />}
                    {payGateway.isPending
                      ? "Menghubungkan iPaymu…"
                      : `Bayar ${formatIDR(invoice.amount)}`}
                    {!payGateway.isPending && <ArrowRight size={17} />}
                  </button>
                  <p className="invoice-checkout__note">
                    Transaksi diproses secara aman melalui iPaymu (QRIS, Virtual Account, dan E-Wallet).
                  </p>
                </form>
              </section>
            ) : (
              <section className="invoice-public__card invoice-checkout">
                <h2>Informasi pembayaran</h2>
                <p>Hubungi penerbit invoice untuk mendapatkan instruksi pembayaran.</p>
              </section>
            )}
          </div>
        )}
      </div>

      <footer className="invoice-public__footer">
        <span>Dibuat dengan Sagara</span>
        <nav className="invoice-public__legal" aria-label="Kebijakan Sagara">
          <Link to="/syarat-ketentuan">Syarat &amp; Ketentuan</Link>
          <Link to="/kebijakan-refund">Kebijakan Refund</Link>
          <Link to="/kebijakan-privasi">Kebijakan Privasi</Link>
        </nav>
        <span><ShieldCheck size={14} /> Transaksi terlindungi</span>
      </footer>
    </main>
  );
}
