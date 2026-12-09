import Table from '../models/Table.js';
import Floor from '../models/Floor.js';
import Restaurant from '../models/Restaurant.js';
import DiningSession from '../models/DiningSession.js';
import Order from '../models/Order.js';
import Bill from '../models/Bill.js';
import { HttpError } from '../utils/errors.js';
import { reqId, reqStr, reqNum, reqEnum } from '../utils/validate.js';
import { imageRef } from '../utils/images.js';
import { emitSync } from '../sockets/index.js';

const SHAPES = ['circle', 'square', 'rect'];

// ------------------------------------------------------------------ floors ----

// Older restaurants stored floors/sections as plain name lists on the restaurant. The first time floors are
// read, those names (plus any floor/section already used by tables) become real Floor documents.
async function ensureFloors(restaurantId) {
  if (await Floor.exists({ restaurant: restaurantId })) return;
  const r = await Restaurant.findById(restaurantId).select('floors sections').lean();
  const tables = await Table.find({ restaurant: restaurantId }).select('floor section').lean();
  const byFloor = new Map();
  (r?.floors?.length ? r.floors : tables.length ? [] : ['Ground Floor']).forEach((f) => byFloor.set(f, new Set()));
  tables.forEach((t) => {
    if (!byFloor.has(t.floor)) byFloor.set(t.floor, new Set());
    byFloor.get(t.floor).add(t.section || 'Main');
  });
  const fallback = r?.sections?.length ? r.sections : ['Main'];
  const docs = [...byFloor].map(([name, secs], i) => ({
    restaurant: restaurantId,
    name,
    sortOrder: i,
    sections: (secs.size ? [...secs] : fallback).map((s) => ({ name: s })),
  }));
  if (!docs.length) return;
  try {
    await Floor.insertMany(docs, { ordered: false });
  } catch (err) {
    if (err.code !== 11000 && !err.writeErrors) throw err; // another request created them first
  }
}

async function loadFloors(restaurantId) {
  await ensureFloors(restaurantId);
  return Floor.find({ restaurant: restaurantId }).sort({ sortOrder: 1, createdAt: 1 }).lean();
}

export async function listFloors(req, res) {
  res.json({ floors: await loadFloors(req.user.restaurantId) });
}

const floorName = (v) => reqStr(v, 'Floor name', { max: 40 });
const sectionName = (v) => reqStr(v, 'Section name', { max: 40 });

export async function createFloor(req, res) {
  const restaurant = req.user.restaurantId;
  const existing = await loadFloors(restaurant);
  const floor = await Floor.create({
    restaurant,
    name: floorName(req.body.name),
    sortOrder: existing.length,
    sections: [{ name: sectionName(req.body.sectionName || 'Main area'), bgImage: imageRef(req.body.bgImage, 'Background') }],
  });
  emitSync(restaurant, 'tables');
  res.status(201).json({ floor });
}

export async function updateFloor(req, res) {
  const restaurant = req.user.restaurantId;
  const floor = await Floor.findOne({ _id: reqId(req.params.id, 'floor'), restaurant });
  if (!floor) throw new HttpError(404, 'Floor not found');
  if (req.body.name !== undefined) {
    const next = floorName(req.body.name);
    if (next !== floor.name) {
      const old = floor.name;
      floor.name = next;
      await floor.save();
      await Table.updateMany({ restaurant, floor: old }, { floor: next });
    }
  }
  emitSync(restaurant, 'tables');
  res.json({ floor });
}

export async function deleteFloor(req, res) {
  const restaurant = req.user.restaurantId;
  const floor = await Floor.findOne({ _id: reqId(req.params.id, 'floor'), restaurant });
  if (!floor) throw new HttpError(404, 'Floor not found');
  if (await Table.exists({ restaurant, floor: floor.name })) {
    throw new HttpError(409, 'Move or delete this floor\u2019s tables first');
  }
  await floor.deleteOne();
  emitSync(restaurant, 'tables');
  res.json({ ok: true });
}

