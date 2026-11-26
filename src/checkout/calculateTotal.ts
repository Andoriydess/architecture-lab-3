export type CartLine = {
  productId: string;
  unitPrice: number;
  quantity: number;
};

export type PricingRules = { taxRate: number; discountPercent: number };
export type PricedLine = CartLine & { lineTotal: number };
export type TotalResult = { total: number; lines: PricedLine[] };

// Чиста функція: результат залежить лише від аргументів, вхід не мутується, side effects немає.
export function calculateTotal(lines: readonly CartLine[], pricing: PricingRules): TotalResult {
  const priced = lines.map((line) => ({ ...line, lineTotal: line.unitPrice * line.quantity }));
  const subtotal = priced.reduce((sum, line) => sum + line.lineTotal, 0);
  const discounted = subtotal * (1 - pricing.discountPercent / 100);
  const total = Number((discounted * (1 + pricing.taxRate)).toFixed(2));
  return { total, lines: priced };
}