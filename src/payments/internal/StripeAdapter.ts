import type { PaymentRequest, PaymentResult, PaymentService } from "../contract.ts";
import { StripeClient, type StripePayload } from "./StripeClient.ts";
import { normalizeStripeStatus } from "./normalizeStripeStatus.ts";

export class StripeAdapter implements PaymentService {
  private readonly client: StripeClient;

  constructor(client: StripeClient = new StripeClient()) {
    this.client = client;
  }

  async authorize(request: PaymentRequest): Promise<PaymentResult> {
    const payload: StripePayload = {
      id: request.paymentToken,
      amount: Math.round(request.amount * 100),
      currency: request.currency,
      metadata: { orderId: request.orderId },
    };
    const response = await this.client.createCharge(payload);
    return { status: normalizeStripeStatus(response), reference: response.charge_id };
  }
}