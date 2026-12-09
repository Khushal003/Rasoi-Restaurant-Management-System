import { HttpError } from './errors.js';

const ID_RE = /^[a-f\d]{24}$/i;
export const isId = (v) => typeof v === 'string' && ID_RE.test(v);

export function reqId(value, label = 'id') {
  if (!isId(value)) throw new HttpError(400, `Invalid ${label}`);
  return value;
}

export function reqStr(value, label, { min = 1, max = 100 } = {}) {
  if (typeof value !== 'string') throw new HttpError(400, `${label} is required`);
  const t = value.trim();
  if (t.length < min || t.length > max) throw new HttpError(400, `${label} must be ${min}-${max} characters`);
  return t;
}

export function optStr(value, label, max = 300) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || value.length > max) throw new HttpError(400, `${label} is too long`);
  return value.trim();
}

export function reqNum(value, label, { min = -Infinity, max = Infinity, int = false } = {}) {
  const n = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
  if (!Number.isFinite(n) || n < min || n > max || (int && !Number.isInteger(n))) {
    throw new HttpError(400, `${label} is invalid`);
  }
  return n;
}

export function reqEnum(value, allowed, label) {
  if (!allowed.includes(value)) throw new HttpError(400, `Invalid ${label}`);
  return value;
}

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
