import mongoose from 'mongoose';

const menuItemSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuCategory', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', maxlength: 300 },
    price: { type: Number, required: true, min: 0, max: 100000 },
    isVeg: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    prepNotes: { type: String, default: '', maxlength: 200 },
    // "/api/assets/<id>" for an uploaded photo, or an https image link.
    imageUrl: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

export default mongoose.model('MenuItem', menuItemSchema);
