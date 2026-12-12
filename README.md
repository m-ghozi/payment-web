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

Salin `.env.example` menjadi `.env` untuk mengubah port, origin, atau JWT secret. **Wajib set `JWT_SECRET` di produksi.** Store dimulai kosong; akun owner pertama dibuat dari environment. Pelanggan membuat akun melalui checkout langganan.

## Akun owner

Untuk membuat akun owner Sagara, set variabel berikut di `.env`:

```env
OWNER_EMAIL=owner@sagara.id
OWNER_PASSWORD=minimal-8-karakter
OWNER_NAME=Sagara Admin
OWNER_COMPANY=Sagara
```

Saat `store.json` masih kosong, server membuat akun owner otomatis. Jika store sudah berisi user, variabel ini tidak mengubah apa pun.

## Yang termasuk

- Halaman publik: landing page, halaman masuk, dan halaman pembayaran invoice publik (`/i/:token`).
- Dashboard: ringkasan, transaksi + filter + ekspor CSV, invoice + pratinjau, analitik, pengaturan, notifikasi, dan bantuan.
- Fitur UI: pencarian cepat (`Ctrl/⌘ + K`), panel notifikasi, toast, modal konfirmasi, pagination, grafik Recharts, dan layout responsif dengan sidebar drawer di ponsel.
- API: autentikasi berbasis cookie httpOnly, validasi Zod, rate limiting, dan persistensi JSON.

## Model produk

Sagara adalah **merchant tunggal**. Tagihan langganan diterbitkan atas nama Sagara dan dibayar melalui akun iPaymu Sagara. Pelanggan mengelola invoice bisnis mereka dari dashboard masing-masing. Tidak ada wallet, top up, transfer, kartu, atau tagihan; platform tidak menyimpan dana pelanggan.

## Endpoint API

