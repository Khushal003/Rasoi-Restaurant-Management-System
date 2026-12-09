const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const PlatformAdmin = require('../models/PlatformAdmin');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { createRateLimiter } = require('../utils/rateLimit');

// Platform admins manage accounts only. Nothing here reads orders, bills, or payments.
exports.loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many login attempts. Wait a few minutes and try again.',
});

exports.login = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) throw new HttpError(400, 'Email and password are required.');

  const admin = await PlatformAdmin.findOne({ email }).select('+passwordHash');
  const valid = admin && admin.active && (await bcrypt.compare(password, admin.passwordHash));
  if (!valid) throw new HttpError(401, 'Email or password is incorrect.');

  const token = jwt.sign({ sub: String(admin._id), scope: 'platform' }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
  res.json({ token, admin });
});

exports.overview = asyncHandler(async (req, res) => {
  const [total, active, owners] = await Promise.all([
    Restaurant.countDocuments({}),
    Restaurant.countDocuments({ active: true }),
    User.countDocuments({ role: 'owner' }),
  ]);
  res.json({ restaurants: { total, active, inactive: total - active }, owners });
});

exports.listRestaurants = asyncHandler(async (req, res) => {
  const restaurants = await Restaurant.find({}).sort({ createdAt: -1 }).lean();
  const owners = await User.find({ role: 'owner', restaurant: { $in: restaurants.map((r) => r._id) } })
    .select('name email restaurant')
    .lean();
  const ownerByRestaurant = new Map(owners.map((o) => [String(o.restaurant), o]));

  res.json(
    restaurants.map((r) => {
      const owner = ownerByRestaurant.get(String(r._id));
      return {
        _id: r._id,
        name: r.name,
        active: r.active,
        createdAt: r.createdAt,
        owner: owner ? { name: owner.name, email: owner.email } : null,
      };
    })
  );
});

// Creates a restaurant and its owner. The admin sets a temporary password, which the owner must change at first login.
// The password is never returned in the response.
exports.createRestaurant = asyncHandler(async (req, res) => {
  const restaurantName = String(req.body.restaurantName || '').trim();
  const ownerName = String(req.body.ownerName || '').trim();
  const ownerEmail = String(req.body.ownerEmail || '').trim().toLowerCase();
  const initialPassword = String(req.body.initialPassword || '');

  if (!restaurantName) throw new HttpError(400, 'Restaurant name is required.');
  if (!ownerName) throw new HttpError(400, 'Owner name is required.');
  if (!ownerEmail.includes('@')) throw new HttpError(400, 'Enter a valid owner email address.');
  if (initialPassword.length < 8) throw new HttpError(400, 'Temporary password must be at least 8 characters.');
  if (await User.exists({ email: ownerEmail })) throw new HttpError(409, 'An account with this email already exists.');

  const restaurant = await Restaurant.create({ name: restaurantName });
  try {
    const passwordHash = await bcrypt.hash(initialPassword, 12);
    await User.create({
      restaurant: restaurant._id,
      name: ownerName,
      email: ownerEmail,
      passwordHash,
      role: 'owner',
      mustChangePassword: true,
    });
  } catch (err) {
    // The restaurant has no business data yet, so it is safe to roll back.
    await Restaurant.deleteOne({ _id: restaurant._id });
    throw err;
  }

  res.status(201).json({
    restaurant: { _id: restaurant._id, name: restaurant.name, active: restaurant.active },
    owner: { name: ownerName, email: ownerEmail },
  });
});

exports.updateRestaurantStatus = asyncHandler(async (req, res) => {
  if (typeof req.body.active !== 'boolean') throw new HttpError(400, 'Send active as true or false.');
  const restaurant = await Restaurant.findByIdAndUpdate(req.params.id, { active: req.body.active }, { new: true });
  if (!restaurant) throw new HttpError(404, 'Restaurant not found.');
  res.json({ _id: restaurant._id, name: restaurant.name, active: restaurant.active });
});
