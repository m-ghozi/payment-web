import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowLeft, Mail, MessageCircle, ShieldCheck } from "lucide-react";
import { Logo } from "../../components/Logo";
import { BUSINESS, whatsappUrl } from "../../lib/legal";

const NAV = [
  { to: "/faq", label: "FAQ" },
  { to: "/syarat-ketentuan", label: "Syarat & Ketentuan" },
  { to: "/kebijakan-refund", label: "Kebijakan Refund" },
  { to: "/kebijakan-privasi", label: "Kebijakan Privasi" },
];

interface LegalLayoutProps {
  eyebrow: string;
  title: string;
  description: string;
  updated?: string;
  children: ReactNode;
}

export function LegalLayout({
  eyebrow,
  title,
  description,
  updated = BUSINESS.lastUpdated,
  children,
}: LegalLayoutProps) {
  return (
    <div className="legal">
      <header className="legal__header">
        <div className="container legal__header-inner">
          <Logo />
          <nav className="legal__nav" aria-label="Halaman legal">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => (isActive ? "is-active" : undefined)}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <Link className="legal__back" to="/">
            <ArrowLeft size={15} /> Beranda
          </Link>
        </div>
      </header>

      <main className="legal__main" id="main-content">
        <div className="container legal__hero">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
          <small>Terakhir diperbarui: {updated}</small>
        </div>

        <div className="container legal__body">
          <article className="legal__article">{children}</article>

          <aside className="legal__aside">
            <div className="legal__contact-card">
              <span className="legal__contact-icon">
                <ShieldCheck size={18} />
              </span>
              <h2>Butuh bantuan?</h2>
              <p>
                Tim Sagara siap membantu pertanyaan tentang layanan, pembayaran,
                atau dokumen legal ini.
              </p>
              <a href={`mailto:${BUSINESS.email}`}>
                <Mail size={15} /> {BUSINESS.email}
              </a>
              <a href={whatsappUrl()} target="_blank" rel="noreferrer">
                <MessageCircle size={15} /> WhatsApp
              </a>
              <small>{BUSINESS.hours}</small>
            </div>

            <nav className="legal__aside-nav" aria-label="Dokumen legal">
              <span>Dokumen</span>
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => (isActive ? "is-active" : undefined)}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </aside>
        </div>
      </main>

      <footer className="legal__footer">
        <div className="container legal__footer-inner">
          <div>
            <strong>{BUSINESS.brand}</strong>
            <span>
              {BUSINESS.entity} · {BUSINESS.address}
            </span>
          </div>
          <div className="legal__footer-links">
            {NAV.map((item) => (
              <Link key={item.to} to={item.to}>
                {item.label}
              </Link>
            ))}
            <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
