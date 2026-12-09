import MenuCategory from '../models/MenuCategory.js';
import MenuItem from '../models/MenuItem.js';
import { HttpError } from '../utils/errors.js';
import { reqId, reqStr, reqNum, optStr } from '../utils/validate.js';
import { imageRef } from '../utils/images.js';
import { emitSync } from '../sockets/index.js';

export async function getMenu(req, res) {
  const restaurant = req.user.restaurantId;
  const categories = await MenuCategory.find({ restaurant }).sort({ sortOrder: 1, name: 1 }).lean();
  const query = { restaurant };
  // Staff only see active items. Owners also see inactive items so they can re-enable them.
  if (req.user.role !== 'owner') query.isActive = true;
  const items = await MenuItem.find(query).sort({ name: 1 }).lean();
  res.json({
    categories: categories.map((c) => ({
      ...c,
      items: items.filter((i) => String(i.category) === String(c._id)),
    })),
  });
}

export async function createCategory(req, res) {
  const restaurant = req.user.restaurantId;
  const category = await MenuCategory.create({
    restaurant,
    name: reqStr(req.body.name, 'Category name', { max: 40 }),
    sortOrder: req.body.sortOrder === undefined ? 0 : Number(req.body.sortOrder) || 0,
  });
  emitSync(restaurant, 'menu');
  res.status(201).json({ category });
}

export async function createItem(req, res) {
  const restaurant = req.user.restaurantId;
  const category = await MenuCategory.findOne({ _id: reqId(req.body.category, 'category'), restaurant }).lean();
  if (!category) throw new HttpError(400, 'Category not found');
  const item = await MenuItem.create({
    restaurant,
    category: category._id,
    name: reqStr(req.body.name, 'Item name', { max: 80 }),
    description: optStr(req.body.description, 'Description', 300),
    price: reqNum(req.body.price, 'Price', { min: 0, max: 100000 }),
    isVeg: req.body.isVeg !== false,
    prepNotes: optStr(req.body.prepNotes, 'Preparation notes', 200),
    imageUrl: imageRef(req.body.imageUrl, 'Item image'),
  });
  emitSync(restaurant, 'menu');
  res.status(201).json({ item });
}

// Price changes never touch past orders or bills, because those store their own snapshots.
export async function updateItem(req, res) {
  const restaurant = req.user.restaurantId;
  const b = req.body;
  const u = {};
  if (b.name !== undefined) u.name = reqStr(b.name, 'Item name', { max: 80 });
  if (b.description !== undefined) u.description = optStr(b.description, 'Description', 300);
  if (b.prepNotes !== undefined) u.prepNotes = optStr(b.prepNotes, 'Preparation notes', 200);
  if (b.price !== undefined) u.price = reqNum(b.price, 'Price', { min: 0, max: 100000 });
  if (b.imageUrl !== undefined) u.imageUrl = imageRef(b.imageUrl, 'Item image');
  for (const key of ['isVeg', 'isAvailable', 'isActive']) {
    if (b[key] !== undefined) {
      if (typeof b[key] !== 'boolean') throw new HttpError(400, `${key} must be true or false`);
      u[key] = b[key];
    }
  }
  if (b.category !== undefined) {
    const cat = await MenuCategory.findOne({ _id: reqId(b.category, 'category'), restaurant }).lean();
    if (!cat) throw new HttpError(400, 'Category not found');
    u.category = cat._id;
  }
  const item = await MenuItem.findOneAndUpdate({ _id: reqId(req.params.id, 'item'), restaurant }, u, {
    new: true,
    runValidators: true,
  }).lean();
  if (!item) throw new HttpError(404, 'Item not found');
  emitSync(restaurant, 'menu');
  res.json({ item });
}
