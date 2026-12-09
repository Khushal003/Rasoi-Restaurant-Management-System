import Table from '../models/Table.js';
import DiningSession from '../models/DiningSession.js';
import Order from '../models/Order.js';
import Bill from '../models/Bill.js';
import Payment from '../models/Payment.js';
import Restaurant from '../models/Restaurant.js';
import { HttpError } from '../utils/errors.js';
import { reqId, reqNum, reqEnum, optStr } from '../utils/validate.js';
import { calculateBill, round2 } from '../utils/money.js';
import { logActivity } from '../utils/activity.js';
import { snapshotLines } from '../utils/billing.js';
import { emitSync, emitEvent } from '../sockets/index.js';
import { rangeStart } from '../utils/time.js';
import { escapeRegex } from '../utils/validate.js';

const newBillNo = () =>
  `RB-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

export async function seatTable(req, res) {
  const restaurant = req.user.restaurantId;
  const table = await Table.findOne({ _id: reqId(req.params.id, 'table'), restaurant }).lean();
  if (!table) throw new HttpError(404, 'Table not found');
  if (table.status !== 'available') throw new HttpError(409, `Table ${table.name} is ${table.status}`);

  const guests = reqNum(req.body.guests, 'Number of guests', { min: 1, max: 30, int: true });
  if (guests > table.capacity) throw new HttpError(400, `Table ${table.name} seats ${table.capacity} guests`);

  const session = await DiningSession.create({
    restaurant,
    table: table._id,
    tableName: table.name,
    customerName: optStr(req.body.customerName, 'Customer name', 80),
    guests,
    occasion: optStr(req.body.occasion, 'Occasion', 80),
    notes: optStr(req.body.notes, 'Notes', 300),
    waiter: req.user.id,
    startedAt: new Date(),
  });

  // Atomic claim. Only succeeds if the table is still free, which prevents double seating.
  const claimed = await Table.findOneAndUpdate(
    { _id: table._id, restaurant, status: 'available' },
    { status: 'occupied', currentSession: session._id },
    { new: true }
  );
  if (!claimed) {
    await DiningSession.deleteOne({ _id: session._id });
    throw new HttpError(409, 'This table was just taken by another staff member');
  }
  emitSync(restaurant, 'tables');
  res.status(201).json({ session });
}

export async function transferSession(req, res) {
  const restaurant = req.user.restaurantId;
  const session = await DiningSession.findOne({ _id: reqId(req.params.id, 'session'), restaurant, status: 'active' });
  if (!session) throw new HttpError(404, 'Active session not found');

  const toId = reqId(req.body.toTableId, 'destination table');
  if (String(session.table) === toId) throw new HttpError(400, 'Choose a different table');

  const dest = await Table.findOne({ _id: toId, restaurant, status: 'available' }).lean();
  if (!dest) throw new HttpError(409, 'Destination table is not available');
  if (session.guests > dest.capacity) throw new HttpError(400, `Table ${dest.name} seats only ${dest.capacity}`);

  const claimed = await Table.findOneAndUpdate(
    { _id: dest._id, restaurant, status: 'available' },
    { status: 'occupied', currentSession: session._id }
  );
  if (!claimed) throw new HttpError(409, 'Destination table was just taken');

  await Table.findOneAndUpdate(
    { _id: session.table, restaurant, currentSession: session._id },
    { status: 'available', currentSession: null }
  );

  session.transfers.push({
    fromTable: session.table,
    fromTableName: session.tableName,
    toTable: dest._id,
    toTableName: dest.name,
    at: new Date(),
    by: req.user.id,
  });
  session.table = dest._id;
  session.tableName = dest.name;
  await session.save();

  await Order.updateMany({ session: session._id }, { table: dest._id, tableName: dest.name });
  await Bill.updateMany({ session: session._id, status: { $ne: 'paid' } }, { table: dest._id, tableName: dest.name });

  emitSync(restaurant, 'tables');
  emitSync(restaurant, 'orders');
  emitSync(restaurant, 'billing');
  res.json({ session });
}

export async function generateBill(req, res) {
  const restaurant = req.user.restaurantId;
  const session = await DiningSession.findOne({ _id: reqId(req.params.id, 'session'), restaurant, status: 'active' }).lean();
  if (!session) throw new HttpError(404, 'Active session not found');

  const existing = await Bill.findOne({ session: session._id }).lean();
  // A discount set earlier is kept when a waiter regenerates the bill without sending one.
  const discount = req.body.discount === undefined ? existing?.discount || 0 : reqNum(req.body.discount, 'Discount', { min: 0, max: 1000000 });
  if (discount !== (existing?.discount || 0) && req.user.role !== 'owner') throw new HttpError(403, 'Only the owner can apply a discount');
  if (existing && existing.status !== 'unpaid') {
    throw new HttpError(409, 'This bill is awaiting payment or already settled');
  }

  const orders = await Order.find({ session: session._id }).lean();
  if (!orders.length) throw new HttpError(400, 'No orders to bill yet');

  // Snapshot totals from the order records, merging identical dishes across rounds and skipping cancelled ones.
  const items = snapshotLines(orders);
  if (!items.length) throw new HttpError(400, 'All dishes on this table were cancelled');
  const cfg = await Restaurant.findById(restaurant).lean();
  const totals = calculateBill(items, cfg, discount);

  const bill = await Bill.findOneAndUpdate(
    { session: session._id, status: 'unpaid' },
    {
      $set: { restaurant, table: session.table, tableName: session.tableName, items, ...totals },
      $setOnInsert: { billNo: newBillNo() },
    },
    { upsert: true, new: true, runValidators: true }
  );
  emitSync(restaurant, 'billing');
  res.json({ bill });
}

export async function listBills(req, res) {
  const statuses = String(req.query.status || 'unpaid,pending')
    .split(',')
    .filter((s) => ['unpaid', 'pending', 'paid'].includes(s));
  if (!statuses.length) throw new HttpError(400, 'Invalid status filter');
  const query = { restaurant: req.user.restaurantId, status: { $in: statuses } };
  if (['today', 'week', 'month'].includes(req.query.range)) query.createdAt = { $gte: rangeStart(req.query.range) };
  if (req.query.table) {
    const q = String(req.query.table).trim().slice(0, 20);
    if (q) query.tableName = { $regex: escapeRegex(q), $options: 'i' };
  }
  const bills = await Bill.find(query).sort({ createdAt: -1 }).limit(150).lean();
  res.json({ bills });
}

// Atomic status transitions stop duplicate settlement. Only one request can move a bill out of 'unpaid'.
export async function payBill(req, res) {
  const restaurant = req.user.restaurantId;
  const billId = reqId(req.params.id, 'bill');
  const method = reqEnum(req.body.method, ['cash', 'upi'], 'payment method');
  const reference = optStr(req.body.reference, 'Reference', 60);

  if (method === 'cash') {
    const bill = await Bill.findOneAndUpdate(
      { _id: billId, restaurant, status: 'unpaid' },
      { status: 'paid', paymentMethod: 'cash', paidAt: new Date(), settledBy: req.user.id },
      { new: true }
    );
    if (!bill) throw new HttpError(409, 'Bill cannot be paid (already settled or awaiting confirmation)');
    await Payment.create({
      restaurant,
      bill: bill._id,
      tableName: bill.tableName,
      amount: bill.total,
      method: 'cash',
      status: 'confirmed',
      recordedBy: req.user.id,
      confirmedBy: req.user.id,
      confirmedAt: new Date(),
    });
    await completeSession(bill);
    return res.json({ bill, message: 'Cash payment recorded' });
  }

  // UPI stays pending until an authorised staff member confirms that the money arrived.
  const bill = await Bill.findOneAndUpdate(
    { _id: billId, restaurant, status: 'unpaid' },
    { status: 'pending', paymentMethod: 'upi' },
    { new: true }
  );
  if (!bill) throw new HttpError(409, 'Bill cannot be paid (already settled or awaiting confirmation)');
  await Payment.create({
    restaurant,
    bill: bill._id,
    tableName: bill.tableName,
    amount: bill.total,
    method: 'upi',
    status: 'pending',
    reference,
    recordedBy: req.user.id,
  });
  emitSync(restaurant, 'billing');
  res.json({ bill, message: 'UPI payment is pending until confirmed' });
}

export async function confirmUpi(req, res) {
  const restaurant = req.user.restaurantId;
  const bill = await Bill.findOneAndUpdate(
    { _id: reqId(req.params.id, 'bill'), restaurant, status: 'pending' },
    { status: 'paid', paidAt: new Date(), settledBy: req.user.id },
    { new: true }
  );
  if (!bill) throw new HttpError(409, 'No pending UPI payment for this bill');
  await Payment.updateOne(
    { bill: bill._id, status: 'pending' },
    { status: 'confirmed', confirmedBy: req.user.id, confirmedAt: new Date() }
  );
  await completeSession(bill);
  res.json({ bill, message: 'UPI payment confirmed' });
}

// Runs only after a payment is recorded: the session closes and the table goes to cleaning.
async function completeSession(bill) {
  const restaurant = String(bill.restaurant);
  await DiningSession.updateOne({ _id: bill.session, status: 'active' }, { status: 'completed', endedAt: new Date() });
  await Table.updateOne({ _id: bill.table, currentSession: bill.session }, { status: 'cleaning', currentSession: null });
  await logActivity(restaurant, {
    type: 'payment',
    message: `Payment successful for Table ${bill.tableName} (${bill.paymentMethod.toUpperCase()})`,
    tableName: bill.tableName,
    amount: bill.total,
    method: bill.paymentMethod,
    bill: bill._id,
  });
  emitEvent(restaurant, 'payment:success', {
    billId: String(bill._id),
    tableName: bill.tableName,
    amount: bill.total,
    method: bill.paymentMethod,
  });
  emitSync(restaurant, 'tables');
  emitSync(restaurant, 'billing');
}

export async function markCleaned(req, res) {
  const restaurant = req.user.restaurantId;
  const table = await Table.findOneAndUpdate(
    { _id: reqId(req.params.id, 'table'), restaurant, status: 'cleaning' },
    { status: 'available', currentSession: null },
    { new: true }
  ).lean();
  if (!table) throw new HttpError(409, 'Table is not waiting for cleaning');
  await logActivity(restaurant, {
    type: 'table_available',
    message: `Table ${table.name} cleaning completed. Now available`,
    tableName: table.name,
  });
  emitSync(restaurant, 'tables');
  res.json({ table });
}
