import test from "node:test";
import assert from "node:assert/strict";
import { computeRefundAmount, computeSettlement } from "../finance.js";
import { nextInvoiceCode } from "../routes/invoices.js";
import { ipaymu } from "../services/ipaymu.js";

test("computeSettlement memakai paid_off sebagai dana bersih", () => {
  assert.deepEqual(computeSettlement({ amount: 100000, paidOff: 98500 }), {
    gross: 100000,
    net: 98500,
    fee: 1500,
  });
  assert.deepEqual(computeSettlement({ amount: 18500000, paidOff: 18370500 }), {
    gross: 18500000,
    net: 18370500,
    fee: 129500,
  });
});

test("computeSettlement jatuh ke nilai bruto jika paid_off tidak valid", () => {
  const gross = { gross: 50000, net: 50000, fee: 0 };
  assert.deepEqual(computeSettlement({ amount: 50000 }), gross);
  assert.deepEqual(computeSettlement({ amount: 50000, paidOff: 0 }), gross);
  assert.deepEqual(computeSettlement({ amount: 50000, paidOff: -10 }), gross);
  assert.deepEqual(computeSettlement({ amount: 50000, paidOff: 60000 }), gross);
});

test("computeRefundAmount membatasi refund pada sisa dana bersih", () => {
  assert.equal(computeRefundAmount(100000, 0, 40000), 40000);
  assert.equal(computeRefundAmount(100000, 40000, 80000), 60000);
  assert.equal(computeRefundAmount(100000, 100000, 10000), 0);
  assert.equal(computeRefundAmount(100000, 20000, undefined), 80000);
  assert.equal(computeRefundAmount(100000, 0, "abc"), 100000);
});

test("nextInvoiceCode unik global dan melewati kode yang sudah dipakai", () => {
  const db = {
    invoices: [
      { userId: "usr_a", code: "INV-2026-0142" },
      { userId: "usr_b", code: "INV-2026-0142" },
      { userId: "usr_a", code: "INV-2026-0145" },
    ],
  };
  assert.equal(nextInvoiceCode(db, 2026), "INV-2026-0146");
  assert.equal(nextInvoiceCode({ invoices: [] }, 2026), "INV-2026-0143");
  assert.equal(
    nextInvoiceCode({ invoices: [{ code: "INV-2026-0001" }] }, 2026),
    "INV-2026-0002",
  );
});

test("mapStatus menerjemahkan kode status iPaymu", () => {
  assert.equal(ipaymu.mapStatus(1), "PAID");
  assert.equal(ipaymu.mapStatus(6), "PAID");
  assert.equal(ipaymu.mapStatus(7), "PAID");
  assert.equal(ipaymu.mapStatus(0), "PENDING");
  assert.equal(ipaymu.mapStatus(-2), "EXPIRED");
  assert.equal(ipaymu.mapStatus(2), "CANCELLED");
  assert.equal(ipaymu.mapStatus(5), "FAILED");
});

test("formatPaymentType menyusun label metode", () => {
  assert.equal(ipaymu.formatPaymentType("qris", "qris"), "QRIS (iPaymu)");
  assert.equal(ipaymu.formatPaymentType("va", "bca"), "Virtual Account BCA (iPaymu)");
  assert.equal(ipaymu.formatPaymentType("ewallet", "gopay"), "E-Wallet GOPAY (iPaymu)");
});
