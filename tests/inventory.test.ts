import test from "node:test";
import assert from "node:assert/strict";
import { resetDatabase } from "../src/database.ts";
import { getAvailable, reserve, setStock } from "../src/inventory/index.ts";
import { CheckoutController } from "../src/checkout/CheckoutController.ts";

test.beforeEach(() => {
  resetDatabase();
  setStock("book", 5);
  setStock("pen", 1);
});

test("reserve is all-or-nothing: out-of-stock line leaves stock untouched", () => {
  assert.throws(
    () => reserve([{ productId: "book", quantity: 2 }, { productId: "pen", quantity: 3 }]),
    /Insufficient stock for pen/,
  );
  assert.equal(getAvailable("book"), 5);
  assert.equal(getAvailable("pen"), 1);
});

test("reserve aggregates repeated products", () => {
  assert.throws(
    () => reserve([{ productId: "book", quantity: 3 }, { productId: "book", quantity: 3 }]),
    /Insufficient stock for book/,
  );
  assert.equal(getAvailable("book"), 5);
});

test("reserve decrements stock on success and never goes below zero", () => {
  reserve([{ productId: "book", quantity: 5 }]);
  assert.equal(getAvailable("book"), 0);
  assert.throws(() => reserve([{ productId: "book", quantity: 1 }]), /Insufficient stock/);
  assert.equal(getAvailable("book"), 0);
});

test("checkout with a partially unavailable cart does not change stock", async () => {
  await assert.rejects(
    () =>
      new CheckoutController().checkout({
        orderId: "o-1",
        paymentToken: "tok_valid",
        currency: "UAH",
        lines: [
          { productId: "book", unitPrice: 10, quantity: 2 },
          { productId: "pen", unitPrice: 5, quantity: 3 },
        ],
      }),
    /Insufficient stock/,
  );
  assert.equal(getAvailable("book"), 5);
});