export async function createSection(req, res) {
  const restaurant = req.user.restaurantId;
  const floor = await Floor.findOne({ _id: reqId(req.params.id, 'floor'), restaurant });
  if (!floor) throw new HttpError(404, 'Floor not found');
  const name = sectionName(req.body.name);
  if (floor.sections.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
    throw new HttpError(409, 'This floor already has a section with that name');
  }
  if (floor.sections.length >= 10) throw new HttpError(400, 'A floor can have up to 10 sections');
  floor.sections.push({ name, bgImage: imageRef(req.body.bgImage, 'Background') });
  await floor.save();
  emitSync(restaurant, 'tables');
  res.status(201).json({ floor });
}

export async function updateSection(req, res) {
  const restaurant = req.user.restaurantId;
  const floor = await Floor.findOne({ _id: reqId(req.params.id, 'floor'), restaurant });
  const section = floor?.sections.id(reqId(req.params.sectionId, 'section'));
  if (!section) throw new HttpError(404, 'Section not found');
  if (req.body.name !== undefined) {
    const next = sectionName(req.body.name);
    if (floor.sections.some((s) => String(s._id) !== String(section._id) && s.name.toLowerCase() === next.toLowerCase())) {
      throw new HttpError(409, 'This floor already has a section with that name');
    }
    if (next !== section.name) {
      await Table.updateMany({ restaurant, floor: floor.name, section: section.name }, { section: next });
      section.name = next;
    }
  }
  if (req.body.bgImage !== undefined) section.bgImage = imageRef(req.body.bgImage, 'Background');
  await floor.save();
  emitSync(restaurant, 'tables');
  res.json({ floor });
}

export async function deleteSection(req, res) {
  const restaurant = req.user.restaurantId;
  const floor = await Floor.findOne({ _id: reqId(req.params.id, 'floor'), restaurant });
  const section = floor?.sections.id(reqId(req.params.sectionId, 'section'));
  if (!section) throw new HttpError(404, 'Section not found');
  if (floor.sections.length <= 1) throw new HttpError(409, 'A floor needs at least one section');
  if (await Table.exists({ restaurant, floor: floor.name, section: section.name })) {
    throw new HttpError(409, 'Move or delete this section\u2019s tables first');
  }
  section.deleteOne();
  await floor.save();
  emitSync(restaurant, 'tables');
  res.json({ floor });
}

// ------------------------------------------------------------------ tables ----

// A table must sit in a floor and section that exist for this restaurant.
async function resolvePlacement(restaurantId, floorWanted, sectionWanted) {
  const floors = await loadFloors(restaurantId);
  const floor = floorWanted ? floors.find((f) => f.name === floorWanted) : floors[0];
  if (!floor) throw new HttpError(400, 'Add a floor first, then place tables on it');
  const section = sectionWanted ? floor.sections.find((s) => s.name === sectionWanted) : floor.sections[0];
  if (!section) throw new HttpError(400, 'Unknown section for this floor');
  return { floor: floor.name, section: section.name };
}

function layoutFields(body) {
  const out = {};
  if (body.name !== undefined) out.name = reqStr(body.name, 'Table name', { max: 20 });
  if (body.capacity !== undefined) out.capacity = reqNum(body.capacity, 'Capacity', { min: 1, max: 30, int: true });
  if (body.shape !== undefined) out.shape = reqEnum(body.shape, SHAPES, 'shape');
  if (body.x !== undefined) out.x = reqNum(body.x, 'Position', { min: 0, max: 100 });
  if (body.y !== undefined) out.y = reqNum(body.y, 'Position', { min: 0, max: 100 });
  return out;
}

export async function listTables(req, res) {
  const tables = await Table.find({ restaurant: req.user.restaurantId })
    .sort({ createdAt: 1 })
    .populate({
      path: 'currentSession',
      select: 'customerName guests startedAt occasion waiter',
      populate: { path: 'waiter', select: 'name' },
    })
    .lean();
  res.json({ tables });
}

