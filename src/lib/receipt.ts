import { formatDateTime, formatIDR } from "./format";

export interface ReceiptData {
  code: string;
  amount: number;
  paidAt: string;
  paymentMethod: string;
  payerName: string;
  description: string;
  merchantName?: string;
  merchantOwner?: string;
  /** Tautan publik untuk memverifikasi keaslian bukti bayar. */
  verifyUrl: string;
}

const TEAL: [number, number, number] = [11, 79, 108];
const LIME: [number, number, number] = [201, 242, 107];
const INK: [number, number, number] = [12, 17, 13];
const MUTED: [number, number, number] = [107, 114, 128];
const LINE: [number, number, number] = [226, 232, 240];
const SUCCESS: [number, number, number] = [16, 138, 90];
const SUCCESS_SOFT: [number, number, number] = [230, 247, 239];
const PAPER: [number, number, number] = [247, 249, 247];

const PAGE_WIDTH = 148;
const PAGE_HEIGHT = 210;
const MARGIN = 14;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

/**
 * Membuat PDF bukti pembayaran di sisi klien.
 * jsPDF dimuat secara dinamis agar tidak membebani bundle awal.
 */
async function createReceiptDoc(data: ReceiptData) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a5" });

  const receiptNo = `KW-${data.code.replace(/^INV-/, "")}`;
  const generatedAt = formatDateTime(new Date());
  const paidAt = data.paidAt ? formatDateTime(data.paidAt) : generatedAt;
  const merchantName = data.merchantName || "Sagara Merchant";

  // Aksen atas
  doc.setFillColor(...TEAL);
  doc.rect(0, 0, PAGE_WIDTH, 6, "F");
  doc.setFillColor(...LIME);
  doc.rect(PAGE_WIDTH - 18, 0, 18, 6, "F");

  // Kop
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("SAGARA", MARGIN, 18);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Platform pembayaran & arus kas bisnis", MARGIN, 23);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text("BUKTI PEMBAYARAN", PAGE_WIDTH - MARGIN, 18, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`No. ${receiptNo}`, PAGE_WIDTH - MARGIN, 23, { align: "right" });

  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, 29, PAGE_WIDTH - MARGIN, 29);

  // Judul & status
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("JUMLAH DIBAYAR", MARGIN, 38);

  doc.setFontSize(23);
  doc.setTextColor(...TEAL);
  doc.text(formatIDR(data.amount), MARGIN, 48);

  doc.setFillColor(...SUCCESS_SOFT);
  doc.roundedRect(PAGE_WIDTH - MARGIN - 38, 32, 38, 10, 3, 3, "F");
  doc.setTextColor(...SUCCESS);
  doc.setFontSize(9);
  doc.text("LUNAS", PAGE_WIDTH - MARGIN - 19, 38.6, { align: "center" });

  // Detail transaksi
  let y = 60;
  const rows: [string, string][] = [
    ["Nomor invoice", data.code],
    ["Dibayar oleh", data.payerName],
    ["Metode pembayaran", data.paymentMethod || "—"],
    ["Waktu pembayaran", paidAt],
    ["Merchant", data.merchantOwner ? `${merchantName} · ${data.merchantOwner}` : merchantName],
    ["Keterangan", data.description || "—"],
  ];

  for (const [label, value] of rows) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(label, MARGIN, y);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(value, CONTENT_WIDTH - 44) as string[];
    doc.text(lines, MARGIN + 44, y);

    y += Math.max(8.5, lines.length * 4.6) + 2.5;
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y - 3.5, PAGE_WIDTH - MARGIN, y - 3.5);
  }

  // Kotak verifikasi
  y += 6;
  const verifyText =
    "Dokumen ini diterbitkan otomatis oleh Sagara dan sah sebagai bukti pembayaran. " +
    "Pindai atau buka tautan berikut untuk memverifikasi status invoice secara langsung.";
  const verifyLines = doc.splitTextToSize(verifyText, CONTENT_WIDTH - 12) as string[];
  const boxHeight = 13 + verifyLines.length * 4 + 9;

  doc.setFillColor(...PAPER);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, boxHeight, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  doc.text("Verifikasi keaslian", MARGIN + 5, y + 7);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(verifyLines, MARGIN + 5, y + 12);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...TEAL);
  const urlLines = doc.splitTextToSize(data.verifyUrl, CONTENT_WIDTH - 10) as string[];
  doc.text(urlLines, MARGIN + 5, y + 13.5 + verifyLines.length * 4);

  // Footer
  const footerY = PAGE_HEIGHT - 14;
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, footerY - 6, PAGE_WIDTH - MARGIN, footerY - 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(`Diterbitkan ${generatedAt} · ${receiptNo}`, MARGIN, footerY);
  doc.text("sagara — bukti pembayaran resmi", PAGE_WIDTH - MARGIN, footerY, {
    align: "right",
  });

  return doc;
}

export async function buildReceiptPdf(data: ReceiptData): Promise<Blob> {
  const doc = await createReceiptDoc(data);
  return doc.output("blob");
}

export function receiptFileName(code: string) {
  return `Bukti-Pembayaran-${code}.pdf`;
}

export async function downloadReceiptPdf(data: ReceiptData): Promise<void> {
  const blob = await buildReceiptPdf(data);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = receiptFileName(data.code);
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Beri waktu browser memulai unduhan sebelum objek URL dilepas.
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
