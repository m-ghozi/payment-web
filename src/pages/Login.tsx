import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { usePageMeta } from "../lib/hooks";
import type { DemoCredentials } from "../lib/types";
import { Spinner } from "../components/ui";

export function Login() {
  usePageMeta("Masuk — Sagara");
  const { login, demo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const from = (location.state as { from?: string } | null)?.from || "/app";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoEnabled, setDemoEnabled] = useState(false);
  const [credentials, setCredentials] = useState<DemoCredentials | null>(null);

  useEffect(() => {
    let active = true;
    api.public
      .appConfig()
      .then((config) => {
        if (!active) return;
        setDemoEnabled(config.demoEnabled);
        if (!config.demoEnabled) return;
        api.auth
          .demoCredentials()
          .then((value) => {
            if (active) setCredentials(value);
          })
          .catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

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

  function fillDemo() {
    if (!credentials) return;
    setEmail(credentials.email);
    setPassword(credentials.password);
    setError("");
  }

  async function handleDemo() {
    setDemoBusy(true);
    try {
      await demo();
      toast.success("Akun demo siap", "Semua data sudah disiapkan untuk Anda.");
      navigate("/app", { replace: true });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setDemoBusy(false);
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
              <Link to="/#faq">Butuh bantuan?</Link>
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

      {demoEnabled && (
        <>
          <div className="auth__divider">
            <span>atau</span>
          </div>

          <button
            className="auth__demo"
            type="button"
            onClick={handleDemo}
            disabled={demoBusy}
          >
            <span className="auth__demo-icon">
              <Sparkles size={19} />
            </span>
            <span className="auth__demo-copy">
              <strong>{demoBusy ? "Menyiapkan demo…" : "Jelajahi akun demo"}</strong>
              <small>Lihat dashboard lengkap tanpa mendaftar</small>
            </span>
            <ArrowRight size={18} />
          </button>

          {credentials && (
            <button type="button" className="auth__credentials" onClick={fillDemo}>
              Isi otomatis kredensial demo: <strong>{credentials.email}</strong> /{" "}
              <strong>{credentials.password}</strong>
            </button>
          )}
        </>
      )}

      <p className="auth__switch">
        Belum punya akun? <Link to="/daftar">Buat akun gratis</Link>
      </p>
    </AuthLayout>
  );
}
