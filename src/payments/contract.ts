export type PaymentStatus = "paid" | "processing" | "failed";

export type PaymentRequest = {
  orderId: string;
  amount: number; 
  currency: string;
  paymentToken: string;
};

export type PaymentResult = {
  status: PaymentStatus;
  reference: string;
};

export interface PaymentService {
  authorize(request: PaymentRequest): Promise<PaymentResult>;
}