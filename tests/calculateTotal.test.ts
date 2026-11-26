import test from "node:test";
import assert from "node:assert/strict";
import { calculateTotal } from "../src/checkout/calculateTotal.ts";
import { auditLog } from "../src/config.ts";

const pricing = { taxRate: 0.2, discountPercent: 0 };

test("depends only on its arguments", () => {
  const lines = [{ productId: "a", unitPrice: 100, quantity: 2 }];
  assert.equal(calculateTotal(lines, pricing).total, 240);
  assert.equal(calculateTotal(lines, { taxRate: 0.1, discountPercent: 10 }).total, 198);
});

test("does not mutate input lines (works with frozen data)", () => {
  const lines = Object.freeze([Object.freeze({ productId: "a", unitPrice: 100, quantity: 2 })]);
  const snapshot = JSON.parse(JSON.stringify(lines));
  const result = calculateTotal(lines, pricing);
  assert.deepEqual(lines, snapshot);
  assert.equal(result.lines[0].lineTotal, 200);
});

test("has no side effects (audit log untouched)", () => {
  auditLog.length = 0;
  calculateTotal([{ productId: "a", unitPrice: 1, quantity: 1 }], pricing);
  assert.equal(auditLog.length, 0);
});