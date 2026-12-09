import mongoose from 'mongoose';

// Audit trail of important platform events. Also feeds the Master Admin notifications screen.
const platformLogSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['restaurant_created', 'restaurant_activated', 'restaurant_deactivated', 'password_changed', 'master_created'],
      required: true,
    },
    message: { type: String, required: true, maxlength: 300 },
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant' },
    restaurantName: { type: String, default: '' },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'PlatformAdmin' },
    actorName: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

platformLogSchema.index({ createdAt: -1 });

export default mongoose.model('PlatformLog', platformLogSchema);
