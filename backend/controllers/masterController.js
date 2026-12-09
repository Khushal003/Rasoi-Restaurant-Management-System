import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import Restaurant from '../models/Restaurant.js';
import User from '../models/User.js';
import Table from '../models/Table.js';
import MenuItem from '../models/MenuItem.js';
import PlatformAdmin from '../models/PlatformAdmin.js';
import PlatformLog from '../models/PlatformLog.js';
import { env } from '../config/env.js';
import { signMasterToken } from '../middleware/auth.js';
import { HttpError } from '../utils/errors.js';
import { reqId, reqStr, optStr, escapeRegex } from '../utils/validate.js';
import { generatePassword } from '../utils/password.js';
import { lastMonths, startOfMonth } from '../utils/time.js';
import { assertUsernameFree } from './restaurantController.js';

const DUMMY_HASH = bcrypt.hashSync('rasoi-dummy-password', 10);
const digest = (s) => crypto.createHash('sha256').update(String(s ?? '')).digest();
const sameText = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));
const liveUsers = { isDeleted: { $ne: true } };

const log = (req, entry) =>
  PlatformLog.create({ ...entry, actor: req.admin?.id, actorName: req.admin?.name || '' }).catch((e) => console.error('platform log failed', e.message));

// ------------------------------------------------------------------ auth ----

// The very first login can bootstrap the account from MASTER_ADMIN_* in .env. After that the password lives
// only as a bcrypt hash in MongoDB and can be changed from the Settings screen.
async function bootstrapFromEnv(username, password) {
  if (!env.masterUsername || !env.masterPassword) return null;
  if (await PlatformAdmin.estimatedDocumentCount()) return null;
  if (!(sameText(username, env.masterUsername) && sameText(password, env.masterPassword))) return null;
  const admin = await PlatformAdmin.create({
    name: 'Master Admin',
    username: env.masterUsername,
    passwordHash: await bcrypt.hash(env.masterPassword, 12),
  });
  await PlatformLog.create({ type: 'master_created', message: 'Master Admin account created', actor: admin._id, actorName: admin.name });
  return PlatformAdmin.findById(admin._id).select('+passwordHash');
}

export async function login(req, res) {
  const username = reqStr(req.body.username, 'Username', { max: 60 }).toLowerCase();
  const password = reqStr(req.body.password, 'Password', { max: 200 });

  let admin = await PlatformAdmin.findOne({ username }).select('+passwordHash');
  if (!admin) admin = await bootstrapFromEnv(username, password);
  const ok = admin ? await bcrypt.compare(password, admin.passwordHash) : await bcrypt.compare(password, DUMMY_HASH);
  if (!admin || !ok || !admin.isActive) throw new HttpError(401, 'Invalid master credentials');

  admin.lastLoginAt = new Date();
  await admin.save();
  res.json({ token: signMasterToken(admin), admin: { name: admin.name, username: admin.username } });
}

export async function me(req, res) {
  res.json({ admin: { name: req.admin.name, username: req.admin.username } });
}

export async function changePassword(req, res) {
  const current = reqStr(req.body.currentPassword, 'Current password', { max: 200 });
  const next = reqStr(req.body.newPassword, 'New password', { min: 10, max: 100 });
  if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) throw new HttpError(400, 'New password needs at least one letter and one number');
  if (next === current) throw new HttpError(400, 'Choose a password different from the current one');

  const admin = await PlatformAdmin.findById(req.admin.id).select('+passwordHash');
  if (!(await bcrypt.compare(current, admin.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
  admin.passwordHash = await bcrypt.hash(next, 12);
  admin.tokenVersion = (admin.tokenVersion || 0) + 1; // signs out other sessions
  await admin.save();
  await log(req, { type: 'password_changed', message: 'Master Admin password was changed' });
  res.json({ token: signMasterToken(admin) });
}

// -------------------------------------------------------------- overview ----

async function roleCounts() {
  const rows = await User.aggregate([{ $match: liveUsers }, { $group: { _id: '$role', count: { $sum: 1 } } }]);
  const m = Object.fromEntries(rows.map((r) => [r._id, r.count]));
  return { owners: m.owner || 0, waiters: m.waiter || 0, kitchen: m.kitchen || 0 };
}

// New registrations per month plus a running total, for the last `count` months.
async function growthSeries(count) {
  const months = lastMonths(count);
  const [before, rows] = await Promise.all([
    Restaurant.countDocuments({ createdAt: { $lt: months[0].start } }),
    Restaurant.aggregate([
      { $match: { createdAt: { $gte: months[0].start } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: env.timezone } }, count: { $sum: 1 } } },
    ]),
  ]);
  const byKey = new Map(rows.map((r) => [r._id, r.count]));
  let running = before;
  return months.map((m) => {
    const added = byKey.get(m.key) || 0;
    running += added;
    return { key: m.key, label: m.label, added, total: running };
  });
}

