export interface SocialLink {
  label: string;
  url: string;
}

/**
 * Identitas usaha & kontak resmi yang dipakai di seluruh halaman publik dan
 * dokumen legal. Ubah nilai di sini sebelum mengajukan verifikasi iPaymu.
 *
 * Field bertanda TODO wajib diisi dengan data nyata. Jangan mengarang NIB,
 * nomor WhatsApp, alamat, atau akun media sosial: tim verifikasi iPaymu
 * dapat menguji kanal kontak dan mencocokkan identitas usaha.
 */
export const BUSINESS = {
  brand: "Sagara",
  legalName: "Sagara",
  entity: "Usaha perorangan",
  // Nama pemilik/penanggung jawab usaha.
  owner: "M. Ghozi Syah Putra",
  // Nomor Identitas (NIK) pemilik usaha. Nilainya harus sama dengan yang
  // didaftarkan di dashboard iPaymu. Ditampilkan tersamar di halaman legal.
  identityNumber: "1307**0001",
  // Nomor Induk Berusaha (NIB) belum tersedia; kosongkan.
  nib: "",
  // Alamat operasional usaha, mengikuti format iPaymu:
  // Jalan/Jorong. Desa/Kelurahan. Kecamatan. Kabupaten/Kota. Provinsi. Kode Pos
  address:
    "Koto Tuo, Balai Gadang Bawah. Mungo. Luak. Lima Puluh Kota. Sumatera Barat. 26261",
  email: "ghozi286@gmail.com",
  whatsapp: "083164967954",
  hours: "Senin–Jumat, 09.00–18.00 WIB",
  responseTime: "2×24 jam",
  // TODO: isi media sosial resmi bila ada, mis. { label: "Instagram", url: "https://instagram.com/..." }.
  socials: [] as SocialLink[],
  lastUpdated: "9 Desember 2026",
};

export function whatsappUrl(message = "Halo Sagara, saya ingin bertanya.") {
  const digits = BUSINESS.whatsapp.replace(/\D/g, "");
  // Nomor lokal Indonesia (08…) harus dikonversi ke format internasional (628…)
  // agar tautan wa.me berfungsi.
  const international = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
}

export function siteUrl() {
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }
  return "https://sagara.id";
}
