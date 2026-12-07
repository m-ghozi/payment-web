import { useState, type FormEvent, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Banknote, CheckCircle2, Clock3, Copy, Landmark, Plus, QrCode, ShieldCheck, Timer } from "lucide-react";
import { CopyButton, EmptyState, Modal, PageHeader, Skeleton, Spinner, StatusBadge } from "../../components/ui";
import { api } from "../../lib/api";
import { startIpaymuCheckout } from "../../lib/ipaymu";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { useCountdown, usePageMeta } from "../../lib/hooks";
import { formatIDR, formatDateTime, parseDigits, copyText } from "../../lib/format";
import type { Topup } from "../../lib/types";
import Lenis from "lenis";
import { gsap } from "gsap";

const METHODS = [
  {
    value: "qris",
    label: "QRIS",
    note: "Scan dari aplikasi apa saja — Pembayaran tercepat",
    icon: QrCode,
    accent: "#10B981",
  },
  {
    value: "va_bca",
    label: "BCA Virtual Account",
    note: "Verifikasi otomatis — Masuk dalam 5 menit",
    icon: Landmark,
    accent: "#FF7849",
  },
  {
    value: "va_mandiri",
    label: "Mandiri Virtual Account",
    note: "Verifikasi otomatis — Masuk dalam 5 menit",
    icon: Landmark,
    accent: "#3B82F6",
  },
  {
    value: "va_bni",
    label: "BNI Virtual Account",
    note: "Verifikasi otomatis — Masuk dalam 5 menit",
    icon: Landmark,
    accent: "#8B5CF6",
  },
  {
    value: "va_bri",
    label: "BRI Virtual Account",
    note: "Verifikasi otomatis — Masuk dalam 5 menit",
    icon: Landmark,
    accent: "#EC4899",
  },
  {
    value: "va_permata",
    label: "Permata Virtual Account",
    note: "Verifikasi otomatis — Masuk dalam 5 menit",
    icon: Landmark,
    accent: "#A855F7",
  },
];

const PRESETS = [100_000, 500_000, 1_000_000, 5_000_000];