export async function createTable(req, res) {
  const restaurant = req.user.restaurantId;
  const placement = await resolvePlacement(restaurant, req.body.floor, req.body.section);
  const table = await Table.create({ restaurant, ...layoutFields(req.body), ...placement });
  emitSync(restaurant, 'tables');
  res.status(201).json({ table });
}

// Used by the floor editor (drag and drop position) and the edit sheet.
export async function updateTable(req, res) {
  const restaurant = req.user.restaurantId;
  const id = reqId(req.params.id, 'table');
  const fields = layoutFields(req.body);
  if (req.body.floor !== undefined || req.body.section !== undefined) {
    const current = await Table.findOne({ _id: id, restaurant }).select('floor section').lean();
    if (!current) throw new HttpError(404, 'Table not found');
    const floorChanged = req.body.floor !== undefined && req.body.floor !== current.floor;
    Object.assign(
      fields,
      await resolvePlacement(restaurant, req.body.floor ?? current.floor, req.body.section ?? (floorChanged ? undefined : current.section))
    );
  }
  if (!Object.keys(fields).length) throw new HttpError(400, 'Nothing to update');
  const table = await Table.findOneAndUpdate({ _id: id, restaurant }, fields, { new: true, runValidators: true }).lean();
  if (!table) throw new HttpError(404, 'Table not found');
  emitSync(restaurant, 'tables');
  res.json({ table });
}

export async function deleteTable(req, res) {
  const restaurant = req.user.restaurantId;
  const table = await Table.findOne({ _id: reqId(req.params.id, 'table'), restaurant });
  if (!table) throw new HttpError(404, 'Table not found');
  if (table.currentSession || table.status !== 'available') {
    throw new HttpError(409, 'Only empty, available tables can be deleted');
  }
  await table.deleteOne();
  emitSync(restaurant, 'tables');
  res.json({ ok: true });
}

// Full table view used by the table screen. The bill is included so the receipt stays visible after
// payment, when the session has already closed.
export async function getTableDetail(req, res) {
  const restaurant = req.user.restaurantId;
  const table = await Table.findOne({ _id: reqId(req.params.id, 'table'), restaurant }).lean();
  if (!table) throw new HttpError(404, 'Table not found');

  const session = table.currentSession
    ? await DiningSession.findOne({ _id: table.currentSession, restaurant }).populate('waiter', 'name').lean()
    : null;
  const orders = session ? await Order.find({ session: session._id }).sort({ roundNo: 1 }).lean() : [];
  const bill = session ? await Bill.findOne({ session: session._id }).lean() : null;
  const lastBill =
    !session && table.status === 'cleaning'
      ? await Bill.findOne({ table: table._id, status: 'paid' }).sort({ paidAt: -1 }).lean()
      : null;
  const settings = await Restaurant.findById(restaurant)
    .select('name address phone email cgstRate sgstRate taxEnabled upiId upiQrImage')
    .lean();

  res.json({ table, session, orders, bill, lastBill, restaurant: settings });
}

export async function setAway(req, res) {
  const restaurant = req.user.restaurantId;
  const table = await Table.findOne({ _id: reqId(req.params.id, 'table'), restaurant });
  if (!table) throw new HttpError(404, 'Table not found');
  if (typeof req.body.away !== 'boolean') throw new HttpError(400, 'away must be true or false');

  if (req.body.away) {
    if (table.status === 'cleaning') throw new HttpError(409, 'Table is waiting for cleaning');
    table.status = 'away';
  } else {
    if (table.status !== 'away') throw new HttpError(409, 'Table is not marked away');
    table.status = table.currentSession ? 'occupied' : 'available';
  }
  await table.save();
  emitSync(restaurant, 'tables');
  res.json({ table });
}
