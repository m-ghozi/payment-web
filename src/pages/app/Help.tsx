import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  CircleHelp,
  Mail,
  MessageCircle,
  Search,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "../../components/ui";
import { usePageMeta } from "../../lib/hooks";
import { BUSINESS } from "../../lib/legal";

const TOPICS = [
  {
    category: "Memulai",
    items: [
      {
        q: "Bagaimana cara menambah saldo?",
        a: "Buka halaman Top up saldo, pilih nominal dan metode pembayaran, lalu ikuti instruksi yang muncul. Pada mode simulator (non-production), Anda dapat langsung menekan tombol simulasi pembayaran.",
        to: "/app/topup",
      },
      {
        q: "Bagaimana cara mengubah PIN?",
        a: "Masuk ke Pengaturan › Keamanan, isi PIN saat ini dan PIN baru yang diinginkan. PIN harus terdiri dari 6 digit angka.",
        to: "/app/pengaturan",
      },
    ],
  },
  {
    category: "Transaksi",
    items: [
      {
        q: "Di mana saya bisa mengunduh bukti transaksi?",
        a: "Buka halaman Transaksi, lalu tekan tombol Ekspor CSV. File berisi seluruh transaksi Anda siap dipakai untuk pembukuan.",
        to: "/app/transaksi",
      },
      {
        q: "Berapa lama transfer diproses?",
        a: "Transfer ke bank lain diproses dalam beberapa menit. Status terbaru selalu terlihat pada halaman Transaksi dan notifikasi.",
        to: "/app/transfer",
      },
    ],
  },
  {
    category: "Invoice",
    items: [
      {
        q: "Apakah klien perlu memiliki akun Sagara?",
        a: "Tidak. Bagikan tautan halaman pembayaran publik dari daftar invoice; klien dapat membayar tanpa mendaftar.",
        to: "/app/invoice",
      },
      {
        q: "Bisakah invoice dibatalkan?",
        a: "Invoice yang belum lunas dapat dibatalkan dari menu opsi pada daftar invoice. Invoice yang sudah dibayar tidak dapat dibatalkan.",
        to: "/app/invoice",
      },
    ],
  },
];

export function Help() {
  usePageMeta("Bantuan — Sagara");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(TOPICS[0].items[0].q);

  const filtered = TOPICS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      `${item.q} ${item.a}`.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="page-help">
      <PageHeader
        eyebrow="Dukungan"
        title="Pusat bantuan"
        description="Jawaban cepat untuk pertanyaan sehari-hari seputar penggunaan Sagara."
      />

      <div className="help-hero">
        <div>
          <span className="eyebrow eyebrow--light">Ada yang bisa kami bantu?</span>
          <h2 className="display">Jangan biarkan pertanyaan menghentikan bisnis Anda.</h2>
          <p>Cari jawaban di bawah atau hubungi tim kami yang siap membantu.</p>
        </div>
        <div className="help-hero__search">
          <Search size={18} />
          <input
            aria-label="Cari bantuan"
            placeholder="Cari topik bantuan…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      <div className="help-layout">
        <div className="help-topics">
          {filtered.length === 0 && (
            <div className="panel panel--white empty-state">
              <span className="empty-state__icon"><Search /></span>
              <h3>Tidak ada hasil</h3>
              <p>Coba kata kunci lain atau hubungi tim dukungan kami.</p>
            </div>
          )}
          {filtered.map((group) => (
            <section className="panel panel--white help-group" key={group.category}>
              <header className="panel__header">
                <div className="panel__title">{group.category}</div>
                <BookOpen size={17} className="muted" />
              </header>
              <div className="panel__body">
                {group.items.map((item) => (
                  <div className="help-item" key={item.q}>
                    <button
                      type="button"
                      aria-expanded={open === item.q}
                      onClick={() => setOpen(open === item.q ? null : item.q)}
                    >
                      <span>{item.q}</span>
                      <ChevronDown size={18} />
                    </button>
                    {open === item.q && (
                      <div className="help-item__answer">
                        <p>{item.a}</p>
                        <Link to={item.to}>Buka halaman terkait <ArrowRight size={14} /></Link>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="help-aside">
          <div className="contact-card">
            <span className="contact-card__icon"><MessageCircle size={20} /></span>
            <h3>Masih butuh bantuan?</h3>
            <p>Tim dukungan kami tersedia pada jam kerja untuk membantu masalah teknis maupun pertanyaan produk.</p>
            <a className="btn btn--lime btn--block" href={`mailto:${BUSINESS.email}`}>
              <Mail size={16} /> Email kami
            </a>
            <div className="contact-card__meta">
              <span>{BUSINESS.email}</span>
              <span>{BUSINESS.hours}</span>
            </div>
          </div>
          <div className="help-note">
            <ShieldCheck size={18} />
            <div>
              <strong>Keamanan adalah prioritas</strong>
              <p>Tim Sagara tidak pernah meminta kata sandi atau PIN Anda. Laporkan aktivitas mencurigakan melalui email.</p>
            </div>
          </div>
          <div className="shortcuts-card">
            <span className="eyebrow">Pintasan keyboard</span>
            <div><span>Cari cepat</span><kbd>⌘ / Ctrl + K</kbd></div>
            <div><span>Tutup dialog</span><kbd>Esc</kbd></div>
            <div><span>Buka notifikasi</span><CircleHelp size={14} /></div>
          </div>
        </aside>
      </div>
    </div>
  );
}
