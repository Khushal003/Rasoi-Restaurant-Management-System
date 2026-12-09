import bcrypt from 'bcryptjs';
import Restaurant from '../models/Restaurant.js';
import User from '../models/User.js';
import { HttpError } from '../utils/errors.js';
import { reqId, reqStr, optStr, reqNum, reqEnum } from '../utils/validate.js';
import { generatePassword } from '../utils/password.js';
import { emitSync } from '../sockets/index.js';

export async function getRestaurant(req, res) {
  const restaurant = await Restaurant.findById(req.user.restaurantId).lean();
  if (!restaurant) throw new HttpError(404, 'Restaurant not found');
  // Kitchen staff only need the name: no tax, payment or contact details.
  if (req.user.role === 'kitchen') return res.json({ restaurant: { _id: restaurant._id, name: restaurant.name } });
  res.json({ restaurant });
}

export async function updateRestaurant(req, res) {
  const b = req.body;
  const u = {};
  if (b.name !== undefined) u.name = reqStr(b.name, 'Restaurant name', { max: 120 });
  if (b.address !== undefined) u.address = optStr(b.address, 'Address', 300);
  if (b.phone !== undefined) u.phone = optStr(b.phone, 'Phone', 20);
  if (b.email !== undefined) u.email = optStr(b.email, 'Email', 120);
  if (b.taxEnabled !== undefined) {
    if (typeof b.taxEnabled !== 'boolean') throw new HttpError(400, 'taxEnabled must be true or false');
    u.taxEnabled = b.taxEnabled;
  }
  if (b.cgstRate !== undefined) u.cgstRate = reqNum(b.cgstRate, 'CGST rate', { min: 0, max: 50 });
  if (b.sgstRate !== undefined) u.sgstRate = reqNum(b.sgstRate, 'SGST rate', { min: 0, max: 50 });
  if (b.upiId !== undefined) u.upiId = optStr(b.upiId, 'UPI ID', 100);
  if (b.upiQrImage !== undefined) {
    const img = b.upiQrImage || '';
    if (img && !/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(img)) {
      throw new HttpError(400, 'QR code must be a PNG, JPG or WEBP image');
    }
    if (img.length > 1_500_000) throw new HttpError(400, 'QR image is too large');
    u.upiQrImage = img;
  }
  const restaurant = await Restaurant.findByIdAndUpdate(req.user.restaurantId, u, { new: true, runValidators: true }).lean();
  emitSync(req.user.restaurantId, 'restaurant');
  res.json({ restaurant });
}

// ---------------------------------------------------------------- staff ----

const STAFF_FIELDS = 'name username role phone isActive mustChangePassword lastLoginAt createdAt';

// Owners manage waiters and kitchen staff of their own restaurant only. Deleted staff never appear.
const staffScope = (req) => ({ restaurant: req.user.restaurantId, role: { $ne: 'owner' }, isDeleted: { $ne: true } });

const validUsername = (raw) => {
  const username = reqStr(raw, 'Login ID', { min: 3, max: 40 }).toLowerCase();
  if (!/^[a-z0-9._]+$/.test(username)) throw new HttpError(400, 'Login ID may use letters, numbers, dots and underscores');
  return username;
};

// Login ID must be unique across the whole platform because login does not ask for a restaurant.
export async function assertUsernameFree(username) {
  if (await User.exists({ username })) throw new HttpError(409, 'That login ID is already taken. Try another.');
}

export async function listStaff(req, res) {
  const query = staffScope(req);
  if (req.query.role) query.role = reqEnum(req.query.role, ['waiter', 'kitchen'], 'role');
  // Original added order, never grouped by role.
  const staff = await User.find(query).select(STAFF_FIELDS).sort({ createdAt: 1, _id: 1 }).lean();
  res.json({ staff });
}

export async function getStaff(req, res) {
  const user = await User.findOne({ _id: reqId(req.params.id, 'staff member'), ...staffScope(req) }).select(STAFF_FIELDS).lean();
  if (!user) throw new HttpError(404, 'Staff member not found');
  res.json({ user });
}

export async function createStaff(req, res) {
  const b = req.body;
  const name = reqStr(b.name, 'Name', { max: 80 });
  const username = validUsername(b.username);
  // Owner can only create waiter or kitchen accounts. Role escalation is blocked here.
  const role = reqEnum(b.role, ['waiter', 'kitchen'], 'role');
  const phone = optStr(b.phone, 'Phone', 20);
  await assertUsernameFree(username);

  const generated = !b.password;
  const password = generated ? generatePassword() : reqStr(b.password, 'Password', { min: 8, max: 100 });
  const user = await User.create({
    restaurant: req.user.restaurantId,
    name,
    username,
    role,
    phone,
    passwordHash: await bcrypt.hash(password, 12),
    mustChangePassword: true,
  });
  res.status(201).json({
    user: { _id: user._id, name, username, role, phone, isActive: true, createdAt: user.createdAt },
    credentials: { username, password },
  });
}

// Deactivate / reactivate, or edit basic details.
export async function updateStaff(req, res) {
  const id = reqId(req.params.id, 'staff member');
  if (id === req.user.id) throw new HttpError(400, 'You cannot change your own account here');
  const u = {};
  if (req.body.isActive !== undefined) {
    if (typeof req.body.isActive !== 'boolean') throw new HttpError(400, 'isActive must be true or false');
    u.isActive = req.body.isActive;
  }
  if (req.body.name !== undefined) u.name = reqStr(req.body.name, 'Name', { max: 80 });
  if (req.body.phone !== undefined) u.phone = optStr(req.body.phone, 'Phone', 20);
  if (!Object.keys(u).length) throw new HttpError(400, 'Nothing to update');

  const update = { $set: u };
  if (u.isActive === false) update.$inc = { tokenVersion: 1 }; // ends any open session straight away
  const user = await User.findOneAndUpdate({ _id: id, ...staffScope(req) }, update, { new: true }).select(STAFF_FIELDS).lean();
  if (!user) throw new HttpError(404, 'Staff member not found');
  res.json({ user });
}

// Issues a new one-time password. The old password stops working and the next login must set a new one.
export async function resetStaffLogin(req, res) {
  const id = reqId(req.params.id, 'staff member');
  const password = generatePassword();
  const user = await User.findOneAndUpdate(
    { _id: id, ...staffScope(req) },
    {
      $set: { passwordHash: await bcrypt.hash(password, 12), mustChangePassword: true },
      $inc: { tokenVersion: 1 },
    },
    { new: true }
  ).select('name username').lean();
  if (!user) throw new HttpError(404, 'Staff member not found');
  res.json({ credentials: { username: user.username, password }, name: user.name });
}

// Soft delete: keeps the record so past orders and sessions still resolve, but blocks all access.
export async function deleteStaff(req, res) {
  const id = reqId(req.params.id, 'staff member');
  if (id === req.user.id) throw new HttpError(400, 'You cannot delete your own account');
  const user = await User.findOne({ _id: id, ...staffScope(req) });
  if (!user) throw new HttpError(404, 'Staff member not found');
  user.originalUsername = user.username;
  user.username = `${user.username}~del${Date.now().toString(36)}`; // frees the login ID for reuse
  user.isDeleted = true;
  user.isActive = false;
  user.deletedAt = new Date();
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  res.json({ ok: true });
}