| Method | Path | Fungsi |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/auth/login` | Masuk dengan email & kata sandi |
| `GET` | `/api/auth/me` | Sesi saat ini |
| `POST` | `/api/auth/logout` | Keluar |
| `GET` | `/api/overview` | Ringkasan dashboard |
| `GET` | `/api/transactions` | Daftar transaksi + filter + pagination |
| `GET` | `/api/transactions/export` | Ekspor CSV |
| `GET` | `/api/transactions/:id` | Detail transaksi |
| `GET` | `/api/invoices` | Daftar invoice + ringkasan |
| `POST` | `/api/invoices` | Buat invoice |
| `POST` | `/api/invoices/:id/remind` | Kirim pengingat |
| `POST` | `/api/invoices/:id/cancel` | Batalkan invoice |
| `GET` | `/api/public/invoices/:code` | Detail invoice publik |
| `POST` | `/api/public/invoices/:code/checkout` | Buat sesi checkout iPaymu untuk invoice |
| `GET` | `/api/public/invoices/:code/payment-status` | Cek & sinkronisasi status invoice |
| `POST` | `/api/public/subscribe` | Checkout langganan (paket/langganan) langsung ke iPaymu |
| `POST` | `/api/public/demo-checkout` | Uji integrasi iPaymu Rp 1.000, hanya di lingkungan pengembangan dengan gateway sandbox |
| `GET` | `/api/public/payment-config` | Konfigurasi publik gateway |
| `POST` | `/api/webhooks/ipaymu` | Callback notifikasi dari iPaymu |
| `POST` | `/api/webhooks/ipaymu/simulate` | Simulator callback untuk testing lokal |
| `GET` | `/api/settings/gateway` | Status & konfigurasi payment gateway |
| `GET` | `/api/analytics?range=30d\|90d\|6m\|12m` | Data analitik |
| `GET` | `/api/settings` | Profil & preferensi |
| `PUT` | `/api/settings/profile` | Ubah profil |
| `PUT` | `/api/settings/notifications` | Ubah preferensi notifikasi |
| `PUT` | `/api/settings/security/password` | Ubah kata sandi |
| `GET` | `/api/notifications` | Daftar notifikasi |
| `PATCH` | `/api/notifications/:id/read` | Tandai dibaca |
| `POST` | `/api/notifications/read-all` | Tandai semua dibaca |

## Integrasi Payment Gateway (iPaymu)

Sagara terintegrasi dengan **iPaymu Payment Gateway (API V2)** untuk memproses pembayaran invoice publik:

- **iPaymu Redirect Checkout**: Pelanggan diarahkan ke halaman pembayaran iPaymu yang mendukung:
  - QRIS (semua aplikasi pembayaran)
  - Virtual Account (BCA, Mandiri, BNI, BRI, Permata)
  - E-Wallet (GoPay, OVO, DANA, ShopeePay)
  - Kartu Kredit / Debit dan Convenience Store
- **Callback Notifikasi (`/api/webhooks/ipaymu`)**:
  - Verifikasi signature `X-Signature` (HMAC-SHA256 payload terurut dengan Nomor VA sebagai secret).
  - Validasi nominal memakai `sub_total` (nilai tagihan bersih) karena `total`/`amount` sudah termasuk biaya layanan iPaymu.
  - Idempotensi dan pencatatan penerimaan otomatis saat status `berhasil`.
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
- Biaya gateway dan dana bersih (`paid_off`) dicatat terpisah: penerimaan bersih dicatat, selisih biaya menjadi transaksi `biaya`. Refund dari iPaymu membalik penerimaan secara idempoten.
- Jalankan `npm test` untuk unit test perhitungan settlement dan penomoran invoice.

Pelanggan menentukan email dan kata sandi saat checkout paket. Login aktif setelah pembayaran dikonfirmasi dan berakhir saat periode langganan habis. Perpanjangan memakai email dan kata sandi akun yang sama.

### Pencatatan keuangan

Gunakan **Transaksi → Catat transaksi** untuk pemasukan atau pengeluaran harian. Untuk pembayaran invoice, gunakan **Invoice → Catat pelunasan** agar pemasukan tercatat sekali dan muncul di laporan. Pelunasan manual mencatat pembayaran penuh yang sudah diterima bisnis penerbit invoice. iPaymu memproses biaya langganan software Sagara.

### Kesiapan Verifikasi iPaymu

Halaman publik yang wajib aktif sebelum submit verifikasi:

| Halaman | URL | Isi minimum |
|---|---|---|
| FAQ | `/faq` | Layanan, legalitas, cara pakai, perlindungan data, kontak |
| Syarat & Ketentuan | `/syarat-ketentuan` | 10 poin sesuai panduan iPaymu |
| Kebijakan Refund | `/kebijakan-refund` | Ruang lingkup, pembatalan, syarat, prosedur, waktu, metode, kontak |
| Kebijakan Privasi | `/kebijakan-privasi` | Data, tujuan, pembagian, keamanan, retensi, hak pengguna |
| Uji pembayaran | `/uji-pembayaran` | Checkout langganan (paket Tumbuh, bulanan) langsung ke iPaymu |

Identitas usaha, email, nomor WhatsApp, alamat operasional, NIB, media sosial, dan jam layanan diatur di satu tempat: `src/lib/legal.ts`. Sebelum submit:

- **Ganti nomor WhatsApp placeholder** dan pastikan email/WhatsApp aktif — tim iPaymu dapat menguji kanal ini.
- Isi **alamat operasional lengkap** (jalan, nomor, kelurahan, kota, kode pos), bukan hanya nama kota.
- Isi `owner` (nama pemilik/penanggung jawab sesuai KTP) dan `identityNumber` (NIK, boleh tersamar) — keduanya tampil otomatis di halaman legal.
- Isi `socials` bila ada media sosial resmi; kanal ini muncul di FAQ dan footer beranda.

Checklist sebelum submit:
- Domain publik HTTPS aktif dan URL website diisi di dashboard iPaymu.
- IP server statis didaftarkan pada menu Integrasi → Validasi IP.
- Alur checkout langganan benar-benar sampai ke halaman pembayaran iPaymu (bukan simulator), dan halaman `/uji-pembayaran` dapat dipakai reviewer untuk menguji integrasi. Checkout iPaymu hanya tersedia untuk tagihan paket langganan Sagara. Untuk invoice umum, pembayar menghubungi penerbit invoice.
- Halaman legal dapat dibuka tanpa login dan ditautkan dari footer beranda, halaman masuk, serta halaman invoice publik.
- FAQ, Syarat & Ketentuan, dan Kebijakan Refund memakai identitas serta kanal kontak yang sama.
- Kebijakan Refund mencantumkan jendela pembatalan 1×24 jam dan peran Sagara untuk pesanan invoice.

### Pengerasan Production (P0)

- **Webhook fail-closed:** tanpa `IPAYMU_VA`/`IPAYMU_API_KEY`, callback ditolak. Endpoint simulator tetap hanya aktif di luar production.
- **Link invoice publik memakai `publicToken` acak.** Kode invoice (`INV-...`) tidak lagi cukup untuk membuka halaman publik; link lama akan 404 setelah migrasi token saat startup.
- **Endpoint publik disanitasi:** tidak lagi mengembalikan `userId`, email pembeli, reference pembayaran, session ID, atau transaction ID.
- **Pembayaran ganda** (pembayaran kedua untuk invoice yang sudah lunas), pembayaran setelah refund, dan pembayaran untuk invoice yang dibatalkan dicatat di `overpayments` + notifikasi; tidak dikreditkan otomatis dan perlu refund manual.
- **Refund parsial** memakai nominal dari callback dan dibatasi sisa dana bersih; callback refund berulang dengan `trx_id` yang sama idempoten.
- **Rekonsiliasi otomatis:** setiap 5 menit server mencocokkan invoice `menunggu` dengan riwayat transaksi iPaymu (`/history`), sehingga pembayaran tetap tercatat bila callback hilang. Atur `RECONCILE_INTERVAL_MS=0` untuk menonaktifkan.
- **Timeout 30 detik** untuk setiap request ke API iPaymu.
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

Alur utama sudah diuji di browser nyata (login, pencarian, notifikasi, pembuatan dan pembayaran invoice publik, dan pengaturan) tanpa error runtime.

## Catatan sumber

File `ARCHITECTURE.md`, `PRD (1).md`, dan `SYSTEM_DESIGN.md` yang disebutkan dalam permintaan tidak dapat dibaca di lingkungan ini (permission denied pada level sistem). Karena itu produk di sini dibangun sebagai implementasi mandiri dengan asumsi umum platform pembayaran bisnis Indonesia, bukan turunan literal dari dokumen tersebut. File-file aslinya sengaja tidak diubah.
