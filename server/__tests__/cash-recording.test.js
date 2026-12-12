import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dataDir = await mkdtemp(join(tmpdir(), "sagara-cash-"));
process.env.DATA_DIR = dataDir;
const { getDb } = await import("../store.js");
const { default: invoices } = await import("../routes/invoices.js");
const { default: transactions } = await import("../routes/transactions.js");

function post(router, path, userId, body, params = {}) {
  const handler = router.stack.find((layer) =>
    layer.route?.path === path && layer.route.methods.post,
  ).route.stack[0].handle;
  return new Promise((resolve, reject) => {
    const res = { status: () => res, json: resolve };
    handler({ userId, body, params }, res, reject);
  });
}

test("pelunasan dan pengeluaran tercatat sekali di akun yang benar", async (t) => {
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const db = getDb();
  const account = { userId: "buyer", balance: 0 };
  const invoice = {
    id: "inv-1", code: "INV-001", userId: "buyer",
    clientName: "Klien", amount: 100_000, status: "menunggu",
  };
  db.accounts.push(account);
  db.invoices.push(invoice, { ...invoice, id: "inv-2", kind: "langganan" });
  const body = { date: "2025-02-12", method: "Transfer bank" };
  await assert.rejects(
    post(invoices, "/:id/record-payment", "other", body, { id: invoice.id }),
    { status: 404 },
  );
  await assert.rejects(
    post(invoices, "/:id/record-payment", "buyer", body, { id: "inv-2" }),
    { status: 409 },
  );
  await assert.rejects(
    post(invoices, "/:id/record-payment", "buyer", { ...body, date: "2025-02-30" }, { id: invoice.id }),
    { status: 400 },
  );
  await post(invoices, "/:id/record-payment", "buyer", body, { id: invoice.id });
  await post(invoices, "/:id/record-payment", "buyer", body, { id: invoice.id });
  assert.equal(invoice.status, "lunas");
  assert.equal(invoice.paidAt, "2025-02-12T05:00:00.000Z");
  assert.equal(db.transactions[0].createdAt, invoice.paidAt);

  const expense = { ...body, entryId: randomUUID(), direction: "out", amount: 25_000, title: "Bahan baku" };
  await post(transactions, "/", "buyer", expense);
  await post(transactions, "/", "buyer", expense);
  assert.equal(db.transactions.length, 2);
  assert.equal(account.balance, 75_000);
});
