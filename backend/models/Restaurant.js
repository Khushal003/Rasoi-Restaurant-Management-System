import mongoose from 'mongoose';

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    // Short human-friendly label. Login does not need it; the database _id is the real restaurantId.
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9-]{3,20}$/ },
    address: { type: String, default: '', maxlength: 300 },
    phone: { type: String, default: '', maxlength: 20 },
    email: { type: String, default: '', maxlength: 120, lowercase: true, trim: true },
    isActive: { type: Boolean, default: true },
    taxEnabled: { type: Boolean, default: true },
    cgstRate: { type: Number, default: 2.5, min: 0, max: 50 },
    sgstRate: { type: Number, default: 2.5, min: 0, max: 50 },
    upiId: { type: String, default: '', maxlength: 100 },
    upiQrImage: { type: String, default: '' },
    // Legacy fields kept for existing data. Floors and sections now live in the Floor collection.
    floors: { type: [String], default: [] },
    sections: { type: [String], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('Restaurant', restaurantSchema);
