import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  Menu,
  QrCode,
  ReceiptText,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { Reveal } from "../components/Reveal";
import { Modal, Spinner } from "../components/ui";
import { useAuth } from "../contexts/AuthContext";
import { usePageMeta } from "../lib/hooks";
import { formatIDR } from "../lib/format";
import { startIpaymuCheckout } from "../lib/ipaymu";
import { BUSINESS, whatsappUrl } from "../lib/legal";

import catalog from "../../shared/subscription-plans.json";

const NAV = [
  { label: "Produk", href: "#produk" },
  { label: "Harga", href: "#harga" },
  { label: "Layanan", href: "#layanan" },
  { label: "Pertanyaan", href: "#faq" },
];

const CLIENTS = [
  "QRIS",
  "Virtual Account",
  "GoPay",
  "OVO",
  "DANA",
  "ShopeePay",
];

const BILLING_CYCLES = catalog.billingCycles;
type BillingCycle = keyof typeof BILLING_CYCLES;
type RecurringBilling = Exclude<BillingCycle, "once">;
type Plan = { id: string; name: string; listed?: boolean } & Partial<Record<BillingCycle, number>>;
const PLANS: Plan[] = catalog.plans.filter((plan) => plan.listed);
const BILLING_OPTIONS: RecurringBilling[] = ["monthly", "quarterly", "semiannual", "yearly"];
const PLAN_FEATURES = [
  "Pencatatan pemasukan dan pengeluaran",
  "Invoice dan pencatatan pelunasan",
  "Analitik arus kas dan piutang",
  "Ekspor transaksi CSV",
];

const SERVICES = [
  {
    icon: QrCode,
    title: "Pencatatan kas",
    body: "Catat pemasukan dan pengeluaran sesuai tanggal, nominal, dan metode pembayaran.",
  },
  {
    icon: ShieldCheck,
    title: "Pengelolaan invoice",
    body: "Buat invoice, bagikan tagihan, dan catat pelunasan setelah dana diterima.",
  },
  {
    icon: ReceiptText,
    title: "Riwayat & laporan",
    body: "Lihat arus kas bisnis dan ekspor transaksi sebagai CSV untuk pembukuan.",
  },
];

const FAQS = [
  {
    q: "Bagaimana cara berlangganan Sagara?",
    a: "Sagara menyediakan paket langganan atas software yang dikembangkan. Pilih paket, isi data, lalu bayar melalui halaman pembayaran iPaymu (QRIS, Virtual Account, atau e-wallet). Pembayaran langsung diproses oleh iPaymu dan tercatat otomatis.",
  },
  {
    q: "Bagaimana cara mencatat pelunasan invoice?",
    a: "Setelah klien membayar langsung ke bisnis Anda, buka invoice dan catat pelunasan. Sagara menambahkan pemasukan ke laporan arus kas.",
  },
  {
    q: "Apakah data keuangan kami aman?",
    a: "Sagara menggunakan autentikasi berbasis sesi, enkripsi data dalam perjalanan, dan pembatasan akses antar akun.",
  },
  {
    q: "Apakah bisa diekspor untuk pembukuan?",
    a: "Transaksi dapat diunduh sebagai CSV kapan saja, sehingga mudah dicocokkan dengan pembukuan internal Anda.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Hubungi Sagara",
    body: "Sampaikan kebutuhan Anda melalui WhatsApp atau email resmi Sagara.",
  },
  {
    n: "02",
    title: "Pilih periode langganan",
    body: "Pilih paket dengan penagihan berkala atau Lifetime dengan sekali bayar.",
  },
  {
    n: "03",
    title: "Aktifkan akun",
    body: "Bayar langganan melalui iPaymu dan masuk dengan akun yang Anda buat saat checkout.",
  },
];

const METRICS = [
  { value: "CSV", label: "Ekspor transaksi" },
  { value: "IDR", label: "Pencatatan dalam rupiah" },
  { value: "24/7", label: "Akses dashboard & transaksi" },
  { value: "Invoice", label: "Pemantauan piutang" },
];

