import mongoose from 'mongoose';

const tableSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 20 },
    capacity: { type: Number, required: true, min: 1, max: 30, default: 4 },
    shape: { type: String, enum: ['circle', 'square', 'rect'], default: 'square' },
    floor: { type: String, default: 'Ground Floor', trim: true, maxlength: 40 },
    section: { type: String, default: 'Indoor', trim: true, maxlength: 40 },
    x: { type: Number, min: 0, max: 100, default: 50 },
    y: { type: Number, min: 0, max: 100, default: 50 },
    status: { type: String, enum: ['available', 'occupied', 'cleaning', 'away'], default: 'available' },
    currentSession: { type: mongoose.Schema.Types.ObjectId, ref: 'DiningSession', default: null },
  },
  { timestamps: true }
);

tableSchema.index({ restaurant: 1, name: 1 }, { unique: true });

export default mongoose.model('Table', tableSchema);
