const ProcessEvent = require('../models/ProcessEvent');

// Records one step of the process history. Callers pass the actor, never the timestamp.
async function recordEvent({ restaurant, type, actor, table, session, order, from, to, note, meta }) {
  return ProcessEvent.create({ restaurant, type, actor, table, session, order, from, to, note, meta });
}

module.exports = { recordEvent };
