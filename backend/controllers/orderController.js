import Order from '../models/Order.js';
import MenuItem from '../models/MenuItem.js';
import DiningSession from '../models/DiningSession.js';
import Table from '../models/Table.js';
import Bill from '../models/Bill.js';
import { HttpError } from '../utils/errors.js';
import { reqId, reqNum, reqEnum, optStr, escapeRegex } from '../utils/validate.js';
import { deriveOrderStatus, behind, ITEM_RANK, withItemStatus } from '../utils/orderFlow.js';
import { refreshUnpaidBill } from '../utils/billing.js';
import { rangeStart } from '../utils/time.js';
import { emitSync, emitEvent } from '../sockets/index.js';

const NEXT = { new: 'preparing', preparing: 'ready', ready: 'served' };
// Status changes belong to the people doing the work. Owner is deliberately absent: owner access is read-only.
const ROLES_FOR = { preparing: ['kitchen'], ready: ['kitchen'], served: ['waiter'] };
const ORDER_STATUSES = ['new', 'preparing', 'ready', 'served', 'cancelled'];

const ownedOrder = async (req) => {
  const order = await Order.findOne({ _id: reqId(req.params.id, 'order'), restaurant: req.user.restaurantId }).lean();
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
};

const findItem = (order, itemId) => {
  const item = order.items.find((i) => String(i._id) === itemId);
  if (!item) throw new HttpError(404, 'Dish not found in this order');
  return { ...item, status: item.status || (order.status === 'cancelled' ? 'cancelled' : order.status) };
};

// Re-derives the order status from its dishes and announces it. When the whole order becomes ready the waiter is told.
async function syncOrderStatus(orderId, restaurant) {
  const order = await Order.findOne({ _id: orderId, restaurant }).lean();
  if (!order) return null;
  const derived = deriveOrderStatus(withItemStatus(order).items);
  if (derived !== order.status) {
    const set = { status: derived };
    if (['preparing', 'ready', 'served'].includes(derived)) set[`${derived}At`] = new Date();
    await Order.updateOne({ _id: order._id, status: order.status }, { $set: set });
    if (derived === 'ready') emitEvent(restaurant, 'order:ready', { orderId: String(order._id), tableName: order.tableName });
  }
  emitSync(restaurant, 'orders');
  return derived;
}

export async function createOrder(req, res) {
  const restaurant = req.user.restaurantId;
  const session = await DiningSession.findOne({ _id: reqId(req.params.id, 'session'), restaurant, status: 'active' }).lean();
  if (!session) throw new HttpError(404, 'Active dining session not found');

  const table = await Table.findById(session.table).select('status').lean();
  if (table?.status === 'away') throw new HttpError(409, 'Table is marked away. Resume dining before ordering.');
  if (await Bill.exists({ session: session._id, status: { $in: ['pending', 'paid'] } })) {
    throw new HttpError(409, 'The bill is already awaiting payment, so no more dishes can be added');
  }

  if (!Array.isArray(req.body.items) || req.body.items.length < 1 || req.body.items.length > 50) {
    throw new HttpError(400, 'Add at least one item');
  }
  const lines = req.body.items.map((l) => ({
    menuItemId: reqId(l.menuItemId, 'menu item'),
    qty: reqNum(l.qty, 'Quantity', { min: 1, max: 50, int: true }),
    notes: optStr(l.notes, 'Dish note', 200),
  }));

  // Name and price are read from the database. The client's values are ignored.
  const ids = [...new Set(lines.map((l) => l.menuItemId))];
  const dbItems = await MenuItem.find({ _id: { $in: ids }, restaurant, isActive: true, isAvailable: true }).lean();
  const byId = new Map(dbItems.map((i) => [String(i._id), i]));
  if (ids.some((id) => !byId.has(id))) throw new HttpError(400, 'Some items are unavailable. Please refresh the menu.');

  const roundNo = (await Order.countDocuments({ session: session._id })) + 1;
  const order = await Order.create({
    restaurant,
    session: session._id,
    table: session.table,
    tableName: session.tableName,
    waiter: req.user.id,
    roundNo,
    items: lines.map((l) => {
      const m = byId.get(l.menuItemId);
      return { menuItem: m._id, name: m.name, price: m.price, qty: l.qty, notes: l.notes, status: 'new' };
    }),
    notes: optStr(req.body.notes, 'Order note', 300),
  });
  await refreshUnpaidBill(restaurant, session._id);
  emitSync(restaurant, 'orders');
  emitEvent(restaurant, 'order:new', { orderId: String(order._id), tableName: order.tableName });
  res.status(201).json({ order });
}

