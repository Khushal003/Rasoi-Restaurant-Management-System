import { Server } from 'socket.io';
import { corsOrigin } from '../config/cors.js';
import { authenticateStaff } from '../middleware/auth.js';

let io = null;

// Clients only receive events. Each socket joins only its own restaurant room, verified against the database.
export function initSockets(httpServer) {
  io = new Server(httpServer, { cors: { origin: corsOrigin, credentials: true } });

  io.use(async (socket, next) => {
    try {
      const user = await authenticateStaff(socket.handshake.auth?.token || '');
      socket.data.restaurantId = user.restaurantId;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`restaurant:${socket.data.restaurantId}`);
  });

  return io;
}

// Lightweight invalidation signal. Clients refetch the data they display; the database stays the source of truth.
export function emitSync(restaurantId, scope) {
  io?.to(`restaurant:${restaurantId}`).emit('sync', { scope, at: Date.now() });
}

// Named events for things the UI reacts to visually (order ready, payment received).
export function emitEvent(restaurantId, event, payload = {}) {
  io?.to(`restaurant:${restaurantId}`).emit(event, payload);
}
