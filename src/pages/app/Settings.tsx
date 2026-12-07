import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bell,
  Building2,
  CheckCircle2,
  CreditCard,
  KeyRound,
  LockKeyhole,
  Mail,
  Phone,
  Play,
  ShieldCheck,
  User,
} from "lucide-react";
import { Avatar, CopyButton, Field, Input, PageHeader, Skeleton, Spinner } from "../../components/ui";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { formatDate } from "../../lib/format";
import { usePageMeta } from "../../lib/hooks";
import type { GatewayTestResult, UserSettings } from "../../lib/types";

const TABS = [
  { value: "profil", label: "Profil", icon: User },
  { value: "notifikasi", label: "Notifikasi", icon: Bell },
  { value: "keamanan", label: "Keamanan", icon: ShieldCheck },
  { value: "gateway", label: "Payment Gateway", icon: CreditCard },
];

export function Settings() {
  usePageMeta("Pengaturan — Sagara");
  const { user, setUser, isDemo } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("profil");

  const { data, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: api.settings.get,
  });

  const { data: gatewayData } = useQuery({
    queryKey: ["settings-gateway"],
    queryFn: api.settings.gateway,
    enabled: tab === "gateway",
  });

  const [testResult, setTestResult] = useState<GatewayTestResult | null>(null);
  const testGateway = useMutation({
    mutationFn: api.settings.testGateway,
    onSuccess: (res) => {
      setTestResult(res);
      if (res.ok) {
        toast.success("Koneksi berhasil", res.message);
      } else {
        toast.error("Koneksi gagal", res.message);
      }
    },
    onError: (err) => toast.error("Pengujian gagal", (err as Error).message),
  });

  const [profile, setProfile] = useState({ name: "", email: "", phone: "", company: "" });
  useEffect(() => {
    if (data?.user) {
      setProfile({
        name: data.user.name,
        email: data.user.email,
        phone: data.user.phone || "",
        company: data.user.company || "",
      });
    }
  }, [data]);

  const updateProfile = useMutation({
    mutationFn: api.settings.updateProfile,
    onSuccess: ({ user: updated }) => {
      setUser(updated);
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      toast.success("Profil diperbarui", "Perubahan sudah disimpan.");
    },
    onError: (error) => toast.error("Gagal", (error as Error).message),
  });

  function handleProfile(event: FormEvent) {
    event.preventDefault();
    updateProfile.mutate(profile);
  }

  const settings = data?.user.settings;
  const updateNotifications = useMutation({
    mutationFn: (payload: Partial<UserSettings>) => api.settings.updateNotifications(payload),
    onSuccess: ({ settings: updated }) => {
      if (user) setUser({ ...user, settings: updated });
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Preferensi disimpan");
    },
    onError: (error) => toast.error("Gagal", (error as Error).message),
  });

  const updateTwoFactor = useMutation({
    mutationFn: (enabled: boolean) => api.settings.setTwoFactor(enabled),
    onSuccess: ({ settings: updated }) => {
      if (user) setUser({ ...user, settings: updated });
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success(updated.twoFactor ? "2FA diaktifkan" : "2FA dinonaktifkan");
    },
  });

  return (
    <div className="page-settings">
      <PageHeader
        eyebrow="Akun"
        title="Pengaturan"
        description="Kelola profil bisnis, preferensi notifikasi, dan keamanan akun Anda."
      />

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Bagian pengaturan">
          {TABS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.value}
                className={tab === item.value ? "is-active" : ""}
                onClick={() => setTab(item.value)}
              >
                <Icon size={17} /> {item.label}
              </button>
            );
          })}
        </nav>

        <div className="settings-content">
          {isLoading || !data ? (
            <Skeleton height={420} />
          ) : tab === "profil" ? (
            <section className="panel panel--white">
              <header className="panel__header">
                <div>
                  <div className="panel__title">Profil bisnis</div>
                  <div className="panel__subtitle">Informasi yang tampil di invoice dan halaman pembayaran</div>
                </div>
              </header>
              <div className="panel__body stack" style={{ gap: 20 }}>
                <div className="profile-head">
                  <Avatar name={user?.name || "User"} color={user?.avatarColor} size="xl" />
                  <div>
                    <strong>{user?.name}</strong>
                    <span>{user?.email}</span>
                    <small>Bergabung {formatDate(user?.createdAt || new Date().toISOString(), "long")}</small>
                  </div>
                  <span className="badge badge--success badge--no-dot">Terverifikasi</span>
                </div>
                <form className="form-grid" onSubmit={handleProfile}>
                  <Field label="Nama lengkap" htmlFor="setName">
                    <div className="input-group">
                      <span className="input-group__icon"><User /></span>
                      <Input id="setName" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} />
                    </div>
                  </Field>
                  <Field label="Email" htmlFor="setEmail">
                    <div className="input-group">
                      <span className="input-group__icon"><Mail /></span>
                      <Input id="setEmail" type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} />
                    </div>
                  </Field>
                  <Field label="Nomor telepon" htmlFor="setPhone">
                    <div className="input-group">
                      <span className="input-group__icon"><Phone /></span>
                      <Input id="setPhone" value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} />
                    </div>
                  </Field>
                  <Field label="Nama bisnis" htmlFor="setCompany">
                    <div className="input-group">
                      <span className="input-group__icon"><Building2 /></span>
                      <Input id="setCompany" value={profile.company} onChange={(event) => setProfile({ ...profile, company: event.target.value })} />
                    </div>
                  </Field>
                  <div className="form-actions form-actions--full">
                    <button className="btn" type="submit" disabled={updateProfile.isPending}>
                      {updateProfile.isPending ? <Spinner /> : <CheckCircle2 size={16} />}
                      Simpan perubahan
                    </button>
                  </div>
                </form>
              </div>
            </section>
          ) : tab === "notifikasi" ? (
            <section className="panel panel--white">
              <header className="panel__header">
                <div>
                  <div className="panel__title">Preferensi notifikasi</div>
                  <div className="panel__subtitle">Pilih informasi yang ingin Anda terima</div>
                </div>
              </header>
              <div className="panel__body">
                {[
                  { key: "emailReceipts", title: "Bukti transaksi email", desc: "Kirim bukti pembayaran otomatis ke email Anda." },
                  { key: "transferAlerts", title: "Peringatan transfer", desc: "Dapatkan notifikasi setiap transfer berhasil atau gagal." },
                  { key: "weeklySummary", title: "Ringkasan mingguan", desc: "Laporan arus kas ringkas setiap Senin pagi." },
                  { key: "productUpdates", title: "Pembaruan produk", desc: "Info fitur baru dan tips penggunaan Sagara." },
                ].map((item) => (
                  <div className="switch-row" key={item.key}>
                    <div className="switch-row__copy">
                      <strong>{item.title}</strong>
                      <span>{item.desc}</span>
                    </div>
                    <button
                      type="button"
                      className="toggle"
                      role="switch"
                      aria-checked={Boolean(settings?.[item.key as keyof UserSettings])}
                      aria-label={item.title}
                      onClick={() =>
                        updateNotifications.mutate({
                          [item.key]: !settings?.[item.key as keyof UserSettings],
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </section>
          ) : tab === "keamanan" ? (
            <div className="stack" style={{ gap: 16 }}>
              <section className="panel panel--white">
                <header className="panel__header">
                  <div>
                    <div className="panel__title">Keamanan akun</div>
                    <div className="panel__subtitle">Jaga akses ke ruang kerja bisnis Anda</div>
                  </div>
                  <ShieldCheck size={19} className="muted" />
                </header>
                <div className="panel__body">
                  <div className="switch-row">
                    <div className="switch-row__copy">
                      <strong>Verifikasi dua langkah (2FA)</strong>
                      <span>Tambahkan lapisan keamanan saat masuk ke akun.</span>
                    </div>
                    <button
                      type="button"
                      className="toggle"
                      role="switch"
                      aria-checked={Boolean(settings?.twoFactor)}
                      aria-label="Verifikasi dua langkah"
                      onClick={() => updateTwoFactor.mutate(!settings?.twoFactor)}
                    />
                  </div>
                  <div className="security-info">
                    <LockKeyhole size={17} />
                    <span>
                      {isDemo
                        ? "Akun demo memakai PIN 123456 dan kata sandi sagara123."
                        : "Jangan bagikan PIN atau kata sandi Anda kepada siapa pun."}
                    </span>
                  </div>
                </div>
              </section>
              <div className="grid grid--2">
                <ChangePin />
                <ChangePassword />
              </div>
            </div>
          ) : (
            <div className="stack" style={{ gap: 20 }}>
              <section className="panel panel--white">
                <header className="panel__header">
                  <div>
                    <div className="panel__title">Integrasi iPaymu Payment Gateway</div>
                    <div className="panel__subtitle">
                      Terima pembayaran invoice & top up secara otomatis dengan QRIS, Virtual Account, dan E-Wallet
                    </div>
                  </div>
                  <span
                    className={`badge ${
                      gatewayData?.isConfigured ? "badge--success" : "badge--warning"
                    }`}
                  >
                    {gatewayData?.isConfigured
                      ? gatewayData.isProduction
                        ? "Aktif (Production)"
                        : "Aktif (Sandbox)"
                      : "Mode Simulasi (Belum Terhubung)"}
                  </span>
                </header>
                <div className="panel__body stack" style={{ gap: 20 }}>
                  <div
                    style={{
                      background: "var(--paper)",
                      padding: "16px 20px",
                      borderRadius: "var(--radius)",
                      border: "1px solid var(--line)",
                    }}
                  >
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                      <div>
                        <span className="muted" style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Gateway Provider</span>
                        <strong style={{ fontSize: 15 }}>iPaymu (Redirect Payment API V2)</strong>
                      </div>
                      <div>
                        <span className="muted" style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Lingkungan (Environment)</span>
                        <strong style={{ fontSize: 15 }}>{gatewayData?.isProduction ? "Production" : "Sandbox (Uji Coba)"}</strong>
                      </div>
                      <div>
                        <span className="muted" style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Nomor VA (Merchant)</span>
                        <code>{gatewayData?.vaMasked || "Belum diatur"}</code>
                      </div>
                      <div>
                        <span className="muted" style={{ fontSize: 12, display: "block", marginBottom: 4 }}>API Key</span>
                        <code>{gatewayData?.apiKeyMasked || "Belum diatur"}</code>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
                      URL Notifikasi Pembayaran (Webhook)
                    </h3>
                    <p className="muted" style={{ fontSize: 13, marginBottom: 10 }}>
                      Masukkan URL ini ke <strong>iPaymu Dashboard &rarr; Integration &rarr; Setting &rarr; Callback URL</strong> agar invoice dan saldo otomatis lunas seketika saat pelanggan membayar:
                    </p>
                    <div className="va-box" style={{ background: "var(--surface)", border: "1px solid var(--line)" }}>
                      <code>{gatewayData?.webhookUrl || `${window.location.origin}/api/webhooks/ipaymu`}</code>
                      <CopyButton
                        value={gatewayData?.webhookUrl || `${window.location.origin}/api/webhooks/ipaymu`}
                        label="Salin URL"
                      />
                    </div>
                  </div>

                  <div>
                    <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>
                      Saluran Pembayaran yang Didukung
                    </h3>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10 }}>
                      {gatewayData?.supportedMethods.map((method, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            padding: "10px 14px",
                            background: "var(--paper)",
                            borderRadius: 8,
                            fontSize: 13,
                          }}
                        >
                          <CheckCircle2 size={16} style={{ color: "var(--accent-forest)", flexShrink: 0 }} />
                          <span>{method}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                      <div>
                        <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Uji Koneksi Kredensial</h3>
                        <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                          Verifikasi apakah Nomor VA dan API Key di file <code>.env</code> aktif dan diterima oleh server iPaymu.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn--sm"
                        disabled={testGateway.isPending}
                        onClick={() => testGateway.mutate()}
                      >
                        {testGateway.isPending ? <Spinner /> : <Play size={14} />}
                        {testGateway.isPending ? "Menguji koneksi…" : "Uji Koneksi iPaymu"}
                      </button>
                    </div>

                    {testResult && (
                      <div
                        style={{
                          padding: "14px 16px",
                          borderRadius: 8,
                          fontSize: 13,
                          background: testResult.ok ? "rgba(16, 185, 129, 0.1)" : "rgba(239, 68, 68, 0.1)",
                          border: `1px solid ${testResult.ok ? "rgba(16, 185, 129, 0.3)" : "rgba(239, 68, 68, 0.3)"}`,
                          color: testResult.ok ? "#065f46" : "#991b1b",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                          {testResult.ok ? (
                            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                          ) : (
                            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                          )}
                          <div>
                            <strong>{testResult.ok ? "Koneksi Berhasil" : `Koneksi Gagal (${testResult.status})`}</strong>
                            <p style={{ marginTop: 4, marginBottom: 0 }}>{testResult.message}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      background: "rgba(11, 79, 108, 0.05)",
                      border: "1px solid rgba(1, 186, 239, 0.2)",
                      borderRadius: "var(--radius)",
                      padding: 16,
                      fontSize: 13,
                      lineHeight: 1.6,
                    }}
                  >
                    <strong>Cara Menghubungkan Akun iPaymu:</strong>
                    <ol style={{ paddingLeft: 20, marginTop: 6, marginBlockEnd: 0 }}>
                      <li>Daftar atau masuk ke <a href="https://my.ipaymu.com" target="_blank" rel="noreferrer" style={{ color: "var(--accent-forest)", fontWeight: 600 }}>iPaymu Dashboard</a> (gunakan <a href="https://sandbox.ipaymu.com" target="_blank" rel="noreferrer" style={{ color: "var(--accent-forest)", fontWeight: 600 }}>Sandbox</a> untuk pengujian).</li>
                      <li>Buka menu <strong>Integration</strong> untuk mendapatkan <code>Nomor VA</code> dan <code>API Key</code>.</li>
                      <li>Salin kredensial tersebut ke file <code>.env</code> di server Anda (<code>IPAYMU_VA</code>, <code>IPAYMU_API_KEY</code>, <code>IPAYMU_IS_PRODUCTION</code>).</li>
                      <li>Daftarkan Webhook URL di atas pada menu <strong>Integration &rarr; Setting &rarr; Callback URL</strong>, lalu pilih format callback <code>application/json</code>.</li>
                      <li>Di mode Production, daftarkan IP server dan domain Anda pada menu pengaturan iPaymu.</li>
                    </ol>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ChangePin() {
  const toast = useToast();
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: (payload: { currentPin: string; newPin: string }) => api.settings.updatePin(payload),
    onSuccess: () => {
      setCurrentPin("");
      setNewPin("");
      setError("");
      toast.success("PIN diperbarui", "Gunakan PIN baru untuk transaksi berikutnya.");
    },
    onError: (caught) => setError((caught as ApiError).message),
  });

  return (
    <form
      className="panel panel--white"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate({ currentPin, newPin });
      }}
    >
      <header className="panel__header">
        <div>
          <div className="panel__title">Ubah PIN</div>
          <div className="panel__subtitle">6 digit angka</div>
        </div>
        <KeyRound size={18} className="muted" />
      </header>
      <div className="panel__body stack" style={{ gap: 14 }}>
        <Field label="PIN saat ini" htmlFor="currentPin">
          <Input id="currentPin" type="password" inputMode="numeric" maxLength={6} value={currentPin} onChange={(event) => setCurrentPin(event.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="PIN baru" htmlFor="newPin">
          <Input id="newPin" type="password" inputMode="numeric" maxLength={6} value={newPin} onChange={(event) => setNewPin(event.target.value.replace(/\D/g, ""))} />
        </Field>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn--sm" type="submit" disabled={mutation.isPending || newPin.length !== 6}>
          Simpan PIN
        </button>
      </div>
    </form>
  );
}

function ChangePassword() {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: (payload: { currentPassword: string; newPassword: string }) =>
      api.settings.updatePassword(payload),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setError("");
      toast.success("Kata sandi diperbarui");
    },
    onError: (caught) => setError((caught as ApiError).message),
  });

  return (
    <form
      className="panel panel--white"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate({ currentPassword, newPassword });
      }}
    >
      <header className="panel__header">
        <div>
          <div className="panel__title">Ubah kata sandi</div>
          <div className="panel__subtitle">Minimal 8 karakter</div>
        </div>
        <LockKeyhole size={18} className="muted" />
      </header>
      <div className="panel__body stack" style={{ gap: 14 }}>
        <Field label="Kata sandi saat ini" htmlFor="currentPassword">
          <Input id="currentPassword" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
        </Field>
        <Field label="Kata sandi baru" htmlFor="newPassword">
          <Input id="newPassword" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
        </Field>
        {error && <div className="form-error">{error}</div>}
        <button className="btn btn--sm" type="submit" disabled={mutation.isPending || newPassword.length < 8}>
          Simpan kata sandi
        </button>
      </div>
    </form>
  );
}
