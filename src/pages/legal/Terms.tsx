import { Link } from "react-router-dom";
import { LegalLayout } from "./LegalLayout";
import { usePageMeta } from "../../lib/hooks";
import { BUSINESS, siteUrl, whatsappUrl } from "../../lib/legal";

export function Terms() {
  usePageMeta(
    "Syarat & Ketentuan — Sagara",
    "Syarat dan ketentuan penggunaan layanan Sagara, termasuk informasi usaha, pembayaran, dan penyelesaian sengketa.",
  );

  return (
    <LegalLayout
      eyebrow="Dokumen legal"
      title="Syarat & Ketentuan"
      description="Ketentuan yang mengatur penggunaan website dan layanan Sagara."
    >
      <p className="legal__lead">
        Dengan mengakses dan menggunakan website ini, Anda dianggap telah
        membaca, memahami, dan menyetujui seluruh Syarat dan Ketentuan yang
        berlaku.
      </p>

      <section>
        <h2>1. Ketentuan umum</h2>
        <p>
          Syarat dan Ketentuan ini mengatur hubungan antara {BUSINESS.legalName}{" "}
          (&ldquo;Sagara&rdquo;, &ldquo;kami&rdquo;) dengan pengguna website dan
          layanan Sagara (&ldquo;Anda&rdquo;). Dengan mengakses, menggunakan, atau
          menerima layanan, Anda menyatakan telah membaca dan menyetujui
          seluruh ketentuan ini beserta{" "}
          <Link to="/kebijakan-privasi">Kebijakan Privasi</Link> dan{" "}
          <Link to="/kebijakan-refund">Kebijakan Refund</Link>.
        </p>
        <p>
          Jika Anda tidak menyetujui ketentuan ini, mohon tidak menggunakan
          website atau layanan Sagara.
        </p>
      </section>

      <section>
        <h2>2. Informasi perusahaan</h2>
        <p>
          Website ini dioperasikan oleh <strong>{BUSINESS.legalName}</strong>,
          sebuah {BUSINESS.entity.toLowerCase()} yang beroperasi di Indonesia.
        </p>
        <ul>
          {BUSINESS.owner && (
            <li>Nama pemilik/penanggung jawab: {BUSINESS.owner}</li>
          )}
          {BUSINESS.identityNumber && (
            <li>Nomor Identitas (NIK): {BUSINESS.identityNumber}</li>
          )}
          {BUSINESS.nib && <li>Nomor Induk Berusaha (NIB): {BUSINESS.nib}</li>}
          <li>Alamat operasional: {BUSINESS.address}</li>
          <li>
            Email resmi:{" "}
            <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
          </li>
          <li>
            WhatsApp:{" "}
            <a href={whatsappUrl()} target="_blank" rel="noreferrer">
              {BUSINESS.whatsapp}
            </a>
          </li>
          <li>Jam layanan: {BUSINESS.hours}</li>
          <li>Website: {siteUrl()}</li>
        </ul>
      </section>

      <section>
        <h2>3. Deskripsi produk atau layanan</h2>
        <p>
          Sagara menyediakan layanan penagihan dan penerimaan pembayaran
          berbasis web: invoice, tautan pembayaran publik, rekonsiliasi, dan
          laporan penerimaan. Pembayaran pelanggan diproses melalui iPaymu
          sebagai penyedia jasa pembayaran.
        </p>
        <p>
          Batasan layanan:
        </p>
        <ul>
          <li>
            Sagara bukan bank, lembaga penyimpanan dana, atau lembaga penjamin.
            Sagara tidak menyimpan dana pelanggan; pembayaran invoice
            diselesaikan oleh iPaymu ke rekening usaha yang terdaftar.
          </li>
          <li>
            Sagara tidak menjamin ketersediaan setiap metode pembayaran; metode
            dapat berubah sesuai kebijakan iPaymu, bank, atau penyedia e-wallet.
          </li>
          <li>
            Layanan ditujukan untuk kegiatan usaha yang sah di Indonesia.
            Produk atau jasa yang dilarang hukum tidak dapat menggunakan
            layanan Sagara.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Hak dan kewajiban pengguna</h2>
        <p>Anda wajib:</p>
        <ul>
          <li>memberikan informasi yang benar, lengkap, dan terbaru saat bertransaksi;</li>
          <li>menjaga kerahasiaan informasi akses dan segera memberi tahu kami jika terjadi akses tidak sah;</li>
          <li>menggunakan layanan sesuai hukum yang berlaku dan ketentuan penyedia pembayaran;</li>
          <li>memastikan dana yang digunakan berasal dari sumber yang sah.</li>
        </ul>
        <p>Anda dilarang:</p>
        <ul>
          <li>menggunakan Sagara untuk penipuan, pencucian uang, pendanaan terorisme, atau aktivitas ilegal lainnya;</li>
          <li>mengirim spam, menyalahgunakan sistem, atau mencoba mengakses data pengguna lain;</li>
          <li>memalsukan identitas, bukti transaksi, atau informasi usaha.</li>
        </ul>
        <p>
          Kami berhak menolak atau menghentikan layanan bagi pihak yang
          melanggar ketentuan ini, dengan pemberitahuan melalui email atau kanal
          resmi.
        </p>
      </section>

      <section>
        <h2>5. Harga dan pembayaran</h2>
        <ul>
          <li>Semua nilai transaksi dinyatakan dalam Rupiah (IDR).</li>
          <li>
            Pembayaran dapat dilakukan melalui QRIS, Virtual Account, dan
            e-wallet yang tersedia pada halaman pembayaran iPaymu.
          </li>
          <li>
            Biaya layanan pembayaran mengikuti ketentuan iPaymu dan umumnya
            dibebankan kepada pembeli. Rincian biaya ditampilkan sebelum
            pembayaran diselesaikan.
          </li>
          <li>
            Pembayaran dianggap sah setelah dikonfirmasi oleh sistem iPaymu dan
            tercatat pada dashboard Sagara.
          </li>
          <li>
            Jika Sagara menyediakan paket berbayar, harga dan masa berlaku akan
            ditampilkan sebelum Anda berlangganan. Perubahan harga berlaku pada
            periode berikutnya setelah pemberitahuan.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. Pengiriman atau penyelesaian layanan</h2>
        <p>
          Akses ke dashboard hanya diberikan kepada staf Sagara. Status
          pembayaran invoice diperbarui otomatis setelah notifikasi iPaymu
          diterima, umumnya dalam 1–5 menit untuk Virtual Account dan transfer
          bank.
        </p>
        <p>
          Waktu penyelesaian dapat dipengaruhi oleh gangguan jaringan,
          pemeliharaan sistem, hari libur bank, atau kebijakan pihak ketiga.
          Dukungan pelanggan tersedia pada {BUSINESS.hours}.
        </p>
      </section>

      <section>
        <h2>7. Hak kekayaan intelektual</h2>
        <p>
          Seluruh konten dalam website ini, termasuk logo, merek, desain
          antarmuka, teks, dan materi promosi, merupakan milik {BUSINESS.legalName}{" "}
          dan dilindungi hak cipta serta ketentuan hukum yang berlaku. Anda
          dilarang menyalin, memodifikasi, atau menggunakan konten tersebut
          tanpa izin tertulis, kecuali untuk keperluan penggunaan layanan
          secara wajar.
        </p>
      </section>

      <section>
        <h2>8. Pembatasan tanggung jawab</h2>
        <p>
          Layanan disediakan sebagaimana adanya. Sejauh diizinkan hukum, Sagara
          tidak bertanggung jawab atas kerugian yang timbul dari:
        </p>
        <ul>
          <li>penggunaan layanan yang tidak sesuai ketentuan atau instruksi kami;</li>
          <li>gangguan layanan dari pihak ketiga, termasuk iPaymu, bank, dan penyedia e-wallet;</li>
          <li>keterlambatan atau kegagalan akibat jaringan, perangkat, atau force majeure;</li>
          <li>informasi yang tidak akurat yang diberikan pengguna.</li>
        </ul>
        <p>
          Tanggung jawab Sagara atas klaim yang terbukti, sejauh diizinkan
          hukum, dibatasi pada nilai biaya layanan yang dibayarkan kepada Sagara
          dalam tiga bulan terakhir.
        </p>
      </section>

      <section>
        <h2>9. Perubahan ketentuan</h2>
        <p>
          Kami berhak memperbarui Syarat dan Ketentuan ini sewaktu-waktu untuk
          menyesuaikan layanan, teknologi, atau peraturan yang berlaku.
          Perubahan akan diumumkan di halaman ini beserta tanggal pembaruan.
          Kelanjutan penggunaan layanan setelah perubahan dianggap sebagai
          persetujuan Anda.
        </p>
      </section>

      <section>
        <h2>10. Penyelesaian sengketa</h2>
        <p>
          Keluhan dapat diajukan melalui email{" "}
          <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> atau
          WhatsApp{" "}
          <a href={whatsappUrl()} target="_blank" rel="noreferrer">
            {BUSINESS.whatsapp}
          </a>
          . Kami akan merespons dalam {BUSINESS.responseTime}.
        </p>
        <p>
          Kami berupaya menyelesaikan setiap sengketa secara musyawarah dalam
          waktu {BUSINESS.responseTime} sejak keluhan diterima. Apabila tidak
          tercapai kesepakatan, sengketa diselesaikan melalui Pengadilan Negeri
          yang berwenang di wilayah hukum Republik Indonesia sesuai hukum yang
          berlaku.
        </p>
      </section>
    </LegalLayout>
  );
}