export function TopUp() {
  usePageMeta("Top up saldo — Sagara");
  const { account, patchAccount } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("1000000");
  const [selectedMethod, setSelectedMethod] = useState<{ value: string; data: typeof METHODS[0] } | null>(null);
  const [error, setError] = useState("");
  const [activeTopup, setActiveTopup] = useState<Topup | null>(null);
  const [instructionOpen, setInstructionOpen] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);

  // Initialize Lenis for smooth scroll on mount
  useEffect(() => {
    lenisRef.current = new Lenis();
    function raf(time: number) {
      lenisRef.current?.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    return () => {
      lenisRef.current?.destroy();
    };
  }, []);

  const { data: topups, isLoading } = useQuery({
    queryKey: ["topups"],
    queryFn: api.topups.list,
  });

  const { data: appConfig } = useQuery({
    queryKey: ["app-config"],
    queryFn: api.public.appConfig,
    staleTime: 5 * 60 * 1000,
  });
  const simulatorEnabled = appConfig?.simulatorEnabled ?? false;

  const pending = topups?.find((item) => item.status === "menunggu") || null;
  const countdown = useCountdown(pending?.expiresAt);

  const create = useMutation({
    mutationFn: api.topups.create,
    onSuccess: ({ topup }) => {
      setActiveTopup(topup);
      setInstructionOpen(true);
      setError("");
      toast.info("Instruksi top up dibuat", "Selesaikan pembayaran dalam 24 jam.");
      // Buka checkout iPaymu segera setelah top up dibuat
      payGateway.mutate(topup.id);
    },
    onError: (caught) => setError((caught as Error).message),
  });

  const payGateway = useMutation({
    mutationFn: (id: string) => api.topups.checkout(id),
    onSuccess: async (result) => {
      if (result.warning) {
        toast.info("Mode Simulasi", result.warning);
      }
      await startIpaymuCheckout(result, {
        onSuccess: async () => {
          toast.success("Pembayaran berhasil", "Saldo Anda telah ditambahkan.");
          queryClient.invalidateQueries({ queryKey: ["topups"] });
          queryClient.invalidateQueries({ queryKey: ["overview"] });
          setInstructionOpen(false);
          setActiveTopup(null);
        },
        onPending: () => {
          toast.info("Pembayaran menunggu verifikasi", "Cek status secara berkala.");
          queryClient.invalidateQueries({ queryKey: ["topups"] });
        },
        onError: () => toast.error("Pembayaran dibatalkan atau gagal"),
        onClose: () => {
          if (activeTopup) {
            api.topups.paymentStatus(activeTopup.id).then((res) => {
              if (res.status === "berhasil") {
                toast.success("Top up berhasil");
                queryClient.invalidateQueries({ queryKey: ["topups"] });
                queryClient.invalidateQueries({ queryKey: ["overview"] });
                setInstructionOpen(false);
              }
            }).catch(() => { });
          }
        },
      });
    },
    onError: (caught) => toast.error("Gagal memulai iPaymu", (caught as Error).message),
  });

  const simulate = useMutation({
    mutationFn: (id: string) => api.topups.simulate(id),
    onSuccess: (result) => {
      patchAccount({ balance: result.balance });
      queryClient.invalidateQueries({ queryKey: ["topups"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setInstructionOpen(false);
      setActiveTopup(null);
      toast.success("Top up berhasil", `${formatIDR(result.topup.amount)} masuk ke saldo Anda.`);
    },
    onError: (caught) => toast.error("Gagal memproses", (caught as Error).message),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = parseDigits(amount);
    if (value < 10_000) {
      setError("Minimal top up Rp 10.000.");
      return;
    }
    if (value > 50_000_000) {
      setError("Maksimal top up Rp 50.000.000.");
      return;
    }
    if (!selectedMethod) {
      setError("Pilih metode pembayaran terlebih dahulu.");
      return;
    }
    create.mutate({ amount: value, method: selectedMethod.value });
  }

  // GSAP card reveal logic
  useEffect(() => {
    const methodsSection = document.querySelector('[data-methods-section]') as HTMLElement | null;
    if (methodsSection) {
      const cards = methodsSection.querySelectorAll('.method-card') as NodeListOf<HTMLElement>;
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      gsap.from(cards, {
        opacity: 0,
        y: 40,
        stagger: 0.08,
        duration: prefersReducedMotion ? 0 : 0.6,
        ease: prefersReducedMotion ? 'none' : 'power2.out',
        overwrite: 'auto',
      });
    }
  }, []);

  function handleMethodCardClick(methodValue: string) {
    setSelectedMethod({ value: methodValue, data: METHODS.find((m) => m.value === methodValue)! });
  }

  return (
    <div className="page-topup">
      <PageHeader
        eyebrow="Pembayaran"
        title="Top up saldo"
        description="Tambah dana ke saldo bisnis Anda melalui virtual account, QRIS, atau e-wallet."
      />

      <div className="topup-layout">
        <form className="panel panel--white" onSubmit={handleSubmit}>
          <header className="panel__header">
            <div>
              <div className="panel__title">Buat permintaan top up</div>
              <div className="panel__subtitle">Dana masuk setelah pembayaran diverifikasi</div>
            </div>
          </header>
          <div className="panel__body stack" style={{ gap: 22 }}>
            <div>
              <div className="section-label"><h2>Nominal top up</h2></div>
              <div className="amount-input amount-input--boxed">
                <span>Rp</span>
                <input
                  inputMode="numeric"
                  aria-label="Nominal top up"
                  placeholder="0"
                  value={amount ? new Intl.NumberFormat("id-ID").format(parseDigits(amount)) : ""}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setError("");
                  }}
                />
              </div>
              <div className="preset-grid">
                {PRESETS.map((preset) => (
                  <button
                    type="button"
                    key={preset}
                    className={parseDigits(amount) === preset ? "is-active" : ""}
                    onClick={() => setAmount(String(preset))}
                  >
                    {formatIDR(preset, { compact: true })}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="section-label"><h2>Metode pembayaran</h2></div>
              <div className="method-grid" data-methods-section>
                {METHODS.map((method) => {
                  const Icon = method.icon;
                  const isSelected = selectedMethod?.value === method.value;
                  return (
                    <button
                      type="button"
                      key={method.value}
                      className={`method-card ${isSelected ? "is-selected" : ""}`}
                      onClick={() => handleMethodCardClick(method.value)}
                      style={{
                        borderColor: isSelected ? method.accent : "var(--border)",
                        color: isSelected ? method.accent : "var(--text)",
                      }}
                      aria-pressed={isSelected}
                    >
                      <span
                        className="method-card__icon"
                        style={{ color: isSelected ? method.accent : "currentColor" }}
                      >
                        <Icon size={20} />
                      </span>
                      <span>
                        <strong style={{ color: isSelected ? method.accent : "var(--ink)" }}>
                          {method.label}
                        </strong>
                        <small>{method.note}</small>
                      </span>
                      <span
                        className="method-card__check"
                        style={{ color: isSelected ? method.accent : "var(--muted)" }}
                      >
                        <CheckCircle2 size={17} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <div className="form-error">{error}</div>}

            <div>
              {selectedMethod ? (
                <button
                  className="btn btn--block btn--lg"
                  type="submit"
                  disabled={create.isPending}
                >
                  {create.isPending ? (
                    <Spinner />
                  ) : (
                    <>
                      <Plus size={17} /> {"Lanjutkan top up"}
                    </>
                  )}
                  <ArrowRight size={17} />
                </button>
              ) : (
                <button
                  className="btn btn--block btn--lg"
                  type="submit"
                  disabled
                >
                  <Plus size={17} /> {"Lanjutkan top up"}
                </button>
              )}
            </div>
          </div>
        </form>

        <aside className="topup-aside">
          <div className="balance-mini balance-mini--dark">
            <span>Saldo saat ini</span>
            <strong>{formatIDR(account?.balance || 0)}</strong>
            <small><Banknote size={14} /> Saldo langsung terpakai untuk transaksi</small>
          </div>

          {pending && (
            <section className="panel panel--white pending-topup">
              <header className="panel__header">
                <div>
                  <div className="panel__title">Menunggu pembayaran</div>
                  <div className="panel__subtitle">{pending.methodLabel}</div>
                </div>
                <StatusBadge status="menunggu" />
              </header>
              <div className="panel__body">
                <strong className="pending-topup__amount">{formatIDR(pending.amount)}</strong>
                {pending.vaNumber && (
                  <div className="va-box">
                    <span>Nomor virtual account</span>
                    <div className="row row--between">
                      <code>{pending.vaNumber}</code>
                      <CopyButton value={pending.vaNumber} label="" aria-label="Salin nomor VA" />
                    </div>
                  </div>
                )}
                <div className="countdown">
                  <Timer size={16} />
                  <span>Berlaku sampai</span>
                  <strong className={countdown.expired ? "negative" : ""}>
                    {countdown.expired ? "Kedaluwarsa" : countdown.label}
                  </strong>
                </div>
                <button
                  className="btn btn--block btn--lime"
                  type="button"
                  onClick={() => {
                    setActiveTopup(pending);
                    setInstructionOpen(true);
                  }}
                >
                  Lihat instruksi
                </button>
              </div>
            </section>
          )}

          <div className="panel panel--white topup-info">
            <header className="panel__header"><div className="panel__title">Catatan</div></header>
            <div className="panel__body info-list">
              <div><Clock3 size={16} /><span>Instruksi pembayaran berlaku selama 24 jam.</span></div>
              <div><CheckCircle2 size={16} /><span>Setelah dibayar, saldo langsung bertambah otomatis.</span></div>
              <div><Plus size={16} /><span>Minimal top up Rp 10.000, maksimal Rp 50.000.000.</span></div>
            </div>
          </div>
        </aside>
      </div>

      <section className="panel panel--white history-panel">
        <header className="panel__header">
          <div>
            <div className="panel__title">Riwayat top up</div>
            <div className="panel__subtitle">Semua permintaan dana masuk Anda</div>
          </div>
        </header>
        <div className="panel__body">
          {isLoading ? (
            <div className="stack" style={{ gap: 10 }}>
              {[0, 1].map((item) => <Skeleton height={52} key={item} />)}
            </div>
          ) : !topups?.length ? (
            <EmptyState
              icon={Banknote}
              title="Belum ada top up"
              description="Buat permintaan top up pertama untuk menambah saldo bisnis Anda."
            />
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Metode</th>
                    <th>Waktu dibuat</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Nominal</th>
                  </tr>
                </thead>
                <tbody>
                  {topups.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.methodLabel}</strong><div className="muted" style={{ fontSize: 11 }}>{item.vaNumber || "Tanpa VA"}</div></td>
                      <td className="muted">{formatDateTime(item.createdAt)}</td>
                      <td>
                        <StatusBadge
                          status={
                            item.status === "berhasil"
                              ? "berhasil"
                              : item.status === "kedaluwarsa"
                                ? "gagal"
                                : item.status === "refund"
                                  ? "refund"
                                  : "menunggu"
                          }
                          label={item.status}
                        />
                      </td>
                      <td className="amount-cell is-in">{formatIDR(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <Modal
        open={instructionOpen}
        onClose={() => setInstructionOpen(false)}
        title="Instruksi pembayaran"
        description={activeTopup ? formatIDR(activeTopup.amount) : undefined}
      >
        {activeTopup && (
          <div className="instruction">
            {activeTopup.vaNumber ? (
              <>
                <p>Transfer ke nomor virtual account berikut:</p>
                <div className="va-box va-box--large">
                  <span>{activeTopup.methodLabel}</span>
                  <code>{activeTopup.vaNumber}</code>
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={async () => {
                      const ok = await copyText(activeTopup.vaNumber || "");
                      toast[ok ? "success" : "error"](ok ? "Nomor VA tersalin" : "Gagal menyalin");
                    }}
                  >
                    <Copy size={15} /> Salin nomor
                  </button>
                </div>
              </>
            ) : (
              <div className="instruction__qr">
                <QrCode size={72} strokeWidth={1.2} />
                <p>Scan kode QR dari aplikasi pembayaran Anda.</p>
              </div>
            )}
            <p className="muted">
              Pada mode simulator (non-production), Anda bisa menyimulasikan
              pembayaran untuk langsung menambah saldo.
            </p>
            <div className="stack" style={{ gap: 10, marginTop: 14 }}>
              <button
                className="btn btn--block btn--lime"
                type="button"
                disabled={payGateway.isPending}
                onClick={() => payGateway.mutate(activeTopup.id)}
              >
                {payGateway.isPending ? <Spinner /> : <ShieldCheck size={17} />}
                {payGateway.isPending ? "Menghubungkan iPaymu…" : "Buka halaman pembayaran iPaymu"}
              </button>

              {simulatorEnabled && (
                <button
                  className="btn btn--block btn--outline"
                  type="button"
                  disabled={simulate.isPending}
                  onClick={() => simulate.mutate(activeTopup.id)}
                >
                  {simulate.isPending ? <Spinner /> : <CheckCircle2 size={17} />}
                  {simulate.isPending ? "Memproses…" : "Simulasikan pembayaran langsung"}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}