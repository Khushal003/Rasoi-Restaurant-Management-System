import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, Check, ChefHat, Flame, X } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';
import { useLive } from '../../context/LiveContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ConfirmSheet } from '../../components/Sheet.jsx';
import { Empty, Loader, Notice, PageHead, Tabs } from '../../components/ui.jsx';
import { ITEM_STATUS, minutesSince, shortId, tableLabel, time } from '../../utils/format.js';

const PRIORITY_MIN = 10; // pending longer than this is highlighted as a priority order

function useNow(ms = 20000) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

// Kitchen board: New Orders / Preparing / Ready. Quantities above 2 get an asterisk, dish notes are shown
// prominently, and a visual banner (no sound) announces incoming orders.
export default function KitchenBoard({ tab }) {
  const nav = useNavigate();
  const toast = useToast();
  const { subscribe } = useLive();
  const { data, loading, error, reload } = useFetch('/orders?status=new,preparing,ready');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [cancel, setCancel] = useState(null);
  const [alertText, setAlertText] = useState('');
  const [fresh, setFresh] = useState(new Set());
  const seen = useRef(null);
  useNow();

  const all = data?.orders || [];
  const orders = all.filter((o) => o.status === tab);
  const count = (s) => all.filter((o) => o.status === s).length;

  // Orders that were not on screen before get a highlight for a few seconds.
  useEffect(() => {
    if (!data) return undefined;
    const ids = new Set(all.map((o) => o._id));
    if (seen.current) {
      const added = all.filter((o) => !seen.current.has(o._id) && o.status === 'new').map((o) => o._id);
      if (added.length) {
        setFresh(new Set(added));
        const t = setTimeout(() => setFresh(new Set()), 6000);
        seen.current = ids;
        return () => clearTimeout(t);
      }
    }
    seen.current = ids;
    return undefined;
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => subscribe('order:new', (p) => {
    setAlertText(`New order · ${tableLabel(p.tableName)}`);
    setTimeout(() => setAlertText(''), 6000);
  }), [subscribe]);

  async function call(key, fn, okMsg) {
    setBusy(key);
    setErr('');
    try {
      await fn();
      if (okMsg) toast(okMsg);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
      reload();
    }
  }
  const accept = (o) => call(o._id, () => api(`/orders/${o._id}/status`, { method: 'PATCH', body: { status: 'preparing' } }));
  const allReady = (o) => call(o._id, () => api(`/orders/${o._id}/status`, { method: 'PATCH', body: { status: 'ready' } }), 'Order marked ready. Waiter notified.');
  const itemReady = (o, it) => call(it._id, () => api(`/orders/${o._id}/items/${it._id}/status`, { method: 'PATCH', body: { status: 'ready' } }));
  const doCancel = () => call('cancel', async () => { await api(`/orders/${cancel.o._id}/items/${cancel.it._id}/cancel`, { method: 'POST' }); setCancel(null); }, 'Dish cancelled');

  return (
    <>
      <PageHead title="Kitchen orders" />
      {alertText && <div className="alert-banner"><BellRing size={16} /> {alertText}</div>}
      <Tabs
        value={tab}
        onChange={(v) => nav(v === 'new' ? '/kitchen' : `/kitchen/${v}`)}
        items={[{ value: 'new', label: 'New Orders', count: count('new') }, { value: 'preparing', label: 'Preparing', count: count('preparing') }, { value: 'ready', label: 'Ready', count: count('ready') }]}
      />
      {(err || error) && <Notice type="error">{err || error}</Notice>}
      {loading && !data && <Loader />}
      {data && orders.length === 0 && <Empty icon={ChefHat} title={tab === 'new' ? 'No new orders' : tab === 'preparing' ? 'Nothing is being prepared' : 'No orders waiting to be served'} text="New orders appear here instantly." />}

      <div className="kgrid">
      {orders.map((o) => {
        const waiting = minutesSince(tab === 'preparing' ? o.preparingAt || o.createdAt : o.createdAt);
        const priority = o.status !== 'ready' && minutesSince(o.createdAt) >= PRIORITY_MIN;
        return (
          <article className={`card kcard k-${o.status} ${priority ? 'priority' : ''} ${fresh.has(o._id) ? 'fresh' : ''}`} key={o._id}>
            <header>
              <div className="ktable">{tableLabel(o.tableName)}</div>
              <div className="grow"><b>Order #{shortId(o._id)}</b><p className="muted sm">{time(o.createdAt)}{o.roundNo > 1 ? ` · Additional ${o.roundNo - 1}` : ''}</p></div>
              <span className={`timer ${priority ? 'hot' : ''}`}>{priority && <Flame size={13} />}{o.status === 'ready' ? `Ready ${minutesSince(o.readyAt)}m ago` : `${tab === 'preparing' ? 'Cooking' : 'Waiting'} ${waiting}m`}</span>
            </header>

            <ul className="klines">
              {o.items.map((it) => {
                const gone = it.status === 'cancelled';
                const st = ITEM_STATUS[it.status] || ITEM_STATUS.new;
                return (
                  <li key={it._id} className={gone ? 'gone' : ''}>
                    <div className="kline">
                      <span className="kname">{it.name}</span>
                      <span className="kqty">×{it.qty}{it.qty > 2 && !gone ? <sup className="star">*</sup> : null}</span>
                    </div>
                    {it.notes && !gone && <span className="knote">{it.notes}</span>}
                    <div className="kmeta">
                      <span className={`dstat s-${st.cls}`}><i />{st.label}</span>
                      {tab === 'preparing' && it.status === 'preparing' && <button className="btn btn-soft btn-sm" disabled={busy === it._id} onClick={() => itemReady(o, it)}><Check size={13} /> Ready</button>}
                      {(it.status === 'new' || it.status === 'preparing') && tab !== 'ready' && <button className="icon-btn sm" aria-label="Cancel dish" onClick={() => setCancel({ o, it })}><X size={13} /></button>}
                    </div>
                  </li>
                );
              })}
            </ul>

            {o.notes && <div className="kspecial"><b>Special instructions</b><p>{o.notes}</p></div>}

            {o.status === 'new' && <button className="btn btn-primary btn-block" disabled={busy === o._id} onClick={() => accept(o)}>Accept & start preparing</button>}
            {o.status === 'preparing' && <button className="btn btn-orange btn-block" disabled={busy === o._id} onClick={() => allReady(o)}>Mark all ready</button>}
            {o.status === 'ready' && <p className="muted sm center">Ready. Waiting for the waiter to serve.</p>}
          </article>
        );
      })}
      </div>

      {cancel && (
        <ConfirmSheet title="Cancel this dish?" text={`${cancel.it.name} ×${cancel.it.qty} will be marked cancelled and removed from the bill. It stays in the order history.`} confirmLabel="Cancel dish" cancelLabel="Keep" tone="danger" busy={busy === 'cancel'} onConfirm={doCancel} onClose={() => setCancel(null)} />
      )}
    </>
  );
}
