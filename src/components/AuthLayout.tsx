import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, ShieldCheck } from "lucide-react";
import { Logo } from "./Logo";
import { Reveal } from "./Reveal";

export function AuthLayout({
  children,
  heading,
  intro,
  sideTitle,
}: {
  children: ReactNode;
  heading: string;
  intro: string;
  sideTitle?: string;
}) {
  return (
    <main className="auth" id="main-content">
      <section className="auth__aside">
        <div className="auth__aside-top">
          <Logo inverse />
          <span className="auth__aside-tag">Ruang kerja keuangan</span>
        </div>
        <div className="auth__aside-body">
          <Reveal>
            <span className="eyebrow eyebrow--light">
              {sideTitle || "Kembali ke hal yang penting"}
            </span>
            <h2 className="display">
              Keuangan yang
              <br />
              <em>terasa ringan.</em>
            </h2>
            <p>
              Semua pembayaran, transfer, dan tagihan berkumpul di satu
              tempat—supaya Anda bisa fokus membangun bisnis.
            </p>
          </Reveal>
          <div className="auth__aside-card">
            <div className="auth__aside-card-top">
              <span>Arus kas bulan ini</span>
              <span className="auth__aside-badge">+18,4%</span>
            </div>
            <strong className="display">Rp 96,8 jt</strong>
            <div className="auth__aside-bars">
              {[38, 52, 46, 64, 58, 78, 88].map((height, index) => (
                <i key={index} style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="auth__aside-card-foot">
              <span>Pemasukan</span>
              <span>Pengeluaran</span>
              <span>Bersih</span>
            </div>
          </div>
          <ul className="auth__points">
            <li>
              <Check size={15} /> Tanpa biaya untuk mulai
            </li>
            <li>
              <Check size={15} /> Siap digunakan dalam 3 menit
            </li>
            <li>
              <Check size={15} /> Data terlindungi dan terenkripsi
            </li>
          </ul>
        </div>
        <div className="auth__aside-foot">
          <ShieldCheck size={16} />
          <span>Pembayaran diproses aman melalui iPaymu</span>
          <Link to="/" aria-label="Kembali ke beranda">
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>

      <section className="auth__main">
        <div className="auth__form-wrap">
          <div className="auth__mobile-logo">
            <Logo />
          </div>
          <h1>{heading}</h1>
          <p className="auth__intro">{intro}</p>
          {children}
          <p className="auth__legal">
            <Link to="/faq">FAQ</Link>
            <span>·</span>
            <Link to="/syarat-ketentuan">Syarat &amp; Ketentuan</Link>
            <span>·</span>
            <Link to="/kebijakan-refund">Kebijakan Refund</Link>
            <span>·</span>
            <Link to="/kebijakan-privasi">Kebijakan Privasi</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
