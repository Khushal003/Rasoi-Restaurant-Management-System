import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBill } from '../utils/money.js';
import { deriveOrderStatus, behind, withItemStatus } from '../utils/orderFlow.js';
import { snapshotLines } from '../utils/billLines.js';

const cfg = { taxEnabled: true, cgstRate: 2.5, sgstRate: 2.5 };

test('bill totals: subtotal, CGST/SGST and total are computed on the server', () => {
  const r = calculateBill([{ lineTotal: 600 }], cfg, 0);
  assert.equal(r.subtotal, 600);
  assert.equal(r.cgst, 15);
  assert.equal(r.sgst, 15);
  assert.equal(r.total, 630);
});

test('discount reduces the taxable amount and cannot exceed the subtotal', () => {
  assert.equal(calculateBill([{ lineTotal: 1000 }], cfg, 100).total, 945);
  assert.equal(calculateBill([{ lineTotal: 100 }], cfg, 5000).total, 0);
});

test('tax can be switched off', () => {
  assert.equal(calculateBill([{ lineTotal: 200 }], { ...cfg, taxEnabled: false }, 0).total, 200);
});

test('order status is derived from its dishes', () => {
  const s = (...st) => st.map((status) => ({ status }));
  assert.equal(deriveOrderStatus(s('new', 'new')), 'new');
  assert.equal(deriveOrderStatus(s('preparing', 'new')), 'preparing');
  assert.equal(deriveOrderStatus(s('ready', 'preparing')), 'preparing');
  assert.equal(deriveOrderStatus(s('ready', 'ready')), 'ready');
  assert.equal(deriveOrderStatus(s('ready', 'served')), 'ready');
  assert.equal(deriveOrderStatus(s('served', 'served')), 'served');
});

test('cancelled dishes are ignored when deriving status', () => {
  const s = (...st) => st.map((status) => ({ status }));
  assert.equal(deriveOrderStatus(s('ready', 'cancelled')), 'ready');
  assert.equal(deriveOrderStatus(s('cancelled', 'cancelled')), 'cancelled');
});

test('order-level steps only move dishes that are behind the target', () => {
  assert.deepEqual(behind('preparing'), ['new']);
  assert.deepEqual(behind('ready'), ['new', 'preparing']);
});

test('older orders without dish status follow the order status', () => {
  const o = withItemStatus({ status: 'preparing', items: [{ name: 'Tea' }, { name: 'Naan', status: 'ready' }] });
  assert.deepEqual(o.items.map((i) => i.status), ['preparing', 'ready']);
});

test('bill lines merge identical dishes across rounds and skip cancelled dishes', () => {
  const orders = [
    { status: 'served', items: [{ menuItem: 'a', name: 'Chai', price: 40, qty: 1, status: 'served' }] },
    { status: 'preparing', items: [
      { menuItem: 'a', name: 'Chai', price: 40, qty: 2, status: 'new' },
      { menuItem: 'b', name: 'Naan', price: 60, qty: 1, status: 'cancelled' },
    ] },
  ];
  const lines = snapshotLines(orders);
  assert.equal(lines.length, 1);
  assert.deepEqual(lines[0], { name: 'Chai', price: 40, qty: 3, lineTotal: 120 });
});

test('a changed menu price starts a separate bill line, keeping the original price', () => {
  const orders = [
    { status: 'served', items: [{ menuItem: 'a', name: 'Chai', price: 40, qty: 1, status: 'served' }] },
    { status: 'new', items: [{ menuItem: 'a', name: 'Chai', price: 50, qty: 1, status: 'new' }] },
  ];
  assert.equal(snapshotLines(orders).length, 2);
});
