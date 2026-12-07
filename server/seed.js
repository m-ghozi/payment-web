/**
 * Store dimulai kosong. Tidak ada akun demo atau data contoh yang ikut
 * terpasang; akun dibuat lewat halaman Daftar.
 */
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
    overpayments: [],
  };
}
