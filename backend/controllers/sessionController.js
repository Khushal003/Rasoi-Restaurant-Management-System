const DiningSession = require('../models/DiningSession');
const Table = require('../models/Table');
const User = require('../models/User');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const Bill = require('../models/Bill');
const Restaurant = require('../models/Restaurant');
const ProcessEvent = require('../models/ProcessEvent');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { recordEvent } = require('../utils/events');
const { emitToRestaurant } = require('../utils/realtime');
const { calculateBill } = require('../utils/money');

// Seats a party. The table is claimed with an atomic update, so two waiters
// cannot seat the same table at once.
exports.startSession = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const partySize = Number(req.body.partySize);
  if (!req.body.tableId || !Number.isInteger(partySize) || partySize < 1) {
    throw new HttpError(400, 'Choose a table and enter a party size of at least 1.');
  }

  const table = await Table.findOne({ _id: req.body.tableId, restaurant: rid, active: true });
  if (!table) throw new HttpError(404, 'Table not found.');
  if (partySize > table.capacity) {
    throw new HttpError(400, `This party is larger than the table capacity of ${table.capacity}.`);
  }

  let waiter = req.user;
  if (req.body.waiterId && String(req.body.waiterId) !== String(req.user._id)) {
    if (!['owner', 'manager'].includes(req.user.role)) {
      throw new HttpError(403, 'Only managers can assign a different waiter.');
    }
    waiter = await User.findOne({ _id: req.body.waiterId, restaurant: rid, role: 'waiter', active: true });
    if (!waiter) throw new HttpError(400, 'Selected waiter was not found.');
  }

  const claimed = await Table.findOneAndUpdate(
    { _id: table._id, status: 'available', active: true },
    { $set: { status: 'occupied' } },
    { new: true }
  );
  if (!claimed) throw new HttpError(409, 'This table was just taken. Please choose another table.');

  let session;
  try {
    session = await DiningSession.create({
      restaurant: rid,
      table: table._id,
      tableName: table.name,
      partySize,
      waiter: waiter._id,
    });
  } catch (err) {
    // Release the table if the session could not be created.
    await Table.updateOne({ _id: table._id }, { $set: { status: 'available' } });
    throw err;
  }

  await Table.updateOne({ _id: table._id }, { $set: { activeSession: session._id } });

  const base = { restaurant: rid, actor: req.user._id, table: table._id, session: session._id };
  await recordEvent({ ...base, type: 'customer_arrived', meta: { partySize } });
  await recordEvent({ ...base, type: 'table_assigned', to: table.name });
  await recordEvent({ ...base, type: 'waiter_assigned', to: waiter.name, meta: { waiterId: String(waiter._id) } });

  emitToRestaurant(rid, 'floor:changed', { tableId: String(table._id) });
  res.status(201).json(session);
});

exports.getSession = asyncHandler(async (req, res) => {
  const session = await DiningSession.findOne({ _id: req.params.id, restaurant: req.user.restaurant })
    .populate('waiter', 'name');
  if (!session) throw new HttpError(404, 'Session not found.');

  const [orders, bill, events] = await Promise.all([
    Order.find({ session: session._id }).sort({ batchNumber: 1 }).populate('placedBy', 'name'),
    Bill.findOne({ session: session._id }),
    ProcessEvent.find({ session: session._id }).sort({ createdAt: 1 }).populate('actor', 'name'),
  ]);

  res.json({ session, orders, bill, events });
});

// Each call creates a new order batch. Retries with the same clientRequestId return the existing batch.
exports.addOrder = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const session = await DiningSession.findOne({ _id: req.params.id, restaurant: rid });
  if (!session) throw new HttpError(404, 'Session not found.');
  if (session.status !== 'active') {
    throw new HttpError(409, 'Orders cannot be added after the bill has been requested.');
  }

  const clientRequestId = req.body.clientRequestId ? String(req.body.clientRequestId).slice(0, 64) : undefined;
  if (clientRequestId) {
    const existing = await Order.findOne({ restaurant: rid, clientRequestId });
    if (existing) return res.json(existing);
  }

  const lines = Array.isArray(req.body.items) ? req.body.items : [];
  if (lines.length === 0) throw new HttpError(400, 'Add at least one item.');
  if (lines.length > 50) throw new HttpError(400, 'Too many items in one order.');

  const menu = await MenuItem.find({ _id: { $in: lines.map((l) => l.menuItemId) }, restaurant: rid, available: true });
  const byId = new Map(menu.map((m) => [String(m._id), m]));

  // Prices come from the database, never from the client.
  const items = lines.map((line) => {
    const menuItem = byId.get(String(line.menuItemId));
    if (!menuItem) throw new HttpError(400, 'One or more items are unavailable. Refresh the menu and try again.');
    const quantity = Number(line.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      throw new HttpError(400, 'Quantity must be between 1 and 50.');
    }
    return {
      menuItem: menuItem._id,
      name: menuItem.name,
      unitPricePaise: menuItem.pricePaise,
      taxable: menuItem.taxable,
      quantity,
      notes: String(line.notes || '').slice(0, 200),
      status: 'submitted',
    };
  });

  const last = await Order.findOne({ session: session._id }).sort({ batchNumber: -1 }).select('batchNumber');
  const order = await Order.create({
    restaurant: rid,
    session: session._id,
    table: session.table,
    tableName: session.tableName,
    batchNumber: (last ? last.batchNumber : 0) + 1,
    placedBy: req.user._id,
    clientRequestId,
    items,
  });

  await recordEvent({
    restaurant: rid,
    type: 'order_submitted',
    actor: req.user._id,
    table: session.table,
    session: session._id,
    order: order._id,
    meta: { batchNumber: order.batchNumber, itemCount: items.length },
  });

  emitToRestaurant(rid, 'kitchen:changed', { orderId: String(order._id) });
  emitToRestaurant(rid, 'session:changed', { sessionId: String(session._id) });
  res.status(201).json(order);
});

