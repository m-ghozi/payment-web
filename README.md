# Sagara

Platform pembayaran dan arus kas bisnis berbasis **React + Vite** di sisi klien dan **Express** di sisi server. Seluruh antarmuka berbahasa Indonesia dan data disimpan dalam file JSON lokal.

## Menjalankan proyek

Butuh Node.js **20.19+** (atau 22+).

```bash
npm install
npm run dev
```

- Frontend Vite: `http://localhost:5173`
- API Express: `http://localhost:4000`
- Vite mem-proxy `/api` ke port `4000`, sehingga cukup membuka port 5173 saat development.

Untuk mode produksi:

```bash
npm run build
npm start
```

Aplikasi dan API lalu disajikan bersama di `http://localhost:4000`.

Salin `.env.example` menjadi `.env` untuk mengubah port, origin, atau JWT secret. **Wajib set `JWT_SECRET` di produksi.** Store dimulai kosong; akun dibuat lewat halaman Daftar.

## Yang termasuk

- Halaman publik: landings page editorial, masuk, daftar, dan halaman pembayaran invoice publik (`/i/:token`).
- Dashboard terlindungi: ringkasan, transaksi + filter + ekspor CSV, transfer dengan PIN, top up + virtual account, tagihan, invoice + pratinjau, analitik, kartu, pengaturan, notifikasi, dan bantuan.
- Fitur UI: pencarian cepat (`Ctrl/⌘ + K`), panel notifikasi, toast, modal konfirmasi, pagination, grafik Recharts, dan layout responsif dengan sidebar drawer di ponsel.
- API: autentikasi berbasis cookie httpOnly, RBAC sederhana, validasi Zod, rate limiting, dan persistensi JSON.

## Endpoint API

