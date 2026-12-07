import { Link } from "react-router-dom";
import { LegalLayout } from "./LegalLayout";
import { usePageMeta } from "../../lib/hooks";
import { BUSINESS, whatsappUrl } from "../../lib/legal";

export function RefundPolicy() {
  usePageMeta(
    "Kebijakan Refund — Sagara",
    "Kebijakan pengembalian dana dan pembatalan transaksi Sagara, termasuk syarat, prosedur, dan waktu proses.",
  );

  return (
    <LegalLayout
      eyebrow="Dokumen legal"
      title="Kebijakan Refund & Pembatalan"
      description="Ketentuan pengembalian dana untuk transaksi yang diproses melalui Sagara dan iPaymu."
    >
      <p className="legal__lead">
        Kebijakan ini menjelaskan kapan pengembalian dana (refund) dapat
        diajukan, bagaimana prosesnya, dan berapa lama waktu penyelesaiannya.
      </p>

      <section>
        <h2>1. Ruang lingkup kebijakan</h2>
        <p>
          Kebijakan ini berlaku untuk seluruh pembayaran yang diproses melalui
          website dan layanan Sagara, meliputi pembayaran paket/langganan
          Sagara, top up saldo, dan pembayaran invoice yang dibuat merchant
          melalui Sagara. Pembayaran diproses oleh iPaymu sebagai penyedia jasa
          pembayaran.
        </p>
        <p>
          Untuk pembayaran invoice kepada merchant, keputusan pemenuhan pesanan
          dan pengembalian dana berada pada merchant yang bersangkutan. Sagara
          memfasilitasi koordinasi dan menangani kesalahan sistem pembayaran
          yang terbukti.
        </p>
        <p>
          Refund diberikan untuk kesalahan sistem yang terverifikasi, seperti
          pembayaran ganda, dana terpotong namun transaksi gagal tercatat, atau
          transaksi tidak sah yang terbukti. Refund tidak diberikan untuk
          perubahan keputusan pembeli atau layanan yang sudah diselesaikan.
        </p>
      </section>

      <section>
        <h2>2. Pembatalan pesanan</h2>
        <p>
          Pembeli dapat membatalkan pesanan sebelum pembayaran berhasil
          dilakukan. Setelah pembayaran berhasil, pembatalan hanya dapat
          diajukan dalam waktu <strong>1×24 jam</strong> dan selama pesanan
          atau layanan belum diproses, dikirim, atau digunakan. Pembatalan di
          luar ketentuan tersebut mengikuti kebijakan refund pada bagian
          berikut.
        </p>
        <ul>
          <li>
            Invoice yang belum dibayar dapat dibatalkan oleh merchant kapan saja
            melalui dashboard Sagara.
          </li>
          <li>
            Untuk pesanan barang atau jasa yang diproses merchant, syarat dan
            waktu pembatalan mengikuti ketentuan merchant. Sagara membantu
            menjembatani komunikasi antara pembeli dan merchant.
          </li>
          <li>
            Invoice yang sudah dibayar tidak dapat dibatalkan melalui dashboard.
            Pengembalian dana mengikuti ketentuan pada kebijakan ini.
          </li>
          <li>
            Langganan berbayar (jika tersedia) dapat dibatalkan kapan saja.
            Pembatalan menghentikan perpanjangan berikutnya, namun tidak
            mengembalikan biaya periode yang sudah berjalan atau sudah
            digunakan, kecuali diwajibkan hukum atau terjadi kesalahan sistem
            yang terverifikasi.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Syarat pengajuan refund</h2>
        <p>Refund dapat diajukan apabila memenuhi salah satu kondisi berikut:</p>
        <ul>
          <li>terjadi pembayaran ganda atas transaksi yang sama;</li>
          <li>dana terpotong tetapi transaksi berstatus gagal atau tidak tercatat;</li>
          <li>terjadi kesalahan sistem Sagara yang menyebabkan kerugian terverifikasi;</li>
          <li>
            pesanan yang dibayar melalui Sagara tidak dipenuhi atau tidak sesuai
            kesepakatan merchant, setelah dikonfirmasi melalui koordinasi
            pembeli, merchant, dan Sagara;
          </li>
          <li>transaksi tidak sah yang terbukti bukan dilakukan oleh pemilik akun.</li>
        </ul>
        <p>
          Untuk pembayaran invoice, pembeli dapat mengajukan refund kepada
          merchant. Sagara akan membantu koordinasi dengan merchant dan iPaymu
          apabila terjadi kesalahan sistem pembayaran.
        </p>
      </section>

      <section>
        <h2>4. Kondisi yang tidak memenuhi refund</h2>
        <p>Refund tidak dapat diproses untuk:</p>
        <ul>
          <li>perubahan keputusan pembeli setelah pembayaran berhasil;</li>
          <li>layanan atau produk yang sudah diselesaikan atau digunakan;</li>
          <li>biaya langganan untuk periode yang sudah berjalan;</li>
          <li>kesalahan pengisian data oleh pengguna, termasuk nominal atau identitas;</li>
          <li>keterlambatan yang disebabkan bank, iPaymu, atau penyedia e-wallet;</li>
          <li>biaya layanan payment gateway yang sudah dikenakan oleh iPaymu.</li>
        </ul>
      </section>

      <section>
        <h2>5. Prosedur pengajuan refund</h2>
        <p>Untuk mengajukan refund:</p>
        <ol>
          <li>
            Kirim email ke{" "}
            <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> dengan
            subjek <strong>[REFUND] - Nomor Pesanan/ID Transaksi</strong>.
          </li>
          <li>
            Sertakan ID transaksi, tanggal dan nominal pembayaran, metode
            pembayaran, serta bukti pembayaran (screenshot/struk). Untuk
            produk fisik, sertakan foto produk bila rusak atau tidak sesuai
            pesanan.
          </li>
          <li>
            Untuk transaksi tidak sah, sertakan kronologi dan bukti pendukung
            lain yang relevan.
          </li>
          <li>
            Anda juga dapat menghubungi WhatsApp{" "}
            <a href={whatsappUrl()} target="_blank" rel="noreferrer">
              {BUSINESS.whatsapp}
            </a>{" "}
            setelah email dikirim.
          </li>
        </ol>
        <p>
          Tim kami akan memeriksa laporan dan menghubungi Anda dalam{" "}
          {BUSINESS.responseTime} pada hari kerja.
        </p>
      </section>

      <section>
        <h2>6. Waktu proses refund</h2>
        <ul>
          <li>Pemeriksaan dan persetujuan: 3–5 hari kerja setelah dokumen lengkap.</li>
          <li>
            Pengembalian dana setelah disetujui: 7–14 hari kerja, tergantung
            metode pembayaran dan proses iPaymu atau bank terkait.
          </li>
        </ul>
        <p>
          Kami akan mengirimkan pembaruan status melalui email yang Anda
          gunakan saat mengajukan refund.
        </p>
      </section>

      <section>
        <h2>7. Metode pengembalian dana</h2>
        <p>
          Dana dikembalikan melalui metode pembayaran awal apabila
          memungkinkan. Untuk pembayaran e-wallet, dana dikembalikan ke
          e-wallet yang sama. Apabila pengembalian ke metode awal tidak dapat
          dilakukan, dana dikembalikan melalui transfer bank ke rekening atas
          nama pemilik transaksi.
        </p>
      </section>

      <section>
        <h2>8. Biaya administrasi</h2>
        <p>
          Sagara tidak mengenakan biaya administrasi untuk pengajuan refund.
          Namun, biaya layanan payment gateway, biaya transfer antarbank, atau
          potongan dari penyedia pembayaran yang timbul akibat proses refund
          dapat mengurangi nilai dana yang dikembalikan sesuai ketentuan
          iPaymu.
        </p>
      </section>

      <section>
        <h2>9. Kontak untuk refund</h2>
        <p>
          Pengajuan dan pertanyaan seputar refund hanya dilayani melalui kanal
          resmi berikut:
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
          <li>Jam layanan: {BUSINESS.hours}</li>
        </ul>
        <p>
          Mohon tidak mengajukan refund melalui media sosial atau kanal tidak
          resmi. Informasi lain dapat dilihat pada{" "}
          <Link to="/syarat-ketentuan">Syarat & Ketentuan</Link>.
        </p>
      </section>
    </LegalLayout>
  );
}