export function Landing() {
  usePageMeta(
    "Sagara — Catat keuangan bisnis. tanpa hambatan",
    "Software pencatatan keuangan untuk usaha kecil. Catat pemasukan dan pengeluaran, kelola invoice, dan pantau arus kas.",
  );
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [billing, setBilling] = useState<RecurringBilling>("monthly");
  const [checkout, setCheckout] = useState<{
    plan: Plan;
    billing: BillingCycle;
    total: number;
  } | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPassword, setBuyerPassword] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  function openCheckout(plan: Plan, period: BillingCycle, total: number) {
    setCheckoutError("");
    setBuyerPassword("");
    setCheckout({ plan, billing: period, total });
  }

  async function handleSubscribe(event: FormEvent) {
    event.preventDefault();
    if (!checkout) return;
    setCheckoutError("");
    setCheckoutBusy(true);
    try {
      const response = await fetch("/api/public/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: checkout.plan.id,
          billing: checkout.billing,
          name: buyerName,
          email: buyerEmail,
          phone: buyerPhone,
          password: buyerPassword,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            message?: string;
            url?: string | null;
            referenceId?: string;
            publicToken?: string;
            isSimulated?: boolean;
            warning?: string;
          }
        | null;
      if (!response.ok || !data) {
        throw new Error(data?.message || "Gagal memulai pembayaran.");
      }
      setCheckout(null);
      await startIpaymuCheckout({
        url: data.url || null,
        referenceId: data.referenceId || "",
        isSimulated: data.isSimulated,
        warning: data.warning,
      }, {
        onSuccess: () => {
          if (data.publicToken) window.location.assign(`/i/${data.publicToken}?status=finish`);
        },
      });
    } catch (caught) {
      setCheckoutError(
        caught instanceof Error ? caught.message : "Gagal memulai pembayaran.",
      );
    } finally {
      setCheckoutBusy(false);
    }
  }

  return (
    <div className="landing">
      <header className="site-header">
        <div className="container site-header__inner">
          <Logo />
          <nav className="site-nav" aria-label="Navigasi utama">
            {NAV.map((item) => (
              <a key={item.label} href={item.href}>
                {item.label}
              </a>
            ))}
          </nav>
          <div className="site-header__actions">
            {user ? (
              <Link className="btn btn--lime" to="/app">
                Buka dashboard <ArrowUpRight size={16} />
              </Link>
            ) : (
              <>
                <Link className="site-header__login" to="/masuk">
                  Masuk
                </Link>
                <a
                  className="btn btn--lime"
                  href={whatsappUrl("Halo Sagara, saya ingin bertanya tentang layanan.")}
                  target="_blank"
                  rel="noreferrer"
                >
                  Hubungi kami <ArrowUpRight size={16} />
                </a>
              </>
            )}
            <button
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="mobile-menu" aria-label="Navigasi seluler">
            {NAV.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
                <ArrowUpRight size={16} />
              </a>
            ))}
            <div className="mobile-menu__actions">
              <Link to="/masuk" onClick={() => setMenuOpen(false)}>
                Masuk
              </Link>
              <a
                className="btn btn--lime"
                href={whatsappUrl("Halo Sagara, saya ingin bertanya tentang layanan.")}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMenuOpen(false)}
              >
                Hubungi kami
              </a>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content">
        <section className="hero">
          <div className="hero__aurora" aria-hidden="true" />
          <div className="container hero__inner">
            <div className="hero__copy">
              <Reveal>
                <span className="hero__kicker">
                  <span className="hero__pulse" />
                  Software pencatatan keuangan untuk usaha kecil
                </span>
              </Reveal>
              <Reveal delay={1}>
                <h1 className="display hero__title">
                  Catat keuangan bisnis.
                  <br />
                  <em>Pantau arus kas.</em>
                </h1>
              </Reveal>
              <Reveal delay={2}>
                <p className="hero__lead">
                  Catat pemasukan dan pengeluaran, kelola tagihan pelanggan,
                  dan pantau arus kas dalam satu dashboard.
                </p>
              </Reveal>
              <Reveal delay={3}>
                <div className="hero__actions">
                  <a
                    className="btn btn--lime btn--lg"
                    href={whatsappUrl("Halo Sagara, saya ingin bertanya tentang layanan.")}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Hubungi kami <ArrowUpRight size={18} />
                  </a>
                </div>
              </Reveal>
              <Reveal delay={3}>
                <div className="hero__proof hero__proof--trust">
                  <span className="hero__proof-icon">
                    <ShieldCheck size={18} />
                  </span>
                  <div>
                    <strong>QRIS · Virtual Account · E-Wallet</strong>
                    <p>Pembayaran diproses aman melalui iPaymu</p>
                  </div>
                </div>
              </Reveal>
            </div>

            <div className="hero__visual" aria-hidden="true">
              <div className="hero-orbit hero-orbit--one" />
              <div className="hero-orbit hero-orbit--two" />
              <div className="dash-preview">
                <div className="dash-preview__top">
                  <div className="dash-preview__brand">
                    <span className="dash-preview__mark">〜</span>
                    <span>Ruang kerja</span>
                  </div>
                  <span className="dash-preview__date">November 2026</span>
                </div>
                <div className="dash-preview__balance">
                  <span>Total diterima</span>
                  <strong>{formatIDR(248_560_000)}</strong>
                  <div className="dash-preview__progress">
                    <i style={{ width: "82%" }} />
                  </div>
                  <small>82% dari target kas kuartal ini</small>
                </div>
                <div className="dash-preview__chart">
                  <div className="dash-preview__chart-head">
                    <span>Arus kas</span>
                    <span>6 bulan terakhir</span>
                  </div>
                  <div className="mini-bars">
                    {[42, 58, 47, 72, 63, 88].map((height, index) => (
                      <span key={index} style={{ height: `${height}%` }} />
                    ))}
                  </div>
                </div>
                <div className="dash-preview__rows">
                  {[
                    ["Pembayaran diterima", "+ Rp 6.850.000"],
                    ["Biaya operasional", "− Rp 1.500.000"],
                    ["Langganan Tumbuh (bulanan)", "+ Rp 7.750.000"],
                  ].map(([label, amount]) => (
                    <div key={label} className="dash-preview__row">
                      <span className="dash-preview__dot" />
                      <span>{label}</span>
                      <strong className={amount.startsWith("+") ? "is-up" : ""}>
                        {amount}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
              <div className="float-card float-card--payment">
                <span className="float-card__icon">
                  <QrCode size={19} />
                </span>
                <div>
                  <small>Pembayaran masuk</small>
                  <strong>+ Rp 4.850.000</strong>
                  <span>QRIS · baru saja</span>
                </div>
              </div>
              <div className="float-card float-card--invoice">
                <span className="float-card__icon float-card__icon--lime">
                  <ReceiptText size={19} />
                </span>
                <div>
                  <small>Langganan Tumbuh (bulanan)</small>
                  <strong>Aktif</strong>
                  <span>Sagara</span>
                </div>
              </div>
            </div>
          </div>
          <div className="hero__reel" aria-hidden="true">
            <div className="hero__reel-track">
              {Array.from({ length: 2 }).map((_, group) => (
                <span key={group}>
                  Pemasukan <i>✦</i> Pengeluaran <i>✦</i> Piutang
                  otomatis <i>✦</i> Rekonsiliasi otomatis <i>✦</i> Analitik
                  real-time{" "}
                  <i>✦</i>
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="clients">
          <div className="container clients__inner">
            <p>Metode pembayaran untuk langganan Sagara</p>
            <div className="clients__logos">
              {CLIENTS.map((client) => (
                <span key={client}>{client}</span>
              ))}
            </div>
          </div>
        </section>

        <section className="section products" id="produk">
          <div className="container">
            <Reveal className="section-head">
              <span className="eyebrow">Satu ruang, semua alur</span>
              <h2 className="display section-title">
                Uang masuk, uang keluar,
                <br />
                <em>semua tercatat.</em>
              </h2>
              <p>
                Tidak lagi berpindah aplikasi untuk mencari tahu kondisi kas.
                Sagara menyatukan setiap langkah alur keuangan harian Anda.
              </p>
            </Reveal>

            <div className="bento">
              <Reveal className="bento__card bento__card--large">
                <div className="bento__copy">
                  <span className="bento__number">PENCATATAN KAS</span>
                  <h3>Catat uang masuk dan keluar</h3>
                  <p>
                    Simpan nominal, tanggal, dan metode pembayaran setiap transaksi untuk melihat arus kas bisnis.
                  </p>
                  <a href="#layanan" className="text-link">
                    Lihat fitur pencatatan <ArrowUpRight size={15} />
                  </a>
                </div>
                <div className="bento__art bento__art--payment">
                  <div className="payment-list">
                    {[
                      ["Penjualan", "Rp 3.250.000", "Masuk"],
                      ["Bahan baku", "Rp 1.800.000", "Keluar"],
                      ["Pelunasan", "Rp 640.000", "Masuk"],
                    ].map(([method, amount, status]) => (
                      <div key={method}>
                        <span className="payment-list__method">{method}</span>
                        <strong>{amount}</strong>
                        <span className="payment-list__status">{status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>

              <Reveal className="bento__card" delay={1}>
                <span className="bento__number">INVOICE</span>
                <div className="bento__icon">
                  <ReceiptText size={22} />
                </div>
                <h3>Kelola tagihan pelanggan</h3>
                <p>
                  Buat invoice, bagikan tautannya, dan pantau tagihan yang belum lunas.
                </p>
                <div className="contact-chips">
                  <span>Invoice</span>
                  <span>Jatuh tempo</span>
                </div>
              </Reveal>

              <Reveal className="bento__card" delay={1}>
                <span className="bento__number">PELUNASAN</span>
                <div className="bento__icon">
                  <CheckCircle2 size={22} />
                </div>
                <h3>Catat pelunasan invoice</h3>
                <p>
                  Setelah pembayaran diterima bisnis Anda, catat pelunasan. Invoice menjadi lunas dan pemasukan masuk ke laporan.
                </p>
                <div className="bill-mini">
                  <span>Invoice</span>
                  <i />
                  <strong>Berhasil</strong>
                </div>
              </Reveal>

              <Reveal className="bento__card bento__card--large bento__card--dark" delay={2}>
                <div className="bento__copy">
                  <span className="bento__number">04 / ANALITIK</span>
                  <h3>Keputusan dari angka, bukan feeling</h3>
                  <p>
                    Lihat tren pemasukan, kategori pengeluaran terbesar, dan
                    arus kas bersih kapan pun Anda butuh.
                  </p>
                  <a href="#layanan" className="text-link">
                    Lihat analitik <ArrowUpRight size={15} />
                  </a>
                </div>
                <div className="bento__art bento__art--chart">
                  <div className="chart-mini__head">
                    <span>Arus kas bersih</span>
                    <strong>+18,4%</strong>
                  </div>
                  <svg viewBox="0 0 320 130" role="img" aria-label="Grafik tren arus kas">
                    <defs>
                      <linearGradient id="landingFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#c9f26b" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#c9f26b" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0 98 C 38 92, 54 70, 88 76 S 142 104, 172 72 S 224 40, 254 52 S 296 24, 320 18 L320 130 L0 130 Z"
                      fill="url(#landingFill)"
                    />
                    <path
                      d="M0 98 C 38 92, 54 70, 88 76 S 142 104, 172 72 S 224 40, 254 52 S 296 24, 320 18"
                      fill="none"
                      stroke="#1f8a70"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="chart-mini__legend">
                    <span>Masuk</span>
                    <span>Keluar</span>
                    <span>Bersih</span>
                  </div>
                </div>
              </Reveal>

              <Reveal className="bento__card bento__card--large" delay={2}>
                <div className="bento__copy">
                  <span className="bento__number">05 / LAPORAN</span>
                  <div className="bento__icon">
                    <FileText size={22} />
                  </div>
                  <h3>Laporan siap untuk pembukuan</h3>
                  <p>
                    Ekspor transaksi dan pantau penerimaan tanpa menyusun
                    spreadsheet manual.
                  </p>
                </div>
                <div className="bento__art">
                  <div className="card-mini-bento">
                    <span>Ekspor transaksi</span>
                    <strong>CSV</strong>
                    <i />
                    <small>Rekap pemasukan dan pengeluaran</small>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <section className="section steps" id="cara-kerja">
          <div className="container steps__inner">
            <Reveal className="steps__intro">
              <span className="eyebrow eyebrow--light">Mulai dalam 3 langkah</span>
              <h2 className="display section-title">
                Dari nol ke <em>teratur</em>
                <br />
                dalam satu siang.
              </h2>
              <p>
                Tidak ada migrasi rumit, tidak ada spreadsheet yang harus
                diselamatkan. Cukup mulai dari tempat Anda berdiri sekarang.
              </p>
              <a
                className="btn btn--lime"
                href={whatsappUrl("Halo Sagara, saya ingin bertanya tentang layanan.")}
                target="_blank"
                rel="noreferrer"
              >
                Hubungi kami <ArrowRight size={17} />
              </a>
            </Reveal>
            <ol className="steps__list">
              {STEPS.map((step, index) => (
                <Reveal as="li" className="step" key={step.n} delay={index as 0 | 1 | 2}>
                  <span className="step__number">{step.n}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.body}</p>
                  </div>
                  <span className="step__line" aria-hidden="true" />
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <section className="metrics">
          <div className="container metrics__grid">
            {METRICS.map((metric, index) => (
              <Reveal className="metric" key={metric.label} delay={index as 0 | 1 | 2 | 3}>
                <strong className="display">{metric.value}</strong>
                <span>{metric.label}</span>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="section services" id="layanan">
          <div className="container">
            <Reveal className="section-head section-head--center">
              <span className="eyebrow">Layanan</span>
              <h2 className="display section-title">
                Pencatatan keuangan <em>untuk kegiatan sehari-hari.</em>
              </h2>
              <p>
                Pantau transaksi, tagihan, dan arus kas bisnis dari satu tempat.
              </p>
            </Reveal>

            <div className="services-grid">
              {SERVICES.map((service, index) => (
                <Reveal
                  className="service-card"
                  key={service.title}
                  delay={index as 0 | 1 | 2 | 3}
                >
                  <span className="service-card__icon">
                    <service.icon size={19} />
                  </span>
                  <h3>{service.title}</h3>
                  <p>{service.body}</p>
                </Reveal>
              ))}
            </div>

            <div className="services-actions">
              <Link className="btn btn--lime btn--lg" to="/uji-pembayaran">
                Lihat checkout langganan <ArrowUpRight size={16} />
              </Link>
              <a
                className="btn btn--outline btn--lg"
                href={whatsappUrl("Halo Sagara, saya ingin bertanya tentang layanan.")}
                target="_blank"
                rel="noreferrer"
              >
                Hubungi kami <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        </section>

        <section className="section pricing" id="harga">
          <div className="container">
            <Reveal className="section-head section-head--center">
              <span className="eyebrow">Paket langganan</span>
              <h2 className="display section-title">
                Pilih <em>paket Sagara.</em>
              </h2>
              <p>
                Pilih periode langganan atau bayar sekali untuk akses Lifetime.
              </p>
            </Reveal>

            <div className="billing-switch" role="group" aria-label="Pilihan penagihan">
              {BILLING_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={billing === option ? "is-active" : ""}
                  aria-pressed={billing === option}
                  onClick={() => setBilling(option)}
                >
                  {BILLING_CYCLES[option].label}
                </button>
              ))}
            </div>

            <div className="pricing-grid">
              {PLANS.map((plan) => {
                const period = plan.once !== undefined ? "once" : billing;
                const cycle = BILLING_CYCLES[period];
                const total = plan[period];
                if (total === undefined) return null;
                const monthlyEquivalent = Math.round(total / Math.max(1, cycle.months));

                return (
                  <Reveal key={plan.id} className={plan.id === "grown" ? "plan plan--featured" : "plan"}>
                    <div className="plan__head"><h3>{plan.name}</h3></div>
                    <div className="plan__price">
                      <strong className="display">{formatIDR(total)}</strong>
                      <span>{period === "once" ? cycle.unit : `/ ${cycle.unit}`}</span>
                    </div>
                    <p className="plan__note">
                      {period === "once"
                        ? "Akses tanpa batas waktu"
                        : `${total % cycle.months ? "≈ " : ""}${formatIDR(monthlyEquivalent)} per bulan`}
                    </p>
                    <button
                      type="button"
                      className={plan.id === "grown" ? "btn btn--lime btn--block" : "btn btn--outline btn--block"}
                      onClick={() => openCheckout(plan, period, total)}
                    >
                      Pilih {plan.name} <ArrowUpRight size={16} />
                    </button>
                  </Reveal>
                );
              })}
            </div>
            <ul className="pricing__features" aria-label="Fitur di semua paket">
              {PLAN_FEATURES.map((feature) => (
                <li key={feature}><Check size={15} />{feature}</li>
              ))}
            </ul>
            <p className="pricing__payment-note">
              Pembayaran langganan diproses aman melalui iPaymu — QRIS, Virtual
              Account, dan E-Wallet. Anda akan diarahkan ke halaman pembayaran
              iPaymu setelah mengisi data.
            </p>
          </div>
        </section>

        <section className="section faq" id="faq">
          <div className="container faq__inner">
            <Reveal className="faq__intro">
              <span className="eyebrow">Pertanyaan umum</span>
              <h2 className="display section-title">
                Hal yang sering
                <br />
                <em>ditanyakan.</em>
              </h2>
              <p>
                Belum menemukan jawabannya? Tim kami siap membantu via
                aplikasi atau email.
              </p>
              <Link to="/faq" className="text-link">
                Pusat bantuan <ArrowUpRight size={15} />
              </Link>
            </Reveal>
            <div className="faq__list">
              {FAQS.map((faq, index) => (
                <Reveal className="faq__item" key={faq.q} delay={(index % 3) as 0 | 1 | 2}>
                  <button
                    type="button"
                    aria-expanded={faqOpen === index}
                    onClick={() => setFaqOpen(faqOpen === index ? null : index)}
                  >
                    <span>{faq.q}</span>
                    <ChevronDown size={19} />
                  </button>
                  {faqOpen === index && <p>{faq.a}</p>}
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="final-cta">
          <div className="container final-cta__inner">
            <Reveal>
              <span className="eyebrow eyebrow--light">Siap melangkah?</span>
              <h2 className="display">
                Beri ruang bagi
                <br />
                <em>keuangan yang lebih tenang.</em>
              </h2>
              <p>
                Hubungi kami untuk mulai menagih pelanggan dengan Sagara.
              </p>
              <div className="final-cta__actions">
                <a
                  className="btn btn--lime btn--lg"
                  href={whatsappUrl("Halo Sagara, saya ingin mulai menggunakan layanan.")}
                  target="_blank"
                  rel="noreferrer"
                >
                  Hubungi kami <ArrowUpRight size={18} />
                </a>
              </div>
            </Reveal>
            <div className="final-cta__decor" aria-hidden="true">
              <span>Rp</span>
              <span>〜</span>
              <span>↗</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer__grid">
          <div className="footer__brand">
            <Logo inverse />
            <p>
              Ruang kerja keuangan untuk bisnis Indonesia. Lebih sedikit
              sibuk, lebih banyak mengerti.
            </p>
          </div>
          <div className="footer__col">
            <h4>Produk</h4>
            <Link to="/masuk">Dashboard</Link>
            <a href="#produk">Penerimaan</a>
            <a href="#harga">Langganan</a>
            <a href="#produk">Analitik</a>
          </div>
          <div className="footer__col">
            <h4>Perusahaan</h4>
            <a href="#cara-kerja">Cara kerja</a>
            <a href="#layanan">Layanan</a>
            <Link to="/faq">FAQ</Link>
            <Link to="/syarat-ketentuan">Syarat &amp; Ketentuan</Link>
            <Link to="/kebijakan-refund">Kebijakan Refund</Link>
            <Link to="/kebijakan-privasi">Kebijakan Privasi</Link>
          </div>
          <div className="footer__col">
            <h4>Hubungi</h4>
            <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
            <a href={whatsappUrl()} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
            <span>{BUSINESS.address}</span>
            <span>{BUSINESS.hours}</span>
            {BUSINESS.socials.map((social) => (
              <a
                key={social.url}
                href={social.url}
                target="_blank"
                rel="noreferrer"
              >
                {social.label}
              </a>
            ))}
          </div>
        </div>
        <div className="container footer__bottom">
          <span>
            © {new Date().getFullYear()} {BUSINESS.brand} · {BUSINESS.entity}
          </span>
          <span>
            <ShieldCheck size={14} /> Data terlindungi <i>·</i> <Zap size={14} /> Selalu cepat
          </span>
        </div>
      </footer>

      <Modal
        open={checkout !== null}
        onClose={() => {
          if (checkoutBusy) return;
          setCheckout(null);
        }}
        title={checkout ? `Paket ${checkout.plan.name}` : "Paket Sagara"}
        description={checkout ? `${checkout.billing === "once"
          ? "Akses tanpa batas waktu"
          : `${BILLING_CYCLES[checkout.billing].months} bulan akses`} · ${formatIDR(checkout.total)}` : undefined}
        footer={
          <>
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => setCheckout(null)}
              disabled={checkoutBusy}
            >
              Batal
            </button>
            <button
              type="submit"
              form="subscribe-form"
              className="btn btn--lime"
              disabled={checkoutBusy}
            >
              {checkoutBusy ? (
                <>
                  <Spinner /> Menghubungkan iPaymu…
                </>
              ) : (
                <>
                  Lanjut ke pembayaran <ArrowRight size={16} />
                </>
              )}
            </button>
          </>
        }
      >
        <form id="subscribe-form" className="checkout-form" onSubmit={handleSubscribe}>
          <p className="checkout-form__note">
            Pembayaran langganan diproses oleh iPaymu (QRIS, Virtual Account,
            E-Wallet).
          </p>
          <div className="field">
            <label className="field__label" htmlFor="checkout-name">
              Nama lengkap / nama bisnis
            </label>
            <input
              id="checkout-name"
              className="input"
              value={buyerName}
              onChange={(event) => setBuyerName(event.target.value)}
              placeholder="Nama sesuai identitas"
              minLength={2}
              maxLength={100}
              required
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="checkout-email">
              Email
            </label>
            <input
              id="checkout-email"
              className="input"
              type="email"
              value={buyerEmail}
              onChange={(event) => setBuyerEmail(event.target.value)}
              placeholder="nama@email.com"
              autoComplete="email"
              required
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="checkout-password">Kata sandi akun</label>
            <input
              id="checkout-password"
              className="input"
              type="password"
              value={buyerPassword}
              onChange={(event) => setBuyerPassword(event.target.value)}
              autoComplete="new-password"
              minLength={12}
              maxLength={72}
              required
            />
            <p>Gunakan minimal 12 karakter. Jika sudah berlangganan, gunakan kata sandi akun Anda.</p>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="checkout-phone">
              Nomor WhatsApp <span>opsional</span>
            </label>
            <input
              id="checkout-phone"
              className="input"
              type="tel"
              value={buyerPhone}
              onChange={(event) => setBuyerPhone(event.target.value)}
              placeholder="08xxxxxxxxxx"
              autoComplete="tel"
              maxLength={20}
            />
          </div>
          {checkoutError && <p className="field__error">{checkoutError}</p>}
          <p className="checkout-form__legal">
            Dengan melanjutkan, Anda menyetujui{" "}
            <Link to="/syarat-ketentuan">Syarat &amp; Ketentuan</Link> dan{" "}
            <Link to="/kebijakan-refund">Kebijakan Refund</Link> Sagara.
          </p>
        </form>
      </Modal>
    </div>
  );
}
