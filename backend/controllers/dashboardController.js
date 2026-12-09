import mongoose from 'mongoose';
import Table from '../models/Table.js';
import Order from '../models/Order.js';
import Bill from '../models/Bill.js';
import Payment from '../models/Payment.js';
import ActivityLog from '../models/ActivityLog.js';
import DiningSession from '../models/DiningSession.js';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { HttpError } from '../utils/errors.js';
import { reqEnum } from '../utils/validate.js';
import { startOfDay, startOfWeek, startOfMonth, rangeStart, tzParts } from '../utils/time.js';

const countsMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
const DAY = 86400000;
const pct = (now, prev) => (prev > 0 ? Math.round(((now - prev) / prev) * 100) : null);

// Builds the sales chart for the chosen range. Buckets with no sales are filled with 0 so the chart is continuous.
function buildSeries(range, rows, start, now) {
  const byKey = new Map(rows.map((r) => [r._id, r.amount]));
  const out = [];
  if (range === 'today') {
    const nowHour = Number(tzParts(now, env.timezone).hour);
    for (let h = 0; h <= nowHour; h++) {
      out.push({ label: String(h).padStart(2, '0'), amount: byKey.get(String(h).padStart(2, '0')) || 0 });
    }
    return out;
  }
  const days = Math.round((startOfDay(now).getTime() - start.getTime()) / DAY) + 1;
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * DAY + 3600000);
    const p = tzParts(d, env.timezone);
    const key = `${p.year}-${p.month}-${p.day}`;
    const label = range === 'week' ? d.toLocaleString('en-US', { weekday: 'short', timeZone: env.timezone }) : String(Number(p.day));
    out.push({ label, amount: byKey.get(key) || 0 });
  }
  return out;
}

