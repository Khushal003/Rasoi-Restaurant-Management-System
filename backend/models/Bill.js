import mongoose from 'mongoose';

const billItemSchema = new mongoose.Schema(
  {
    name: String,
    price: Number,
    qty: Number,
    lineTotal: Number,
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'DiningSession', required: true, unique: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true, index: true },
    tableName: { type: String, required: true },
    billNo: { type: String, required: true },
    items: [billItemSchema],
    subtotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0, min: 0 },
    cgstRate: { type: Number, default: 0 },
    sgstRate: { type: Number, default: 0 },
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    status: { type: String, enum: ['unpaid', 'pending', 'paid'], default: 'unpaid' },
    paymentMethod: { type: String, enum: ['cash', 'upi'] },
    paidAt: Date,
    settledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

billSchema.index({ restaurant: 1, billNo: 1 }, { unique: true });
billSchema.index({ restaurant: 1, status: 1 });

export default mongoose.model('Bill', billSchema);
