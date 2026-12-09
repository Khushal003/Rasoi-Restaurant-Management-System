import { useCallback, useEffect, useState } from 'react';
import { Plus, KeyRound, Users } from 'lucide-react';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import Sheet from '../../components/Sheet.jsx';
import { PageHead, Loading, ErrorState, EmptyState, StatusPill, Avatar } from '../../components/ui.jsx';

const STAFF_ROLES = [
  { value: 'manager', label: 'Manager' },
  { value: 'waiter', label: 'Waiter' },
  { value: 'cashier', label: 'Cashier' },
  { value: 'kitchen', label: 'Kitchen' },
];
const ROLE_LABEL = Object.fromEntries([['owner', 'Owner'], ...STAFF_ROLES.map((r) => [r.value, r.label])]);

export default function OwnerStaff() {
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState(null);
  const [pendingId, setPendingId] = useState('');

  const load = useCallback(async () => {
    try {
      setUsers(await api.users());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleActive(user) {
    if (pendingId) return;
    setPendingId(user._id);
    try {
      await api.updateUser(user._id, { active: !user.active });
      toast(user.active ? `${user.name} deactivated` : `${user.name} reactivated`);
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
        title="Staff"
        subtitle="Accounts and access"
        right={
          <button className="btn btn--primary" onClick={() => setAdding(true)}>
            <Plus size={18} /> Add staff
          </button>
        }
      />
      {error && <ErrorState message={error} onRetry={load} />}
      {!users && !error && <Loading />}
      {users && users.length === 0 && <EmptyState icon={Users} title="No staff yet" text="Add your team and share their temporary password." />}

      {users && users.length > 0 && (
        <ul className="staff-list">
          {users.map((u) => (
            <li key={u._id} className={`staff-card${u.active ? '' : ' is-off'}`}>
              <Avatar name={u.name} />
              <div className="staff-card__main">
                <strong>{u.name}</strong>
                <span className="muted">{u.email}</span>
                <div className="staff-card__tags">
                  <StatusPill tone="violet">{ROLE_LABEL[u.role]}</StatusPill>
                  {u.mustChangePassword && <StatusPill tone="amber">Password change due</StatusPill>}
                  {!u.active && <StatusPill tone="gray">Inactive</StatusPill>}
                </div>
              </div>
              {u.role !== 'owner' && (
                <div className="staff-card__actions">
                  <button className="icon-btn" aria-label={`Reset password for ${u.name}`} onClick={() => setResetting(u)}>
                    <KeyRound size={16} />
                  </button>
                  <label className="switch" aria-label={`${u.name} active`}>
                    <input type="checkbox" checked={u.active} disabled={pendingId === u._id} onChange={() => toggleActive(u)} />
                    <span />
                  </label>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <AddStaffSheet open={adding} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load(); }} />
      <ResetPasswordSheet user={resetting} onClose={() => setResetting(null)} onSaved={() => { setResetting(null); load(); }} />
    </>
  );
}

function AddStaffSheet({ open, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', role: 'waiter', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    if (!form.name.trim() || !form.email.includes('@')) return setError('Enter a name and a valid email.');
    if (form.password.length < 8) return setError('Temporary password must be at least 8 characters.');
    setError('');
    setBusy(true);
    try {
      await api.createUser({ ...form, name: form.name.trim(), email: form.email.trim() });
      toast('Staff account created. They must change the password at first sign-in.');
      setForm({ name: '', email: '', role: 'waiter', password: '' });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} title="Add staff member" onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <label className="field">
          <span>Full name</span>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
        </label>
        <label className="field">
          <span>Email</span>
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <div className="field">
          <span>Role</span>
          <div className="chip-row">
            {STAFF_ROLES.map((r) => (
              <button type="button" key={r.value} className={`chip${form.role === r.value ? ' is-on' : ''}`} onClick={() => setForm({ ...form, role: r.value })}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Temporary password</span>
          <input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={busy}>
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </form>
    </Sheet>
  );
}

function ResetPasswordSheet({ user, onClose, onSaved }) {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPassword('');
    setError('');
  }, [user]);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    if (password.length < 8) return setError('Use at least 8 characters.');
    setBusy(true);
    try {
      await api.updateUser(user._id, { password });
      toast(`Temporary password set for ${user.name}`);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={Boolean(user)} title={user ? `Reset password · ${user.name}` : ''} onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <label className="field">
          <span>New temporary password</span>
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <p className="muted small">They will be asked to choose their own password at next sign-in.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Set temporary password'}
        </button>
      </form>
    </Sheet>
  );
}
