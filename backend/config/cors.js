import { env } from './env.js';

// Origins that are always allowed: the ones listed in CLIENT_ORIGIN.
// In development only (NODE_ENV !== 'production') private-network browser origins are allowed too, so the app can be
// opened from a phone on the same Wi-Fi (http://<laptop-ip>:5173) without hardcoding any IP address.
// Set ALLOW_LAN_ORIGINS=false to turn this off. In production only CLIENT_ORIGIN is ever allowed.
const PRIVATE_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})(:\d{1,5})?$/;
const lanAllowed = process.env.NODE_ENV !== 'production' && process.env.ALLOW_LAN_ORIGINS !== 'false';

export function isOriginAllowed(origin) {
  if (!origin) return true; // same-origin requests and non-browser clients send no Origin header
  if (env.clientOrigins.includes(origin)) return true;
  return lanAllowed && PRIVATE_ORIGIN.test(origin);
}

// Shape expected by both the `cors` package and Socket.IO's `cors.origin` option.
export const corsOrigin = (origin, callback) => callback(null, isOriginAllowed(origin));
