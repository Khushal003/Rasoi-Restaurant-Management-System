import mongoose from 'mongoose';
import { HttpError } from '../utils/errors.js';

export const notFound = (req, res, next) => next(new HttpError(404, 'Route not found'));

export function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ message: 'Malformed request' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Upload is too large' });
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, code: err.code });
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ message: Object.values(err.errors)[0]?.message || 'Invalid data' });
  }
  if (err instanceof mongoose.Error.CastError) return res.status(400).json({ message: 'Invalid identifier' });
  if (err.code === 11000) return res.status(409).json({ message: 'A record with this name already exists' });
  console.error(err);
  return res.status(500).json({ message: 'Something went wrong. Please try again.' });
}
