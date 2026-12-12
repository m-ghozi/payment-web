import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, QrCode, ShieldCheck, XCircle } from "lucide-react";
import { Logo } from "../components/Logo";
import { Spinner } from "../components/ui";
import { usePageMeta } from "../lib/hooks";
import { startIpaymuCheckout } from "../lib/ipaymu";
import { BUSINESS } from "../lib/legal";

/**
 * Halaman uji integrasi pembayaran langganan via iPaymu.
 *
 * Halaman ini meniru alur checkout paket langganan (Tumbuh, bulanan) melalui
 * endpoint /api/public/subscribe, sehingga pembayaran uji memanggil iPaymu
 * dengan rincian paket dan periode langganan.
 */
export function PaymentDemo() {
  usePageMeta(
    "Uji pembayaran langganan — Sagara",
    "Coba alur berlangganan Sagara melalui iPaymu dengan paket Tumbuh.",
  );
  const [params] = useSearchParams();
  const status = params.get("status");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/public/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: "tumbuh",
          billing: "monthly",
          name,
          email,
          password,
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
      setError(
        caught instanceof Error ? caught.message : "Gagal memulai pembayaran.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="demo-page" id="main-content">
      <div className="container demo-page__inner">
        <header className="demo-page__top">
          <Link to="/" className="demo-page__brand" aria-label="Kembali ke beranda Sagara">
            <Logo />
          </Link>
          <Link to="/" className="demo-page__back">
            <ArrowLeft size={15} /> Kembali ke beranda
          </Link>
        </header>

        <section className="demo-card">
          <span className="demo-card__badge">
            <QrCode size={16} /> Uji integrasi iPaymu
          </span>
          <h1 className="display">Coba alur pembayaran Sagara</h1>
          <p className="demo-card__lead">
            Paket Tumbuh dari Sagara dikenakan Rp 149.000 untuk satu bulan.
            Pembayaran diproses melalui iPaymu. Untuk meninjau alurnya,
            cukup lanjutkan sampai halaman checkout iPaymu. Di lingkungan
            production, menyelesaikan pembayaran akan menagih Anda.
          </p>

          {status === "finish" && (
            <div className="demo-card__notice demo-card__notice--ok">
              <CheckCircle2 size={17} />
              <span>
                Terima kasih. Jika pembayaran berhasil, statusnya tercatat pada
                log iPaymu dan dashboard Sagara.
              </span>
            </div>
          )}
          {status === "cancel" && (
            <div className="demo-card__notice demo-card__notice--warn">
              <XCircle size={17} />
              <span>Pembayaran dibatalkan. Anda dapat mencoba lagi kapan saja.</span>
            </div>
          )}

          <form className="demo-card__form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label className="field__label" htmlFor="demo-name">
                Nama
              </label>
              <input
                id="demo-name"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nama Anda"
                minLength={2}
                maxLength={100}
                autoComplete="name"
                required
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="demo-email">
                Email
              </label>
              <input
                id="demo-email"
                type="email"
                className="input"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@email.com"
                autoComplete="email"
                required
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="demo-password">Kata sandi akun</label>
              <input
                id="demo-password"
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                minLength={12}
                maxLength={72}
                required
              />
              <p>Gunakan minimal 12 karakter. Jika sudah berlangganan, gunakan kata sandi akun Anda.</p>
            </div>
            {error && <p className="field__error">{error}</p>}
            <button type="submit" className="btn btn--lime btn--lg btn--block" disabled={busy}>
              {busy ? (
                <>
                  <Spinner /> Menghubungkan iPaymu…
                </>
              ) : (
                <>Bayar Rp 149.000 via iPaymu</>
              )}
            </button>
          </form>

          <p className="demo-card__foot">
            <ShieldCheck size={14} /> Transaksi diproses oleh iPaymu. Butuh
            bantuan? <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
          </p>
          <p className="demo-card__legal">
            Dengan melanjutkan, Anda menyetujui{" "}
            <Link to="/syarat-ketentuan">Syarat &amp; Ketentuan</Link> dan{" "}
            <Link to="/kebijakan-refund">Kebijakan Refund</Link> Sagara.
          </p>
        </section>
      </div>
    </main>
  );
}
