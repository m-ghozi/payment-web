/**
 * Katalog paket langganan Sagara.
 *
 * Harga di sini adalah sumber kebenaran untuk checkout publik: nominal yang
 * dikirim browser tidak pernah dipercaya, hanya `planId` + siklus penagihan.
 * Nilainya harus sama dengan `PLANS` di `src/pages/Landing.tsx`.
 */
export const PLANS = [
  { id: "mulai", name: "Mulai", monthly: 0, yearly: 0 },
  { id: "tumbuh", name: "Tumbuh", monthly: 149_000, yearly: 119_000 },
  { id: "skala", name: "Skala", monthly: 399_000, yearly: 319_000 },
];

export function findPlan(id) {
  return PLANS.find((plan) => plan.id === id) || null;
}

export function planPrice(plan, billing) {
  // `yearly` pada katalog adalah harga per bulan saat dibayar tahunan,
  // sehingga nominal yang ditagih ke iPaymu adalah 12× nilai tersebut.
  return billing === "yearly" ? plan.yearly * 12 : plan.monthly;
}

export function planLabel(plan, billing) {
  return `${plan.name} (${billing === "yearly" ? "tahunan" : "bulanan"})`;
}
