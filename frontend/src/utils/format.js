export const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const compactMoney = (n) => {
  const v = Number(n || 0);
  if (v >= 100000) return `₹${(v / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (v >= 1000) return `₹${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `₹${Math.round(v)}`;
};

export const time = (d) => (d ? new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '');
export const dateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
export const dateOnly = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

export const minutesSince = (d) => (d ? Math.max(0, Math.round((Date.now() - new Date(d)) / 60000)) : 0);
export const durationLabel = (mins) => (mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`);
export const agoLabel = (d) => {
  const m = minutesSince(d);
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : dateTime(d);
};

export const shortId = (id = '') => String(id).slice(-4).toUpperCase();
// "T01" stays "T01"; a plain number such as "5" reads as "Table 5".
export const tableLabel = (name = '') => (/^\d+$/.test(String(name)) ? `Table ${name}` : String(name));

export const TABLE_STATUS = {
  available: { label: 'Available', cls: 'green' },
  occupied: { label: 'Occupied', cls: 'orange' },
  cleaning: { label: 'Cleaning', cls: 'amber' },
  away: { label: 'Away', cls: 'grey' },
};

export const ORDER_STATUS = {
  new: { label: 'Placed', cls: 'blue' },
  preparing: { label: 'Preparing', cls: 'orange' },
  ready: { label: 'Ready', cls: 'green' },
  served: { label: 'Served', cls: 'grey' },
  cancelled: { label: 'Cancelled', cls: 'red' },
};

export const ITEM_STATUS = {
  new: { label: 'Pending', cls: 'grey' },
  preparing: { label: 'Preparing', cls: 'orange' },
  ready: { label: 'Ready', cls: 'green' },
  served: { label: 'Served', cls: 'blue' },
  cancelled: { label: 'Cancelled', cls: 'red' },
};

export const BILL_STATUS = {
  unpaid: { label: 'Unpaid', cls: 'amber' },
  pending: { label: 'UPI pending', cls: 'blue' },
  paid: { label: 'Paid', cls: 'green' },
};

export const OCCASIONS = ['Casual dining', 'Birthday', 'Anniversary', 'Family', 'Business', 'Date night'];

export const roleLabel = (r) => ({ owner: 'Owner', waiter: 'Waiter', kitchen: 'Kitchen staff' }[r] || r);
export const homeFor = (role) => ({ owner: '/owner', waiter: '/waiter', kitchen: '/kitchen' }[role] || '/login');
export const initials = (name = '') =>
  name.split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';

export function pctLabel(p) {
  if (p === null || p === undefined) return null;
  return `${p > 0 ? '↑' : p < 0 ? '↓' : ''} ${Math.abs(p)}%`;
}

// Active dishes only (cancelled ones are history). Used for counts and totals.
export const liveItems = (o) => o.items.filter((i) => i.status !== 'cancelled');
export const orderTotal = (o) => liveItems(o).reduce((s, i) => s + i.price * i.qty, 0);
