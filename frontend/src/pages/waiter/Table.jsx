import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRightLeft, Check, CheckCircle2, Clock, Download, Pause, Pencil, Play, Plus, Printer, QrCode, Receipt, Sparkles, Users, X,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import Sheet, { ConfirmSheet } from '../../components/Sheet.jsx';
import SeatSheet from '../../components/SeatSheet.jsx';
import OrderSheet from '../../components/OrderSheet.jsx';
import QrSheet from '../../components/QrSheet.jsx';
import { Empty, Field, Loader, Notice, PageHead, StatusPill, Stepper, Tabs } from '../../components/ui.jsx';
import {
  BILL_STATUS, ITEM_STATUS, ORDER_STATUS, TABLE_STATUS, dateTime, durationLabel, minutesSince, money, shortId, tableLabel, time,
} from '../../utils/format.js';
import { downloadReceipt, printReceipt } from '../../utils/receipt.js';

// One interface per table with two tabs: Orders (take and track orders) and Order Details (bill, payment, receipt).
export default function WaiterTable() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const { data, error, loading, reload } = useFetch(`/tables/${id}`);
  const [tab, setTab] = useState(params.get('tab') === 'details' ? 'details' : 'orders');
  const [sheet, setSheet] = useState(null); // 'order' | 'transfer' | 'seat' | { edit } | { cancel }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!data) {
    return (
      <>
        <PageHead title="Table" back="/waiter" />
        {loading ? <Loader /> : <Notice type="error">{error || 'Table not found'}</Notice>}
      </>
    );
  }
  const { table, session, bill, lastBill, restaurant } = data;
  // Older orders have no per-dish status, so dishes follow the order status.
  const orders = data.orders.map((o) => ({ ...o, items: o.items.map((i) => ({ ...i, status: i.status || o.status })) }));

  async function run(fn, okMsg) {
    setBusy(true);
    setErr('');
    try {
      const r = await fn();
      if (okMsg) toast(okMsg);
      return r;
    } catch (e) {
      setErr(e.message);
      return null;
    } finally {
      setBusy(false);
      reload();
    }
  }

  const serve = (o) => run(() => api(`/orders/${o._id}/status`, { method: 'PATCH', body: { status: 'served' } }), 'Marked as served');
  const toggleAway = () => run(() => api(`/tables/${id}/away`, { method: 'POST', body: { away: table.status !== 'away' } }));
  const markCleaned = () => run(() => api(`/tables/${id}/cleaned`, { method: 'POST' }), 'Table is available again').then((r) => r && nav('/waiter', { replace: true }));
  const cancelItem = (o, it) => run(async () => { await api(`/orders/${o._id}/items/${it._id}/cancel`, { method: 'POST' }); setSheet(null); }, 'Dish cancelled');
  const transferTo = (toTableId) => run(async () => {
    await api(`/sessions/${session._id}/transfer`, { method: 'POST', body: { toTableId } });
    setSheet(null);
    nav(`/waiter/table/${toTableId}`, { replace: true });
  }, 'Table transferred');

  const live = orders.filter((o) => o.status !== 'cancelled');
  const hasBilling = bill && bill.status !== 'unpaid';

  return (
    <>
      <PageHead title={tableLabel(table.name)} sub={`${table.capacity} seats · ${table.floor} · ${table.section}`} back="/waiter" right={<StatusPill map={TABLE_STATUS} status={table.status} />} />
      {err && <Notice type="error">{err}</Notice>}

      {table.status === 'available' && (
        <section className="card center-card">
          <Users size={28} className="green" />
          <h3>This table is free</h3>
          <button className="btn btn-primary" onClick={() => setSheet('seat')}>Seat customers</button>
        </section>
      )}

      {!session && table.status === 'cleaning' && (
        <>
          {lastBill && <PaidCard bill={lastBill} session={null} restaurant={restaurant} />}
          <section className="card center-card">
            <Sparkles size={28} className="green" />
            <h3>Needs cleaning</h3>
            <p className="muted sm">Mark the table cleaned to make it available again.</p>
            <button className="btn btn-primary" disabled={busy} onClick={markCleaned}>Mark cleaned</button>
          </section>
        </>
      )}

      {session && (
        <>
          <section className="card sess">
            <div className="grow">
              <b>{session.customerName || 'Walk-in guest'}</b>
              <p className="muted sm">{session.occasion || 'Dine-in'}{session.waiter?.name ? ` · Waiter ${session.waiter.name}` : ''}</p>
            </div>
            <span className="meta"><Users size={13} /> {session.guests}</span>
            <span className="meta"><Clock size={13} /> {durationLabel(minutesSince(session.startedAt))}</span>
          </section>

          <Tabs value={tab} onChange={setTab} items={[{ value: 'orders', label: 'Orders' }, { value: 'details', label: 'Order Details' }]} />

          {tab === 'orders' && (
            <>
              {orders.length === 0 && <Empty icon={Receipt} title="Not ordered yet" text="Tap Add Order to take this table's first order." />}
              {orders.map((o) => (
                <article className="card round" key={o._id}>
                  <div className="round-head">
                    <div className="grow"><b>{o.roundNo === 1 ? 'Order' : `Additional order ${o.roundNo - 1}`}</b><p className="muted sm">#{shortId(o._id)} · {time(o.createdAt)}</p></div>
                    <StatusPill map={ORDER_STATUS} status={o.status} />
                  </div>
                  <Timeline o={o} />
                  {o.items.map((it) => {
                    const st = ITEM_STATUS[it.status] || ITEM_STATUS.new;
                    const gone = it.status === 'cancelled';
                    return (
                      <div className={`dish-row ${gone ? 'gone' : ''}`} key={it._id}>
                        <div className="grow">
                          <b>{it.name}</b>
                          {it.notes && <span className="note-chip">{it.notes}</span>}
                          <span className={`dstat s-${st.cls}`}><i />{st.label}</span>
                        </div>
                        <span className="dish-qty">×{it.qty}</span>
                        <span className="dish-amt">{money(it.price * it.qty)}</span>
                        {it.status === 'new' && (
                          <span className="dish-act">
                            <button className="icon-btn sm" onClick={() => setSheet({ edit: { o, it } })} aria-label="Edit dish"><Pencil size={13} /></button>
                            <button className="icon-btn sm" onClick={() => setSheet({ cancel: { o, it } })} aria-label="Cancel dish"><X size={13} /></button>
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {o.notes && <p className="note">Order note: {o.notes}</p>}
                  {o.status === 'ready' && <button className="btn btn-primary btn-sm btn-block" disabled={busy} onClick={() => serve(o)}><Check size={14} /> Mark as served</button>}
                </article>
              ))}
              <div className="row actions2">
                <button className="btn btn-outline" onClick={() => setSheet('transfer')}><ArrowRightLeft size={15} /> Transfer</button>
                <button className="btn btn-outline" disabled={busy} onClick={toggleAway}>{table.status === 'away' ? <><Play size={15} /> Resume</> : <><Pause size={15} /> Mark away</>}</button>
              </div>
            </>
          )}

          {tab === 'details' && <Details data={{ table, session, bill, orders: live, restaurant }} run={run} busy={busy} />}
        </>
      )}

      {session && tab === 'orders' && table.status !== 'away' && !hasBilling && (
        <div className="dock"><button className="btn btn-primary btn-block" onClick={() => setSheet('order')}><Plus size={17} /> {orders.length ? 'Additional order' : 'Add order'}</button></div>
      )}
      {session && tab === 'details' && <div className="dock-space" />}

      {sheet === 'seat' && <SeatSheet table={table} onClose={() => setSheet(null)} onSeated={() => { setSheet(null); reload(); }} />}
      {sheet === 'order' && <OrderSheet session={session} previous={live} additional={orders.length > 0} onClose={() => setSheet(null)} onSent={() => { setSheet(null); setTab('orders'); toast('Order sent to the kitchen'); reload(); }} />}
      {sheet === 'transfer' && <TransferSheet session={session} busy={busy} onClose={() => setSheet(null)} onPick={transferTo} />}
      {sheet?.edit && <EditItem {...sheet.edit} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); reload(); }} />}
      {sheet?.cancel && <ConfirmSheet title="Cancel this dish?" text={`${sheet.cancel.it.name} ×${sheet.cancel.it.qty} stays in the order history but is removed from the bill.`} confirmLabel="Cancel dish" cancelLabel="Keep" tone="danger" busy={busy} onConfirm={() => cancelItem(sheet.cancel.o, sheet.cancel.it)} onClose={() => setSheet(null)} />}
    </>
  );
}

// Placed → Preparing → Ready → Served, with the time each step happened.
function Timeline({ o }) {
  if (o.status === 'cancelled') return null;
  const steps = [['Placed', o.createdAt], ['Preparing', o.preparingAt], ['Ready', o.readyAt], ['Served', o.servedAt]];
  return (
    <ol className="timeline-h">
      {steps.map(([label, at]) => (
        <li key={label} className={at ? 'done' : ''}><i /><span>{label}</span><small>{at ? time(at) : '–'}</small></li>
      ))}
    </ol>
  );
}

function EditItem({ o, it, onClose, onSaved }) {
  const [qty, setQty] = useState(it.qty);
  const [notes, setNotes] = useState(it.notes || '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await api(`/orders/${o._id}/items/${it._id}`, { method: 'PATCH', body: { qty, notes } });
      onSaved();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }
  return (
    <Sheet title={`Edit ${it.name}`} onClose={onClose} footer={<button className="btn btn-primary btn-block" disabled={busy} onClick={save}>Save changes</button>}>
      {err && <Notice type="error">{err}</Notice>}
      <div className="kv"><span>Quantity</span><Stepper value={qty} onChange={setQty} min={1} /></div>
      <Field label="Note for kitchen"><input className="input" maxLength={200} value={notes} placeholder="Extra spicy, no onion…" onChange={(e) => setNotes(e.target.value)} /></Field>
      <p className="muted sm">Dishes can be edited until the kitchen starts preparing them.</p>
    </Sheet>
  );
}

function TransferSheet({ session, busy, onClose, onPick }) {
  const { data } = useFetch('/tables');
  const free = (data?.tables || []).filter((t) => t.status === 'available' && t.capacity >= session.guests);
  return (
    <Sheet title="Transfer table" onClose={onClose}>
      <p className="muted">Move this dining session ({session.guests} guests) to a free table. Orders and bill move with it.</p>
      {free.length === 0 ? <Empty title="No suitable table is free" /> : (
        <div className="pick-grid">
          {free.map((t) => <button key={t._id} className="pick" disabled={busy} onClick={() => onPick(t._id)}><b>{tableLabel(t.name)}</b><span className="muted sm">{t.capacity} seats · {t.section}</span></button>)}
        </div>
      )}
    </Sheet>
  );
}

function PaidCard({ bill, session, restaurant }) {
  const args = { restaurant, bill, session };
  return (
    <section className="card paid">
      <CheckCircle2 size={30} className="green" />
      <h3>Payment successful</h3>
      <p className="muted sm">{money(bill.total)} received by {bill.paymentMethod?.toUpperCase()} · {dateTime(bill.paidAt)}</p>
      <div className="row">
        <button className="btn btn-outline" onClick={() => printReceipt(args)}><Printer size={15} /> Print Receipt</button>
        <button className="btn btn-primary" onClick={() => downloadReceipt(args)}><Download size={15} /> Download Receipt</button>
      </div>
    </section>
  );
}

// Bill, receipt and payment information with the billing actions.
function Details({ data, run, busy }) {
  const { table, session, bill, orders, restaurant } = data;
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [qr, setQr] = useState(false);

  if (!orders.length) return <Empty icon={Receipt} title="No orders yet" text="Bill details appear once dishes are ordered." />;

  // Before a bill exists, show the dishes ordered so far (merged). Tax and total come from the server when the bill is generated.
  const preview = [];
  orders.forEach((o) => o.items.forEach((i) => {
    if (i.status === 'cancelled') return;
    const hit = preview.find((p) => p.menuItem === i.menuItem && p.price === i.price);
    if (hit) hit.qty += i.qty; else preview.push({ menuItem: i.menuItem, name: i.name, price: i.price, qty: i.qty });
  }));
  const lines = bill ? bill.items : preview.map((p) => ({ ...p, lineTotal: p.price * p.qty }));
  const sub = lines.reduce((s, l) => s + l.lineTotal, 0);

  const generate = () => run(() => api(`/sessions/${session._id}/bill`, { method: 'POST', body: {} }), 'Bill generated');
  const pay = () => run(() => api(`/bills/${bill._id}/pay`, { method: 'POST', body: { method, reference } }));
  const confirmUpi = () => run(() => api(`/bills/${bill._id}/confirm-upi`, { method: 'POST' }), 'UPI payment confirmed');

  return (
    <>
      <section className="card bill">
        <div className="bill-head">
          <div><b>{tableLabel(table.name)}</b><p className="muted sm">{session.guests} guests · seated {time(session.startedAt)}</p></div>
          {bill ? <StatusPill map={BILL_STATUS} status={bill.status} /> : <span className="pill pill-grey"><i />Bill not generated</span>}
        </div>
        <table className="bill-table">
          <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
          <tbody>{lines.map((l, k) => <tr key={k}><td>{l.name}</td><td>{l.qty}</td><td>{money(l.price)}</td><td>{money(l.lineTotal)}</td></tr>)}</tbody>
        </table>
        <div className="totals">
          <div><span>{bill ? 'Subtotal' : 'Subtotal so far'}</span><span>{money(bill ? bill.subtotal : sub)}</span></div>
          {bill?.discount > 0 && <div><span>Discount</span><span>- {money(bill.discount)}</span></div>}
          {bill?.cgstRate > 0 && <div><span>CGST ({bill.cgstRate}%)</span><span>{money(bill.cgst)}</span></div>}
          {bill?.sgstRate > 0 && <div><span>SGST ({bill.sgstRate}%)</span><span>{money(bill.sgst)}</span></div>}
          {bill && <div className="grand"><span>Total amount</span><span>{money(bill.total)}</span></div>}
        </div>
        {bill && <div className="kv"><span>Bill no.</span><b>{bill.billNo}</b></div>}
        {bill && <div className="kv"><span>Generated</span><b>{dateTime(bill.createdAt)}</b></div>}
      </section>

      {!bill && (
        <button className="btn btn-primary btn-block" disabled={busy} onClick={generate}><Receipt size={16} /> Generate bill</button>
      )}

      {bill?.status === 'unpaid' && (
        <section className="card">
          <h3>Payment</h3>
          <div className="seg">
            <button className={method === 'cash' ? 'on' : ''} onClick={() => setMethod('cash')}>Cash</button>
            <button className={method === 'upi' ? 'on' : ''} onClick={() => setMethod('upi')}>UPI</button>
          </div>
          {method === 'upi' && (
            <>
              <button className="btn btn-outline btn-block" onClick={() => setQr(true)}><QrCode size={15} /> Add QR Code</button>
              <Field label="UPI reference (optional)"><input className="input" maxLength={60} value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
            </>
          )}
          <button className="btn btn-primary btn-block" disabled={busy} onClick={pay}>Proceed to payment</button>
        </section>
      )}

      {bill?.status === 'pending' && (
        <section className="card">
          <Notice type="info">UPI payment of {money(bill.total)} is waiting for confirmation. It counts as paid only after you confirm the money arrived.</Notice>
          <button className="btn btn-outline btn-block" onClick={() => setQr(true)}><QrCode size={15} /> Add QR Code</button>
          <button className="btn btn-primary btn-block" disabled={busy} onClick={confirmUpi}><CheckCircle2 size={16} /> Confirm UPI received</button>
        </section>
      )}
      {qr && <QrSheet onClose={() => setQr(false)} />}
    </>
  );
}