export async function getDashboard(req, res) {
  const range = reqEnum(req.query.range || 'today', ['today', 'week', 'month'], 'range');
  const restaurant = new mongoose.Types.ObjectId(req.user.restaurantId);
  const now = new Date();
  const start = rangeStart(range, now);
  const prevStart = new Date(start.getTime() - (now.getTime() - start.getTime()));
  const dayStart = startOfDay(now);
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);
  const earliest = new Date(Math.min(weekStart, monthStart, dayStart));
  const tz = env.timezone;
  const paid = { restaurant, status: 'paid' };

  const [tableRows, liveOrders, awaiting, salesNow, salesPrev, salesWindows, series, completed, totalOrders, sessions, topItems, ordersByWaiter, salesByWaiter, recentPayments] =
    await Promise.all([
      Table.aggregate([{ $match: { restaurant } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { restaurant, status: { $in: ['new', 'preparing', 'ready'] } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Bill.aggregate([
        { $match: { restaurant, status: { $in: ['unpaid', 'pending'] } } },
        { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$total' } } },
      ]),
      Bill.aggregate([{ $match: { ...paid, paidAt: { $gte: start } } }, { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$total' } } }]),
      Bill.aggregate([{ $match: { ...paid, paidAt: { $gte: prevStart, $lt: start } } }, { $group: { _id: null, amount: { $sum: '$total' } } }]),
      Bill.aggregate([
        { $match: { ...paid, paidAt: { $gte: earliest } } },
        {
          $group: {
            _id: null,
            today: { $sum: { $cond: [{ $gte: ['$paidAt', dayStart] }, '$total', 0] } },
            week: { $sum: { $cond: [{ $gte: ['$paidAt', weekStart] }, '$total', 0] } },
            month: { $sum: { $cond: [{ $gte: ['$paidAt', monthStart] }, '$total', 0] } },
          },
        },
      ]),
      Bill.aggregate([
        { $match: { ...paid, paidAt: { $gte: start } } },
        { $group: { _id: { $dateToString: { format: range === 'today' ? '%H' : '%Y-%m-%d', date: '$paidAt', timezone: tz } }, amount: { $sum: '$total' } } },
      ]),
      Order.countDocuments({ restaurant, status: 'served', servedAt: { $gte: start } }),
      Order.countDocuments({ restaurant, status: { $ne: 'cancelled' }, createdAt: { $gte: start } }),
      DiningSession.countDocuments({ restaurant, status: 'active' }),
      Bill.aggregate([
        { $match: { ...paid, paidAt: { $gte: start } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.name', qty: { $sum: '$items.qty' }, amount: { $sum: '$items.lineTotal' } } },
        { $sort: { qty: -1, amount: -1 } },
        { $limit: 5 },
      ]),
      Order.aggregate([
        { $match: { restaurant, status: { $ne: 'cancelled' }, createdAt: { $gte: start }, waiter: { $ne: null } } },
        { $group: { _id: '$waiter', orders: { $sum: 1 } } },
      ]),
      Bill.aggregate([
        { $match: { ...paid, paidAt: { $gte: start } } },
        { $lookup: { from: 'diningsessions', localField: 'session', foreignField: '_id', as: 's' } },
        { $unwind: '$s' },
        { $group: { _id: '$s.waiter', sales: { $sum: '$total' }, bills: { $sum: 1 } } },
      ]),
      Payment.find({ restaurant, status: 'confirmed' }).sort({ createdAt: -1 }).limit(5).lean(),
    ]);

  const t = countsMap(tableRows);
  const o = countsMap(liveOrders);
  const salesTotal = salesNow[0]?.amount || 0;
  const salesCount = salesNow[0]?.count || 0;
  const windows = salesWindows[0] || {};

  // Staff performance: waiters of this restaurant only, merged from orders taken and bills paid at their tables.
  const waiters = await User.find({ restaurant: req.user.restaurantId, role: 'waiter', isDeleted: { $ne: true } }).select('name').lean();
  const ord = new Map(ordersByWaiter.map((r) => [String(r._id), r.orders]));
  const sal = new Map(salesByWaiter.map((r) => [String(r._id), r]));
  const staff = waiters
    .map((w) => ({
      id: String(w._id),
      name: w.name,
      orders: ord.get(String(w._id)) || 0,
      bills: sal.get(String(w._id))?.bills || 0,
      sales: sal.get(String(w._id))?.sales || 0,
    }))
    .sort((a, b) => b.sales - a.sales || b.orders - a.orders);

  res.json({
    range,
    tables: {
      total: tableRows.reduce((s, r) => s + r.count, 0),
      available: t.available || 0,
      occupied: t.occupied || 0,
      cleaning: t.cleaning || 0,
      away: t.away || 0,
    },
    sessionsActive: sessions,
    orders: {
      new: o.new || 0,
      preparing: o.preparing || 0,
      ready: o.ready || 0,
      total: totalOrders,
      completed,
    },
    billsAwaiting: { count: awaiting[0]?.count || 0, amount: awaiting[0]?.amount || 0 },
    sales: {
      total: salesTotal,
      count: salesCount,
      average: salesCount ? Math.round((salesTotal / salesCount) * 100) / 100 : 0,
      changePct: pct(salesTotal, salesPrev[0]?.amount || 0),
      today: windows.today || 0,
      week: windows.week || 0,
      month: windows.month || 0,
      series: buildSeries(range, series, start, now),
    },
    topItems: topItems.map((r) => ({ name: r._id, qty: r.qty, amount: r.amount })),
    staff,
    recentPayments,
  });
}

// Recent Activity and the notification bell show only successful bill payments.
export async function listActivity(req, res) {
  const query = { restaurant: req.user.restaurantId, type: 'payment' };
  if (req.query.method) {
    if (!['cash', 'upi'].includes(req.query.method)) throw new HttpError(400, 'Invalid payment method');
    query.method = req.query.method;
  }
  const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 100);
  const activity = await ActivityLog.find(query).sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ activity });
}
