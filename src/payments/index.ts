import type { PaymentService } from "./contract.ts";
import { StripeAdapter } from "./internal/StripeAdapter.ts";

export type {
  PaymentRequest,
  PaymentResult,
  PaymentService,
  PaymentStatus,
} from "./contract.ts";

export function createPaymentService(): PaymentService {
  return new StripeAdapter();
}