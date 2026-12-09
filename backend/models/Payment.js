import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    bill: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill', required: true },
    tableName: { type: String, default: '' },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ['cash', 'upi'], required: true },
    status: { type: String, enum: ['pending', 'confirmed'], required: true },
    reference: { type: String, default: '', maxlength: 60 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    confirmedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);
