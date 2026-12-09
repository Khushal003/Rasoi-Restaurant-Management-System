const Order = require('../models/Order');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { recordEvent } = require('../utils/events');
const { emitToRestaurant } = require('../utils/realtime');
const { ITEM_STATUS, ITEM_TRANSITIONS } = require('../config/constants');

const TIMESTAMP_FIELD = { accepted: 'acceptedAt', preparing: 'preparingAt', ready: 'readyAt' };
const EVENT_TYPE = { accepted: 'kitchen_accepted', preparing: 'preparing_started', ready: 'item_ready' };

exports.listOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ restaurant: req.user.restaurant, 'items.status': { $ne: 'served' } })
    .sort({ createdAt: 1 })
    .limit(200);

  res.json(
    orders.map((o) => ({
      _id: o._id,
      tableName: o.tableName,
      batchNumber: o.batchNumber,
      createdAt: o.createdAt,
      sessionId: o.session,
      items: o.items
        .filter((i) => i.status !== 'served')
        .map((i) => ({ _id: i._id, name: i.name, quantity: i.quantity, notes: i.notes, status: i.status })),
    }))
  );
});

exports.updateItemStatus = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const { orderId, itemId } = req.params;
  const to = req.body.status;

  if (!ITEM_STATUS.includes(to) || to === 'served' || to === 'submitted') {
    throw new HttpError(400, 'Invalid kitchen status.');
  }

  const order = await Order.findOne({ _id: orderId, restaurant: rid, items: { $elemMatch: { _id: itemId } } });
  if (!order) throw new HttpError(404, 'Order item not found.');

  const item = order.items.id(itemId);
  if (!ITEM_TRANSITIONS[item.status].includes(to)) {
    throw new HttpError(409, `Cannot change this item from ${item.status} to ${to}.`);
  }

  // The status must still match what we read. If someone else changed it, this update does nothing.
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, items: { $elemMatch: { _id: itemId, status: item.status } } },
    { $set: { 'items.$.status': to, [`items.$.${TIMESTAMP_FIELD[to]}`]: new Date() } },
    { new: true }
  );
  if (!updated) throw new HttpError(409, 'This item was just updated by someone else. Refresh and try again.');

  await recordEvent({
    restaurant: rid,
    type: EVENT_TYPE[to],
    actor: req.user._id,
    table: order.table,
    session: order.session,
    order: order._id,
    from: item.status,
    to,
    meta: { item: item.name, quantity: item.quantity },
  });

  emitToRestaurant(rid, 'kitchen:changed', { orderId: String(order._id) });
  emitToRestaurant(rid, 'session:changed', { sessionId: String(order.session) });
  res.json(updated);
});
