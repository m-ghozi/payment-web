import bcrypt from "bcryptjs";
import { config } from "./config.js";

const now = new Date();

function at(daysAgo, hour = 10, minute = 0) {
  const date = new Date(now);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  // Data "hari ini" tidak boleh berada di masa depan saat seed dijalankan.
  // Tanggal dengan daysAgo negatif memang sengaja di masa depan (mis. kedaluwarsa VA).
  if (daysAgo >= 0 && date.getTime() > now.getTime()) {
    date.setTime(now.getTime() - (5 + (minute % 45) + hour) * 60_000);
  }
  return date.toISOString();
}

function dateOnly(daysFromNow) {
  const date = new Date(now);
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().slice(0, 10);
}

function mulberry32(seed) {
  return function random() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261125);
const between = (min, max) => Math.round((min + rand() * (max - min)) / 1000) * 1000;
const pick = (list) => list[Math.floor(rand() * list.length)];

const incomingTemplates = [
  {
    title: "Pembayaran diterima",
    counterparty: "Toko Nusa Retail",
    category: "pendapatan",
    method: "QRIS",
    min: 850_000,
    max: 9_500_000,
  },
  {
    title: "Pembayaran invoice",
    counterparty: "Nusa Retail Group",
    category: "invoice",
    method: "Virtual Account",
    min: 4_500_000,
    max: 18_500_000,
  },
  {
    title: "Transfer masuk",
    counterparty: "Nabila Putri",
    category: "transfer",
    method: "Transfer Bank",
    min: 350_000,
    max: 3_750_000,
  },
  {
    title: "Pembayaran diterima",
    counterparty: "Kopi Kita Studio",
    category: "pendapatan",
    method: "QRIS",
    min: 275_000,
    max: 4_250_000,
  },
  {
    title: "Pembayaran invoice",
    counterparty: "Batik Laras",
    category: "invoice",
    method: "Virtual Account",
    min: 3_200_000,
    max: 12_000_000,
  },
  {
    title: "Pembayaran diterima",
    counterparty: "Pasar Pagi",
    category: "pendapatan",
    method: "E-wallet",
    min: 150_000,
    max: 2_250_000,
  },
];

const outgoingTemplates = [
  {
    title: "Pembelian bahan baku",
    counterparty: "Pasar Induk Kramat Jati",
    category: "operasional",
    method: "Transfer Bank",
    min: 750_000,
    max: 5_500_000,
    note: "Biji kopi, susu, dan kemasan",
  },
  {
    title: "Gaji tim produksi",
    counterparty: "Payroll bulanan",
    category: "gaji",
    method: "Transfer Bank",
    min: 8_500_000,
    max: 16_500_000,
    note: "6 anggota tim produksi dan pengemasan",
  },
  {
    title: "Iklan digital",
    counterparty: "Meta & TikTok Ads",
    category: "pemasaran",
    method: "Kartu",
    min: 650_000,
    max: 4_250_000,
    note: "Kampanye traffic dan retargeting",
  },
  {
    title: "Sewa studio",
    counterparty: "Rumah Kayu Studio",
    category: "operasional",
    method: "Transfer Bank",
    min: 3_500_000,
    max: 6_500_000,
    note: "Sewa ruang produksi bulanan",
  },
  {
    title: "Langganan software",
    counterparty: "Notion Labs",
    category: "operasional",
    method: "Kartu",
    min: 180_000,
    max: 800_000,
    note: "Alat kerja tim",
  },
  {
    title: "Biaya pengiriman",
    counterparty: "SiCepat Express",
    category: "operasional",
    method: "Virtual Account",
    min: 250_000,
    max: 1_850_000,
    note: "Pengiriman pesanan wholesale",
  },
  {
    title: "Pajak final UMKM",
    counterparty: "DJP Online",
    category: "pajak",
    method: "Virtual Account",
    min: 350_000,
    max: 1_450_000,
    note: "PPh final 0,5%",
  },
  {
    title: "Listrik & air",
    counterparty: "PLN",
    category: "utilitas",
    method: "Virtual Account",
    min: 680_000,
    max: 2_250_000,
    note: "Tagihan operasional studio",
  },
  {
    title: "Transfer ke pemasok",
    counterparty: "Sereh Creative",
    category: "transfer",
    method: "Transfer Bank",
    min: 1_250_000,
    max: 7_500_000,
    note: "Pelunasan desain kemasan",
  },
];

