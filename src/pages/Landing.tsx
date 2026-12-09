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
import { Spinner, Modal } from "../components/ui";
import { useAuth } from "../contexts/AuthContext";
import { usePageMeta } from "../lib/hooks";
import { formatIDR } from "../lib/format";
import { startIpaymuCheckout } from "../lib/ipaymu";
import { BUSINESS, whatsappUrl } from "../lib/legal";

const NAV = [
  { label: "Produk", href: "#produk" },
  { label: "Cara kerja", href: "#cara-kerja" },
  { label: "Harga", href: "#harga" },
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

const PLANS = [
  {
    id: "mulai",
    name: "Mulai",
    tagline: "Untuk bisnis yang baru bergerak.",
    monthly: 0,
    yearly: 0,
    features: [
      "1 akun bisnis",
      "Penerimaan QRIS & virtual account",
      "25 transaksi gratis / bulan",
      "Riwayat transaksi 30 hari",
      "Dukungan email",
    ],
    cta: "Hubungi kami",
  },
  {
    id: "tumbuh",
    name: "Tumbuh",
    tagline: "Untuk tim yang mulai scaling.",
    monthly: 149_000,
    yearly: 119_000,
    features: [
      "Semua fitur paket Mulai",
      "Invoice & pengingat otomatis",
      "Analitik arus kas penuh",
      "Ekspor laporan",
      "Dukungan prioritas",
    ],
    cta: "Langganan sekarang",
    featured: true,
  },
  {
    id: "skala",
    name: "Skala",
    tagline: "Untuk operasi yang kompleks.",
    monthly: 399_000,
    yearly: 319_000,
    features: [
      "Semua fitur paket Tumbuh",
      "Multi pengguna & peran",
      "Integrasi API & webhook",
      "Laporan khusus dan ekspor",
      "Manajer akun dedicated",
      "SLA 99,95%",
    ],
    cta: "Langganan sekarang",
  },
];

type Plan = (typeof PLANS)[number];

const FAQS = [
  {
    q: "Apakah Sagara bisa dipakai tanpa biaya?",
    a: "Bisa. Paket Mulai selalu gratis dan mencakup penerimaan pembayaran dasar, 25 transaksi per bulan, serta riwayat 30 hari. Anda baru perlu berlangganan saat volume transaksi dan kebutuhan fitur bertambah.",
  },
  {
    q: "Kapan pembayaran invoice tercatat?",
    a: "Pembayaran QRIS dan e-wallet biasanya langsung tercatat. Virtual account dan transfer bank diverifikasi otomatis dalam 1–5 menit. Semua status terlihat real-time di halaman transaksi.",
  },
  {
    q: "Apakah data keuangan kami aman?",
    a: "Sagara menggunakan autentikasi berbasis sesi, enkripsi data dalam perjalanan, pembatasan akses, serta jejak audit untuk setiap perubahan penting.",
  },
  {
    q: "Bisakah klien membayar invoice tanpa akun Sagara?",
    a: "Ya. Setiap invoice memiliki halaman pembayaran publik. Klien cukup membuka tautan, memilih metode pembayaran, dan menyelesaikan pembayaran—tanpa perlu mendaftar.",
  },
  {
    q: "Apakah bisa diekspor untuk pembukuan?",
    a: "Transaksi dapat diunduh sebagai CSV kapan saja. Paket Skala juga mendukung integrasi API dan webhook untuk sinkronisasi dengan sistem pembukuan internal Anda.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Pilih layanan",
    body: "Hubungi Sagara, pilih paket, dan tentukan kebutuhan penagihan bisnis Anda.",
  },
  {
    n: "02",
    title: "Terima invoice",
    body: "Sagara mengirim invoice dengan tautan pembayaran publik yang bisa dibuka tanpa akun.",
  },
  {
    n: "03",
    title: "Bayar & pantau",
    body: "Bayar melalui QRIS, Virtual Account, atau e-wallet; status dan laporan tercatat otomatis.",
  },
];

const METRICS = [
  { value: "3", label: "Metode pembayaran utama" },
  { value: "1–5 mnt", label: "Verifikasi Virtual Account" },
  { value: "24/7", label: "Akses dashboard & invoice" },
  { value: "IDR", label: "Transaksi dalam Rupiah" },
];

export function Landing() {
  usePageMeta(
    "Sagara — Arus kas bisnis, tanpa hambatan",
    "Sagara menyatukan invoice, tautan pembayaran iPaymu, rekonsiliasi, dan analitik penerimaan dalam satu ruang kerja yang tenang dan cepat.",
  );
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [annual, setAnnual] = useState(false);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [checkoutPlan, setCheckoutPlan] = useState<Plan | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  function openCheckout(plan: Plan) {
    setCheckoutError("");
    setCheckoutPlan(plan);
  }

  async function handleSubscribe(event: FormEvent) {
    event.preventDefault();
    if (!checkoutPlan) return;
    setCheckoutError("");
    setCheckoutBusy(true);
    try {
      const response = await fetch("/api/public/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: checkoutPlan.id,
          billing: annual ? "yearly" : "monthly",
          name: buyerName,
          email: buyerEmail,
          phone: buyerPhone,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            message?: string;
            url?: string | null;
            referenceId?: string;
            isSimulated?: boolean;
            warning?: string;
          }
        | null;
      if (!response.ok || !data) {
        throw new Error(data?.message || "Gagal memulai pembayaran.");
      }
      setCheckoutPlan(null);
      await startIpaymuCheckout({
        url: data.url || null,
        referenceId: data.referenceId || "",
        isSimulated: data.isSimulated,
        warning: data.warning,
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
                  Platform keuangan untuk bisnis Indonesia
                </span>
              </Reveal>
              <Reveal delay={1}>
                <h1 className="display hero__title">
                  Arus kas bisnis,
                  <br />
                  <em>tanpa hambatan.</em>
                </h1>
              </Reveal>
              <Reveal delay={2}>
                <p className="hero__lead">
                  Terima pembayaran, buat invoice, dan pahami arus kas bisnis
                  dalam satu ruang kerja yang tenang—dirancang untuk bisnis
                  yang bergerak cepat.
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
                    ["Biaya gateway iPaymu", "− Rp 1.500.000"],
                    ["Pembayaran invoice", "+ Rp 7.750.000"],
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
                  <small>Invoice INV-2026-0142</small>
                  <strong>Lunas</strong>
                  <span>Nusa Retail Group</span>
                </div>
              </div>
            </div>
          </div>
          <div className="hero__reel" aria-hidden="true">
            <div className="hero__reel-track">
              {Array.from({ length: 2 }).map((_, group) => (
                <span key={group}>
                  Penerimaan pembayaran <i>✦</i> Tautan pembayaran <i>✦</i> Invoice
                  pintar <i>✦</i> Rekonsiliasi otomatis <i>✦</i> Analitik real-time{" "}
                  <i>✦</i>
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="clients">
          <div className="container clients__inner">
            <p>Pembayaran yang didukung melalui iPaymu</p>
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
                  <span className="bento__number">01 / PENERIMAAN</span>
                  <h3>Terima bayar dari mana saja</h3>
                  <p>
                    Bagikan satu tautan untuk QRIS, virtual account, dan
                    e-wallet. Pembayaran tercatat dan dikaitkan ke invoice Anda.
                  </p>
                  <a href="#harga" className="text-link">
                    Jelajahi penerimaan <ArrowUpRight size={15} />
                  </a>
                </div>
                <div className="bento__art bento__art--payment">
                  <div className="qr-tile">
                    <div className="qr-tile__grid">
                      {Array.from({ length: 49 }).map((_, index) => (
                        <i
                          key={index}
                          className={
                            [0, 1, 2, 6, 8, 13, 14, 15, 20, 24, 27, 30, 34, 35, 36, 40, 42, 46, 47, 48].includes(
                              index,
                            )
                              ? "is-on"
                              : ""
                          }
                        />
                      ))}
                    </div>
                    <span>SCAN · BAYAR</span>
                  </div>
                  <div className="payment-list">
                    {[
                      ["QRIS", "Rp 3.250.000", "Berhasil"],
                      ["BCA VA", "Rp 1.800.000", "Berhasil"],
                      ["GoPay", "Rp 640.000", "Berhasil"],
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
                <span className="bento__number">02 / INVOICE</span>
                <div className="bento__icon">
                  <FileText size={22} />
                </div>
                <h3>Invoice dengan tautan pembayaran</h3>
                <p>
                  Buat invoice, kirim tautan publik, dan biarkan klien membayar
                  tanpa mendaftar.
                </p>
                <div className="contact-chips">
                  <span>INV-2026-0146</span>
                  <span>Lunas</span>
                </div>
              </Reveal>

              <Reveal className="bento__card" delay={1}>
                <span className="bento__number">03 / REKONSILIASI</span>
                <div className="bento__icon">
                  <CheckCircle2 size={22} />
                </div>
                <h3>Pembayaran tercatat otomatis</h3>
                <p>
                  Callback iPaymu dan rekonsiliasi berkala menjaga status invoice
                  tetap akurat.
                </p>
                <div className="bill-mini">
                  <span>iPaymu</span>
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
                  <a href="#harga" className="text-link">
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
                    <small>Rekap penerimaan & biaya gateway</small>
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

        <section className="section pricing" id="harga">
          <div className="container">
            <Reveal className="section-head section-head--center">
              <span className="eyebrow">Harga yang jujur</span>
              <h2 className="display section-title">
                Mulai gratis. <em>Tumbuh saat siap.</em>
              </h2>
              <p>
                Tidak ada biaya tersembunyi. Pilih paket yang mengikuti
                pertumbuhan bisnis Anda, bukan sebaliknya.
              </p>
            </Reveal>

            <div className="billing-switch" role="group" aria-label="Pilihan penagihan">
              <button
                type="button"
                className={!annual ? "is-active" : ""}
                onClick={() => setAnnual(false)}
              >
                Bulanan
              </button>
              <button
                type="button"
                className={annual ? "is-active" : ""}
                onClick={() => setAnnual(true)}
              >
                Tahunan <span>hemat 20%</span>
              </button>
            </div>

            <div className="pricing-grid">
              {PLANS.map((plan, index) => (                <Reveal
                  className={`plan ${plan.featured ? "plan--featured" : ""}`}
                  key={plan.name}
                  delay={index as 0 | 1 | 2}
                >
                  {plan.featured && <span className="plan__flag">Paling dipilih</span>}
                  <div className="plan__head">
                    <h3>{plan.name}</h3>
                    <p>{plan.tagline}</p>
                  </div>
                  <div className="plan__price">
                    <strong className="display">
                      {plan.monthly === 0
                        ? "Rp 0"
                        : formatIDR(annual ? plan.yearly : plan.monthly)}
                    </strong>
                    <span>/ bulan</span>
                  </div>
                  <p className="plan__note">
                    {plan.monthly === 0
                      ? "Selamanya gratis"
                      : annual
                        ? "Ditagih tahunan"
                        : "Ditagih bulanan"}
                  </p>
                  {plan.monthly === 0 ? (
                    <a
                      href={whatsappUrl("Halo Sagara, saya ingin bertanya tentang paket layanan.")}
                      target="_blank"
                      rel="noreferrer"
                      className={`btn ${plan.featured ? "btn--lime" : "btn--outline"} btn--block`}
                    >
                      {plan.cta} <ArrowUpRight size={16} />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openCheckout(plan)}
                      className={`btn ${plan.featured ? "btn--lime" : "btn--outline"} btn--block`}
                    >
                      {plan.cta} <ArrowUpRight size={16} />
                    </button>
                  )}
                  <ul className="plan__features">
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <Check size={15} />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              ))}
            </div>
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
            <a href="#produk">Invoice</a>
            <a href="#produk">Analitik</a>
          </div>
          <div className="footer__col">
            <h4>Perusahaan</h4>
            <a href="#cara-kerja">Cara kerja</a>
            <a href="#harga">Harga</a>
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
        open={checkoutPlan !== null}
        onClose={() => {
          if (checkoutBusy) return;
          setCheckoutPlan(null);
        }}
        title={
          checkoutPlan
            ? `Langganan paket ${checkoutPlan.name}`
            : "Langganan Sagara"
        }
        description={
          checkoutPlan
            ? `${annual ? "Ditagih tahunan" : "Ditagih bulanan"} · ${formatIDR(
                annual ? checkoutPlan.yearly * 12 : checkoutPlan.monthly,
              )}`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => setCheckoutPlan(null)}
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
            Pembayaran diproses oleh iPaymu (QRIS, Virtual Account, E-Wallet).
            Data ini dipakai untuk menerbitkan invoice langganan.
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
              type="email"
              className="input"
              value={buyerEmail}
              onChange={(event) => setBuyerEmail(event.target.value)}
              placeholder="nama@email.com"
              autoComplete="email"
              required
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="checkout-phone">
              Nomor WhatsApp <span>opsional</span>
            </label>
            <input
              id="checkout-phone"
              type="tel"
              className="input"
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
