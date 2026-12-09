import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import BarChart from '../../components/BarChart.jsx';
import { Empty, Field, Loader, Notice, PageHead, SearchBar, Section, Tabs } from '../../components/ui.jsx';
import { agoLabel, dateOnly, roleLabel } from '../../utils/format.js';

const opts = { scope: 'master', live: false };

export function MasterUsers() {
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const qs = new URLSearchParams();
  if (q.trim()) qs.set('q', q.trim());
  if (role !== 'all') qs.set('role', role);
  const { data, error } = useFetch(`/master/users?${qs}`, opts);
  return (
    <>
      <PageHead title="Users" back="/master" />
      {error && <Notice type="error">{error}</Notice>}
      {!data && <Loader />}
      {data && (
        <>
          <div className="tiles">
            <div className="tile t-blue"><div><small>Owners</small><b>{data.totals.owners}</b></div></div>
            <div className="tile t-orange"><div><small>Waiters</small><b>{data.totals.waiters}</b></div></div>
            <div className="tile t-amber"><div><small>Kitchen staff</small><b>{data.totals.kitchen}</b></div></div>
          </div>
          <Section title="By restaurant">
            <div className="card">
              {data.perRestaurant.length === 0 && <p className="muted center pad">No restaurants</p>}
              {data.perRestaurant.map((r) => (
                <Link className="list-row" key={r._id} to={`/master/restro/${r._id}`}>
                  <div className="grow"><b>{r.name}</b><p className="muted sm">{r.owners} owner · {r.waiters} waiters · {r.kitchen} kitchen</p></div>
                  <span className={`pill pill-${r.isActive ? 'green' : 'grey'}`}><i />{r.isActive ? 'Active' : 'Inactive'}</span>
                </Link>
              ))}
            </div>
          </Section>
          <Section title="Accounts">
            <SearchBar value={q} onChange={setQ} placeholder="Search name or login ID" />
            <Tabs value={role} onChange={setRole} items={[{ value: 'all', label: 'All' }, { value: 'owner', label: 'Owners' }, { value: 'waiter', label: 'Waiters' }, { value: 'kitchen', label: 'Kitchen' }]} />
            <div className="scrollbox">
              {data.users.length === 0 && <Empty title="No accounts found" />}
              {data.users.length > 0 && (
                <div className="card">
                  {data.users.map((u) => (
                    <div className="list-row" key={u._id}>
                      <div className="grow"><b>{u.name}</b><p className="muted sm">{roleLabel(u.role)} · @{u.username} · {u.restaurantName}</p></div>
                      <span className={`pill pill-${u.isActive ? 'green' : 'grey'}`}><i />{u.isActive ? 'Active' : 'Inactive'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Section>
        </>
      )}
    </>
  );
}

export function MasterReports() {
  const { data, error } = useFetch('/master/reports', opts);
  if (error) return <Notice type="error">{error}</Notice>;
  if (!data) return <Loader />;
  const { growth, status } = data;
  const activePct = status.total ? Math.round((status.active / status.total) * 100) : 0;
  return (
    <>
      <PageHead title="Reports & analytics" back="/master" />
      <Section title="Active vs inactive">
        <div className="card">
          <div className="split"><i style={{ width: `${activePct}%` }} /></div>
          <div className="mini3">
            <div><small>Active</small><b>{status.active}</b></div>
            <div><small>Inactive</small><b>{status.inactive}</b></div>
            <div><small>Active share</small><b>{activePct}%</b></div>
          </div>
        </div>
      </Section>
      <Section title="New registrations per month">
        <div className="card"><BarChart series={growth.map((g) => ({ label: g.label, amount: g.added }))} fmt={(v) => String(v)} empty="No registrations yet" /></div>
      </Section>
      <Section title="Restaurant growth">
        <div className="card"><BarChart series={growth.map((g) => ({ label: g.label, amount: g.total }))} fmt={(v) => String(v)} empty="No restaurants yet" /></div>
      </Section>
      <Section title="Monthly statistics">
        <div className="card">
          {[...growth].reverse().map((g) => (
            <div className="list-row" key={g.key}><div className="grow"><b>{g.label} {g.key.slice(0, 4)}</b></div><span className="muted sm">+{g.added} new</span><b>{g.total} total</b></div>
          ))}
        </div>
      </Section>
    </>
  );
}

export function MasterNotifications() {
  const { data, error } = useFetch('/master/notifications', opts);
  const list = data?.notifications || [];
  return (
    <>
      <PageHead title="Notifications" back="/master" />
      {error && <Notice type="error">{error}</Notice>}
      {!data && <Loader />}
      {data && list.length === 0 && <Empty title="No platform events yet" />}
      {list.length > 0 && (
        <section className="card">
          {list.map((n) => (
            <div className="list-row" key={n._id}>
              <div className="grow"><b>{n.message}</b><p className="muted sm">{agoLabel(n.createdAt)} · {dateOnly(n.createdAt)}{n.actorName ? ` · ${n.actorName}` : ''}</p></div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

export function MasterSettings({ onSignOut, onToken }) {
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setErr('');
    if (f.newPassword !== f.confirm) return setErr('The new passwords do not match');
    setBusy(true);
    try {
      const { token } = await api('/master/change-password', { method: 'POST', body: { currentPassword: f.currentPassword, newPassword: f.newPassword }, scope: 'master' });
      onToken(token);
      setF({ currentPassword: '', newPassword: '', confirm: '' });
      toast('Password changed');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <PageHead title="Settings" />
      <section className="card">
        <h3>Change password</h3>
        {err && <Notice type="error">{err}</Notice>}
        <Field label="Current password"><input className="input" type="password" value={f.currentPassword} onChange={set('currentPassword')} autoComplete="current-password" /></Field>
        <Field label="New password" hint="At least 10 characters, with a letter and a number"><input className="input" type="password" value={f.newPassword} onChange={set('newPassword')} autoComplete="new-password" /></Field>
        <Field label="Confirm new password"><input className="input" type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></Field>
        <button className="btn btn-primary btn-block" disabled={busy || !f.currentPassword || f.newPassword.length < 10} onClick={save}>Update password</button>
      </section>
      <button className="btn btn-danger btn-block" onClick={onSignOut}><LogOut size={16} /> Secure logout</button>
    </>
  );
}
