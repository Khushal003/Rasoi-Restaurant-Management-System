const Section = require('../models/Section');
const Table = require('../models/Table');
const DiningSession = require('../models/DiningSession');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { recordEvent } = require('../utils/events');
const { emitToRestaurant } = require('../utils/realtime');
const { SHAPES } = require('../config/constants');

const DEFAULT_SIZES = { round: [120, 120], square: [110, 110], rectangle: [170, 100] };

// Shapes the table list for the floor screen. Session fields come from the populated active session.
function toTableView(t) {
  const s = t.activeSession && t.activeSession.waiter !== undefined ? t.activeSession : null;
  return {
    _id: String(t._id),
    name: t.name,
    sectionId: t.section ? String(t.section) : null,
    shape: t.shape,
    capacity: t.capacity,
    x: t.x,
    y: t.y,
    width: t.width,
    height: t.height,
    status: t.status,
    sessionId: s ? String(s._id) : null,
    waiterName: s && s.waiter ? s.waiter.name : null,
    sessionStartedAt: s ? s.startedAt : null,
  };
}

// ----- Sections -----
exports.listSections = asyncHandler(async (req, res) => {
  const sections = await Section.find({ restaurant: req.user.restaurant, active: true }).sort({ name: 1 });
  res.json(sections);
});

exports.createSection = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw new HttpError(400, 'Section name is required.');
  const section = await Section.create({ restaurant: req.user.restaurant, name });
  res.status(201).json(section);
});

exports.updateSection = asyncHandler(async (req, res) => {
  const section = await Section.findOne({ _id: req.params.id, restaurant: req.user.restaurant });
  if (!section) throw new HttpError(404, 'Section not found.');
  if (req.body.name !== undefined) section.name = String(req.body.name).trim();
  if (req.body.active !== undefined) section.active = Boolean(req.body.active);
  await section.save();
  res.json(section);
});

// ----- Tables -----
exports.listTables = asyncHandler(async (req, res) => {
  const tables = await Table.find({ restaurant: req.user.restaurant, active: true })
    .sort({ name: 1 })
    .populate({ path: 'activeSession', select: 'startedAt waiter', populate: { path: 'waiter', select: 'name' } });
  res.json(tables.map(toTableView));
});

exports.createTable = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const name = String(req.body.name || '').trim();
  const capacity = Number(req.body.capacity);
  const shape = req.body.shape || 'round';

  if (!name) throw new HttpError(400, 'Table name is required.');
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 30) {
    throw new HttpError(400, 'Capacity must be between 1 and 30.');
  }
  if (!SHAPES.includes(shape)) throw new HttpError(400, 'Choose round, square, or rectangle.');
  if (await Table.exists({ restaurant: rid, name })) {
    throw new HttpError(409, 'A table with this name already exists.');
  }

  // New tables are placed in a grid so they do not stack on top of each other.
  const count = await Table.countDocuments({ restaurant: rid });
  const [width, height] = DEFAULT_SIZES[shape];
  const table = await Table.create({
    restaurant: rid,
    name,
    capacity,
    shape,
    section: req.body.sectionId || null,
    x: 40 + (count % 5) * 180,
    y: 40 + Math.floor(count / 5) * 160,
    width,
    height,
  });

  emitToRestaurant(rid, 'floor:changed', {});
  res.status(201).json(table);
});

exports.updateTable = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const table = await Table.findOne({ _id: req.params.id, restaurant: rid, active: true });
  if (!table) throw new HttpError(404, 'Table not found.');

  const structural = ['capacity', 'shape', 'sectionId'].some((k) => req.body[k] !== undefined);
  if (table.activeSession && structural) {
    throw new HttpError(409, 'Capacity, shape, and section cannot change while the table is in use.');
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) throw new HttpError(400, 'Table name is required.');
    table.name = name;
  }
  if (req.body.capacity !== undefined) {
    const capacity = Number(req.body.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 30) {
      throw new HttpError(400, 'Capacity must be between 1 and 30.');
    }
    table.capacity = capacity;
  }
  if (req.body.shape !== undefined) {
    if (!SHAPES.includes(req.body.shape)) throw new HttpError(400, 'Choose round, square, or rectangle.');
    table.shape = req.body.shape;
  }
  if (req.body.sectionId !== undefined) table.section = req.body.sectionId || null;

  await table.save();
  emitToRestaurant(rid, 'floor:changed', {});
  res.json(table);
});

exports.deleteTable = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const table = await Table.findOne({ _id: req.params.id, restaurant: rid, active: true });
  if (!table) throw new HttpError(404, 'Table not found.');
  if (table.activeSession || table.status !== 'available') {
    throw new HttpError(409, 'Finish the active session before removing this table.');
  }
  // Deactivate instead of deleting, so history that references the table stays valid.
  table.active = false;
  await table.save();
  emitToRestaurant(rid, 'floor:changed', {});
  res.json({ ok: true });
});

exports.saveLayout = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const list = req.body.tables;
  if (!Array.isArray(list) || list.length === 0 || list.length > 500) {
    throw new HttpError(400, 'Send a list of table positions.');
  }

  const ops = list.map((item) => {
    const x = Number(item.x);
    const y = Number(item.y);
    if (!item.id || !Number.isFinite(x) || !Number.isFinite(y)) {
      throw new HttpError(400, 'Each table needs an id, x, and y.');
    }
    return {
      updateOne: {
        filter: { _id: item.id, restaurant: rid },
        update: { $set: { x: Math.round(x), y: Math.round(y) } },
      },
    };
  });

  const result = await Table.bulkWrite(ops);
  emitToRestaurant(rid, 'floor:changed', {});
  res.json({ updated: result.modifiedCount });
});

exports.cleaningComplete = asyncHandler(async (req, res) => {
  const rid = req.user.restaurant;
  const table = await Table.findOne({ _id: req.params.id, restaurant: rid, active: true });
  if (!table) throw new HttpError(404, 'Table not found.');
  if (table.status !== 'cleaning') throw new HttpError(409, 'This table is not waiting for cleaning.');

  // Only one request can move the table from cleaning to available.
  const reopened = await Table.findOneAndUpdate(
    { _id: table._id, status: 'cleaning' },
    { $set: { status: 'available' } },
    { new: true }
  );
  if (!reopened) throw new HttpError(409, 'This table was already reopened.');

  if (table.lastSession) {
    await DiningSession.updateOne(
      { _id: table.lastSession, status: 'paid' },
      { $set: { status: 'completed', closedAt: new Date() } }
    );
  }

  const base = { restaurant: rid, actor: req.user._id, table: table._id, session: table.lastSession || undefined };
  await recordEvent({ ...base, type: 'cleaning_completed' });
  await recordEvent({ ...base, type: 'table_reopened' });

  emitToRestaurant(rid, 'floor:changed', { tableId: String(table._id) });
  emitToRestaurant(rid, 'session:changed', {});
  res.json(reopened);
});
