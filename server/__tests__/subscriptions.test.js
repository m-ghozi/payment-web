import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dataDir = await mkdtemp(join(tmpdir(), "sagara-subscriptions-"));
process.env.DATA_DIR = dataDir;
process.env.NODE_ENV = "development";
process.env.IPAYMU_VA = "";
process.env.IPAYMU_API_KEY = "";
process.env.IPAYMU_IS_PRODUCTION = "false";

const { getDb } = await import("../store.js");
const { default: publicRoutes } = await import("../routes/public.js");
const { default: authRoutes } = await import("../routes/auth.js");
const { applyPaymentSuccess, applyPaymentRefund } = await import("../routes/webhooks.js");
const { hasDashboardAccess } = await import("../auth.js");

function post(router, path, body) {
  const route = router.stack.find((layer) => layer.route?.path === path).route;
  const handler = route.stack[0].handle;
  return new Promise((resolve, reject) => {
    const response = {
      status: () => response,
      cookie: () => response,
      json: resolve,
    };
    handler({ body }, response, reject);
  });
}

test("pembayaran mengaktifkan akun pembeli dan refund penuh menutup akses", async (t) => {
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const db = getDb();
  db.users.push({ id: "merchant", email: "merchant@example.test", role: "owner" });
  db.accounts.push({ userId: "merchant", balance: 0 });
  const login = { email: "buyer@example.test", password: "buyer-test-password" };
  const checkout = { ...login, name: "Pembeli", planId: "tumbuh" };

  const attempts = await Promise.all([
    post(publicRoutes, "/subscribe", checkout),
    post(publicRoutes, "/subscribe", checkout),
  ]);
  assert.notEqual(attempts[0].invoiceCode, attempts[1].invoiceCode);
  assert.equal(db.users.filter((user) => user.email === login.email).length, 1);
  await assert.rejects(post(authRoutes, "/login", login), { status: 403 });
  await assert.rejects(
    post(publicRoutes, "/subscribe", { ...checkout, password: "wrong-password" }),
    { status: 409 },
  );

  const referenceId = attempts[0].referenceId;
  applyPaymentSuccess({ referenceId, amount: 149_000, transactionId: "payment-1" });
  const { user } = await post(authRoutes, "/login", login);
  assert.equal(user.role, "subscriber");
  assert.equal(hasDashboardAccess(user, Date.now() + 35 * 86_400_000), false);

  applyPaymentRefund({ referenceId, amount: 149_000, transactionId: "refund-1" });
  await assert.rejects(post(authRoutes, "/login", login), { status: 403 });

  for (const [billing, amount, expiry] of [
    ["quarterly", 537_000, "2026-04-30T12:00:00Z"],
    ["semiannual", 1_014_000, "2026-07-31T12:00:00Z"],
    ["yearly", 1_799_000, "2027-01-31T12:00:00Z"],
  ]) {
    const purchase = await post(publicRoutes, "/subscribe", {
      ...checkout,
      email: `${billing}@example.test`,
      planId: "grown",
      billing,
    });
    const invoice = db.invoices.find((entry) => entry.code === purchase.invoiceCode);
    assert.equal(invoice.amount, amount);
    assert.equal(invoice.billingCycle, billing);

    applyPaymentSuccess({
      referenceId: purchase.referenceId,
      amount,
      transactionId: billing,
      transactionTime: "2026-01-31T12:00:00Z",
    });
    const subscriber = db.users.find((entry) => entry.id === invoice.subscriberId);
    assert.equal(hasDashboardAccess(subscriber, Date.parse(expiry) - 1), true);
    assert.equal(hasDashboardAccess(subscriber, Date.parse(expiry)), false);
  }

  const lifetimeCheckout = { ...checkout, email: "lifetime@example.test", planId: "lifetime" };
  await assert.rejects(post(publicRoutes, "/subscribe", lifetimeCheckout), { status: 400 });
  await assert.rejects(post(publicRoutes, "/subscribe", { ...checkout, billing: "once" }), { status: 400 });

  const lifetime = await post(publicRoutes, "/subscribe", { ...lifetimeCheckout, billing: "once" });
  const lifetimeInvoice = db.invoices.find((invoice) => invoice.code === lifetime.invoiceCode);
  const lifetimeBuyer = db.users.find((entry) => entry.id === lifetimeInvoice.subscriberId);
  assert.equal(lifetimeInvoice.amount, 6_999_000);
  const future = Date.parse("2100-01-01T00:00:00Z");
  assert.equal(hasDashboardAccess(lifetimeBuyer, future), false);
  applyPaymentSuccess({ referenceId: lifetime.referenceId, amount: 6_999_000, transactionId: "lifetime-payment" });
  assert.equal(hasDashboardAccess(lifetimeBuyer, future), true);
  applyPaymentRefund({ referenceId: lifetime.referenceId, amount: 6_999_000, transactionId: "lifetime-refund" });
  assert.equal(hasDashboardAccess(lifetimeBuyer, future), false);
});