const fixedTransactions = [
  {
    title: "Pembayaran diterima",
    counterparty: "Toko Nusa Retail",
    direction: "in",
    category: "pendapatan",
    method: "QRIS",
    amount: 6_850_000,
    status: "berhasil",
    createdAt: at(0, 9, 42),
    note: "Pesanan #SGR-8821 · 14 item",
  },
  {
    title: "Transfer masuk",
    counterparty: "Nabila Putri",
    direction: "in",
    category: "transfer",
    method: "Transfer Bank",
    amount: 2_350_000,
    status: "berhasil",
    createdAt: at(0, 8, 15),
    note: "Pembayaran catering kantor",
  },
  {
    title: "Pembayaran invoice",
    counterparty: "Kopi Kita Studio",
    direction: "in",
    category: "invoice",
    method: "Virtual Account",
    amount: 7_750_000,
    status: "berhasil",
    createdAt: at(1, 14, 2),
    reference: "INV-2026-0141",
    note: "Invoice INV-2026-0141",
  },
  {
    title: "Pembelian bahan baku",
    counterparty: "Pasar Induk Kramat Jati",
    direction: "out",
    category: "operasional",
    method: "Transfer Bank",
    amount: 3_450_000,
    status: "berhasil",
    createdAt: at(1, 7, 30),
    note: "Biji kopi arabika 24 kg",
  },
  {
    title: "Tagihan IndiHome",
    counterparty: "IndiHome",
    direction: "out",
    category: "utilitas",
    method: "Virtual Account",
    amount: 685_000,
    status: "berhasil",
    createdAt: at(2, 11, 5),
    note: "Internet bisnis 300 Mbps",
  },
  {
    title: "Pembayaran diterima",
    counterparty: "Pasar Pagi",
    direction: "in",
    category: "pendapatan",
    method: "E-wallet",
    amount: 1_240_000,
    status: "berhasil",
    createdAt: at(2, 10, 22),
    note: "Pembelian retail",
  },
  {
    title: "Iklan digital",
    counterparty: "Meta & TikTok Ads",
    direction: "out",
    category: "pemasaran",
    method: "Kartu",
    amount: 2_150_000,
    status: "berhasil",
    createdAt: at(3, 16, 48),
    note: "Kampanye November",
  },
  {
    title: "Pembayaran invoice",
    counterparty: "Batik Laras",
    direction: "in",
    category: "invoice",
    method: "Virtual Account",
    amount: 12_000_000,
    status: "menunggu",
    createdAt: at(3, 9, 12),
    reference: "INV-2026-0140",
    note: "Menunggu konfirmasi bank",
  },
  {
    title: "Sewa studio",
    counterparty: "Rumah Kayu Studio",
    direction: "out",
    category: "operasional",
    method: "Transfer Bank",
    amount: 5_500_000,
    status: "berhasil",
    createdAt: at(5, 8, 0),
    note: "Sewa November",
  },
  {
    title: "Gaji tim produksi",
    counterparty: "Payroll bulanan",
    direction: "out",
    category: "gaji",
    method: "Transfer Bank",
    amount: 14_250_000,
    status: "berhasil",
    createdAt: at(6, 15, 30),
    note: "Payroll 6 anggota tim",
  },
  {
    title: "Transfer masuk",
    counterparty: "Siti Rahma",
    direction: "in",
    category: "transfer",
    method: "Transfer Bank",
    amount: 1_850_000,
    status: "berhasil",
    createdAt: at(7, 13, 12),
    note: "Bagian hasil kolaborasi",
  },
  {
    title: "Pembayaran diterima",
    counterparty: "Sereh Creative",
    direction: "in",
    category: "pendapatan",
    method: "QRIS",
    amount: 3_400_000,
    status: "gagal",
    createdAt: at(8, 19, 45),
    note: "Dana dikembalikan ke pembayar",
  },
];

