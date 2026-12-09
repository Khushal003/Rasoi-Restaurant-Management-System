const mongoose = require('mongoose');

// Append-only audit trail. Timestamps are set by the server and cannot be changed.
const processEventSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    type: { type: String, required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table' },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'DiningSession' },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    from: String,
    to: String,
    note: String,
    meta: { type: mongoose.Schema.Types.Mixed },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false }
);

processEventSchema.index({ session: 1, createdAt: 1 });

module.exports = mongoose.model('ProcessEvent', processEventSchema);
