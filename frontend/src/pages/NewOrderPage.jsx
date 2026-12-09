import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Minus, Plus, Utensils } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import TopBar from '../components/TopBar.jsx';
import { Loader, Notice } from '../components/ui.jsx';
import { dishTile, minutesSince, durationLabel } from '../utils/format.js';

export default function NewOrderPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const table = useFetch(`/tables/${id}`);
  const menu = useFetch('/menu');
  const [catId, setCatId] = useState(null);
  const [cart, setCart] = useState({});
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const session = table.data?.session;
  const categories = menu.data?.categories || [];
  const activeCat = catId || categories[0]?._id;
  const visible = (categories.find((c) => c._id === activeCat)?.items || []).filter((i) => i.isActive && i.isAvailable);
  const priced = Object.fromEntries(
    categories.flatMap((c) => c.items).filter((i) => i.isActive && i.isAvailable).map((i) => [i._id, i])
  );
  const lines = Object.entries(cart).filter(([, q]) => q > 0);
  const count = lines.reduce((s, [, q]) => s + q, 0);
  const total = lines.reduce((s, [mid, q]) => s + (priced[mid]?.price || 0) * q, 0);
  const change = (mid, d) => setCart((c) => ({ ...c, [mid]: Math.min(50, Math.max(0, (c[mid] || 0) + d)) }));

  async function submit() {
    if (!count) return setErr('Add at least one item');
    setBusy(true);
    setErr('');
    try {
      await api(`/sessions/${session._id}/orders`, {
        method: 'POST',
        body: { items: lines.map(([menuItemId, qty]) => ({ menuItemId, qty })), notes },
      });
      nav(`/table/${id}`, { replace: true });
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  if (table.loading && !table.data) return (<><TopBar /><Loader /></>);
  if (!session) {
    return (
      <>
        <TopBar back title="New Order" />
        <main className="page"><Notice type="error">This table has no active dining session. Seat guests first.</Notice></main>
      </>
    );
  }

  const meta = [
    `Party: ${session.guests}`,
    user.role === 'waiter' ? `Waiter: ${user.name.split(' ')[0]}` : null,
    durationLabel(minutesSince(session.startedAt)),
  ].filter(Boolean).join('  |  ');

  return (
    <>
      <TopBar back title={`Table ${table.data.table.name}`} subtitle={meta} />
      <main className="page" style={{ paddingBottom: 12 }}>
        {err && <Notice type="error">{err}</Notice>}
        {menu.error && <Notice type="error">{menu.error}</Notice>}
        <div className="tabs">
          {categories.map((c) => (
            <button key={c._id} className={`tab ${c._id === activeCat ? 'active' : ''}`} onClick={() => setCatId(c._id)}>
              {c.name}
            </button>
          ))}
        </div>

        <section className="card" style={{ padding: '4px 14px' }}>
          {visible.length === 0 && <p className="muted small">No available items in this category.</p>}
          {visible.map((i) => {
            const q = cart[i._id] || 0;
            return (
              <div className="dish" key={i._id}>
                <div className="dish-thumb" style={{ background: dishTile(i.name) }}>{i.name[0]}</div>
                <div className="grow">
                  <div className="dish-name"><span className={`veg ${i.isVeg ? 'v' : 'n'}`} />{i.name}</div>
                  <div className="dish-price">₹ {i.price}</div>
                </div>
                <div className="qty">
                  <button onClick={() => change(i._id, -1)} disabled={!q} aria-label={`Remove one ${i.name}`}><Minus size={14} /></button>
                  <span>{q}</span>
                  <button className="plus" onClick={() => change(i._id, 1)} aria-label={`Add one ${i.name}`}><Plus size={14} /></button>
                </div>
              </div>
            );
          })}
        </section>
      </main>

      <div className="order-dock">
        <label className="field">
          <span>Special Instructions</span>
          <textarea className="input" placeholder="e.g. Less spicy, extra sauce…" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <div className="order-total">
          <span>Current Order ({count} item{count === 1 ? '' : 's'})</span>
          <b>₹ {total}</b>
        </div>
        <button className="btn btn-primary" disabled={!count || busy} onClick={submit}>
          {busy ? 'Sending…' : 'Submit Order'}
        </button>
      </div>
    </>
  );
}
