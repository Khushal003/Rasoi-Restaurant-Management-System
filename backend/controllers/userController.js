const bcrypt = require('bcryptjs');
const User = require('../models/User');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/constants');

const STAFF_ROLES = ROLES.filter((r) => r !== 'owner');

exports.listUsers = asyncHandler(async (req, res) => {
  const users = await User.find({ restaurant: req.user.restaurant }).sort({ name: 1 });
  res.json(users);
});

// New staff start with a temporary password and must change it at first login.
exports.createUser = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const role = req.body.role;

  if (!name) throw new HttpError(400, 'Name is required.');
  if (!email.includes('@')) throw new HttpError(400, 'Enter a valid email address.');
  if (password.length < 8) throw new HttpError(400, 'Temporary password must be at least 8 characters.');
  if (!STAFF_ROLES.includes(role)) throw new HttpError(400, 'Choose a valid staff role.');
  if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists.');

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    restaurant: req.user.restaurant,
    name,
    email,
    passwordHash,
    role,
    mustChangePassword: true,
  });
  res.status(201).json(user);
});

exports.updateUser = asyncHandler(async (req, res) => {
  const target = await User.findOne({ _id: req.params.id, restaurant: req.user.restaurant });
  if (!target) throw new HttpError(404, 'User not found.');

  const isOwnerAccount = target.role === 'owner';
  if (isOwnerAccount && (req.body.role !== undefined || req.body.active === false)) {
    throw new HttpError(403, 'Owner accounts cannot be changed here.');
  }
  if (String(target._id) === String(req.user._id) && req.body.active === false) {
    throw new HttpError(400, 'You cannot deactivate your own account.');
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) throw new HttpError(400, 'Name is required.');
    target.name = name;
  }
  if (req.body.role !== undefined) {
    if (!STAFF_ROLES.includes(req.body.role)) throw new HttpError(400, 'Choose a valid staff role.');
    target.role = req.body.role;
  }
  if (req.body.active !== undefined) target.active = Boolean(req.body.active);
  if (req.body.password) {
    if (String(req.body.password).length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
    target.passwordHash = await bcrypt.hash(String(req.body.password), 12);
    // A reset password is temporary, so the person must choose their own.
    target.mustChangePassword = true;
  }

  await target.save();
  res.json(target);
});
