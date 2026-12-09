import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Logo from '../components/Logo.jsx';
import { Notice, Empty, Field } from '../components/ui.jsx';

const KEY = 'rasoi.master';

export default function MasterAdminPage() {
  const [token, setToken] = useState(() => sessionStorage.getItem(KEY));
  if (!token) return <MasterLogin onToken={(t) => { sessionStorage.setItem(KEY, t); setToken(t); }} />;
  return <MasterDashboard token={token} onLogout={() => { sessionStorage.removeItem(KEY); setToken(null); }} />;
}

function MasterLogin({ onToken }) {
  const [form, setForm] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  async function submit(e) {
    e.preventDefault();
    try {
      const { token } = await api('/master/login', { method: 'POST', body: form, auth: false });
      onToken(token);
    } catch (ex) {
      setErr(ex.message);
    }
  }
  return (
    <div className="auth-page">
      <div className="auth-hero"><Logo size="lg" /><p className="tagline">Master Admin</p></div>
      <form className="card auth-card" onSubmit={submit}>
        {err && <Notice type="error">{err}</Notice>}
        <Field label="Username"><input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>
        <Field label="Password"><input className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <button className="btn btn-primary">Sign In</button>
      </form>
    </div>
  );
}

const EMPTY_FORM = { name: '', code: '', address: '', phone: '', ownerName: '', ownerUsername: '', ownerPassword: '' };

function MasterDashboard({ token, onLogout }) {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const { restaurants } = await api('/master/restaurants', { token });
      setList(restaurants);
    } catch (e) {
      setErr(e.message);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  async function create(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api('/master/restaurants', { method: 'POST', token, body: form });
      setMsg('Restaurant created');
      setForm(EMPTY_FORM);
      load();
    } catch (ex) {
      setErr(ex.message);
    }
  }

  async function toggle(r) {
    try {
      await api(`/master/restaurants/${r._id}`, { method: 'PATCH', token, body: { isActive: !r.isActive } });
      load();
    } catch (ex) {
      setErr(ex.message);
    }
  }

  return (
    <div className="auth-page">
      <div className="row between"><Logo /><button className="btn btn-outline btn-sm" onClick={onLogout}>Sign out</button></div>
      {err && <Notice type="error">{err}</Notice>}
      {msg && <Notice type="success">{msg}</Notice>}

      <section className="card">
        <h3>Restaurants</h3>
        {list.length === 0 && <Empty title="No restaurants yet" />}
        {list.map((r) => (
          <div className="list-row" key={r._id}>
            <div>
              <b>{r.name}</b>
              <p className="muted small">Code {r.code} · Owner {r.owner?.username || '—'}</p>
            </div>
            <button className={`btn btn-sm ${r.isActive ? 'btn-danger' : 'btn-primary'}`} onClick={() => toggle(r)}>
              {r.isActive ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        ))}
      </section>

      <form className="card" onSubmit={create}>
        <h3>Register a restaurant</h3>
        <Field label="Restaurant name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Restaurant code (unique)"><input className="input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required /></Field>
        <Field label="Address"><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
        <Field label="Phone"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Owner name"><input className="input" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} required /></Field>
        <Field label="Owner username"><input className="input" value={form.ownerUsername} onChange={(e) => setForm({ ...form, ownerUsername: e.target.value })} required /></Field>
        <Field label="Owner password (min 8)"><input className="input" type="password" value={form.ownerPassword} onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })} required /></Field>
        <button className="btn btn-primary">Create Restaurant</button>
      </form>
    </div>
  );
}
