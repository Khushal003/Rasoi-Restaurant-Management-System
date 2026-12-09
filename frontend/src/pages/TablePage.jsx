import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRightLeft, Plus, Receipt, Sparkles, Users, Clock, Pause, Play, Check, Utensils } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import useFetchTables from '../hooks/useTables.js';
import { api } from '../services/api.js';
import TopBar from '../components/TopBar.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Sheet from '../components/Sheet.jsx';
import { Loader, Notice, Tabs, Empty, Field } from '../components/ui.jsx';
import { TABLE_STATUS, DISH_STATUS, minutesSince, durationLabel, time, shortId } from '../utils/format.js';

export default function TablePage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, error, loading, reload } = useFetch(`/tables/${id}`);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('original');
  const [transferOpen, setTransferOpen] = useState(false);
  const [seat, setSeat] = useState({ customerName: '', guests: 2, occasion: '', notes: '' });

  if (!data) {
    return (
      <>
        <TopBar back title="Table" />
        <main className="page">{loading ? <Loader /> : <Notice type="error">{error || 'Table not found'}</Notice>}</main>
      </>
    );
  }
  const { table, session, orders } = data;

  async function run(action, { stay = true } = {}) {
    setBusy(true);
    setErr('');
    try {
      await action();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
      if (stay) reload();
    }
  }

  const seatGuests = () => run(() => api(`/tables/${id}/seat`, { method: 'POST', body: { ...seat, guests: Number(seat.guests) } }));
  const toggleAway = () => run(() => api(`/tables/${id}/away`, { method: 'POST', body: { away: table.status !== 'away' } }));
  const markCleaned = () => run(() => api(`/tables/${id}/cleaned`, { method: 'POST' }));
  const transferTo = (toTableId) =>
    run(async () => {
      await api(`/sessions/${session._id}/transfer`, { method: 'POST', body: { toTableId } });
      setTransferOpen(false);
      nav(`/table/${toTableId}`, { replace: true });
    }, { stay: false });

  const list = tab === 'original' ? orders.filter((o) => o.roundNo === 1) : orders.filter((o) => o.roundNo > 1);
  const readyOrders = orders.filter((o) => o.status === 'ready');
  const serveAllReady = () => run(async () => { for (const o of readyOrders) await api(`/orders/${o._id}/status`, { method: 'PATCH', body: { status: 'served' } }); });
  const orderNo = session ? `#${shortId(session._id)}` : '';
  const title = session ? `Table ${table.name} - Order ${orderNo}` : `Table ${table.name}`;

  return (
    <>
      <TopBar
        back
        title={title}
        subtitle={`${table.capacity} seats · ${table.floor} · ${table.section}`}
        right={<StatusPill map={TABLE_STATUS} status={table.status} />}
      />
      <main className="page">
        {err && <Notice type="error">{err}</Notice>}

        {table.status === 'available' && (
          <section className="card">
            <h3>Seat guests</h3>
            <Field label="Customer name (optional)">
              <input className="input" maxLength={80} value={seat.customerName} onChange={(e) => setSeat({ ...seat, customerName: e.target.value })} />
            </Field>
            <div className="row">
              <Field label="Guests">
                <input className="input" type="number" min={1} max={table.capacity} value={seat.guests} onChange={(e) => setSeat({ ...seat, guests: e.target.value })} />
              </Field>
              <Field label="Occasion">
                <input className="input" maxLength={80} placeholder="Birthday, walk-in" value={seat.occasion} onChange={(e) => setSeat({ ...seat, occasion: e.target.value })} />
              </Field>
            </div>
            <Field label="Notes">
              <textarea className="input" maxLength={300} value={seat.notes} onChange={(e) => setSeat({ ...seat, notes: e.target.value })} />
            </Field>
            <button className="btn btn-primary" disabled={busy} onClick={seatGuests}>
              <Users size={18} /> Seat Customers
            </button>
          </section>
        )}

        {table.status === 'cleaning' && (
          <section className="card center-card">
            <Sparkles size={32} className="green" />
            <h3>Needs cleaning</h3>
            <p className="muted small">Mark the table cleaned to make it available again.</p>
            <button className="btn btn-primary" disabled={busy} onClick={markCleaned}>Mark Cleaned</button>
          </section>
        )}

        {session && (
          <>
            <section className="card">
              <div className="session-head">
                <div>
                  <b>{session.customerName || 'Walk-in guest'}</b>
                  <p className="muted small">{session.occasion || 'Dine-in'}</p>
                </div>
                <div className="session-meta">
                  <span><Users size={14} /> {session.guests}</span>
                  <span><Clock size={14} /> {durationLabel(minutesSince(session.startedAt))}</span>
                </div>
              </div>
              {session.notes && <p className="note">{session.notes}</p>}
            </section>

            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { value: 'original', label: 'Original Order' },
                { value: 'additional', label: `Additional Orders (${orders.filter((o) => o.roundNo > 1).length})` },
              ]}
            />

            {list.length === 0 ? (
              <Empty title="Nothing ordered yet" text="Add dishes to start this table's order." />
            ) : (
              list.map((o) => {
                const ds = DISH_STATUS[o.status] || DISH_STATUS.new;
                return (
                  <section className="card order-card" key={o._id}>
                    <h4>{o.roundNo === 1 ? 'Original Order' : `Additional Order #${o.roundNo - 1}`}</h4>
                    <p className="sub">Dishes ({o.items.length}) · {time(o.createdAt)}</p>
                    {o.items.map((it) => (
                      <div className="dish-row" key={it._id}>
                        <span className={`dish-ico ico-${ds.cls}`}><Utensils size={16} /></span>
                        <div className="dish-main">
                          <b>{it.name}</b>
                          <span className={`dish-status s-${ds.cls}`}><i />{ds.label}</span>
                        </div>
                        <span className="dish-qty">x{it.qty}</span>
                        <span className="dish-amt">₹{it.price * it.qty}</span>
                      </div>
                    ))}
                    {o.notes && <p className="note">{o.notes}</p>}
                  </section>
                );
              })
            )}

            <div className="action-bar">
              {table.status !== 'away' && (
                <button className="btn btn-outline" onClick={() => nav(`/table/${id}/order`)}>
                  <Plus size={18} /> Add More Dishes
                </button>
              )}
              <button className="btn btn-primary" disabled={busy || readyOrders.length === 0} onClick={serveAllReady}>
                <Check size={18} /> Mark as Served
              </button>
            </div>
            {orders.length > 0 && (
              <button className="btn btn-orange" onClick={() => nav(`/table/${id}/bill`)}>
                <Receipt size={18} /> Generate Bill
              </button>
            )}
            <div className="link-actions">
              <button className="btn btn-outline" onClick={() => setTransferOpen(true)}>
                <ArrowRightLeft size={16} /> Transfer
              </button>
              <button className="btn btn-outline" disabled={busy} onClick={toggleAway}>
                {table.status === 'away' ? <><Play size={16} /> Resume</> : <><Pause size={16} /> Mark Away</>}
              </button>
            </div>
          </>
        )}
      </main>

      {transferOpen && session && (
        <TransferSheet busy={busy} onClose={() => setTransferOpen(false)} onPick={transferTo} />
      )}
    </>
  );
}

function TransferSheet({ busy, onClose, onPick }) {
  const tablesQ = useFetchTables();
  const free = (tablesQ.data?.tables || []).filter((t) => t.status === 'available');
  return (
    <Sheet title="Transfer table" onClose={onClose}>
      <p className="muted small">Move this dining session to an available table.</p>
      {free.length === 0 ? (
        <Empty title="No available tables" />
      ) : (
        <div className="pick-grid">
          {free.map((t) => (
            <button key={t._id} className="pick" disabled={busy} onClick={() => onPick(t._id)}>
              <b>Table {t.name}</b>
              <span className="muted small">{t.capacity} seats · {t.section}</span>
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

