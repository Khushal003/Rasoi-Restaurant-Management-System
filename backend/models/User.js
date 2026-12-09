import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    username: { type: String, required: true, lowercase: true, trim: true, maxlength: 60 },
    phone: { type: String, default: '', trim: true, maxlength: 20 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['owner', 'waiter', 'kitchen'], required: true },
    isActive: { type: Boolean, default: true },
    // Forces the "set a new password" screen after account creation or an owner reset.
    mustChangePassword: { type: Boolean, default: false },
    // Bumped on reset / deactivation / password change so every older session token stops working.
    tokenVersion: { type: Number, default: 0 },
    passwordChangedAt: Date,
    lastLoginAt: Date,
    // Soft delete: the record stays so historical orders and sessions keep their references.
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: Date,
    originalUsername: { type: String, default: '' },
  },
  { timestamps: true }
);

userSchema.index({ restaurant: 1, username: 1 }, { unique: true });
userSchema.index({ username: 1 });

export default mongoose.model('User', userSchema);