function generateTransactions() {
  const generated = [];
  for (let index = 0; index < 62; index += 1) {
    const incoming = rand() > 0.48;
    const template = incoming ? pick(incomingTemplates) : pick(outgoingTemplates);
    const daysAgo = index < 22 ? Math.floor(rand() * 28) : 30 + Math.floor(rand() * 150);
    const statusRoll = rand();
    const status =
      statusRoll > 0.94 ? "gagal" : statusRoll > 0.89 ? "menunggu" : "berhasil";
    const amount = between(template.min, template.max);
    generated.push({
      id: `trx_${String(index + 100).padStart(3, "0")}`,
      userId: "usr_demo",
      type: incoming
        ? template.category === "invoice"
          ? "invoice"
          : template.category === "transfer"
            ? "transfer"
            : template.category === "topup"
              ? "topup"
              : "payment"
        : template.category === "gaji"
          ? "payroll"
          : template.category === "transfer"
            ? "transfer"
            : "expense",
      direction: incoming ? "in" : "out",
      title: template.title,
      counterparty: template.counterparty,
      category: template.category,
      method: template.method,
      amount,
      status,
      note: template.note || "Transaksi bisnis",
      reference: `SGR-${String(260000 + index)}`,
      createdAt: at(daysAgo, 8 + Math.floor(rand() * 11), Math.floor(rand() * 59)),
    });
  }
  return generated;
}

export function createEmptyData() {
  return {
    meta: {
      version: 1,
      seededAt: new Date().toISOString(),
      currency: "IDR",
    },
    users: [],
    accounts: [],
    transactions: [],
    contacts: [],
    bills: [],
    invoices: [],
    cards: [],
    topups: [],
    notifications: [],
    auditLogs: [],
    paymentLogs: [],
  };
}

