import ActivityLog from '../models/ActivityLog.js';
import { emitSync } from '../sockets/index.js';

// Only meaningful completed events are logged (successful payments, tables made available).
export async function logActivity(restaurantId, { type, message, tableName = '', amount = 0, method = '', bill }) {
  await ActivityLog.create({ restaurant: restaurantId, type, message, tableName, amount, method, bill });
  emitSync(String(restaurantId), 'activity');
}
