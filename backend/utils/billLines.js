import { round2 } from './money.js';

// Merges identical dishes across rounds and ignores cancelled dishes. Prices are the snapshots saved
// on each order at the time it was placed, so later menu price changes never alter a bill.
export function snapshotLines(orders) {
  const lines = new Map();
  for (const order of orders) {
    for (const it of order.items) {
      if (it.status === 'cancelled' || order.status === 'cancelled') continue;
      const key = `${it.menuItem}:${it.price}`;
      const line = lines.get(key) || { name: it.name, price: it.price, qty: 0 };
      line.qty += it.qty;
      lines.set(key, line);
    }
  }
  return [...lines.values()].map((l) => ({ ...l, lineTotal: round2(l.price * l.qty) }));
}
