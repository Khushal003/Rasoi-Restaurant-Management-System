import { io } from 'socket.io-client';
import { readSession } from './api.js';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
let socket = null;
let socketToken = null;

// One connection per signed-in restaurant session. Reconnection is handled by Socket.IO.
export function getRealtimeSocket() {
  const token = readSession('restaurant')?.token;
  if (!token) return null;
  if (!socket || socketToken !== token) {
    socket?.disconnect();
    socket = io(SOCKET_URL, { auth: { token }, reconnectionDelayMax: 5000 });
    socketToken = token;
  }
  return socket;
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
  socketToken = null;
}
