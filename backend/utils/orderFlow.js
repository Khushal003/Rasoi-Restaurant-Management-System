// Order status is derived from its items so kitchen and waiter views can never disagree.
export const ITEM_RANK = { new: 0, preparing: 1, ready: 2, served: 3 };

export function deriveOrderStatus(items) {
  const live = items.filter((i) => i.status !== 'cancelled');
  if (!live.length) return 'cancelled';
  if (live.every((i) => i.status === 'served')) return 'served';
  if (live.every((i) => i.status === 'ready' || i.status === 'served')) return 'ready';
  if (live.some((i) => i.status !== 'new')) return 'preparing';
  return 'new';
}

// Items that are "behind" a target status and therefore move forward with an order-level update.
export const behind = (target) => Object.keys(ITEM_RANK).filter((s) => ITEM_RANK[s] < ITEM_RANK[target]);

// Orders saved before item-level status existed carry no item status; they follow the order status.
export function withItemStatus(order) {
  return {
    ...order,
    items: order.items.map((i) => ({ ...i, status: i.status || (order.status === 'cancelled' ? 'cancelled' : order.status) })),
  };
}
