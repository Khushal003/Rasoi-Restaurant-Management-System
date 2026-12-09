import { HttpError } from './errors.js';

// Image references are either an uploaded asset ("/api/assets/<id>") or an https link. Nothing else is stored.
const ASSET_RE = /^\/api\/assets\/[a-f\d]{24}$/i;

export function imageRef(value, label = 'Image') {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || value.length > 500) throw new HttpError(400, `${label} link is too long`);
  const v = value.trim();
  if (ASSET_RE.test(v)) return v;
  try {
    const url = new URL(v);
    if (url.protocol === 'https:' || url.protocol === 'http:') return v;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, `${label} must be an uploaded image or a valid web link`);
}
