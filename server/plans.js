import catalog from "../shared/subscription-plans.json" with { type: "json" };

export const PLANS = catalog.plans;
export const BILLING_CYCLES = catalog.billingCycles;

export function findPlan(id) {
  return PLANS.find((plan) => plan.id === id) || null;
}

export function billingMonths(billing) {
  return Object.hasOwn(BILLING_CYCLES, billing) ? BILLING_CYCLES[billing].months : 0;
}

export function planPrice(plan, billing) {
  if (!Object.hasOwn(BILLING_CYCLES, billing) || !Object.hasOwn(plan, billing)) return null;
  return plan[billing];
}

export function planLabel(plan, billing) {
  return `${plan.name} (${BILLING_CYCLES[billing].label.toLowerCase()})`;
}