exports.serveItem = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const { id: sessionId, orderId, itemId } = req.params;

  // Only an item that is currently "ready" can be served. Other items in the batch are not touched.
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      restaurant: rid,
      session: sessionId,
      items: { $elemMatch: { _id: itemId, status: 'ready' } },
    },
    {
      $set: {
        'items.$.status': 'served',
        'items.$.servedAt': new Date(),
        'items.$.servedBy': req.user._id,
      },
    },
    { new: true }
  );
  if (!order) throw new HttpError(409, 'This item is not ready to serve or was already served.');

  const item = order.items.id(itemId);
  await recordEvent({
    restaurant: rid,
    type: 'item_served',
    actor: req.user._id,
    table: order.table,
    session: order.session,
    order: order._id,
    from: 'ready',
    to: 'served',
    meta: { item: item.name, quantity: item.quantity },
  });

  emitToRestaurant(rid, 'kitchen:changed', { orderId: String(order._id) });
  emitToRestaurant(rid, 'session:changed', { sessionId: String(order.session) });
  res.json(order);
});

exports.requestBill = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const session = await DiningSession.findOne({ _id: req.params.id, restaurant: rid });
  if (!session) throw new HttpError(404, 'Session not found.');
  if (session.status !== 'active') throw new HttpError(409, 'A bill has already been requested for this session.');

  const orders = await Order.find({ session: session._id });
  const items = orders.flatMap((o) => o.items);
  if (items.length === 0) throw new HttpError(400, 'Nothing has been ordered yet.');
  const unserved = items.filter((i) => i.status !== 'served').length;
  if (unserved > 0) throw new HttpError(409, `Serve all items before requesting the bill (${unserved} still pending).`);

  const restaurant = await Restaurant.findById(rid);
  const totals = calculateBill(items, restaurant.taxPercent);

  // Atomic claim: only one request can move the session from active to billing.
  const claimed = await DiningSession.findOneAndUpdate(
    { _id: session._id, status: 'active' },
    { $set: { status: 'billing' } },
    { new: true }
  );
  if (!claimed) throw new HttpError(409, 'A bill has already been requested for this session.');

  let bill;
  try {
    bill = await Bill.create({
      restaurant: rid,
      session: session._id,
      tableName: session.tableName,
      ...totals,
      taxPercent: restaurant.taxPercent,
      requestedBy: req.user._id,
    });
  } catch (err) {
    await DiningSession.updateOne({ _id: session._id }, { $set: { status: 'active' } });
    throw err;
  }

  await DiningSession.updateOne({ _id: session._id }, { $set: { bill: bill._id } });

  const base = { restaurant: rid, actor: req.user._id, table: session.table, session: session._id };
  await recordEvent({ ...base, type: 'bill_requested' });
  await recordEvent({ ...base, type: 'bill_generated', meta: { totalPaise: totals.totalPaise } });

  emitToRestaurant(rid, 'bills:changed', { billId: String(bill._id) });
  emitToRestaurant(rid, 'session:changed', { sessionId: String(session._id) });
  emitToRestaurant(rid, 'floor:changed', {});
  res.status(201).json(bill);
});

exports.reassignWaiter = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const session = await DiningSession.findOne({ _id: req.params.id, restaurant: rid }).populate('waiter', 'name');
  if (!session) throw new HttpError(404, 'Session not found.');
  if (!['active', 'billing'].includes(session.status)) throw new HttpError(409, 'This session is already closed.');

  const newWaiter = await User.findOne({ _id: req.body.waiterId, restaurant: rid, role: 'waiter', active: true });
  if (!newWaiter) throw new HttpError(400, 'Choose an active waiter.');

  const previous = session.waiter;
  session.waiter = newWaiter._id;
  await session.save();

  await recordEvent({
    restaurant: rid,
    type: 'waiter_reassigned',
    actor: req.user._id,
    table: session.table,
    session: session._id,
    from: previous ? previous.name : 'unknown',
    to: newWaiter.name,
  });

  emitToRestaurant(rid, 'session:changed', { sessionId: String(session._id) });
  emitToRestaurant(rid, 'floor:changed', {});
  res.json(session);
});
