import { test } from "node:test";
import assert from "node:assert/strict";
import { findPlan, planPrice } from "../plans.js";

test("planPrice mempertahankan harga tahunan Tumbuh lama", () => {
  const plan = findPlan("tumbuh");
  assert.equal(planPrice(plan, "monthly"), 149_000);
  assert.equal(planPrice(plan, "yearly"), 1_428_000);
});

test("paket gratis tidak menghasilkan nominal tagihan", () => {
  const plan = findPlan("mulai");
  assert.equal(planPrice(plan, "monthly"), 0);
  assert.equal(planPrice(plan, "yearly"), 0);
});

test("findPlan mengembalikan null untuk id yang tidak dikenal", () => {
  assert.equal(findPlan("tidak-ada"), null);
});
