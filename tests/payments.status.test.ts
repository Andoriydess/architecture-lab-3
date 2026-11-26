import test from "node:test";
import assert from "node:assert/strict";
import { normalizeStripeStatus } from "../src/payments/internal/normalizeStripeStatus.ts";
import type { StripeResponse } from "../src/payments/internal/StripeClient.ts";

const response = (state: string) => ({ charge_id: "ch_1", state }) as StripeResponse;

test("succeeded -> paid", () => {
  assert.equal(normalizeStripeStatus(response("succeeded")), "paid");
});

test("requires_action -> processing", () => {
  assert.equal(normalizeStripeStatus(response("requires_action")), "processing");
});

test("declined -> failed", () => {
  assert.equal(normalizeStripeStatus(response("declined")), "failed");
});

test("unknown provider status -> failed (fail-closed)", () => {
  assert.equal(normalizeStripeStatus(response("something_new")), "failed");
});