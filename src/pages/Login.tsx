import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { ApiError } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { usePageMeta } from "../lib/hooks";
import { BUSINESS } from "../lib/legal";
import { Spinner } from "../components/ui";

export function Login() {
  usePageMeta("Masuk — Sagara");
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const from = (location.state as { from?: string } | null)?.from || "/app";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
      toast.success("Selamat datang kembali", "Anda sudah masuk ke ruang kerja.");
      navigate(from, { replace: true });
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Gagal masuk. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      heading="Masuk ke Sagara"
      intro="Kelola alur keuangan bisnis Anda dari satu ruang kerja."
    >
      <form className="auth__form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field__label" htmlFor="email">
            Alamat email
          </label>
          <div className="input-group">
            <span className="input-group__icon">
              <Mail />
            </span>
            <input
              id="email"
              type="email"
              className={`input ${error ? "input--error" : ""}`}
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
            Kata sandi
            <span>
              <Link to="/faq">Butuh bantuan?</Link>
            </span>
          </label>
          <div className="input-group">
            <span className="input-group__icon">
              <LockKeyhole />
            </span>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              className={`input ${error ? "input--error" : ""}`}
              placeholder="Masukkan kata sandi"
              autoComplete="current-password"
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
        {error && <p className="auth__error">{error}</p>}
        <button className="btn btn--block btn--lg" type="submit" disabled={busy}>
          {busy ? <Spinner /> : null}
          {busy ? "Memeriksa…" : "Masuk"}
          {!busy && <ArrowRight size={17} />}
        </button>
      </form>

      <p className="auth__switch">
        Butuh akses dashboard? Hubungi{" "}
        <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>.
      </p>
    </AuthLayout>
  );
}
