import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import PlatformAdmin from '../models/PlatformAdmin.js';
import { HttpError } from '../utils/errors.js';

// Master tokens use a different signing key, so a staff token can never pass as a master token.
const MASTER_SECRET = `${env.jwtSecret}::rasoi-master`;

export function signStaffToken(user) {
  return jwt.sign(
    { sub: String(user._id), rid: String(user.restaurant), role: user.role, tv: user.tokenVersion || 0, typ: 'staff' },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function signMasterToken(admin) {
  return jwt.sign({ sub: String(admin._id), tv: admin.tokenVersion || 0, typ: 'master' }, MASTER_SECRET, { expiresIn: '8h' });
}

function readToken(req) {
  const [type, token] = (req.headers.authorization || '').split(' ');
  return type === 'Bearer' && token ? token : null;
}

// Loads the user from the database on every request. The restaurant always comes from the stored
// user record, never from client input. Deactivated, deleted or password-reset users are rejected immediately.
export async function authenticateStaff(token, { allowPasswordChange = false } = {}) {
  if (!token) throw new HttpError(401, 'Please log in');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Session expired. Please log in again.');
  }
  if (payload.typ !== 'staff') throw new HttpError(403, 'Not allowed');

  const user = await User.findById(payload.sub)
    .select('name role restaurant isActive isDeleted tokenVersion mustChangePassword')
    .lean();
  if (!user || user.isDeleted || !user.isActive) throw new HttpError(401, 'Account is inactive');
  if (String(user.restaurant) !== payload.rid) throw new HttpError(401, 'Invalid session');
  if ((user.tokenVersion || 0) !== (payload.tv || 0)) throw new HttpError(401, 'Session expired. Please log in again.');

  const restaurant = await Restaurant.findById(user.restaurant).select('isActive').lean();
  if (!restaurant?.isActive) throw new HttpError(403, 'This restaurant account is inactive');

  if (user.mustChangePassword && !allowPasswordChange) {
    throw new HttpError(403, 'Please set a new password to continue', 'PASSWORD_CHANGE_REQUIRED');
  }
  return {
    id: String(user._id),
    name: user.name,
    role: user.role,
    restaurantId: String(user.restaurant),
    mustChangePassword: !!user.mustChangePassword,
  };
}

const makeRequireAuth = (opts) => async (req, res, next) => {
  try {
    req.user = await authenticateStaff(readToken(req), opts);
    next();
  } catch (err) {
    next(err);
  }
};

export const requireAuth = makeRequireAuth({ allowPasswordChange: false });
export const requireAuthLoose = makeRequireAuth({ allowPasswordChange: true });

export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'You do not have permission for this action'));

export async function requireMaster(req, res, next) {
  try {
    const token = readToken(req);
    if (!token) throw new HttpError(401, 'Master login required');
    let payload;
    try {
      payload = jwt.verify(token, MASTER_SECRET);
    } catch {
      throw new HttpError(401, 'Master session expired. Please log in again.');
    }
    if (payload.typ !== 'master') throw new HttpError(403, 'Not allowed');
    const admin = await PlatformAdmin.findById(payload.sub).select('name username isActive tokenVersion').lean();
    if (!admin || !admin.isActive || (admin.tokenVersion || 0) !== (payload.tv || 0)) {
      throw new HttpError(401, 'Master session expired. Please log in again.');
    }
    req.admin = { id: String(admin._id), name: admin.name, username: admin.username };
    next();
  } catch (err) {
    next(err);
  }
}
