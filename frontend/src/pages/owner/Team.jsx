import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, UserPlus } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';
import Sheet from '../../components/Sheet.jsx';
import CredentialsSheet from '../../components/CredentialsSheet.jsx';
import { Avatar, Empty, Field, Loader, Notice, PageHead, Tabs } from '../../components/ui.jsx';
import { roleLabel } from '../../utils/format.js';

const suggestId = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '').slice(0, 30);

export default function OwnerTeam() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('all');
  const { data, loading, error, reload } = useFetch('/staff');
  const [adding, setAdding] = useState(false);
  const [creds, setCreds] = useState(null);
  const staff = data?.staff || [];

  useEffect(() => {
    if (params.get('add')) {
      setAdding(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  // "All" keeps the order accounts were added in; the other tabs only filter it.
  const list = tab === 'all' ? staff : staff.filter((s) => s.role === (tab === 'waiters' ? 'waiter' : 'kitchen'));
  const count = (r) => staff.filter((s) => s.role === r).length;

  return (
    <>
      <PageHead title="Team" right={<button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><UserPlus size={14} /> Add</button>} />
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'all', label: 'All', count: staff.length },
        { value: 'waiters', label: 'Waiters', count: count('waiter') },
        { value: 'kitchen', label: 'Kitchen Staff', count: count('kitchen') },
      ]} />
      {error && <Notice type="error">{error}</Notice>}
      {loading && !data && <Loader />}
      {data && list.length === 0 && <Empty title="No employees here" text="Add waiters and kitchen staff to get started." />}
      <div className="scrollbox">
        {list.length > 0 && (
          <section className="card">
            {list.map((s) => (
              <button className="list-row tap" key={s._id} onClick={() => nav(`/owner/team/${s._id}`)}>
                <Avatar name={s.name} size={36} />
                <div className="grow left"><b>{s.name}</b><p className="muted sm">{roleLabel(s.role)} · @{s.username}</p></div>
                <span className={`pill pill-${s.isActive ? 'green' : 'grey'}`}><i />{s.isActive ? 'Active' : 'Inactive'}</span>
                <ChevronRight size={16} className="muted" />
              </button>
            ))}
          </section>
        )}
      </div>
      {adding && <AddStaff onClose={() => setAdding(false)} onCreated={(c, name) => { setAdding(false); setCreds({ ...c, name }); reload(); }} />}
      {creds && <CredentialsSheet title="Account created" name={creds.name} credentials={creds} onClose={() => setCreds(null)} />}
    </>
  );
}

function AddStaff({ onClose, onCreated }) {
  const [f, setF] = useState({ name: '', username: '', role: 'waiter', phone: '' });
  const [touched, setTouched] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const setName = (name) => setF((s) => ({ ...s, name, username: touched ? s.username : suggestId(name) }));
  async function save() {
    setBusy(true);
    setErr('');
    try {
      const { credentials } = await api('/staff', { method: 'POST', body: f });
      onCreated(credentials, f.name);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }
  return (
    <Sheet title="Add employee" onClose={onClose} footer={<button className="btn btn-primary btn-block" disabled={busy || !f.name.trim() || f.username.length < 3} onClick={save}>Create account</button>}>
      {err && <Notice type="error">{err}</Notice>}
      <span className="field-label">Role</span>
      <div className="seg">
        <button className={f.role === 'waiter' ? 'on' : ''} onClick={() => setF({ ...f, role: 'waiter' })}>Waiter</button>
        <button className={f.role === 'kitchen' ? 'on' : ''} onClick={() => setF({ ...f, role: 'kitchen' })}>Kitchen staff</button>
      </div>
      <Field label="Full name"><input className="input" value={f.name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Login ID" hint="Letters, numbers, dots. Must be unique across Rasoi."><input className="input" value={f.username} autoCapitalize="none" onChange={(e) => { setTouched(true); setF({ ...f, username: e.target.value.toLowerCase() }); }} /></Field>
      <Field label="Phone (optional)"><input className="input" inputMode="tel" value={f.phone} maxLength={20} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
      <p className="muted sm">A one-time password is generated for you to share. They must set their own password at first sign-in.</p>
    </Sheet>
  );
}
