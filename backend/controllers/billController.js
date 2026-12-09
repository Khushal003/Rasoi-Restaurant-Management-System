const Bill = require('../models/Bill');
const DiningSession = require('../models/DiningSession');
const Table = require('../models/Table');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { recordEvent } = require('../utils/events');
const { emitToRestaurant } = require('../utils/realtime');
const { confirmedPaidPaise } = require('../utils/money');
const { PAYMENT_METHODS } = require('../config/constants');

// Closes the bill once confirmed payments cover the total. Only one request can close it.
async function settleIfPaid(billId, actorId) {
  const bill = await Bill.findById(billId);
  if (!bill || bill.status !== 'open') return bill;
  if (confirmedPaidPaise(bill) < bill.totalPaise) return bill;

  const closed = await Bill.findOneAndUpdate(
    { _id: bill._id, status: 'open' },
    { $set: { status: 'paid', paidAt: new Date() } },
    { new: true }
  );
  if (!closed) return Bill.findById(billId);

  const session = await DiningSession.findOneAndUpdate(
    { _id: bill.session, status: 'billing' },
    { $set: { status: 'paid' } },
    { new: true }
  );

  if (session) {
    await Table.updateOne(
      { _id: session.table },
      { $set: { status: 'cleaning', activeSession: null, lastSession: session._id } }
    );
    const base = { restaurant: bill.restaurant, actor: actorId, table: session.table, session: session._id };
    await recordEvent({ ...base, type: 'bill_paid', meta: { totalPaise: bill.totalPaise } });
    await recordEvent({ ...base, type: 'cleaning_started' });
  }

  emitToRestaurant(bill.restaurant, 'bills:changed', { billId: String(bill._id) });
  emitToRestaurant(bill.restaurant, 'floor:changed', {});
  emitToRestaurant(bill.restaurant, 'session:changed', {});
  return closed;
}

exports.listBills = asyncHandler(async (req, res) => {
  const status = req.query.status === 'paid' ? 'paid' : 'open';
  const bills = await Bill.find({ restaurant: req.user.restaurant, status }).sort({ createdAt: -1 }).limit(100);
  res.json(bills);
});

exports.recordPayment = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const bill = await Bill.findOne({ _id: req.params.id, restaurant: rid });
  if (!bill) throw new HttpError(404, 'Bill not found.');
  if (bill.status !== 'open') throw new HttpError(409, 'This bill is already paid.');

  const method = req.body.method;
  if (!PAYMENT_METHODS.includes(method)) throw new HttpError(400, 'Choose cash or UPI.');

  const reference = String(req.body.reference || '').trim().slice(0, 80);
  if (method === 'upi' && !reference) throw new HttpError(400, 'Enter the UPI transaction reference.');

  const booked = bill.payments.reduce((sum, p) => sum + p.amountPaise, 0);
  const remaining = bill.totalPaise - booked;
  if (remaining <= 0) throw new HttpError(409, 'Nothing is left to pay on this bill.');

  const amount = req.body.amountPaise === undefined ? remaining : Number(req.body.amountPaise);
  if (!Number.isInteger(amount) || amount < 1 || amount > remaining) {
    throw new HttpError(400, `Amount must be between 1 and ${remaining} paise.`);
  }

  // Cash is confirmed right away. UPI waits for a cashier to confirm it, because a QR scan alone does not prove payment.
  const status = method === 'cash' ? 'confirmed' : 'pending';
  const now = new Date();
  const payment = {
    method,
    amountPaise: amount,
    reference,
    status,
    recordedBy: req.user._id,
    recordedAt: now,
    ...(status === 'confirmed' ? { confirmedAt: now, confirmedBy: req.user._id } : {}),
  };

  // The payment count must match what we read, so two concurrent payments cannot both apply.
  const updated = await Bill.findOneAndUpdate(
    { _id: bill._id, status: 'open', payments: { $size: bill.payments.length } },
    { $push: { payments: payment } },
    { new: true }
  );
  if (!updated) throw new HttpError(409, 'The bill changed while you were paying. Refresh and try again.');

  await recordEvent({
    restaurant: rid,
    type: 'payment_recorded',
    actor: req.user._id,
    session: bill.session,
    meta: { method, amountPaise: amount, status, reference },
  });

  const result = status === 'confirmed' ? await settleIfPaid(bill._id, req.user._id) : updated;
  emitToRestaurant(rid, 'bills:changed', { billId: String(bill._id) });
  res.status(201).json(result);
});

exports.confirmPayment = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const bill = await Bill.findOne({ _id: req.params.id, restaurant: rid });
  if (!bill) throw new HttpError(404, 'Bill not found.');

  const payment = bill.payments.id(req.params.paymentId);
  if (!payment) throw new HttpError(404, 'Payment not found.');
  if (payment.status === 'confirmed') return res.json(bill);

  const updated = await Bill.findOneAndUpdate(
    { _id: bill._id, payments: { $elemMatch: { _id: payment._id, status: 'pending' } } },
    {
      $set: {
        'payments.$.status': 'confirmed',
        'payments.$.confirmedAt': new Date(),
        'payments.$.confirmedBy': req.user._id,
      },
    },
    { new: true }
  );
  if (!updated) throw new HttpError(409, 'This payment was already confirmed.');

  await recordEvent({
    restaurant: rid,
    type: 'payment_confirmed',
    actor: req.user._id,
    session: bill.session,
    meta: { paymentId: String(payment._id), amountPaise: payment.amountPaise, method: payment.method },
  });

  const settled = await settleIfPaid(bill._id, req.user._id);
  emitToRestaurant(rid, 'bills:changed', { billId: String(bill._id) });
  res.json(settled);
});
