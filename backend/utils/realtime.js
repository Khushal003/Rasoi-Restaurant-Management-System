let io = null;

function setIo(instance) {
  io = instance;
}

// Only sockets joined to this restaurant's room receive the update.
function emitToRestaurant(restaurantId, event, payload = {}) {
  if (io) io.to(`restaurant:${restaurantId}`).emit(event, payload);
}

module.exports = { setIo, emitToRestaurant };