| Method | Path | Fungsi |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/auth/login` | Masuk dengan email & kata sandi |
| `POST` | `/api/auth/register` | Buat akun baru |
| `GET` | `/api/auth/me` | Sesi saat ini |
| `POST` | `/api/auth/logout` | Keluar |
| `GET` | `/api/overview` | Ringkasan dashboard |
| `GET` | `/api/transactions` | Daftar transaksi + filter + pagination |
| `GET` | `/api/transactions/export` | Ekspor CSV |
| `GET` | `/api/transactions/:id` | Detail transaksi |
| `GET` | `/api/contacts` | Daftar kontak |
| `POST` | `/api/transfers` | Buat transfer |
| `GET` | `/api/topups` | Riwayat top up |
| `POST` | `/api/topups` | Buat permintaan top up |
| `POST` | `/api/topups/:id/simulate` | Simulasikan pembayaran top up |
| `GET` | `/api/bills` | Daftar tagihan |
| `POST` | `/api/bills/:id/pay` | Bayar tagihan |
| `GET` | `/api/invoices` | Daftar invoice + ringkasan |
| `POST` | `/api/invoices` | Buat invoice |
| `POST` | `/api/invoices/:id/remind` | Kirim pengingat |
| `POST` | `/api/invoices/:id/cancel` | Batalkan invoice |
| `GET` | `/api/public/invoices/:code` | Detail invoice publik |
| `POST` | `/api/public/invoices/:code/checkout` | Buat sesi checkout iPaymu untuk invoice |
| `GET` | `/api/public/invoices/:code/payment-status` | Cek & sinkronisasi status invoice |
| `GET` | `/api/public/payment-config` | Konfigurasi publik gateway |
| `POST` | `/api/topups/:id/checkout` | Buat sesi checkout iPaymu untuk top up |
| `GET` | `/api/topups/:id/payment-status` | Cek status top up |
| `POST` | `/api/webhooks/ipaymu` | Callback notifikasi dari iPaymu |
| `POST` | `/api/webhooks/ipaymu/simulate` | Simulator callback untuk testing lokal |
| `GET` | `/api/settings/gateway` | Status & konfigurasi payment gateway |
| `GET` | `/api/analytics?range=30d\|90d\|6m\|12m` | Data analitik |
| `GET` | `/api/cards` | Daftar kartu |
| `PATCH` | `/api/cards/:id` | Bekukan kartu / ubah limit |
| `GET` | `/api/settings` | Profil & preferensi |
| `PUT` | `/api/settings/profile` | Ubah profil |
| `PUT` | `/api/settings/notifications` | Ubah preferensi notifikasi |
| `PUT` | `/api/settings/security/*` | Ubah PIN, kata sandi, 2FA |
| `GET` | `/api/notifications` | Daftar notifikasi |
| `PATCH` | `/api/notifications/:id/read` | Tandai dibaca |
| `POST` | `/api/notifications/read-all` | Tandai semua dibaca |

## Integrasi Payment Gateway (iPaymu)

Sagara terintegrasi dengan **iPaymu Payment Gateway (API V2)** untuk memproses pembayaran invoice publik dan top up saldo:

- **iPaymu Redirect Checkout**: Pelanggan diarahkan ke halaman pembayaran iPaymu yang mendukung:
  - QRIS (semua aplikasi pembayaran)
  - Virtual Account (BCA, Mandiri, BNI, BRI, Permata)
  - E-Wallet (GoPay, OVO, DANA, ShopeePay)
  - Kartu Kredit / Debit dan Convenience Store
- **Callback Notifikasi (`/api/webhooks/ipaymu`)**:
  - Verifikasi signature `X-Signature` (HMAC-SHA256 payload terurut dengan Nomor VA sebagai secret).
  - Validasi nominal memakai `sub_total` (nilai tagihan bersih) karena `total`/`amount` sudah termasuk biaya layanan iPaymu.
  - Idempotensi dan update saldo merchant otomatis saat status `berhasil`.
  - Menerima format callback `application/json` maupun `application/x-www-form-urlencoded`.
- **Mode Fleksibel (Live vs Simulator)**:
  - Bila `IPAYMU_VA` atau `IPAYMU_API_KEY` belum diset, aplikasi otomatis berjalan dalam **Mode Simulator** yang memungkinkan pengujian end-to-end tanpa akun iPaymu.
  - Begitu kredensial diisi di `.env`, sistem langsung terhubung ke iPaymu (Sandbox maupun Production).

### Setup Kredensial iPaymu
Tambahkan variabel berikut ke file `.env`:
```env
IPAYMU_VA=0000001234567890
IPAYMU_API_KEY=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
IPAYMU_IS_PRODUCTION=false
# BUYER (default iPaymu) = pembeli menanggung biaya layanan,
# MERCHANT = pembeli membayar tepat sebesar tagihan (biaya dipotong dari settlement).
IPAYMU_FEE_DIRECTION=BUYER
```
Gunakan `PUBLIC_URL` untuk origin publik (return/cancel/callback). iPaymu menolak URL `localhost` dan domain tunnel gratis seperti `trycloudflare.com`, jadi saat pengembangan gunakan Cloudflare Tunnel bernama dengan domain sendiri (mis. `pay.domain-anda.com`).

URL callback yang didaftarkan di iPaymu Dashboard (Integration → Setting → Callback URL):
`https://domain-anda.com/api/webhooks/ipaymu`

> Mode Production iPaymu mewajibkan IP server dan domain terdaftar di dashboard iPaymu.

### Menjalankan Production

- Jalankan dengan `NODE_ENV=production` dan `npm start` (setelah `npm run build`), bukan `npm run dev`.
- `JWT_SECRET` **wajib** diganti dengan nilai acak; server menolak start jika masih memakai default.
- Isi `PUBLIC_URL` dengan URL publik HTTPS dan `IPAYMU_IS_PRODUCTION=true` beserta kredensial production.
- Simulator callback (`/api/webhooks/ipaymu/simulate`) **otomatis nonaktif** di production.
- Store data berada di `server/data/store.json` (atau `DATA_DIR`). Backup harian otomatis disimpan di `<DATA_DIR>/backups/store-YYYY-MM-DD.json` (disimpan 14 hari terakhir). Jangan jalankan lebih dari satu instance yang menulis file yang sama.
- Biaya gateway dan dana bersih (`paid_off`) dicatat terpisah: saldo dikredit sebesar dana bersih, selisih biaya menjadi transaksi `biaya`. Refund dari iPaymu membalik saldo secara idempoten.
- Jalankan `npm test` untuk unit test perhitungan settlement dan penomoran invoice.

### Kesiapan Verifikasi iPaymu

Halaman publik yang wajib aktif sebelum submit verifikasi:

| Halaman | URL | Isi minimum |
|---|---|---|
| FAQ | `/faq` | Layanan, legalitas, cara pakai, perlindungan data, kontak |
| Syarat & Ketentuan | `/syarat-ketentuan` | 10 poin sesuai panduan iPaymu |
| Kebijakan Refund | `/kebijakan-refund` | Ruang lingkup, pembatalan, syarat, prosedur, waktu, metode, kontak |
| Kebijakan Privasi | `/kebijakan-privasi` | Data, tujuan, pembagian, keamanan, retensi, hak pengguna |

Identitas usaha, email, nomor WhatsApp, alamat operasional, NIB, media sosial, dan jam layanan diatur di satu tempat: `src/lib/legal.ts`. Sebelum submit:

- **Ganti nomor WhatsApp placeholder** dan pastikan email/WhatsApp aktif — tim iPaymu dapat menguji kanal ini.
- Isi **alamat operasional lengkap** (jalan, nomor, kelurahan, kota, kode pos), bukan hanya nama kota.
- Isi `owner` (nama pemilik/penanggung jawab sesuai KTP) dan `nib` bila sudah tersedia; keduanya tampil otomatis di halaman legal.
- Isi `socials` bila ada media sosial resmi; kanal ini muncul di FAQ dan footer beranda.

Checklist sebelum submit:
- Domain publik HTTPS aktif dan URL website diisi di dashboard iPaymu.
- IP server statis didaftarkan pada menu Integrasi → Validasi IP.
- Alur checkout invoice/top up benar-benar sampai ke halaman pembayaran iPaymu (bukan simulator).
- Halaman legal dapat dibuka tanpa login dan ditautkan dari footer beranda, halaman masuk, serta halaman invoice publik.
- FAQ, Syarat & Ketentuan, dan Kebijakan Refund memakai identitas serta kanal kontak yang sama.
- Kebijakan Refund mencantumkan jendela pembatalan 1×24 jam dan peran merchant untuk pesanan invoice.

### Pengerasan Production (P0)

- **Webhook fail-closed:** tanpa `IPAYMU_VA`/`IPAYMU_API_KEY`, callback ditolak. Endpoint simulator tetap hanya aktif di luar production.
- **Link invoice publik memakai `publicToken` acak.** Kode invoice (`INV-...`) tidak lagi cukup untuk membuka halaman publik; link lama akan 404 setelah migrasi token saat startup.
- **Endpoint publik disanitasi:** tidak lagi mengembalikan `userId`, email pembeli, reference pembayaran, session ID, atau transaction ID.
- **Pembayaran ganda** (pembayaran kedua untuk invoice/top up yang sudah lunas), pembayaran setelah refund, dan pembayaran untuk invoice yang dibatalkan dicatat di `overpayments` + notifikasi; tidak dikreditkan otomatis dan perlu refund manual.
- **Refund parsial** memakai nominal dari callback dan dibatasi sisa dana bersih; callback refund berulang dengan `trx_id` yang sama idempoten.
- **Rekonsiliasi otomatis:** setiap 5 menit server mencocokkan invoice/top up `menunggu` dengan riwayat transaksi iPaymu (`/history`), sehingga pembayaran tetap tercatat bila callback hilang. Atur `RECONCILE_INTERVAL_MS=0` untuk menonaktifkan.
- **Timeout 15 detik** untuk setiap request ke API iPaymu.
- **Permission store** `0600` dan folder data/backup `0700`.
- **Guard store production:** server menolak start jika store masih berisi akun demo lama (`usr_demo`). Cadangkan, hapus `server/data/store.json`, lalu start ulang.
- Tetap gunakan **iPaymu Sandbox** untuk verifikasi: `IPAYMU_IS_PRODUCTION=false`.

## Struktur

```
src/
  components/        Komponen bersama, shell aplikasi, dan UI transaksi
  contexts/          AuthContext dan ToastContext
  lib/               API client, tipe, formatter, hooks
  pages/             Landing, auth, invoice publik, dan halaman dashboard
  styles/            Design system + stylesheet per area
server/
  routes/            Router Express per domain
  index.js           Entry server + static SPA fallback
  seed.js            Struktur store kosong
  store.js           Persistensi JSON
```

## Verifikasi

```bash
npm run check   # tsc --noEmit
npm run build   # bundle produksi
```

Alur utama sudah diuji di browser nyata (login, pencarian, notifikasi, transfer, top up, pembayaran tagihan, pembuatan dan pembayaran invoice publik, kartu, dan pengaturan) tanpa error runtime.

## Catatan sumber

File `ARCHITECTURE.md`, `PRD (1).md`, dan `SYSTEM_DESIGN.md` yang disebutkan dalam permintaan tidak dapat dibaca di lingkungan ini (permission denied pada level sistem). Karena itu produk di sini dibangun sebagai implementasi mandiri dengan asumsi umum platform pembayaran bisnis Indonesia, bukan turunan literal dari dokumen tersebut. File-file aslinya sengaja tidak diubah.
