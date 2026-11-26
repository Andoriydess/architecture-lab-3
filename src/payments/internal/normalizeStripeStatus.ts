import type { PaymentStatus } from "../contract.ts";
import type { StripeResponse } from "./StripeClient.ts";

export function normalizeStripeStatus(response: StripeResponse): PaymentStatus {
  switch (response.state) {
    case "succeeded":
      return "paid";
    case "requires_action":
      return "processing";
    case "declined":
      return "failed";
    default:
      return "failed";
  }
}