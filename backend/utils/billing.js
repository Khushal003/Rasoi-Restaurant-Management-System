import Order from '../models/Order.js';
import Bill from '../models/Bill.js';
import Restaurant from '../models/Restaurant.js';
import { calculateBill } from './money.js';
import { snapshotLines } from './billLines.js';
import { emitSync } from '../sockets/index.js';

// If a bill was already generated but not yet paid, keep it in step with order changes (additions, cancellations).
export async function refreshUnpaidBill(restaurantId, sessionId) {
  const bill = await Bill.findOne({ restaurant: restaurantId, session: sessionId, status: 'unpaid' }).lean();
  if (!bill) return;
  const orders = await Order.find({ session: sessionId }).lean();
  const items = snapshotLines(orders);
  const cfg = await Restaurant.findById(restaurantId).lean();
  const totals = calculateBill(items, cfg, bill.discount);
  await Bill.updateOne({ _id: bill._id, status: 'unpaid' }, { $set: { items, ...totals } });
  emitSync(String(restaurantId), 'billing');
}

export { snapshotLines };