export function createSeedData() {
  const demoUser = {
    id: "usr_demo",
    name: "Rani Prameswari",
    email: config.demoEmail,
    phone: "0812 3456 7890",
    company: "Laras Kopi Nusantara",
    role: "owner",
    avatarColor: "#c9f26b",
    passwordHash: bcrypt.hashSync(config.demoPassword, 10),
    pinHash: bcrypt.hashSync(config.demoPin, 10),
    createdAt: at(420, 9, 0),
    settings: {
      emailReceipts: true,
      transferAlerts: true,
      weeklySummary: true,
      productUpdates: false,
      twoFactor: true,
      language: "id",
      timezone: "Asia/Jakarta",
    },
  };

  const transactions = [...fixedTransactions, ...generateTransactions()]
    .map((tx) => ({
      type: "payment",
      reference: `SGR-${Math.floor(100000 + rand() * 899999)}`,
      ...tx,
      userId: "usr_demo",
      status: tx.status || "berhasil",
    }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const pendingTopupId = "top_2001";
  transactions.unshift({
    id: "trx_090",
    userId: "usr_demo",
    type: "topup",
    direction: "in",
    title: "Top up saldo",
    counterparty: "BCA Virtual Account",
    category: "topup",
    method: "Virtual Account",
    amount: 2_500_000,
    status: "menunggu",
    note: "Menunggu pembayaran",
    reference: "TOP-2001",
    createdAt: at(0, 7, 55),
    meta: { topupId: pendingTopupId },
  });

  return {
    meta: {
      version: 1,
      seededAt: now.toISOString(),
      currency: "IDR",
    },
    users: [demoUser],
    accounts: [
      {
        userId: "usr_demo",
        balance: 248_560_000,
        pending: 2_500_000,
        target: 300_000_000,
        targetLabel: "Target kas kuartal ini",
      },
    ],
    transactions,
    contacts: [
      {
        id: "ctc_001",
        userId: "usr_demo",
        name: "Budi Santoso",
        bank: "BCA",
        accountNumber: "8830 1129 441",
        avatarColor: "#f4b860",
        lastTransferAt: at(12, 10, 0),
      },
      {
        id: "ctc_002",
        userId: "usr_demo",
        name: "Siti Rahma",
        bank: "Mandiri",
        accountNumber: "1370 0092 5518",
        avatarColor: "#9ad6c2",
        lastTransferAt: at(7, 13, 12),
      },
      {
        id: "ctc_003",
        userId: "usr_demo",
        name: "Andi Wijaya",
        bank: "BNI",
        accountNumber: "0442 8871 02",
        avatarColor: "#b9c7f7",
        lastTransferAt: at(28, 9, 30),
      },
      {
        id: "ctc_004",
        userId: "usr_demo",
        name: "Nabila Putri",
        bank: "Sagara",
        accountNumber: "0001 8827 4109",
        avatarColor: "#e6a4a4",
        lastTransferAt: at(0, 8, 15),
      },
      {
        id: "ctc_005",
        userId: "usr_demo",
        name: "Rizky Pratama",
        bank: "BRI",
        accountNumber: "3320 0119 8841 507",
        avatarColor: "#c9b7ec",
        lastTransferAt: at(41, 16, 20),
      },
    ],
    bills: [
      {
        id: "bill_001",
        userId: "usr_demo",
        provider: "IndiHome",
        providerKey: "indihome",
        accountNumber: "122 009 887 331",
        amount: 685_000,
        dueDate: dateOnly(3),
        status: "belum dibayar",
        category: "utilitas",
        period: "November 2026",
      },
      {
        id: "bill_002",
        userId: "usr_demo",
        provider: "PLN",
        providerKey: "pln",
        accountNumber: "5321 8890 2271",
        amount: 1_240_000,
        dueDate: dateOnly(6),
        status: "belum dibayar",
        category: "utilitas",
        period: "November 2026",
      },
      {
        id: "bill_003",
        userId: "usr_demo",
        provider: "BPJS Ketenagakerjaan",
        providerKey: "bpjs",
        accountNumber: "0902 1188 3345",
        amount: 2_450_000,
        dueDate: dateOnly(9),
        status: "belum dibayar",
        category: "asuransi",
        period: "November 2026",
      },
      {
        id: "bill_004",
        userId: "usr_demo",
        provider: "Telkomsel Halo",
        providerKey: "telkomsel",
        accountNumber: "0812 3456 7890",
        amount: 450_000,
        dueDate: dateOnly(-2),
        status: "terlambat",
        category: "komunikasi",
        period: "November 2026",
      },
      {
        id: "bill_005",
        userId: "usr_demo",
        provider: "PDAM Tirta",
        providerKey: "pdam",
        accountNumber: "7710 2298 140",
        amount: 320_000,
        dueDate: dateOnly(-18),
        status: "lunas",
        category: "utilitas",
        period: "Oktober 2026",
        paidAt: at(17, 10, 30),
      },
    ],
    invoices: [
      {
        id: "inv_0142",
        userId: "usr_demo",
        code: "INV-2026-0142",
        clientName: "Nusa Retail Group",
        clientEmail: "finance@nusaretail.co.id",
        description: "Pengadaan kemasan edisi akhir tahun",
        amount: 18_500_000,
        status: "menunggu",
        dueDate: dateOnly(4),
        createdAt: at(3, 10, 0),
      },
      {
        id: "inv_0141",
        userId: "usr_demo",
        code: "INV-2026-0141",
        clientName: "Kopi Kita Studio",
        clientEmail: "hello@kopikita.id",
        description: "Katering kopi untuk peluncuran produk",
        amount: 7_750_000,
        status: "lunas",
        dueDate: dateOnly(-1),
        createdAt: at(14, 9, 30),
        paidAt: at(1, 14, 2),
        paymentMethod: "Virtual Account",
      },
      {
        id: "inv_0140",
        userId: "usr_demo",
        code: "INV-2026-0140",
        clientName: "Batik Laras",
        clientEmail: "admin@batiklaras.com",
        description: "Paket hampers korporat · 120 unit",
        amount: 12_000_000,
        status: "jatuh tempo",
        dueDate: dateOnly(-5),
        createdAt: at(21, 11, 0),
      },
      {
        id: "inv_0139",
        userId: "usr_demo",
        code: "INV-2026-0139",
        clientName: "Sereh Creative",
        clientEmail: "billing@serehcreative.id",
        description: "Kolaborasi desain identitas kemasan",
        amount: 4_200_000,
        status: "menunggu",
        dueDate: dateOnly(12),
        createdAt: at(5, 15, 45),
      },
    ],
    cards: [
      {
        id: "card_001",
        userId: "usr_demo",
        brand: "Visa",
        last4: "4821",
        holder: "RANI PRAMESWARI",
        expiry: "09/29",
        type: "virtual",
        frozen: false,
        monthlyLimit: 25_000_000,
        spentThisMonth: 8_430_000,
        gradient: "forest",
        createdAt: at(180, 10, 0),
      },
      {
        id: "card_002",
        userId: "usr_demo",
        brand: "Mastercard",
        last4: "7712",
        holder: "LARAS KOPI NUSANTARA",
        expiry: "02/28",
        type: "physical",
        frozen: false,
        monthlyLimit: 50_000_000,
        spentThisMonth: 12_180_000,
        gradient: "lime",
        createdAt: at(260, 10, 0),
      },
    ],
    topups: [
      {
        id: pendingTopupId,
        userId: "usr_demo",
        amount: 2_500_000,
        method: "va_bca",
        methodLabel: "BCA Virtual Account",
        vaNumber: "3901 8827 4109 22",
        status: "menunggu",
        createdAt: at(0, 7, 55),
        expiresAt: at(-1, 7, 55),
      },
      {
        id: "top_1998",
        userId: "usr_demo",
        amount: 10_000_000,
        method: "va_mandiri",
        methodLabel: "Mandiri Virtual Account",
        vaNumber: "8950 1188 2234 90",
        status: "berhasil",
        createdAt: at(12, 9, 20),
        paidAt: at(12, 9, 27),
      },
    ],
    notifications: [
      {
        id: "ntf_001",
        userId: "usr_demo",
        title: "Pembayaran diterima",
        body: "Toko Nusa Retail membayar Rp 6.850.000 melalui QRIS.",
        type: "success",
        read: false,
        href: "/app/transaksi",
        createdAt: at(0, 9, 42),
      },
      {
        id: "ntf_002",
        userId: "usr_demo",
        title: "Invoice akan jatuh tempo",
        body: "INV-2026-0142 untuk Nusa Retail Group jatuh tempo dalam 4 hari.",
        type: "warning",
        read: false,
        href: "/app/invoice",
        createdAt: at(0, 8, 0),
      },
      {
        id: "ntf_003",
        userId: "usr_demo",
        title: "Top up sedang diproses",
        body: "Virtual Account BCA Rp 2.500.000 menunggu pembayaran.",
        type: "info",
        read: false,
        href: "/app/topup",
        createdAt: at(0, 7, 55),
      },
      {
        id: "ntf_004",
        userId: "usr_demo",
        title: "Login baru terdeteksi",
        body: "Perangkat Chrome di Jakarta. Jika bukan Anda, amankan akun.",
        type: "security",
        read: true,
        href: "/app/pengaturan",
        createdAt: at(4, 18, 20),
      },
      {
        id: "ntf_005",
        userId: "usr_demo",
        title: "Ringkasan mingguan siap",
        body: "Arus kas bersih Anda tumbuh 12,4% dibanding minggu lalu.",
        type: "info",
        read: true,
        href: "/app/analitik",
        createdAt: at(6, 7, 0),
      },
    ],
    auditLogs: [
      {
        id: "aud_001",
        userId: "usr_demo",
        action: "login",
        detail: "Login dari Chrome · Jakarta",
        createdAt: at(4, 18, 20),
      },
      {
        id: "aud_002",
        userId: "usr_demo",
        action: "transfer",
        detail: "Transfer ke Budi Santoso · Rp 1.500.000",
        createdAt: at(12, 10, 0),
      },
    ],
  };
}
