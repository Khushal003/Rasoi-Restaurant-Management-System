// Creates (or resets) the Master Admin account. The password is stored as a bcrypt hash.
//
//   MASTER_USERNAME=admin MASTER_PASSWORD='ChooseAStrongPass1' npm run create-master
//
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import PlatformAdmin from '../models/PlatformAdmin.js';

const username = (process.env.MASTER_USERNAME || '').trim().toLowerCase();
const password = process.env.MASTER_PASSWORD || '';
if (!username || password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  console.error('Set MASTER_USERNAME and MASTER_PASSWORD (10+ characters with letters and numbers).');
  process.exit(1);
}

await connectDB(env.mongoUri);
const passwordHash = await bcrypt.hash(password, 12);
const existing = await PlatformAdmin.findOne({ username });
if (existing) {
  existing.passwordHash = passwordHash;
  existing.tokenVersion = (existing.tokenVersion || 0) + 1;
  existing.isActive = true;
  await existing.save();
  console.log(`Master Admin "${username}" password reset.`);
} else {
  await PlatformAdmin.create({ name: 'Master Admin', username, passwordHash });
  console.log(`Master Admin "${username}" created. Open /master in the browser to sign in.`);
}
await mongoose.disconnect();