// Whole-order step (Accept / Mark Ready / Mark Served). Every dish still behind the target moves forward with it.
export async function updateOrderStatus(req, res) {
  const restaurant = req.user.restaurantId;
  const status = reqEnum(req.body.status, ['preparing', 'ready', 'served'], 'status');
  const order = await ownedOrder(req);
  if (NEXT[order.status] !== status) throw new HttpError(409, `Cannot change order from ${order.status} to ${status}`);
  if (!ROLES_FOR[status].includes(req.user.role)) throw new HttpError(403, 'Your role cannot make this status change');

  const lower = behind(status);
  // Conditional update: a stale status fails instead of overwriting another user's change.
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    { $set: { status, [`${status}At`]: new Date(), 'items.$[i].status': status } },
    { new: true, arrayFilters: [{ $or: [{ 'i.status': { $in: lower } }, { 'i.status': { $exists: false } }] }] }
  );
  if (!updated) throw new HttpError(409, 'Order was just updated by someone else');
  emitSync(restaurant, 'orders');
  if (status === 'ready') emitEvent(restaurant, 'order:ready', { orderId: String(updated._id), tableName: updated.tableName });
  res.json({ order: updated });
}

// Single-dish step, so some dishes can be ready while others are still being prepared.
export async function updateItemStatus(req, res) {
  const restaurant = req.user.restaurantId;
  const status = reqEnum(req.body.status, ['preparing', 'ready', 'served'], 'status');
  if (!ROLES_FOR[status].includes(req.user.role)) throw new HttpError(403, 'Your role cannot make this status change');
  const order = await ownedOrder(req);
  const item = findItem(order, reqId(req.params.itemId, 'dish'));

  if (item.status === 'cancelled') throw new HttpError(409, 'This dish was cancelled');
  if (!(ITEM_RANK[item.status] < ITEM_RANK[status])) throw new HttpError(409, `Dish is already ${item.status}`);
  if (status === 'served' && item.status !== 'ready') throw new HttpError(409, 'Only ready dishes can be served');

  const res1 = await Order.updateOne(
    { _id: order._id, items: { $elemMatch: { _id: item._id, $or: [{ status: item.status }, { status: { $exists: false } }] } } },
    { $set: { 'items.$.status': status } }
  );
  if (!res1.modifiedCount) throw new HttpError(409, 'Dish was just updated by someone else');
  await syncOrderStatus(order._id, restaurant);
  res.json({ ok: true });
}

// Waiter can change quantity or the dish note while the kitchen has not accepted the dish yet.
export async function editItem(req, res) {
  const restaurant = req.user.restaurantId;
  const order = await ownedOrder(req);
  const item = findItem(order, reqId(req.params.itemId, 'dish'));
  if (item.status !== 'new') throw new HttpError(409, 'The kitchen has already started this dish');

  const set = {};
  if (req.body.qty !== undefined) set['items.$.qty'] = reqNum(req.body.qty, 'Quantity', { min: 1, max: 50, int: true });
  if (req.body.notes !== undefined) set['items.$.notes'] = optStr(req.body.notes, 'Dish note', 200);
  if (!Object.keys(set).length) throw new HttpError(400, 'Nothing to update');

  const r = await Order.updateOne(
    { _id: order._id, items: { $elemMatch: { _id: item._id, $or: [{ status: 'new' }, { status: { $exists: false } }] } } },
    { $set: set }
  );
  if (!r.modifiedCount) throw new HttpError(409, 'The kitchen has just started this dish');
  await refreshUnpaidBill(restaurant, order.session);
  emitSync(restaurant, 'orders');
  res.json({ ok: true });
}

// Cancelled dishes stay on the order (history is preserved) but are excluded from the bill.
export async function cancelItem(req, res) {
  const restaurant = req.user.restaurantId;
  const order = await ownedOrder(req);
  const item = findItem(order, reqId(req.params.itemId, 'dish'));
  const cancellable = req.user.role === 'kitchen' ? ['new', 'preparing'] : ['new'];
  if (!cancellable.includes(item.status)) {
    throw new HttpError(409, item.status === 'cancelled' ? 'Dish is already cancelled' : 'This dish can no longer be cancelled');
  }
  const r = await Order.updateOne(
    { _id: order._id, items: { $elemMatch: { _id: item._id, $or: [{ status: item.status }, { status: { $exists: false } }] } } },
    { $set: { 'items.$.status': 'cancelled', 'items.$.cancelledAt': new Date(), 'items.$.cancelledBy': req.user.id } }
  );
  if (!r.modifiedCount) throw new HttpError(409, 'Dish was just updated by someone else');
  await syncOrderStatus(order._id, restaurant);
  await refreshUnpaidBill(restaurant, order.session);
  res.json({ ok: true });
}

export async function listOrders(req, res) {
  const statuses = String(req.query.status || 'new,preparing,ready')
    .split(',')
    .filter((s) => ORDER_STATUSES.includes(s));
  if (!statuses.length) throw new HttpError(400, 'Invalid status filter');

  const query = { restaurant: req.user.restaurantId, status: { $in: statuses } };
  if (['today', 'week', 'month'].includes(req.query.range)) query.createdAt = { $gte: rangeStart(req.query.range) };
  if (req.query.table) {
    const q = String(req.query.table).trim().slice(0, 20);
    if (q) query.tableName = { $regex: escapeRegex(q), $options: 'i' };
  }
  const dir = req.query.sort === 'desc' ? -1 : 1;
  const limit = Math.min(Math.max(Number(req.query.limit) || 200, 1), 500);

  const orders = await Order.find(query).sort({ createdAt: dir }).limit(limit).populate('waiter', 'name').lean();
  res.json({ orders: orders.map(withItemStatus) });
}
