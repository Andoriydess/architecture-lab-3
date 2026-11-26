import { database } from "../database.ts";
import { reserve } from "../inventory/index.ts";
import { createPaymentService, type PaymentService } from "../payments/index.ts";

export type OrderLine = { productId: string; quantity: number };
export type PaymentInput = { paymentToken: string; currency: string };

export class OrderService {
  private readonly payments: PaymentService;

  constructor(payments: PaymentService = createPaymentService()) {
    this.payments = payments;
  }

  async placeOrder(
    orderId: string,
    lines: readonly OrderLine[],
    total: number,
    payment: PaymentInput,
  ) {
    reserve(lines.map((line) => ({ productId: line.productId, quantity: line.quantity })));

    database.orders.set(orderId, { id: orderId, status: "created", total });

    const result = await this.payments.authorize({
      orderId,
      amount: total,
      currency: payment.currency,
      paymentToken: payment.paymentToken,
    });

    const order = database.orders.get(orderId)!;
    order.paymentStatus = result.status;
    order.status = result.status === "paid" ? "confirmed" : "payment_pending";
    return { ...order };
  }
}