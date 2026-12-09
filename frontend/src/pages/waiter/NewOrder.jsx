import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, UtensilsCrossed, X, Send } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatMoney, newRequestId, clockTime } from '../../services/format.js';
import Sheet from '../../components/Sheet.jsx';
import { Loading, ErrorState, EmptyState } from '../../components/ui.jsx';

// Builds one new order batch. The request id is reused on retries, so a double tap cannot create two batches.
export default function NewOrder() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const requestId = useRef(newRequestId());

  const [menu, setMenu] = useState(null);
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState({}); // { [menuItemId]: { qty, notes } }
  const [reviewing, setReviewing] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    Promise.all([api.menu(), api.session(sessionId)])
      .then(([items, data]) => {
        setMenu(items);
        setSession(data.session);
      })
      .catch((err) => setError(err.message));
  }, [sessionId]);

  const available = useMemo(() => (menu || []).filter((m) => m.available), [menu]);
  const categories = useMemo(() => ['All', ...new Set(available.map((m) => m.category))], [available]);
  const visible = available.filter((m) => category === 'All' || m.category === category);

  const lines = available
    .filter((m) => cart[m._id]?.qty > 0)
    .map((m) => ({ item: m, qty: cart[m._id].qty, notes: cart[m._id].notes || '' }));
  const itemCount = lines.reduce((sum, l) => sum + l.qty, 0);
  const estimate = lines.reduce((sum, l) => sum + l.qty * l.item.pricePaise, 0);

  function setQty(id, qty) {
    setCart((c) => ({ ...c, [id]: { qty: Math.min(50, Math.max(0, qty)), notes: c[id]?.notes || '' } }));
  }
  function setNotes(id, notes) {
    setCart((c) => ({ ...c, [id]: { qty: c[id]?.qty || 0, notes } }));
  }

  async function submitOrder() {
    if (sending || lines.length === 0) return;
    setSending(true);
    try {
      await api.addOrder(
        sessionId,
        lines.map((l) => ({ menuItemId: l.item._id, quantity: l.qty, notes: l.notes })),
        requestId.current
      );
      requestId.current = newRequestId();
      toast('Order submitted to the kitchen');
      navigate(`/waiter/session/${sessionId}`, { replace: true });
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  }

  if (error) return <ErrorState message={error} />;
  if (!menu || !session) return <Loading />;
  if (session.status !== 'active') {
    return (
      <EmptyState
        title="Orders are closed"
        text="A bill has already been requested for this table."
        action={
          <button className="btn btn--primary" onClick={() => navigate(`/waiter/session/${sessionId}`)}>
            Back to table
          </button>
        }
      />
    );
  }

  return (
    <>
      <section className="order-hero">
        <div className="order-hero__main">
          <span className="order-hero__table">{session.tableName}</span>
          <div>
            <strong>New order · {session.tableName}</strong>
            <span>
              Party of {session.partySize} · seated {clockTime(session.startedAt)}
            </span>
          </div>
        </div>
      </section>

      <div className="chip-row chip-row--scroll">
        {categories.map((c) => (
          <button key={c} className={`chip${category === c ? ' is-on' : ''}`} onClick={() => setCategory(c)}>
            {c}
          </button>
        ))}
      </div>

      {available.length === 0 && <EmptyState title="No dishes available" text="Ask the owner to add or enable dishes." />}

      <ul className="dish-list">
        {visible.map((m) => {
          const qty = cart[m._id]?.qty || 0;
          return (
            <li key={m._id} className={`dish${qty ? ' is-picked' : ''}`}>
              <span className="dish__thumb" aria-hidden="true">
                <UtensilsCrossed size={22} />
              </span>
              <div className="dish__main">
                <strong>{m.name}</strong>
                <span className="muted small">{m.description || m.category}</span>
                <span className="dish__price">{formatMoney(m.pricePaise)}</span>
              </div>
              <div className="stepper" role="group" aria-label={`Quantity of ${m.name}`}>
                <button className="is-minus" onClick={() => setQty(m._id, qty - 1)} disabled={qty === 0} aria-label="Remove one">
                  <Minus size={15} />
                </button>
                <span>{qty}</span>
                <button onClick={() => setQty(m._id, qty + 1)} aria-label="Add one">
                  <Plus size={15} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {itemCount > 0 && (
        <div className="cart-bar">
          <div>
            <strong>
              Current order ({itemCount} item{itemCount === 1 ? '' : 's'})
            </strong>
            <span>{formatMoney(estimate)} before tax</span>
          </div>
          <button className="btn" onClick={() => setReviewing(true)}>
            <ShoppingBag size={18} /> Review
          </button>
        </div>
      )}

      <Sheet
        open={reviewing}
        title="Review order"
        onClose={() => setReviewing(false)}
        footer={
          <button className="btn btn--primary btn--block btn--lg" onClick={submitOrder} disabled={sending || lines.length === 0}>
            <Send size={18} /> {sending ? 'Submitting…' : 'Submit Order'}
          </button>
        }
      >
        <ul className="review-list">
          {lines.map((l) => (
            <li key={l.item._id} className="review-line">
              <div className="review-line__head">
                <strong>
                  {l.qty}× {l.item.name}
                </strong>
                <span>{formatMoney(l.qty * l.item.pricePaise)}</span>
                <button className="icon-btn" aria-label={`Remove ${l.item.name}`} onClick={() => setQty(l.item._id, 0)}>
                  <X size={16} />
                </button>
              </div>
              <input
                className="note-input"
                placeholder="Special instructions, e.g. less spicy, extra sauce"
                maxLength={200}
                value={l.notes}
                onChange={(e) => setNotes(l.item._id, e.target.value)}
              />
            </li>
          ))}
        </ul>
        <p className="muted small" style={{ marginTop: 12 }}>
          The final amount is calculated by the server when the bill is generated.
        </p>
      </Sheet>
    </>
  );
}
