import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    type: { type: String, enum: ['payment', 'table_available'], required: true },
    message: { type: String, required: true },
    tableName: { type: String, default: '' },
    amount: { type: Number, default: 0 },
    method: { type: String, default: '' },
    bill: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill' },
  },
  { timestamps: true }
);

activitySchema.index({ restaurant: 1, createdAt: -1 });

export default mongoose.model('ActivityLog', activitySchema);
