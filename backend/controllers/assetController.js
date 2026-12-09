import mongoose from 'mongoose';
import Asset from '../models/Asset.js';
import { HttpError } from '../utils/errors.js';

const DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_BYTES = 1_500_000;

// Owner uploads an image (already resized by the browser). Stored in MongoDB, scoped to the restaurant.
export async function createAsset(req, res) {
  const match = DATA_URL.exec(String(req.body.dataUrl || ''));
  if (!match) throw new HttpError(400, 'Upload a PNG, JPG or WEBP image');
  const data = Buffer.from(match[2], 'base64');
  if (!data.length || data.length > MAX_BYTES) throw new HttpError(400, 'Image must be smaller than 1.5 MB');
  const asset = await Asset.create({
    restaurant: req.user.restaurantId,
    mime: match[1],
    data,
    size: data.length,
    createdBy: req.user.id,
  });
  res.status(201).json({ url: `/api/assets/${asset._id}` });
}

// Public read so <img> tags work without auth headers. Ids are random and only images are ever served.
export async function getAsset(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Not found');
  const asset = await Asset.findById(req.params.id).select('mime data');
  if (!asset) throw new HttpError(404, 'Not found');
  res.set({
    'Content-Type': asset.mime,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  const buf = Buffer.isBuffer(asset.data) ? asset.data : Buffer.from(asset.data.buffer ?? asset.data);
  res.send(buf);
}
