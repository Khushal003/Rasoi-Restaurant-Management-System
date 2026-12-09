const ProcessEvent = require('../models/ProcessEvent');
const asyncHandler = require('../utils/asyncHandler');

// Recent Activity shows only two kinds of event:
// 1. A payment that reached a confirmed (success) state.
// 2. A table that became available again after cleaning.
// Other history stays in the database and in per-session timelines.
exports.recentActivity = asyncHandler(async (req, res) => {
  const events = await ProcessEvent.find({
    restaurant: req.user.restaurant,
    $or: [
      { type: 'payment_recorded', 'meta.status': 'confirmed' },
      { type: 'payment_confirmed' },
      { type: 'table_reopened' },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('table', 'name')
    .populate('session', 'tableName')
    .lean();

  res.json(
    events.map((e) => {
      const tableName = (e.table && e.table.name) || (e.session && e.session.tableName) || 'Unknown table';
      if (e.type === 'table_reopened') {
        return { _id: e._id, kind: 'table_available', tableName, at: e.createdAt };
      }
      return {
        _id: e._id,
        kind: 'payment_success',
        tableName,
        amountPaise: e.meta && e.meta.amountPaise,
        method: e.meta && e.meta.method,
        at: e.createdAt,
      };
    })
  );
});
