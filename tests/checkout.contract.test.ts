import test from "node:test";
import assert from "node:assert/strict";
import { CheckoutController } from "../src/checkout/CheckoutController.ts";
import { resetDatabase } from "../src/database.ts";
import { setStock } from "../src/inventory/index.ts";

test.beforeEach(() => {
  resetDatabase();
  setStock("book", 5);
});

const run = (paymentToken: string) =>
  new CheckoutController().checkout({
    orderId: `o-${paymentToken}`,
    paymentToken,
    currency: "UAH",
    lines: [{ productId: "book", unitPrice: 100, quantity: 1 }],
  });

test("public response has a stable shape for paid and failed", async () => {
  for (const token of ["tok_ok", "fail_card"]) {
    const response = await run(token);
    assert.deepEqual(Object.keys(response).sort(), ["orderId", "paymentStatus", "status", "total"]);
  }
});

test("processing payment keeps the order pending", async () => {
  const response = await run("proc_card");
  assert.equal(response.paymentStatus, "processing");
  assert.equal(response.status, "payment_pending");
});