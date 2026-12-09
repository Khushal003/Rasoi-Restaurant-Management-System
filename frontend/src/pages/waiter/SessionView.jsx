import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, CheckCircle2, Clock, Plus, QrCode, Receipt, Users, UtensilsCrossed } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useRealtime } from '../../hooks/useRealtime.js';
import { formatMoney, toPaise, durationLabel, clockTime } from '../../services/format.js';
import { Segmented, Loading, ErrorState, StatusPill, ITEM_META, SESSION_META } from '../../components/ui.jsx';

const CONFIRMERS = ['owner', 'manager', 'cashier'];

// One dining session: order batches, item-level serving, the bill, and payments.
export default function SessionView() {
  const { sessionId } = useParams();
  const toast = useToast();
  const { restaurant } = useAuth();
  const [data, setData] = useState(null);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [tab, setTab] = useState('original');

  const load = useCallback(async () => {
    try {
      setData(await api.session(sessionId));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [sessionId]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    api.restaurant().then(setInfo).catch(() => {});
  }, []);
  useRealtime(['session:changed', 'kitchen:changed', 'bills:changed'], load);

  async function run(key, action, successMessage) {
    if (busy) return;
    setBusy(key);
    try {
      await action();
      if (successMessage) toast(successMessage);
      await load();
    } catch (err) {
      toast(err.message, 'error');
      await load();
    } finally {
      setBusy('');
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <Loading />;

  const { session, orders, bill } = data;
  const original = orders.length > 0 ? [orders[0]] : [];
  const additional = orders.slice(1);
  const shownOrders = tab === 'original' ? original : additional;
  const allItems = orders.flatMap((o) => o.items);
  const unserved = allItems.filter((i) => i.status !== 'served').length;
  const sessionMeta = SESSION_META[session.status] || SESSION_META.active;
  const canBill = session.status === 'active' && allItems.length > 0 && unserved === 0;
  const readyHere = shownOrders.flatMap((o) => o.items.filter((i) => i.status === 'ready').map((i) => ({ orderId: o._id, item: i })));

  // Serves every ready dish in the visible batch, one request each, using the existing serve endpoint.
  async function serveReady() {
    for (const { orderId, item } of readyHere) {
      await api.serveItem(sessionId, orderId, item._id);
    }
  }

  return (
    <>
      <section className="session-hero">
        <div className="session-hero__top">
          <div>
            <p className="eyebrow">Table</p>
            <h1>{session.tableName}</h1>
          </div>
          <StatusPill tone={sessionMeta.tone}>{sessionMeta.label}</StatusPill>
        </div>
        <div className="session-hero__stats">
          <div>
            <span>
              <Users size={12} style={{ verticalAlign: '-2px' }} /> Guests
            </span>
            <strong>{session.partySize}</strong>
          </div>
          <div>
            <span>Waiter</span>
            <strong>{session.waiter?.name || '—'}</strong>
          </div>
          <div>
            <span>
              <Clock size={12} style={{ verticalAlign: '-2px' }} /> Time
            </span>
            <strong>
              {clockTime(session.startedAt)} · {durationLabel(session.startedAt)}
            </strong>
          </div>
        </div>
      </section>

      <div className="order-tabs">
        <Segmented
          label="Order batches"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'original', label: 'Original order' },
            { value: 'additional', label: `Additional orders (${additional.length})` },
          ]}
        />
      </div>

      {shownOrders.length === 0 && (
        <div className="empty-banner">
          {tab === 'original'
            ? 'Nothing ordered yet. Tap “Add more dishes” to send the first order to the kitchen.'
            : 'No additional orders yet.'}
        </div>
      )}

      {shownOrders.map((order) => (
        <section key={order._id} className="order-card">
          <header className="order-card__head">
            <strong>
              {order.batchNumber === 1 ? 'Original order' : `Additional order #${order.batchNumber}`}
            </strong>
            <span className="muted small">
              {clockTime(order.createdAt)} · {order.placedBy?.name}
            </span>
          </header>
          <ul className="order-lines">
            {order.items.map((item) => {
              const meta = ITEM_META[item.status] || ITEM_META.submitted;
              return (
                <li key={item._id} className="order-line">
                  <div className="order-line__main">
                    <span className="order-line__qty">{item.quantity}×</span>
                    <div>
                      <strong>{item.name}</strong>
                      {item.notes && <span className="note">“{item.notes}”</span>}
                    </div>
                  </div>
                  <div className="order-line__side">
                    <span className="order-line__price">{formatMoney(item.unitPricePaise * item.quantity)}</span>
                    {item.status === 'ready' ? (
                      <button
                        className="btn btn--serve"
                        disabled={busy === item._id}
                        onClick={() => run(item._id, () => api.serveItem(sessionId, order._id, item._id), `${item.name} served`)}
                      >
                        <Check size={14} /> Serve
                      </button>
                    ) : (
                      <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {shownOrders.length > 0 && (
        <div className="serve-all">
          <button
            className="btn btn--outline btn--block"
            disabled={readyHere.length === 0 || busy === 'serve-all'}
            onClick={() => run('serve-all', serveReady, `${readyHere.length} dish${readyHere.length === 1 ? '' : 'es'} served`)}
          >
            <CheckCircle2 size={18} />
            {readyHere.length > 0 ? `Mark ${readyHere.length} ready dish${readyHere.length === 1 ? '' : 'es'} as served` : 'No dishes ready to serve yet'}
          </button>
        </div>
      )}

      {session.status === 'active' && (
        <div className="add-more">
          <Link to="order" className="btn btn--primary btn--block btn--lg">
            <Plus size={20} /> Add more dishes
          </Link>
        </div>
      )}

      {!bill && session.status === 'active' && (
        <div style={{ marginTop: 14 }}>
          {unserved > 0 && allItems.length > 0 && (
            <p className="muted small" style={{ marginBottom: 8, textAlign: 'center' }}>
              {unserved} dish{unserved === 1 ? '' : 'es'} still to serve before the bill.
            </p>
          )}
          <button
            className="btn btn--orange btn--block btn--lg"
            disabled={!canBill || busy === 'bill'}
            onClick={() => run('bill', () => api.requestBill(sessionId), 'Bill generated')}
          >
            <Receipt size={20} /> {busy === 'bill' ? 'Generating…' : 'Generate bill'}
          </button>
        </div>
      )}

      {bill && (
        <BillPanel
          bill={bill}
          session={session}
          orders={orders}
          info={info}
          canConfirm={CONFIRMERS.includes(restaurant.user.role)}
          busy={busy}
          onPay={(body) => run('pay', () => api.recordPayment(bill._id, body), 'Payment recorded')}
          onConfirm={(paymentId) => run(paymentId, () => api.confirmPayment(bill._id, paymentId), 'Payment confirmed')}
          onQr={() => toast('QR payments are coming in a later update.', 'info')}
        />
      )}
    </>
  );
}

// Itemised bill built from stored order-item snapshots. Totals come from the server-calculated bill.
function BillPanel({ bill, session, orders, info, canConfirm, busy, onPay, onConfirm, onQr }) {
  const booked = bill.payments.reduce((sum, p) => sum + p.amountPaise, 0);
  const remaining = bill.totalPaise - booked;
  const isPaid = bill.status === 'paid';
  const lines = orders.flatMap((o) => o.items);

  return (
    <section className="bill-card">
      <div className="bill-card__head">
        <strong>Bill · {session.tableName}</strong>
        <StatusPill tone={isPaid ? 'green' : 'orange'}>{isPaid ? 'Paid' : 'Payment pending'}</StatusPill>
      </div>

      <div className="bill-brand">
        <span className="brand__mark">
          <UtensilsCrossed size={16} />
        </span>
        <div>
          <strong>{info?.name || 'Restaurant'}</strong>
          {info?.address && <span>{info.address}</span>}
        </div>
      </div>

      <table className="bill-table">
        <thead>
          <tr>
            <th>Item</th>
            <th className="num">Qty</th>
            <th className="num">Price</th>
            <th className="num">Total</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((item) => (
            <tr key={item._id}>
              <td>{item.name}</td>
              <td className="num">{item.quantity}</td>
              <td className="num">{formatMoney(item.unitPricePaise)}</td>
              <td className="num">{formatMoney(item.unitPricePaise * item.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="bill-totals">
        <div>
          <span>Subtotal</span>
          <span>{formatMoney(bill.subtotalPaise)}</span>
        </div>
        <div>
          <span>Tax ({bill.taxPercent}%)</span>
          <span>{formatMoney(bill.taxPaise)}</span>
        </div>
        <div className="grand">
          <span>Total amount</span>
          <span>{formatMoney(bill.totalPaise)}</span>
        </div>
      </div>

      {bill.payments.length > 0 && (
        <ul className="payment-list">
          {bill.payments.map((p) => (
            <li key={p._id} className="payment-row">
              <div>
                <strong>
                  {formatMoney(p.amountPaise)} · {p.method === 'upi' ? 'UPI' : 'Cash'}
                </strong>
                {p.reference && <span className="muted small"> · Ref {p.reference}</span>}
              </div>
              {p.status === 'confirmed' ? (
                <StatusPill tone="green">Confirmed</StatusPill>
              ) : canConfirm ? (
                <button className="btn btn--soft btn--sm" disabled={busy === p._id} onClick={() => onConfirm(p._id)}>
                  Confirm UPI
                </button>
              ) : (
                <StatusPill tone="orange">Awaiting confirmation</StatusPill>
              )}
            </li>
          ))}
        </ul>
      )}

      {isPaid ? (
        <p className="success-note">
          <Check size={18} /> Paid in full. The table will be available once cleaning is complete.
        </p>
      ) : (
        <PaymentForm remaining={remaining} busy={busy === 'pay'} onPay={onPay} onQr={onQr} />
      )}
    </section>
  );
}

function PaymentForm({ remaining, busy, onPay, onQr }) {
  const [method, setMethod] = useState('cash');
  const [amount, setAmount] = useState(String(remaining / 100));
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setAmount(String(remaining / 100));
  }, [remaining]);

  function submit() {
    const paise = toPaise(amount);
    if (!Number.isInteger(paise) || paise < 1 || paise > remaining) {
      return setError(`Enter an amount between ₹1 and ${formatMoney(remaining)}.`);
    }
    if (method === 'upi' && !reference.trim()) return setError('Enter the UPI transaction reference.');
    setError('');
    onPay({ method, amountPaise: paise, reference: reference.trim() });
  }

  return (
    <div className="payment-form">
      <div className="pay-methods" role="radiogroup" aria-label="Payment method">
        {[
          { value: 'cash', label: 'Cash' },
          { value: 'upi', label: 'UPI' },
        ].map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={method === m.value}
            className={`pay-method${method === m.value ? ' is-on' : ''}`}
            onClick={() => setMethod(m.value)}
          >
            <span className="pay-method__radio" />
            {m.label}
          </button>
        ))}
      </div>

      <label className="field">
        <span>Amount (₹) · {formatMoney(remaining)} due</span>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>

      {method === 'upi' && (
        <>
          <label className="field">
            <span>UPI reference</span>
            <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} placeholder="Transaction ID" />
          </label>
          <p className="muted small">UPI is marked paid only after a cashier or manager confirms it.</p>
        </>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="pay-actions">
        <button className="btn btn--outline" type="button" onClick={onQr}>
          <QrCode size={18} /> Add QR Code
        </button>
        <button className="btn btn--primary btn--lg" onClick={submit} disabled={busy || remaining <= 0}>
          {busy ? 'Recording…' : 'Proceed to Payment'}
        </button>
      </div>
    </div>
  );
}
