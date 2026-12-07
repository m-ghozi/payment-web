/**
 * Identitas usaha & kontak resmi yang dipakai di seluruh halaman publik dan
 * dokumen legal. Ubah nilai di sini sebelum mengajukan verifikasi iPaymu.
 */
export const BUSINESS = {
  brand: "Sagara",
  legalName: "Sagara",
  entity: "Usaha perorangan",
  address: "Jakarta, Indonesia",
  email: "halo@sagara.id",
  // TODO: ganti dengan nomor WhatsApp aktif sebelum submit verifikasi iPaymu.
  whatsapp: "+62 812-0000-0000",
  hours: "Senin–Jumat, 09.00–18.00 WIB",
  responseTime: "2×24 jam",
  lastUpdated: "7 Desember 2026",
};

export function whatsappUrl(message = "Halo Sagara, saya ingin bertanya.") {
  const digits = BUSINESS.whatsapp.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function siteUrl() {
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }
  return "https://sagara.id";
}
