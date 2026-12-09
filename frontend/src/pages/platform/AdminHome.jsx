import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Plus, Search, Store, UserCheck } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import Sheet from '../../components/Sheet.jsx';
import { PageHead, Loading, ErrorState, EmptyState, StatusPill, Segmented } from '../../components/ui.jsx';

// Platform view: restaurant accounts and their owners only. No orders, bills, or payments are shown here.
export default function AdminHome() {
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [restaurants, setRestaurants] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [creating, setCreating] = useState(false);
  const [pendingId, setPendingId] = useState('');

  const load = useCallback(async () => {
    try {
      const [o, list] = await Promise.all([api.platformOverview(), api.platformRestaurants()]);
      setOverview(o);
      setRestaurants(list);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(
    () =>
      (restaurants || []).filter((r) => {
        if (filter === 'active' && !r.active) return false;
        if (filter === 'inactive' && r.active) return false;
        const q = query.trim().toLowerCase();
        return !q || r.name.toLowerCase().includes(q) || r.owner?.email.includes(q);
      }),
    [restaurants, filter, query]
  );

  async function toggle(restaurant) {
    const next = !restaurant.active;
    const message = next
      ? `Reactivate ${restaurant.name}? Its staff can sign in again.`
      : `Deactivate ${restaurant.name}? Its staff will be signed out and cannot sign in until reactivated.`;
    if (!window.confirm(message) || pendingId) return;
    setPendingId(restaurant._id);
    try {
      await api.setRestaurantActive(restaurant._id, next);
      toast(next ? `${restaurant.name} reactivated` : `${restaurant.name} deactivated`);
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
        title="Restaurants"
        subtitle="Accounts, owners and status"
        right={
          <button className="btn btn--admin" onClick={() => setCreating(true)}>
            <Plus size={18} /> New restaurant
          </button>
        }
      />
      {error && <ErrorState message={error} onRetry={load} />}
      {!overview && !error && <Loading />}

      {overview && (
        <div className="stat-grid stat-grid--4">
          <div className="stat stat--violet">
            <Building2 size={20} />
            <strong>{overview.restaurants.total}</strong>
            <span>Restaurants</span>
          </div>
          <div className="stat stat--green">
            <UserCheck size={20} />
            <strong>{overview.restaurants.active}</strong>
            <span>Active</span>
          </div>
          <div className="stat stat--rose">
            <Store size={20} />
            <strong>{overview.restaurants.inactive}</strong>
            <span>Inactive</span>
          </div>
          <div className="stat stat--blue">
            <UserCheck size={20} />
            <strong>{overview.owners}</strong>
            <span>Owners</span>
          </div>
        </div>
      )}

      <div className="toolbar">
        <div className="input-wrap input-wrap--search">
          <Search size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or owner email" />
        </div>
        <Segmented
          label="Status filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
      </div>

      {restaurants && visible.length === 0 && (
        <EmptyState icon={Building2} title={restaurants.length ? 'No matches' : 'No restaurants yet'} text={restaurants.length ? 'Try a different search.' : 'Create the first restaurant account to get started.'} />
      )}

      {restaurants && visible.length > 0 && (
        <ul className="restaurant-list">
          {visible.map((r) => (
            <li key={r._id} className={`restaurant-card${r.active ? '' : ' is-off'}`}>
              <div className="restaurant-card__main">
                <strong>{r.name}</strong>
                <span className="muted small">
                  {r.owner ? `${r.owner.name} · ${r.owner.email}` : 'No owner account'}
                </span>
                <span className="muted small">Created {new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
              </div>
              <div className="restaurant-card__side">
                <StatusPill tone={r.active ? 'green' : 'gray'}>{r.active ? 'Active' : 'Inactive'}</StatusPill>
                <button
                  className={`btn btn--sm ${r.active ? 'btn--ghost' : 'btn--soft'}`}
                  disabled={pendingId === r._id}
                  onClick={() => toggle(r)}
                >
                  {r.active ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <CreateRestaurantSheet open={creating} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); load(); }} />
    </>
  );
}

function CreateRestaurantSheet({ open, onClose, onCreated }) {
  const toast = useToast();
  const empty = { restaurantName: '', ownerName: '', ownerEmail: '', initialPassword: '' };
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    if (!form.restaurantName.trim() || !form.ownerName.trim()) return setError('Enter the restaurant and owner names.');
    if (!form.ownerEmail.includes('@')) return setError('Enter a valid owner email.');
    if (form.initialPassword.length < 8) return setError('Temporary password must be at least 8 characters.');
    setError('');
    setBusy(true);
    try {
      await api.createRestaurant(form);
      toast('Restaurant created. The owner must set a new password at first sign-in.');
      setForm(empty);
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} title="New restaurant" onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <label className="field">
          <span>Restaurant name</span>
          <input value={form.restaurantName} onChange={(e) => setForm({ ...form, restaurantName: e.target.value })} maxLength={120} />
        </label>
        <label className="field">
          <span>Owner full name</span>
          <input value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} maxLength={80} />
        </label>
        <label className="field">
          <span>Owner email</span>
          <input type="email" value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} />
        </label>
        <label className="field">
          <span>Temporary password</span>
          <input type="password" autoComplete="new-password" value={form.initialPassword} onChange={(e) => setForm({ ...form, initialPassword: e.target.value })} />
        </label>
        <p className="muted small">Share this with the owner securely. It is never shown again and the owner must replace it at first sign-in.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn--admin btn--block btn--lg" type="submit" disabled={busy}>
          {busy ? 'Creating…' : 'Create restaurant'}
        </button>
      </form>
    </Sheet>
  );
}