export async function overview(req, res) {
  const [total, active, roles, thisMonth, last30, growth, recent] = await Promise.all([
    Restaurant.countDocuments(),
    Restaurant.countDocuments({ isActive: true }),
    roleCounts(),
    Restaurant.countDocuments({ createdAt: { $gte: startOfMonth() } }),
    Restaurant.countDocuments({ createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } }),
    growthSeries(6),
    PlatformLog.find().sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  res.json({
    restaurants: { total, active, inactive: total - active },
    users: roles,
    registrations: { thisMonth, last30Days: last30 },
    growth,
    recent,
  });
}

// ----------------------------------------------------------- restaurants ----

async function staffCounts(restaurantIds) {
  const rows = await User.aggregate([
    { $match: { ...liveUsers, restaurant: { $in: restaurantIds } } },
    { $group: { _id: { r: '$restaurant', role: '$role' }, count: { $sum: 1 } } },
  ]);
  const map = new Map();
  for (const row of rows) {
    const key = String(row._id.r);
    map.set(key, { ...(map.get(key) || {}), [row._id.role]: row.count });
  }
  return (id) => {
    const c = map.get(String(id)) || {};
    return { owners: c.owner || 0, waiters: c.waiter || 0, kitchen: c.kitchen || 0 };
  };
}

const publicRestaurant = (r) => ({
  _id: r._id,
  name: r.name,
  code: r.code,
  address: r.address,
  phone: r.phone,
  email: r.email,
  isActive: r.isActive,
  createdAt: r.createdAt,
});

export async function listRestaurants(req, res) {
  const query = {};
  if (req.query.status === 'active') query.isActive = true;
  else if (req.query.status === 'inactive') query.isActive = false;
  else if (req.query.status) throw new HttpError(400, 'Invalid status filter');
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: 'i' };
    query.$or = [{ name: rx }, { code: rx }, { address: rx }, { phone: rx }];
  }
  const restaurants = await Restaurant.find(query).sort({ createdAt: -1 }).limit(300).lean();
  const ids = restaurants.map((r) => r._id);
  const [counts, owners] = await Promise.all([
    staffCounts(ids),
    User.find({ ...liveUsers, role: 'owner', restaurant: { $in: ids } }).select('restaurant name username phone').sort({ createdAt: 1 }).lean(),
  ]);
  const ownerOf = new Map();
  owners.forEach((o) => !ownerOf.has(String(o.restaurant)) && ownerOf.set(String(o.restaurant), o));
  res.json({
    restaurants: restaurants.map((r) => {
      const o = ownerOf.get(String(r._id));
      return { ...publicRestaurant(r), owner: o ? { name: o.name, username: o.username, phone: o.phone } : null, counts: counts(r._id) };
    }),
  });
}

export async function getRestaurant(req, res) {
  const id = reqId(req.params.id, 'restaurant');
  const r = await Restaurant.findById(id).lean();
  if (!r) throw new HttpError(404, 'Restaurant not found');
  const [counts, owner, tables, menuItems] = await Promise.all([
    staffCounts([r._id]),
    User.findOne({ ...liveUsers, restaurant: r._id, role: 'owner' }).select('name username phone isActive lastLoginAt createdAt').sort({ createdAt: 1 }).lean(),
    Table.countDocuments({ restaurant: r._id }),
    MenuItem.countDocuments({ restaurant: r._id, isActive: true }),
  ]);
  const logs = await PlatformLog.find({ restaurant: r._id }).sort({ createdAt: -1 }).limit(10).lean();
  res.json({ restaurant: publicRestaurant(r), owner, counts: counts(r._id), tables, menuItems, logs });
}

