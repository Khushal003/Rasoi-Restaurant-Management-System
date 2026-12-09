import mongoose from 'mongoose';

const sectionSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 40 },
  // Either "/api/assets/<id>" (uploaded) or an https link. Empty means the default floor texture.
  bgImage: { type: String, default: '', maxlength: 500 },
});

const floorSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    sortOrder: { type: Number, default: 0 },
    sections: { type: [sectionSchema], default: [] },
  },
  { timestamps: true }
);

floorSchema.index({ restaurant: 1, name: 1 }, { unique: true });

export default mongoose.model('Floor', floorSchema);
