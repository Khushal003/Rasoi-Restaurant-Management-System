const mongoose = require('mongoose');

const sectionSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

sectionSchema.index({ restaurant: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Section', sectionSchema);
