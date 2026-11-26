import { StockRepository } from "./internal/StockRepository.ts";

export type StockItem = { productId: string; quantity: number };

const repository = new StockRepository();

export function reserve(items: readonly StockItem[]): void {
  const needed = new Map<string, number>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 0) {
      throw new Error(`Invalid quantity for ${item.productId}`);
    }
    needed.set(item.productId, (needed.get(item.productId) ?? 0) + item.quantity);
  }
  for (const [productId, quantity] of needed) {
    const row = repository.find(productId);
    if (!row || row.available < quantity) {
      throw new Error(`Insufficient stock for ${productId}`);
    }
  }

  for (const [productId, quantity] of needed) {
    repository.save(productId, repository.find(productId)!.available - quantity);
  }
}

export function getAvailable(productId: string): number {
  return repository.find(productId)?.available ?? 0;
}

export function setStock(productId: string, available: number): void {
  if (!Number.isInteger(available) || available < 0) {
    throw new Error(`Invalid stock for ${productId}`);
  }
  repository.save(productId, available);
}