import { Link } from "react-router-dom";
import { LegalLayout } from "./LegalLayout";
import { usePageMeta } from "../../lib/hooks";
import { BUSINESS, whatsappUrl } from "../../lib/legal";

export function PrivacyPolicy() {
  usePageMeta(
    "Kebijakan Privasi — Sagara",
    "Kebijakan privasi Sagara: data yang dikumpulkan, cara penggunaan, keamanan, dan hak pengguna.",
  );

  return (
    <LegalLayout
      eyebrow="Dokumen legal"
      title="Kebijakan Privasi"
      description="Bagaimana Sagara mengumpulkan, menggunakan, dan melindungi data pribadi Anda."
    >
      <p className="legal__lead">
        Kebijakan ini menjelaskan jenis data yang kami kumpulkan, tujuan
        penggunaannya, dan hak Anda sebagai pengguna layanan Sagara.
      </p>

      <section>
        <h2>1. Data yang kami kumpulkan</h2>
        <ul>
          <li>
            <strong>Data akun:</strong> nama, nama usaha, alamat email, dan kata
            sandi yang disimpan dalam bentuk hash.
          </li>
          <li>
            <strong>Data transaksi:</strong> invoice, top up, pembayaran,
            tagihan, serta status dan riwayat transaksi.
          </li>
          <li>
            <strong>Data pelanggan invoice:</strong> nama dan email yang
            dicantumkan merchant saat membuat invoice.
          </li>
          <li>
            <strong>Data teknis:</strong> alamat IP, jenis perangkat, dan log
            aktivitas yang diperlukan untuk keamanan dan pemecahan masalah.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Tujuan penggunaan data</h2>
        <ul>
          <li>menyediakan dan menjalankan layanan Sagara;</li>
          <li>memproses pembayaran melalui iPaymu;</li>
          <li>menampilkan status dan riwayat transaksi kepada pemilik akun;</li>
          <li>mencegah penipuan, penyalahgunaan, dan aktivitas ilegal;</li>
          <li>memberikan dukungan pelanggan dan menanggapi pertanyaan;</li>
          <li>memenuhi kewajiban hukum dan permintaan otoritas yang berwenang.</li>
        </ul>
        <p>
          Kami tidak menjual, menyewakan, atau memperdagangkan data pribadi
          kepada pihak ketiga.
        </p>
      </section>

      <section>
        <h2>3. Pembagian data dengan pihak ketiga</h2>
        <p>Data dapat dibagikan secara terbatas kepada:</p>
        <ul>
          <li>
            <strong>iPaymu</strong> sebagai penyedia jasa pembayaran, untuk
            memproses transaksi dan notifikasi pembayaran;
          </li>
          <li>
            <strong>penyedia infrastruktur</strong> hosting dan penyimpanan data
            yang membantu menjalankan layanan;
          </li>
          <li>
            <strong>otoritas yang berwenang</strong> apabila diwajibkan oleh
            hukum atau proses hukum yang sah.
          </li>
        </ul>
        <p>
          Pihak ketiga hanya menerima data yang diperlukan untuk menjalankan
          fungsinya dan wajib menjaga kerahasiaan data.
        </p>
      </section>

      <section>
        <h2>4. Keamanan data</h2>
        <p>
          Kami menerapkan langkah keamanan yang wajar, termasuk penyimpanan kata
          sandi dalam bentuk hash, sesi login dengan cookie HttpOnly yang
          bertanda tangan, pembatasan akses berdasarkan akun, dan pencatatan
          aktivitas penting.
        </p>
        <p>
          Meskipun demikian, tidak ada sistem yang sepenuhnya bebas risiko.
          Kami menyarankan Anda menggunakan kata sandi yang kuat dan tidak
          membagikan kredensial kepada pihak lain.
        </p>
      </section>

      <section>
        <h2>5. Penyimpanan dan retensi data</h2>
        <p>
          Data disimpan selama akun Anda aktif dan selama diperlukan untuk
          menyediakan layanan. Setelah akun ditutup, kami dapat menyimpan data
          tertentu untuk jangka waktu yang diwajibkan oleh hukum, penyelesaian
          sengketa, atau pencegahan penipuan.
        </p>
      </section>

      <section>
        <h2>6. Hak pengguna</h2>
        <p>Anda berhak untuk:</p>
        <ul>
          <li>meminta akses dan salinan data pribadi Anda;</li>
          <li>meminta perbaikan data yang tidak akurat;</li>
          <li>meminta penghapusan data, sepanjang tidak bertentangan dengan kewajiban hukum;</li>
          <li>menarik persetujuan penggunaan data tertentu;</li>
          <li>mengajukan pertanyaan atau keberatan atas pengolahan data.</li>
        </ul>
        <p>
          Permintaan dapat dikirim ke{" "}
          <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> atau
          WhatsApp{" "}
          <a href={whatsappUrl()} target="_blank" rel="noreferrer">
            {BUSINESS.whatsapp}
          </a>
          . Kami akan merespons dalam {BUSINESS.responseTime}.
        </p>
      </section>

      <section>
        <h2>7. Cookie</h2>
        <p>
          Sagara menggunakan cookie sesi yang diperlukan untuk menjaga status
          login. Cookie ini bersifat HttpOnly dan tidak digunakan untuk iklan
          atau pelacakan lintas situs. Menonaktifkan cookie dapat membuat Anda
          tidak dapat menggunakan layanan.
        </p>
      </section>

      <section>
        <h2>8. Anak di bawah umur</h2>
        <p>
          Layanan Sagara ditujukan untuk pelaku usaha yang cakap hukum. Kami
          tidak dengan sengaja mengumpulkan data pribadi anak di bawah 18 tahun.
          Jika Anda mengetahui adanya data tersebut, silakan hubungi kami untuk
          penghapusan.
        </p>
      </section>

      <section>
        <h2>9. Perubahan kebijakan</h2>
        <p>
          Kami dapat memperbarui Kebijakan Privasi ini untuk menyesuaikan
          layanan atau peraturan. Perubahan akan diumumkan di halaman ini
          beserta tanggal pembaruan. Penggunaan layanan setelah perubahan
          dianggap sebagai persetujuan atas kebijakan yang diperbarui.
        </p>
      </section>

      <section>
        <h2>10. Kontak</h2>
        <p>
          Pertanyaan tentang privasi dapat disampaikan kepada{" "}
          <strong>{BUSINESS.legalName}</strong> melalui:
        </p>
        <ul>
          <li>
            Email: <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
          </li>
          <li>
            WhatsApp:{" "}
            <a href={whatsappUrl()} target="_blank" rel="noreferrer">
              {BUSINESS.whatsapp}
            </a>
          </li>
          <li>Alamat: {BUSINESS.address}</li>
          <li>Jam layanan: {BUSINESS.hours}</li>
        </ul>
        <p>
          Lihat juga{" "}
          <Link to="/syarat-ketentuan">Syarat & Ketentuan</Link> dan{" "}
          <Link to="/kebijakan-refund">Kebijakan Refund</Link>.
        </p>
      </section>
    </LegalLayout>
  );
}