export async function createRestaurant(req, res) {
  const b = req.body;
  const owner = b.owner || {};
  const name = reqStr(b.name, 'Restaurant name', { max: 120 });
  const ownerName = reqStr(owner.name ?? b.ownerName, 'Owner name', { max: 80 });
  const ownerUsername = reqStr(owner.username ?? b.ownerUsername, 'Owner login ID', { min: 3, max: 40 }).toLowerCase();
  if (!/^[a-z0-9._]+$/.test(ownerUsername)) throw new HttpError(400, 'Login ID may use letters, numbers, dots and underscores');
  await assertUsernameFree(ownerUsername);

  const given = owner.password ?? b.ownerPassword;
  const generated = !given;
  const password = generated ? generatePassword(12) : reqStr(given, 'Owner password', { min: 8, max: 200 });

  // Short label for support and receipts. Auto-generated unless the admin types one.
  let code = b.code ? reqStr(b.code, 'Restaurant code', { min: 3, max: 20 }).toUpperCase() : '';
  if (code && !/^[A-Z0-9-]+$/.test(code)) throw new HttpError(400, 'Code may only contain letters, numbers and hyphens');
  if (!code) {
    const base = name.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6) || 'RST';
    for (let i = 0; i < 5 && !code; i++) {
      const candidate = `${base}-${crypto.randomInt(1000, 9999)}`;
      if (!(await Restaurant.exists({ code: candidate }))) code = candidate;
    }
    if (!code) throw new HttpError(500, 'Could not generate a restaurant code. Try again.');
  }

  const restaurant = await Restaurant.create({
    name,
    code,
    address: optStr(b.address, 'Address', 300),
    phone: optStr(b.phone, 'Phone', 20),
    email: optStr(b.email, 'Email', 120),
  });
  try {
    const user = await User.create({
      restaurant: restaurant._id,
      name: ownerName,
      username: ownerUsername,
      phone: optStr(owner.phone ?? b.ownerPhone, 'Owner phone', 20),
      passwordHash: await bcrypt.hash(password, 12),
      role: 'owner',
      mustChangePassword: true,
    });
    await log(req, {
      type: 'restaurant_created',
      message: `New restaurant registered: ${restaurant.name}`,
      restaurant: restaurant._id,
      restaurantName: restaurant.name,
    });
    res.status(201).json({
      restaurant: publicRestaurant(restaurant),
      owner: { id: String(user._id), name: ownerName },
      // Shown once so it can be handed to the owner. The owner must change it at first login.
      credentials: { username: ownerUsername, password },
    });
  } catch (err) {
    await Restaurant.deleteOne({ _id: restaurant._id });
    throw err;
  }
}

export async function updateRestaurant(req, res) {
  const id = reqId(req.params.id, 'restaurant');
  const b = req.body;
  if (typeof b.isActive !== 'boolean') throw new HttpError(400, 'isActive must be true or false');
  if (b.confirm !== true) throw new HttpError(400, 'Please confirm this action');
  const restaurant = await Restaurant.findByIdAndUpdate(id, { isActive: b.isActive }, { new: true }).lean();
  if (!restaurant) throw new HttpError(404, 'Restaurant not found');
  await log(req, {
    type: b.isActive ? 'restaurant_activated' : 'restaurant_deactivated',
    message: `${restaurant.name} was ${b.isActive ? 'activated' : 'deactivated'}`,
    restaurant: restaurant._id,
    restaurantName: restaurant.name,
  });
  res.json({ restaurant: publicRestaurant(restaurant) });
}

// ----------------------------------------------------------------- users ----

// Platform-wide counts and per-restaurant headcount. Account details are shown, credentials never are.
export async function listUsers(req, res) {
  const query = { ...liveUsers };
  if (req.query.role) {
    if (!['owner', 'waiter', 'kitchen'].includes(req.query.role)) throw new HttpError(400, 'Invalid role');
    query.role = req.query.role;
  }
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: 'i' };
    query.$or = [{ name: rx }, { username: rx }];
  }
  const [users, totals, restaurants] = await Promise.all([
    User.find(query).select('name username role phone isActive restaurant lastLoginAt createdAt').sort({ createdAt: -1 }).limit(200).lean(),
    roleCounts(),
    Restaurant.find().select('name isActive').sort({ name: 1 }).lean(),
  ]);
  const counts = await staffCounts(restaurants.map((r) => r._id));
  const nameOf = new Map(restaurants.map((r) => [String(r._id), r.name]));
  res.json({
    totals,
    perRestaurant: restaurants.map((r) => ({ _id: r._id, name: r.name, isActive: r.isActive, ...counts(r._id) })),
    users: users.map((u) => ({ ...u, restaurantName: nameOf.get(String(u.restaurant)) || '' })),
  });
}

// --------------------------------------------------------------- reports ----

export async function reports(req, res) {
  const [growth, total, active] = await Promise.all([growthSeries(12), Restaurant.countDocuments(), Restaurant.countDocuments({ isActive: true })]);
  const best = growth.reduce((a, b) => (b.added > a.added ? b : a), growth[0]);
  res.json({
    growth,
    status: { active, inactive: total - active, total },
    bestMonth: best?.added ? { label: best.label, added: best.added } : null,
  });
}

export async function notifications(req, res) {
  const items = await PlatformLog.find({ type: { $ne: 'master_created' } }).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ notifications: items });
}
