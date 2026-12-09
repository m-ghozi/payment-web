import { Link } from "react-router-dom";
import {
  BadgeCheck,
  CreditCard,
  HelpCircle,
  LockKeyhole,
  Mail,
  MessageCircle,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import { LegalLayout } from "./LegalLayout";
import { usePageMeta } from "../../lib/hooks";
import { BUSINESS, whatsappUrl } from "../../lib/legal";

const ITEMS = [
  {
    id: "layanan",
    icon: ReceiptText,
    q: "Apa layanan yang disediakan oleh Sagara?",
    a: (
      <>
        <p>
          Sagara adalah layanan penagihan dan penerimaan pembayaran berbasis web
          untuk usaha di Indonesia. Melalui satu dashboard, Sagara dapat:
        </p>
        <ul>
          <li>
            menerima pembayaran dari pelanggan melalui QRIS, Virtual Account,
            dan e-wallet yang diproses oleh iPaymu;
          </li>
          <li>membuat dan mengirim invoice beserta tautan pembayaran publik;</li>
          <li>memantau status pembayaran dan rekonsiliasi secara otomatis;</li>
          <li>melihat analitik serta mengekspor data transaksi untuk pembukuan.</li>
        </ul>
        <p>
          Manfaat utamanya: proses menagih dan menerima pembayaran menjadi rapi
          dalam satu tempat, tanpa perlu berpindah-pindah aplikasi.
        </p>
      </>
    ),
  },
  {
    id: "legalitas",
    icon: BadgeCheck,
    q: "Apakah layanan atau produk yang ditawarkan Sagara legal?",
    a: (
      <>
        <p>
          Sagara dijalankan sebagai <strong>{BUSINESS.entity}</strong> yang
          beroperasi di Indonesia dan menjalankan kegiatan usahanya sesuai
          peraturan perundang-undangan yang berlaku.
        </p>
        {BUSINESS.owner && (
          <p>
            Pemilik/penanggung jawab: <strong>{BUSINESS.owner}</strong>
            {BUSINESS.identityNumber && (
              <>
                {" "}
                (Nomor Identitas: {BUSINESS.identityNumber})
              </>
            )}
            .
          </p>
        )}
        {BUSINESS.nib && (
          <p>
            Usaha terdaftar dengan Nomor Induk Berusaha (NIB){" "}
            <strong>{BUSINESS.nib}</strong>.
          </p>
        )}
        <p>
          Sagara tidak memfasilitasi produk atau jasa yang dilarang hukum,
          termasuk perjudian, narkotika, senjata ilegal, penipuan, pencucian
          uang, dan pinjaman ilegal. Pengguna wajib menggunakan layanan untuk
          kegiatan usaha yang sah.
        </p>
        <p>
          Dokumen identitas usaha dapat diminta melalui{" "}
          <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> untuk
          keperluan verifikasi.
        </p>
      </>
    ),
  },
  {
    id: "cara-pakai",
    icon: HelpCircle,
    q: "Bagaimana cara melakukan pemesanan atau menggunakan layanan?",
    a: (
      <>
        <p>Untuk mulai menggunakan Sagara:</p>
        <ol>
          <li>
            Hubungi Sagara melalui email atau WhatsApp untuk memilih paket
            layanan.
          </li>
          <li>Sagara akan mengirim invoice dengan tautan pembayaran publik.</li>
          <li>
            Buka tautan invoice, lalu pilih metode pembayaran (QRIS, Virtual
            Account, atau e-wallet) pada halaman iPaymu.
          </li>
          <li>Selesaikan pembayaran; status invoice diperbarui otomatis.</li>
          <li>Unduh bukti pembayaran dari halaman invoice.</li>
        </ol>
        <p>
          Pelanggan tidak perlu memiliki akun Sagara. Cukup buka tautan invoice
          dan bayar melalui halaman iPaymu.
        </p>
      </>
    ),
  },
  {
    id: "data",
    icon: LockKeyhole,
    q: "Bagaimana Sagara melindungi data pelanggan?",
    a: (
      <>
        <p>
          Sagara berkomitmen menjaga kerahasiaan dan keamanan data pelanggan.
          Kata sandi disimpan dalam bentuk hash, sesi login memakai token
          bertanda tangan, dan akses ke data dibatasi sesuai akun pengguna.
        </p>
        <p>
          Data yang dikumpulkan meliputi identitas akun, data usaha, data
          transaksi, serta data pelanggan yang dicantumkan pada invoice. Data
          tersebut digunakan untuk menjalankan layanan, memproses pembayaran
          melalui iPaymu, dan memenuhi kewajiban hukum.
        </p>
        <p>
          Sagara tidak menjual data pelanggan. Penjelasan lengkap tersedia pada{" "}
          <Link to="/kebijakan-privasi">Kebijakan Privasi</Link> kami.
        </p>
      </>
    ),
  },
  {
    id: "kontak",
    icon: Mail,
    q: "Bagaimana pelanggan dapat menghubungi Sagara?",
    a: (
      <>
        <p>Tim Sagara dapat dihubungi melalui kanal resmi berikut:</p>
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
          <li>Alamat operasional: {BUSINESS.address}</li>
          <li>Jam layanan: {BUSINESS.hours}</li>
          {BUSINESS.socials.length > 0 && (
            <li>
              Media sosial resmi:{" "}
              {BUSINESS.socials.map((social, index) => (
                <span key={social.url}>
                  {index > 0 ? ", " : ""}
                  <a href={social.url} target="_blank" rel="noreferrer">
                    {social.label}
                  </a>
                </span>
              ))}
            </li>
          )}
        </ul>
        <p>
          Kami berupaya membalas setiap pertanyaan dalam {BUSINESS.responseTime}{" "}
          pada hari kerja.
        </p>
      </>
    ),
  },
  {
    id: "metode",
    icon: CreditCard,
    q: "Metode pembayaran apa saja yang diterima?",
    a: (
      <p>
        Pembayaran diproses melalui iPaymu dan mendukung QRIS, Virtual Account
        berbagai bank, serta e-wallet seperti GoPay, OVO, DANA, ShopeePay, dan
        LinkAja. Metode yang tersedia dapat berbeda tergantung kebijakan
        penyedia pembayaran dan jenis transaksi.
      </p>
    ),
  },
  {
    id: "waktu",
    icon: ShieldCheck,
    q: "Berapa lama pembayaran diverifikasi?",
    a: (
      <p>
        Pembayaran QRIS dan e-wallet umumnya tercatat segera setelah pembayaran
        berhasil. Virtual Account dan transfer bank diverifikasi otomatis
        dalam 1–5 menit. Status terbaru dapat dilihat pada halaman Transaksi
        atau halaman invoice publik.
      </p>
    ),
  },
  {
    id: "refund",
    icon: ReceiptText,
    q: "Bagaimana kebijakan refund Sagara?",
    a: (
      <p>
        Refund diberikan untuk transaksi yang gagal namun terlanjur terpotong,
        pembayaran ganda, atau kesalahan sistem yang terverifikasi. Refund
        tidak berlaku untuk perubahan pikiran atau layanan yang sudah
        diselesaikan. Ketentuan lengkap ada pada{" "}
        <Link to="/kebijakan-refund">Kebijakan Refund</Link>.
      </p>
    ),
  },
  {
    id: "dana",
    icon: ShieldCheck,
    q: "Apakah Sagara menyimpan atau mengelola dana pelanggan?",
    a: (
      <p>
        Sagara bukan bank dan tidak menyimpan dana pelanggan. Pembayaran
        diproses oleh iPaymu sebagai penyedia jasa pembayaran yang berizin,
        kemudian diselesaikan ke rekening usaha yang terdaftar sesuai ketentuan
        penyedia pembayaran.
      </p>
    ),
  },
  {
    id: "biaya",
    icon: CreditCard,
    q: "Apakah ada biaya layanan?",
    a: (
      <p>
        Paket dasar Sagara dapat digunakan tanpa biaya langganan. Biaya layanan
        pembayaran (payment gateway) mengikuti ketentuan iPaymu dan umumnya
        dibebankan kepada pembeli pada saat pembayaran. Rincian biaya selalu
        ditampilkan pada halaman pembayaran sebelum transaksi diselesaikan.
      </p>
    ),
  },
];

export function Faq() {
  usePageMeta(
    "FAQ — Sagara",
    "Pertanyaan yang sering diajukan tentang layanan, pembayaran, keamanan data, dan kontak Sagara.",
  );

  return (
    <LegalLayout
      eyebrow="Pusat bantuan"
      title="Pertanyaan yang sering diajukan"
      description="Penjelasan singkat tentang layanan Sagara, proses pembayaran, keamanan data, dan cara menghubungi kami."
    >
      <p className="legal__lead">
        Halaman ini menjelaskan layanan Sagara secara terbuka agar pelanggan dan
        mitra pembayaran dapat memahami cara kami beroperasi.
      </p>

      <div className="legal__faq">
        {ITEMS.map(({ id, icon: Icon, q, a }) => (
          <section className="legal__faq-item" id={id} key={id}>
            <div className="legal__faq-icon">
              <Icon size={18} />
            </div>
            <div>
              <h2>{q}</h2>
              <div className="legal__prose">{a}</div>
            </div>
          </section>
        ))}
      </div>

      <div className="legal__callout">
        <MessageCircle size={18} />
        <div>
          <strong>Belum menemukan jawaban?</strong>
          <p>
            Hubungi <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>{" "}
            atau{" "}
            <a href={whatsappUrl()} target="_blank" rel="noreferrer">
              WhatsApp {BUSINESS.whatsapp}
            </a>
            . Kami melayani {BUSINESS.hours}.
          </p>
        </div>
      </div>
    </LegalLayout>
  );
}
