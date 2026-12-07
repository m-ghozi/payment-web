import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CreditCard,
  Menu,
  Play,
  QrCode,
  ReceiptText,
  Send,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { Reveal } from "../components/Reveal";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { usePageMeta } from "../lib/hooks";
import { formatIDR } from "../lib/format";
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
    cta: "Mulai gratis",
  },
  {
    name: "Tumbuh",
    tagline: "Untuk tim yang mulai scaling.",
    monthly: 149_000,
    yearly: 119_000,
    features: [
      "Semua fitur paket Mulai",
      "Transfer tanpa batas",
      "Invoice & tagihan otomatis",
      "Analitik arus kas penuh",
      "Kartu virtual & fisik",
      "Dukungan prioritas",
    ],
    cta: "Coba 14 hari",
    featured: true,
  },
  {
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
    cta: "Hubungi kami",
  },
];

const FAQS = [
  {
    q: "Apakah Sagara bisa dipakai tanpa biaya?",
    a: "Bisa. Paket Mulai selalu gratis dan mencakup penerimaan pembayaran dasar, 25 transaksi per bulan, serta riwayat 30 hari. Anda baru perlu berlangganan saat volume transaksi dan kebutuhan fitur bertambah.",
  },
  {
    q: "Berapa lama dana masuk ke saldo Sagara?",
    a: "Pembayaran QRIS dan e-wallet biasanya langsung tercatat. Virtual account dan transfer bank diverifikasi otomatis dalam 1–5 menit. Semua status terlihat real-time di halaman transaksi.",
  },
  {
    q: "Apakah data keuangan kami aman?",
    a: "Sagara menggunakan autentikasi berbasis sesi, enkripsi data dalam perjalanan, PIN transaksi, serta jejak audit untuk setiap perubahan penting. Akses dibatasi secara ketat sesuai peran tim Anda.",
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
    title: "Buat akun bisnis",
    body: "Isi identitas usaha, atur PIN keamanan, dan ruang kerja Anda siap dalam beberapa menit.",
  },
  {
    n: "02",
    title: "Hubungkan alur uang",
    body: "Terima pembayaran, tambahkan rekening tujuan, dan Atur tagihan rutin dalam satu tempat.",
  },
  {
    n: "03",
    title: "Lihat gambaran besarnya",
    body: "Analitik merangkum pemasukan, pengeluaran, dan tren arus kas tanpa perlu spreadsheet.",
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
    "Sagara menyatukan penerimaan pembayaran, transfer, tagihan, invoice, dan analitik keuangan bisnis dalam satu ruang kerja yang tenang dan cepat.",
  );
  const navigate = useNavigate();
  const toast = useToast();
  const { user, demo } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [annual, setAnnual] = useState(false);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [starting, setStarting] = useState(false);

  async function startDemo() {
    setStarting(true);
    try {
      await demo();
      toast.success("Akun demo siap", "Selamat datang di ruang kerja Sagara.");
      navigate("/app");
    } catch (error) {
      toast.error("Gagal membuka akun demo", (error as Error).message);
    } finally {
      setStarting(false);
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
                <Link className="btn btn--lime" to="/daftar">
                  Mulai gratis <ArrowUpRight size={16} />
                </Link>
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
              <Link
                className="btn btn--lime"
                to="/daftar"
                onClick={() => setMenuOpen(false)}
              >
                Mulai gratis
              </Link>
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
                  Terima pembayaran, kirim dana, kelola tagihan, dan pahami
                  keuangan dalam satu ruang kerja yang tenang—dirancang untuk
                  bisnis yang bergerak cepat.
                </p>
              </Reveal>
              <Reveal delay={3}>
                <div className="hero__actions">
                  <Link className="btn btn--lime btn--lg" to="/daftar">
                    Buka akun gratis <ArrowUpRight size={18} />
                  </Link>
                  <button
                    className="btn btn--dark-outline btn--lg"
                    type="button"
                    onClick={startDemo}
                    disabled={starting}
                  >
                    <Play size={15} fill="currentColor" />
                    {starting ? "Menyiapkan…" : "Coba akun demo"}
                  </button>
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
                  <span>Saldo tersedia</span>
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
                    ["Transfer ke Budi S.", "− Rp 1.500.000"],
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
                  Penerimaan pembayaran <i>✦</i> Transfer instan <i>✦</i> Invoice
                  pintar <i>✦</i> Tagihan otomatis <i>✦</i> Analitik real-time{" "}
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
                    e-wallet. Pembayaran langsung masuk ke saldo bisnis Anda.
                  </p>
                  <Link to="/daftar" className="text-link">
                    Jelajahi penerimaan <ArrowUpRight size={15} />
                  </Link>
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
                <span className="bento__number">02 / TRANSFER</span>
                <div className="bento__icon">
                  <Send size={22} />
                </div>
                <h3>Kirim dana tanpa drama</h3>
                <p>
                  Simpan kontak, kirim pembayaran dengan PIN, dan bukti
                  transaksi tersimpan otomatis.
                </p>
                <div className="contact-chips">
                  <span>Budi S.</span>
                  <span>Siti R.</span>
                  <span>+3</span>
                </div>
              </Reveal>

              <Reveal className="bento__card" delay={1}>
                <span className="bento__number">03 / TAGIHAN</span>
                <div className="bento__icon">
                  <ReceiptText size={22} />
                </div>
                <h3>Tagihan tidak terlewat</h3>
                <p>
                  Listrik, internet, dan BPJS dipantau dalam satu daftar dengan
                  pengingat sebelum jatuh tempo.
                </p>
                <div className="bill-mini">
                  <span>PLN</span>
                  <i />
                  <strong>3 hari</strong>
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
                  <Link to="/daftar" className="text-link">
                    Lihat analitik <ArrowUpRight size={15} />
                  </Link>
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
                  <span className="bento__number">05 / KONTROL</span>
                  <div className="bento__icon">
                    <CreditCard size={22} />
                  </div>
                  <h3>Kartu dengan aturan jelas</h3>
                  <p>
                    Kartu virtual dan fisik terhubung ke saldo bisnis. Bekukan
                    kapan saja dan tetapkan limit bulanan dalam hitungan detik.
                  </p>
                </div>
                <div className="bento__art">
                  <div className="card-mini-bento">
                    <span>limit / bulan</span>
                    <strong>Rp 25 jt</strong>
                    <i />
                    <small>34% terpakai dari limit kartu</small>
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
              <Link className="btn btn--lime" to="/daftar">
                Mulai sekarang <ArrowRight size={17} />
              </Link>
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
              {PLANS.map((plan, index) => (
                <Reveal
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
                  <Link
                    to={plan.name === "Skala" ? "/daftar" : "/daftar"}
                    className={`btn ${plan.featured ? "btn--lime" : "btn--outline"} btn--block`}
                  >
                    {plan.cta} <ArrowUpRight size={16} />
                  </Link>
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
                Buka akun gratis dalam hitungan menit, atau jelajahi dulu
                ruang kerja kami dengan akun demo.
              </p>
              <div className="final-cta__actions">
                <Link className="btn btn--lime btn--lg" to="/daftar">
                  Mulai gratis <ArrowUpRight size={18} />
                </Link>
                <button className="btn btn--dark-outline btn--lg" type="button" onClick={startDemo}>
                  Coba demo <Play size={15} />
                </button>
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
            <Link to="/app">Dashboard</Link>
            <Link to="/daftar">Penerimaan</Link>
            <Link to="/daftar">Transfer</Link>
            <Link to="/daftar">Invoice</Link>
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
    </div>
  );
}
