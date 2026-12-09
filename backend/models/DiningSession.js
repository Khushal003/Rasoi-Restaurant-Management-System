import mongoose from 'mongoose';

const transferSchema = new mongoose.Schema(
  {
    fromTable: mongoose.Schema.Types.ObjectId,
    fromTableName: String,
    toTable: mongoose.Schema.Types.ObjectId,
    toTableName: String,
    at: Date,
    by: mongoose.Schema.Types.ObjectId,
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
    tableName: { type: String, required: true },
    customerName: { type: String, default: '', maxlength: 80 },
    guests: { type: Number, required: true, min: 1, max: 30 },
    occasion: { type: String, default: '', maxlength: 80 },
    notes: { type: String, default: '', maxlength: 300 },
    waiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['active', 'completed'], default: 'active' },
    startedAt: { type: Date, default: Date.now },
    endedAt: Date,
    transfers: [transferSchema],
  },
  { timestamps: true }
);

sessionSchema.index({ restaurant: 1, status: 1 });

export default mongoose.model('DiningSession', sessionSchema);
