import { database } from "../../database.ts";

export class StockRepository {
  find(productId: string) {
    return database.stock.get(productId);
  }

  save(productId: string, available: number): void {
    database.stock.set(productId, { productId, available });
  }
}