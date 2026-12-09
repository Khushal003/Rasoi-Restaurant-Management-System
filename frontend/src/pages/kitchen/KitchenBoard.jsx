import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChefHat, Clock, Flame, CheckCircle2, Check } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useRealtime } from '../../hooks/useRealtime.js';
import { minutesSince, clockTime } from '../../services/format.js';
import { Segmented, Loading, ErrorState, EmptyState, StatusPill, ITEM_META } from '../../components/ui.jsx';

// Kitchen moves each dish forward one step. Serving is a waiter action, so it is not offered here.
const NEXT = {
  submitted: { to: 'accepted', label: 'Accept', icon: Check },
  accepted: { to: 'preparing', label: 'Start', icon: Flame },
  preparing: { to: 'ready', label: 'Ready', icon: CheckCircle2 },
};

// Each tab is one column of the reference: New (orange), Preparing (green), Ready (blue).
const TABS = {
  new: { label: 'New Orders', statuses: ['submitted'], tone: 'tone-orange' },
  preparing: { label: 'Preparing', statuses: ['accepted', 'preparing'], tone: 'tone-green' },
  ready: { label: 'Ready', statuses: ['ready'], tone: 'tone-blue' },
};

export default function KitchenBoard() {
  const toast = useToast();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('new');
  const [pending, setPending] = useState({});

  const load = useCallback(async () => {
    try {
      setOrders(await api.kitchenOrders());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useRealtime(['kitchen:changed', 'session:changed'], load, { fallbackMs: 15000 });

  // Oldest first, so the longest-waiting dishes are at the top.
  const queue = useMemo(() => {
    const statuses = TABS[tab].statuses;
    return (orders || [])
      .map((order) => ({ ...order, items: order.items.filter((i) => statuses.includes(i.status)) }))
      .filter((order) => order.items.length > 0);
  }, [orders, tab]);

  const counts = useMemo(() => {
    const result = { new: 0, preparing: 0, ready: 0 };
    (orders || []).forEach((o) =>
      o.items.forEach((i) => {
        if (i.status === 'submitted') result.new += 1;
        else if (i.status === 'accepted' || i.status === 'preparing') result.preparing += 1;
        else if (i.status === 'ready') result.ready += 1;
      })
    );
    return result;
  }, [orders]);

  async function advance(order, item) {
    const step = NEXT[item.status];
    if (!step || pending[item._id]) return;
    setPending((p) => ({ ...p, [item._id]: true }));
    try {
      await api.updateKitchenItem(order._id, item._id, step.to);
      await load();
    } catch (err) {
      toast(err.message, 'error');
      await load();
    } finally {
      setPending((p) => {
        const next = { ...p };
        delete next[item._id];
        return next;
      });
    }
  }

  return (
    <>
      <header className="kitchen-head">
        <div>
          <p className="eyebrow">Live orders</p>
          <h1>Kitchen orders</h1>
        </div>
        <Segmented
          label="Dish status"
          value={tab}
          onChange={setTab}
          options={Object.entries(TABS).map(([value, t]) => ({
            value,
            label: `${t.label} (${counts[value]})`,
          }))}
        />
      </header>

      {error && <ErrorState message={error} onRetry={load} />}
      {!orders && !error && <Loading />}
      {orders && queue.length === 0 && (
        <EmptyState
          icon={ChefHat}
          title={tab === 'new' ? 'No new orders' : tab === 'preparing' ? 'Nothing cooking' : 'Nothing ready'}
          text="New orders appear here as soon as a waiter submits them."
        />
      )}

      <div className="kitchen-grid">
        {queue.map((order) => {
          const age = minutesSince(order.createdAt);
          return (
            <article key={order._id} className={`ticket ${TABS[tab].tone}${age >= 15 ? ' ticket--late' : ''}`}>
              <header className="ticket__head">
                <div>
                  <strong className="ticket__table">{order.tableName}</strong>
                  <span className="muted small">
                    Order #{order.batchNumber} · {clockTime(order.createdAt)}
                  </span>
                </div>
                <span className="ticket__age">
                  <Clock size={13} /> {age} min
                </span>
              </header>
              <ul className="ticket__items">
                {order.items.map((item) => {
                  const step = NEXT[item.status];
                  const meta = ITEM_META[item.status];
                  const Icon = step?.icon;
                  return (
                    <li key={item._id} className="ticket-item">
                      <div className="ticket-item__main">
                        <span className="ticket-item__qty">{item.quantity}×</span>
                        <div>
                          <strong>{item.name}</strong>
                          {item.notes && <span className="note">“{item.notes}”</span>}
                          <span className="kitchen-status">{meta?.label}</span>
                        </div>
                      </div>
                      {step ? (
                        <button
                          className={`btn btn--kitchen${item.status === 'preparing' ? ' btn--done' : ''}`}
                          disabled={Boolean(pending[item._id])}
                          onClick={() => advance(order, item)}
                        >
                          {Icon && <Icon size={15} />} {pending[item._id] ? '…' : step.label}
                        </button>
                      ) : (
                        <StatusPill tone={meta?.tone}>{meta?.label}</StatusPill>
                      )}
                    </li>
                  );
                })}
              </ul>
            </article>
          );
        })}
      </div>
    </>
  );
}
