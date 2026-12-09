import { useMemo, useState } from 'react';
import { Repeat, StickyNote } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import { api, assetUrl } from '../services/api.js';
import Sheet from './Sheet.jsx';
import { Loader, Notice, SearchBar, Stepper, VegDot } from './ui.jsx';
import { money } from '../utils/format.js';

// Add Order / Additional Order, all inside one sheet on the table screen.
// cart: { [menuItemId]: { qty, notes } }. Quantities and notes can be edited freely before sending to the kitchen.
export default function OrderSheet({ session, previous, additional, onClose, onSent }) {
  const menu = useFetch('/menu');
  const categories = menu.data?.categories || [];
  const [catId, setCatId] = useState(null);
  const [q, setQ] = useState('');
  const [cart, setCart] = useState({});
  const [noteOpen, setNoteOpen] = useState(null);
  const [orderNote, setOrderNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const sellable = useMemo(
    () => categories.map((c) => ({ ...c, items: c.items.filter((i) => i.isActive && i.isAvailable) })),
    [categories]
  );
  const byId = useMemo(() => Object.fromEntries(sellable.flatMap((c) => c.items).map((i) => [i._id, i])), [sellable]);
  const activeCat = catId || sellable[0]?._id;
  const needle = q.trim().toLowerCase();
  const visible = needle
    ? sellable.flatMap((c) => c.items).filter((i) => i.name.toLowerCase().includes(needle))
    : sellable.find((c) => c._id === activeCat)?.items || [];

  // Dishes this table already ordered (not cancelled), for one-tap repeats.
  const repeatable = useMemo(() => {
    const seen = new Map();
    previous.forEach((o) => o.items.forEach((i) => i.status !== 'cancelled' && i.menuItem && byId[i.menuItem] && seen.set(i.menuItem, i)));
    return [...seen.values()];
  }, [previous, byId]);

  const setQty = (id, qty) => setCart((c) => {
    const n = { ...c };
    if (qty <= 0) delete n[id];
    else n[id] = { notes: '', ...n[id], qty };
    return n;
  });
  const setNote = (id, notes) => setCart((c) => ({ ...c, [id]: { ...c[id], notes } }));

  const lines = Object.entries(cart);
  const count = lines.reduce((s, [, l]) => s + l.qty, 0);
  const total = lines.reduce((s, [id, l]) => s + (byId[id]?.price || 0) * l.qty, 0);

  function repeatLast() {
    const last = [...previous].reverse().find((o) => o.items.some((i) => i.status !== 'cancelled'));
    if (!last) return;
    const next = {};
    last.items.forEach((i) => { if (i.status !== 'cancelled' && byId[i.menuItem]) next[i.menuItem] = { qty: i.qty, notes: i.notes || '' }; });
    setCart(next);
  }

  async function send() {
    setBusy(true);
    setErr('');
    try {
      await api(`/sessions/${session._id}/orders`, {
        method: 'POST',
        body: { items: lines.map(([menuItemId, l]) => ({ menuItemId, qty: l.qty, notes: l.notes })), notes: orderNote },
      });
      onSent();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={additional ? 'Additional order' : 'Add order'}
      onClose={onClose}
      tall
      footer={
        <div className="sendbar">
          <div><small>{count} item{count === 1 ? '' : 's'}</small><b>{money(total)}</b></div>
          <button className="btn btn-primary grow" disabled={!count || busy} onClick={send}>{busy ? 'Sending…' : 'Send to kitchen'}</button>
        </div>
      }
    >
      {err && <Notice type="error">{err}</Notice>}
      {menu.error && <Notice type="error">{menu.error}</Notice>}
      {menu.loading && !menu.data && <Loader />}

      {previous.length > 0 && (
        <div className="repeat">
          <div className="repeat-head"><b>Quick repeat</b><button className="link" onClick={repeatLast}><Repeat size={12} /> Repeat last order</button></div>
          <div className="chips">
            {repeatable.map((i) => <button key={i.menuItem} className="chip" onClick={() => setQty(i.menuItem, (cart[i.menuItem]?.qty || 0) + 1)}>+ {i.name}</button>)}
          </div>
        </div>
      )}

      <SearchBar value={q} onChange={setQ} placeholder="Search dishes" />
      {!needle && (
        <div className="tabs">
          {sellable.map((c) => <button key={c._id} className={`tab ${c._id === activeCat ? 'on' : ''}`} onClick={() => setCatId(c._id)}>{c.name}</button>)}
        </div>
      )}

      <div className="dishes">
        {visible.length === 0 && <p className="muted center pad">No available dishes</p>}
        {visible.map((i) => {
          const l = cart[i._id];
          return (
            <div className="dish" key={i._id}>
              <div className="dish-main">
                <div className="dish-thumb">{i.imageUrl ? <img src={assetUrl(i.imageUrl)} alt="" loading="lazy" /> : i.name[0]}</div>
                <div className="grow"><div className="dish-name"><VegDot veg={i.isVeg} />{i.name}</div><div className="dish-price">{money(i.price)}</div></div>
                {l && <button className={`icon-btn ${noteOpen === i._id || l.notes ? 'on' : ''}`} onClick={() => setNoteOpen(noteOpen === i._id ? null : i._id)} aria-label="Dish note"><StickyNote size={15} /></button>}
                <Stepper value={l?.qty || 0} onChange={(v) => setQty(i._id, v)} />
              </div>
              {l && (noteOpen === i._id || l.notes) && (
                <input className="input dish-note" maxLength={200} placeholder="Note for kitchen: Extra spicy, no onion…" value={l.notes} onChange={(e) => setNote(i._id, e.target.value)} />
              )}
            </div>
          );
        })}
      </div>
      <label className="field"><span>Note for the whole order (optional)</span><textarea className="input" rows={2} maxLength={300} placeholder="e.g. Serve starters first" value={orderNote} onChange={(e) => setOrderNote(e.target.value)} /></label>
    </Sheet>
  );
}
