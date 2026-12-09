import mongoose from 'mongoose';

export const ITEM_STATUSES = ['new', 'preparing', 'ready', 'served', 'cancelled'];

const orderItemSchema = new mongoose.Schema(
  {
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem' },
    name: { type: String, required: true }, // snapshot
    price: { type: Number, required: true, min: 0 }, // snapshot taken when the order is placed
    qty: { type: Number, required: true, min: 1, max: 50 },
    notes: { type: String, default: '', maxlength: 200 }, // item-specific instruction, e.g. "Extra spicy"
    // Item-level preparation status. Old orders without it are treated as the order's own status.
    status: { type: String, enum: ITEM_STATUSES, default: 'new' },
    cancelledAt: Date,
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'DiningSession', required: true, index: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
    tableName: { type: String, required: true },
    waiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    roundNo: { type: Number, required: true, min: 1 },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    notes: { type: String, default: '', maxlength: 300 },
    status: { type: String, enum: ['new', 'preparing', 'ready', 'served', 'cancelled'], default: 'new' },
    preparingAt: Date,
    readyAt: Date,
    servedAt: Date,
  },
  { timestamps: true }
);

orderSchema.index({ restaurant: 1, status: 1, createdAt: 1 });
orderSchema.index({ restaurant: 1, createdAt: -1 });

export default mongoose.model('Order', orderSchema);
