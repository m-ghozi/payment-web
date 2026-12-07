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
  // TODO: isi nama pemilik/penanggung jawab usaha sesuai KTP.
  owner: "",
  // TODO: isi Nomor Induk Berusaha (NIB) bila sudah ada; kosongkan jika belum.
  nib: "",
  // Alamat operasional. Lengkapi dengan jalan, nomor, kelurahan, dan kode pos
  // bila tersedia agar sepenuhnya sesuai syarat verifikasi iPaymu.
  address: "Kabupaten Tanah Datar, Sumatera Barat, Indonesia",
  email: "shirolabsid@gmail.com",
  whatsapp: "089505258787",
  hours: "Senin–Jumat, 09.00–18.00 WIB",
  responseTime: "2×24 jam",
  // TODO: isi media sosial resmi bila ada, mis. { label: "Instagram", url: "https://instagram.com/..." }.
  socials: [] as SocialLink[],
  lastUpdated: "7 Desember 2026",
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
