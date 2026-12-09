import mongoose from 'mongoose';

// Platform-level operator (Master Admin). Completely separate from restaurant users.
const platformAdminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 60 },
    passwordHash: { type: String, required: true, select: false },
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('PlatformAdmin', platformAdminSchema);
