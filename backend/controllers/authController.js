import bcrypt from 'bcryptjs';
import Restaurant from '../models/Restaurant.js';
import User from '../models/User.js';
import { signStaffToken } from '../middleware/auth.js';
import { HttpError } from '../utils/errors.js';
import { reqStr, optStr } from '../utils/validate.js';

// Compared when the username does not exist, so response time does not reveal valid usernames.
const DUMMY_HASH = bcrypt.hashSync('rasoi-dummy-password', 10);

const serialize = (user, restaurant) => ({
  id: String(user._id ?? user.id),
  name: user.name,
  username: user.username,
  phone: user.phone || '',
  role: user.role,
  mustChangePassword: !!user.mustChangePassword,
  restaurant: { id: String(restaurant._id), name: restaurant.name, code: restaurant.code },
});

// Login needs only username + password. The restaurant is found from the user's own record.
export async function login(req, res) {
  const username = reqStr(req.body.username, 'Username', { max: 60 }).toLowerCase();
  const password = reqStr(req.body.password, 'Password', { max: 200 });

  let candidates = await User.find({ username, isDeleted: { $ne: true } }).select('+passwordHash');
  if (req.body.restaurantCode) {
    // Optional: lets two restaurants that share a legacy username disambiguate. Normal users never enter it.
    const r = await Restaurant.findOne({ code: String(req.body.restaurantCode).toUpperCase() }).select('_id').lean();
    candidates = candidates.filter((u) => r && String(u.restaurant) === String(r._id));
  }

  let user = null;
  for (const c of candidates) {
    if (await bcrypt.compare(password, c.passwordHash)) {
      user = c;
      break;
    }
  }
  if (!candidates.length) await bcrypt.compare(password, DUMMY_HASH);
  if (!user) throw new HttpError(401, 'Invalid username or password');
  if (!user.isActive) throw new HttpError(403, 'This account is deactivated. Please contact your owner.');

  const restaurant = await Restaurant.findById(user.restaurant).lean();
  if (!restaurant?.isActive) throw new HttpError(403, 'This restaurant account is inactive. Please contact Rasoi support.');

  user.lastLoginAt = new Date();
  await user.save();
  res.json({ token: signStaffToken(user), user: serialize(user, restaurant) });
}

export async function me(req, res) {
  const [user, restaurant] = await Promise.all([
    User.findById(req.user.id).lean(),
    Restaurant.findById(req.user.restaurantId).select('name code').lean(),
  ]);
  res.json({ user: serialize(user, restaurant) });
}

// Works for the forced change after an account is created or reset, and for normal changes from settings.
export async function changePassword(req, res) {
  const current = reqStr(req.body.currentPassword, 'Current password', { max: 200 });
  const next = reqStr(req.body.newPassword, 'New password', { min: 8, max: 100 });
  if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) throw new HttpError(400, 'New password needs at least one letter and one number');
  if (next === current) throw new HttpError(400, 'Choose a password different from the current one');

  const user = await User.findById(req.user.id).select('+passwordHash');
  if (!(await bcrypt.compare(current, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');

  user.passwordHash = await bcrypt.hash(next, 12);
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date();
  user.tokenVersion = (user.tokenVersion || 0) + 1; // signs out every other device
  await user.save();

  const restaurant = await Restaurant.findById(user.restaurant).lean();
  res.json({ token: signStaffToken(user), user: serialize(user, restaurant) });
}

// Staff can edit only their own display details. Role, username and status are not editable here.
export async function updateProfile(req, res) {
  const u = {};
  if (req.body.name !== undefined) u.name = reqStr(req.body.name, 'Name', { max: 80 });
  if (req.body.phone !== undefined) {
    const phone = optStr(req.body.phone, 'Phone', 20);
    if (phone && !/^[0-9+\-\s()]{6,20}$/.test(phone)) throw new HttpError(400, 'Phone number looks invalid');
    u.phone = phone;
  }
  if (!Object.keys(u).length) throw new HttpError(400, 'Nothing to update');
  const user = await User.findByIdAndUpdate(req.user.id, u, { new: true, runValidators: true }).lean();
  const restaurant = await Restaurant.findById(req.user.restaurantId).lean();
  res.json({ user: serialize(user, restaurant) });
}
