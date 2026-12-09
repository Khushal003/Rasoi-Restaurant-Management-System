// Creates the first restaurant and owner account. It runs only when you call it
// and refuses to touch an existing account.
//
// PowerShell example:
//   $env:RESTAURANT_NAME="Spice Garden"; $env:OWNER_NAME="Asha"; $env:OWNER_EMAIL="owner@example.com"; $env:OWNER_PASSWORD="ChooseAStrongPass1"; npm run create-owner
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDatabase } = require('../config/db');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');

async function main() {
  const { RESTAURANT_NAME, OWNER_NAME, OWNER_EMAIL, OWNER_PASSWORD } = process.env;
  if (!RESTAURANT_NAME || !OWNER_NAME || !OWNER_EMAIL || !OWNER_PASSWORD) {
    console.error('Set RESTAURANT_NAME, OWNER_NAME, OWNER_EMAIL and OWNER_PASSWORD before running this script.');
    process.exit(1);
  }
  if (OWNER_PASSWORD.length < 8) {
    console.error('OWNER_PASSWORD must be at least 8 characters.');
    process.exit(1);
  }

  await connectDatabase(env.mongoUri);

  const email = OWNER_EMAIL.trim().toLowerCase();
  if (await User.exists({ email })) {
    console.error('An account with this email already exists. Nothing was changed.');
    await mongoose.disconnect();
    process.exit(1);
  }

  const restaurant = await Restaurant.create({ name: RESTAURANT_NAME.trim() });
  const passwordHash = await bcrypt.hash(OWNER_PASSWORD, 12);
  await User.create({
    restaurant: restaurant._id,
    name: OWNER_NAME.trim(),
    email,
    passwordHash,
    role: 'owner',
  });

  console.log('Restaurant and owner account created. You can now log in with that email.');
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('Setup failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
