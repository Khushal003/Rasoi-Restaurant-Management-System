// One-time bootstrap for the first platform admin. It refuses to run if any platform admin already exists.
//
// PowerShell example (do not save these values in a file):
//   $env:PLATFORM_ADMIN_NAME="Rasoi Ops"; $env:PLATFORM_ADMIN_EMAIL="ops@example.com"; $env:PLATFORM_ADMIN_PASSWORD="ChooseAStrongPass1"; npm run create-platform-admin
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDatabase } = require('../config/db');
const PlatformAdmin = require('../models/PlatformAdmin');

async function main() {
  const { PLATFORM_ADMIN_NAME, PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_PASSWORD } = process.env;
  if (!PLATFORM_ADMIN_NAME || !PLATFORM_ADMIN_EMAIL || !PLATFORM_ADMIN_PASSWORD) {
    console.error('Set PLATFORM_ADMIN_NAME, PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD first.');
    process.exit(1);
  }
  if (PLATFORM_ADMIN_PASSWORD.length < 12) {
    console.error('PLATFORM_ADMIN_PASSWORD must be at least 12 characters.');
    process.exit(1);
  }

  await connectDatabase(env.mongoUri);
  if (await PlatformAdmin.exists({})) {
    console.error('A platform admin already exists. Nothing was changed.');
    await mongoose.disconnect();
    process.exit(1);
  }

  await PlatformAdmin.create({
    name: PLATFORM_ADMIN_NAME.trim(),
    email: PLATFORM_ADMIN_EMAIL.trim().toLowerCase(),
    passwordHash: await bcrypt.hash(PLATFORM_ADMIN_PASSWORD, 12),
  });
  console.log('Platform admin created. Sign in at the platform admin page.');
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('Setup failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
