import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, UtensilsCrossed } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatMoney, toPaise } from '../../services/format.js';
import Sheet from '../../components/Sheet.jsx';
import { PageHead, Loading, ErrorState, EmptyState } from '../../components/ui.jsx';

export default function OwnerMenu() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('All');
  const [editing, setEditing] = useState(null); // null = closed, {} = new item, item = edit
  const [pendingId, setPendingId] = useState('');

  const load = useCallback(async () => {
    try {
      setItems(await api.menu());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const categories = useMemo(() => ['All', ...new Set((items || []).map((i) => i.category))], [items]);
  const visible = (items || []).filter((i) => category === 'All' || i.category === category);

  async function toggleAvailable(item) {
    if (pendingId) return;
    setPendingId(item._id);
    try {
      await api.updateMenuItem(item._id, { available: !item.available });
      toast(`${item.name} ${item.available ? 'hidden from orders' : 'back on the menu'}`);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setPendingId('');
    }
  }

  return (
    <>
      <PageHead
        title="Menu"
        subtitle="Dishes, prices and availability"
        right={
          <button className="btn btn--primary" onClick={() => setEditing({})}>
            <Plus size={18} /> Add dish
          </button>
        }
      />
      {error && <ErrorState message={error} onRetry={load} />}
      {!items && !error && <Loading />}
      {items && items.length === 0 && (
        <EmptyState icon={UtensilsCrossed} title="Your menu is empty" text="Add dishes so waiters can start taking orders." />
      )}

      {items && items.length > 0 && (
        <>
          <div className="chip-row chip-row--scroll">
            {categories.map((c) => (
              <button key={c} className={`chip${category === c ? ' is-on' : ''}`} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>
          <ul className="menu-list">
            {visible.map((item) => (
              <li key={item._id} className={`menu-item-card${item.available ? '' : ' is-off'}`}>
                <div className="menu-item-card__main">
                  <strong>{item.name}</strong>
                  <span className="muted">
                    {item.category}
                    {!item.taxable && ' · no tax'}
                  </span>
                </div>
                <span className="menu-item-card__price">{formatMoney(item.pricePaise)}</span>
                <label className="switch" aria-label={`${item.name} available`}>
                  <input type="checkbox" checked={item.available} disabled={pendingId === item._id} onChange={() => toggleAvailable(item)} />
                  <span />
                </label>
                <button className="icon-btn" onClick={() => setEditing(item)} aria-label={`Edit ${item.name}`}>
                  <Pencil size={16} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <DishSheet
        state={editing}
        categories={categories.filter((c) => c !== 'All')}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          load();
        }}
      />
    </>
  );
}

function DishSheet({ state, categories, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(state && state._id);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!state) return;
    setError('');
    setForm({
      name: state.name || '',
      category: state.category || 'General',
      price: state.pricePaise !== undefined ? String(state.pricePaise / 100) : '',
      taxable: state.taxable !== false,
      description: state.description || '',
    });
  }, [state]);

  if (!state || !form) return null;

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const pricePaise = toPaise(form.price);
    if (!form.name.trim()) return setError('Enter the dish name.');
    if (!Number.isInteger(pricePaise) || pricePaise < 0) return setError('Enter a valid price in rupees.');
    setError('');
    setBusy(true);
    const body = {
      name: form.name.trim(),
      category: form.category.trim() || 'General',
      pricePaise,
      taxable: form.taxable,
      description: form.description.trim(),
    };
    try {
      if (isEdit) await api.updateMenuItem(state._id, body);
      else await api.createMenuItem(body);
      toast(isEdit ? 'Dish updated' : 'Dish added');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open title={isEdit ? 'Edit dish' : 'New dish'} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <label className="field">
          <span>Dish name</span>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} />
        </label>
        <label className="field">
          <span>Category</span>
          <input list="rasoi-categories" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} maxLength={60} />
          <datalist id="rasoi-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Price (₹)</span>
          <input inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="320" />
        </label>
        <label className="check">
          <input type="checkbox" checked={form.taxable} onChange={(e) => setForm({ ...form, taxable: e.target.checked })} />
          <span>Apply tax to this dish</span>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={busy}>
          {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add dish'}
        </button>
      </form>
    </Sheet>
  );
}
