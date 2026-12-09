import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight, Mail, MapPin, Phone, Plus, Store } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import Sheet, { ConfirmSheet } from '../../components/Sheet.jsx';
import CredentialsSheet from '../../components/CredentialsSheet.jsx';
import { Empty, Field, Loader, Notice, PageHead, SearchBar, Tabs } from '../../components/ui.jsx';
import { agoLabel, dateOnly } from '../../utils/format.js';

const opts = { scope: 'master', live: false };

export function RestroList() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [creating, setCreating] = useState(false);
  const [creds, setCreds] = useState(null);
  const qs = new URLSearchParams();
  if (q.trim()) qs.set('q', q.trim());
  if (status !== 'all') qs.set('status', status);
  const { data, error, loading, reload } = useFetch(`/master/restaurants?${qs}`, opts);
  const list = data?.restaurants || [];

  useEffect(() => {
    if (params.get('new')) {
      setCreating(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  return (
    <>
      <PageHead title="Restaurants" right={<button className="btn btn-primary btn-sm" onClick={() => setCreating(true)}><Plus size={14} /> New</button>} />
      <SearchBar value={q} onChange={setQ} placeholder="Search name, code, phone or address" />
      <Tabs value={status} onChange={setStatus} items={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
      {error && <Notice type="error">{error}</Notice>}
      {loading && !data && <Loader />}
      {data && list.length === 0 && <Empty icon={Store} title="No restaurants found" text="Create a restaurant to get started." />}
      <div className="scrollbox">
        {list.map((r) => (
          <button className="card ocard tap left" key={r._id} onClick={() => nav(`/master/restro/${r._id}`)}>
            <div className="ocard-top">
              <span className="ico ico-brand"><Store size={17} /></span>
              <div className="grow"><b>{r.name}</b><p className="muted sm">{r.owner ? `Owner: ${r.owner.name}` : 'No owner'} · {dateOnly(r.createdAt)}</p></div>
              <span className={`pill pill-${r.isActive ? 'green' : 'grey'}`}><i />{r.isActive ? 'Active' : 'Inactive'}</span>
              <ChevronRight size={16} className="muted" />
            </div>
            <p className="muted sm">{r.counts.waiters} waiters · {r.counts.kitchen} kitchen{r.phone ? ` · ${r.phone}` : ''}</p>
          </button>
        ))}
      </div>
      {creating && <CreateRestaurant onClose={() => setCreating(false)} onCreated={(c, name) => { setCreating(false); setCreds({ ...c, name }); reload(); }} />}
      {creds && <CredentialsSheet title="Restaurant created" name={`${creds.name} (owner)`} credentials={creds} onClose={() => setCreds(null)} note="Share these with the owner. The password is shown only now and must be changed at first sign-in." />}
    </>
  );
}

function CreateRestaurant({ onClose, onCreated }) {
  const [f, setF] = useState({ name: '', address: '', phone: '', email: '', ownerName: '', ownerUsername: '', ownerPassword: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setBusy(true);
    setErr('');
    try {
      const body = { name: f.name, address: f.address, phone: f.phone, email: f.email, owner: { name: f.ownerName, username: f.ownerUsername, password: f.ownerPassword || undefined } };
      const { credentials } = await api('/master/restaurants', { method: 'POST', body, scope: 'master' });
      onCreated(credentials, f.name);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }
  return (
    <Sheet title="New restaurant" onClose={onClose} tall footer={<button className="btn btn-primary btn-block" disabled={busy || !f.name.trim() || !f.ownerName.trim() || f.ownerUsername.length < 3} onClick={save}>{busy ? 'Creating…' : 'Create restaurant'}</button>}>
      {err && <Notice type="error">{err}</Notice>}
      <Field label="Restaurant name"><input className="input" maxLength={120} value={f.name} onChange={set('name')} /></Field>
      <Field label="Address"><input className="input" maxLength={300} value={f.address} onChange={set('address')} /></Field>
      <div className="grid2">
        <Field label="Phone"><input className="input" inputMode="tel" maxLength={20} value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Email"><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>
      </div>
      <h3 className="sect-title">Owner account</h3>
      <Field label="Owner name"><input className="input" maxLength={80} value={f.ownerName} onChange={set('ownerName')} /></Field>
      <Field label="Owner login ID" hint="Letters, numbers, dots. Unique across Rasoi."><input className="input" autoCapitalize="none" value={f.ownerUsername} onChange={(e) => setF({ ...f, ownerUsername: e.target.value.toLowerCase() })} /></Field>
      <Field label="Password (optional)" hint="Leave empty to generate a secure one-time password"><input className="input" type="text" autoComplete="off" value={f.ownerPassword} onChange={set('ownerPassword')} /></Field>
    </Sheet>
  );
}

export function RestroDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data, error, reload } = useFetch(`/master/restaurants/${id}`, opts);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (error) return <><PageHead title="Restaurant" back="/master/restro" /><Notice type="error">{error}</Notice></>;
  if (!data) return <Loader />;
  const { restaurant: r, owner, counts, logs } = data;

  async function toggle() {
    setBusy(true);
    try {
      await api(`/master/restaurants/${id}`, { method: 'PATCH', body: { isActive: !r.isActive, confirm: true }, scope: 'master' });
      toast(r.isActive ? 'Restaurant deactivated' : 'Restaurant activated');
      setConfirm(false);
      reload();
    } catch (e) {
      setErr(e.message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead title={r.name} back="/master/restro" right={<span className={`pill pill-${r.isActive ? 'green' : 'grey'}`}><i />{r.isActive ? 'Active' : 'Inactive'}</span>} />
      {err && <Notice type="error">{err}</Notice>}
      <section className="card">
        <div className="kv"><span>Registered</span><b>{dateOnly(r.createdAt)}</b></div>
        <div className="kv"><span>Restaurant ID</span><b className="mono sm">{r._id}</b></div>
        <div className="kv"><span>Code</span><b>{r.code}</b></div>
        {r.address && <div className="kv"><span><MapPin size={12} /> Address</span><b>{r.address}</b></div>}
        {r.phone && <div className="kv"><span><Phone size={12} /> Phone</span><b>{r.phone}</b></div>}
        {r.email && <div className="kv"><span><Mail size={12} /> Email</span><b>{r.email}</b></div>}
      </section>
      <section className="card">
        <h3>Owner</h3>
        {owner ? (
          <>
            <div className="kv"><span>Name</span><b>{owner.name}</b></div>
            <div className="kv"><span>Login ID</span><b>{owner.username}</b></div>
            {owner.phone && <div className="kv"><span>Phone</span><b>{owner.phone}</b></div>}
            <div className="kv"><span>Last sign-in</span><b>{owner.lastLoginAt ? agoLabel(owner.lastLoginAt) : 'Never'}</b></div>
          </>
        ) : <p className="muted">No owner account</p>}
      </section>
      <div className="tiles">
        <div className="tile t-orange"><div><small>Waiters</small><b>{counts.waiters}</b></div></div>
        <div className="tile t-amber"><div><small>Kitchen staff</small><b>{counts.kitchen}</b></div></div>
        <div className="tile t-blue"><div><small>Tables</small><b>{data.tables}</b></div></div>
        <div className="tile t-green"><div><small>Menu items</small><b>{data.menuItems}</b></div></div>
      </div>
      {logs.length > 0 && (
        <section className="card"><h3>Activity</h3>{logs.map((l) => <div className="list-row" key={l._id}><div className="grow"><b>{l.message}</b><p className="muted sm">{agoLabel(l.createdAt)}{l.actorName ? ` · ${l.actorName}` : ''}</p></div></div>)}</section>
      )}
      <button className={`btn btn-block ${r.isActive ? 'btn-danger' : 'btn-primary'}`} onClick={() => setConfirm(true)}>{r.isActive ? 'Deactivate restaurant' : 'Activate restaurant'}</button>
      {confirm && (
        <ConfirmSheet
          title={r.isActive ? 'Deactivate restaurant?' : 'Activate restaurant?'}
          text={r.isActive ? `${r.name} will be blocked immediately. Its owner and staff cannot sign in or use the app until you activate it again. No data is deleted.` : `${r.name} will be able to sign in and operate again.`}
          confirmLabel={r.isActive ? 'Deactivate' : 'Activate'}
          tone={r.isActive ? 'danger' : 'primary'}
          busy={busy}
          onConfirm={toggle}
          onClose={() => setConfirm(false)}
        />
      )}
    </>
  );
}
