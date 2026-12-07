import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Building2, Eye, EyeOff, LockKeyhole, Mail, User } from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { ApiError } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { usePageMeta } from "../lib/hooks";
import { Spinner } from "../components/ui";

export function Register() {
  usePageMeta("Buat akun — Sagara");
  const { register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!agree) {
      setError("Setujui ketentuan layanan untuk melanjutkan.");
      return;
    }
    setBusy(true);
    try {
      await register({ name, company, email, password });
      toast.success("Akun berhasil dibuat", "Ruang kerja Sagara siap digunakan.");
      navigate("/app", { replace: true });
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Gagal membuat akun. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      heading="Buat akun bisnis"
      intro="Gratis selamanya untuk mulai. Tanpa kartu kredit, tanpa ribet."
      sideTitle="Langkah pertama lebih mudah"
    >
      <form className="auth__form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field__label" htmlFor="name">
            Nama lengkap
          </label>
          <div className="input-group">
            <span className="input-group__icon">
              <User />
            </span>
            <input
              id="name"
              className="input"
              placeholder="Nama Anda"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </div>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="company">
            Nama bisnis <span>Opsional</span>
          </label>
          <div className="input-group">
            <span className="input-group__icon">
              <Building2 />
            </span>
            <input
              id="company"
              className="input"
              placeholder="Contoh: Laras Kopi Nusantara"
              value={company}
              onChange={(event) => setCompany(event.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="email">
            Email bisnis
          </label>
          <div className="input-group">
            <span className="input-group__icon">
              <Mail />
            </span>
            <input
              id="email"
              type="email"
              className="input"
              placeholder="nama@perusahaan.id"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="password">
            Kata sandi <span>Minimal 8 karakter</span>
          </label>
          <div className="input-group">
            <span className="input-group__icon">
              <LockKeyhole />
            </span>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              className="input"
              placeholder="Buat kata sandi kuat"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <span className="input-group__suffix">
              <button
                className="password-toggle"
                type="button"
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </button>
            </span>
          </div>
        </div>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={agree}
            onChange={(event) => setAgree(event.target.checked)}
          />
          <span>
            Saya menyetujui{" "}
            <Link
              to="/syarat-ketentuan"
              onClick={(event) => event.stopPropagation()}
            >
              Syarat &amp; Ketentuan
            </Link>{" "}
            dan{" "}
            <Link
              to="/kebijakan-privasi"
              onClick={(event) => event.stopPropagation()}
            >
              Kebijakan Privasi
            </Link>{" "}
            Sagara.
          </span>
        </label>
        {error && <p className="auth__error">{error}</p>}
        <button className="btn btn--block btn--lg" type="submit" disabled={busy}>
          {busy ? <Spinner /> : null}
          {busy ? "Membuat akun…" : "Buat akun gratis"}
          {!busy && <ArrowRight size={17} />}
        </button>
      </form>

      <p className="auth__switch">
        Sudah punya akun? <Link to="/masuk">Masuk sekarang</Link>
      </p>
    </AuthLayout>
  );
}
