// Single source of truth for allowed values. Models, routes, and the frontend must agree.
const ROLES = ['owner', 'manager', 'waiter', 'kitchen', 'cashier'];
const SHAPES = ['round', 'square', 'rectangle'];
const TABLE_STATUS = ['available', 'occupied', 'reserved', 'cleaning'];
const SESSION_STATUS = ['active', 'billing', 'paid', 'completed'];
const ITEM_STATUS = ['submitted', 'accepted', 'preparing', 'ready', 'served'];

// Kitchen moves items forward one step at a time. Serving is a separate waiter action.
const ITEM_TRANSITIONS = {
  submitted: ['accepted'],
  accepted: ['preparing'],
  preparing: ['ready'],
  ready: [],
};

const PAYMENT_METHODS = ['cash', 'upi'];

module.exports = {
  ROLES,
  SHAPES,
  TABLE_STATUS,
  SESSION_STATUS,
  ITEM_STATUS,
  ITEM_TRANSITIONS,
  PAYMENT_METHODS,
};
