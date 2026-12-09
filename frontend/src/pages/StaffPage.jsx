import { useState } from 'react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import TopBar from '../components/TopBar.jsx';
import Sheet from '../components/Sheet.jsx';
import { Loader, Notice, Empty, Field } from '../components/ui.jsx';

export default function StaffPage() {
  const { data, loading, reload } = useFetch('/staff');
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const staff = data?.staff || [];

  async function toggle(s) {
    setErr('');
    try {
      await api(`/staff/${s._id || s.id}`, { method: 'PATCH', body: { isActive: !s.isActive } });
    } catch (e) {
      setErr(e.message);
    }
    reload();
  }

  return (
    <>
      <TopBar back title="Staff" />
      <main className="page">
        <button className="btn btn-primary" onClick={() => setOpen(true)}>+ Add Staff</button>
        {err && <Notice type="error">{err}</Notice>}
        {loading && !data && <Loader />}
        {data && staff.length === 0 && <Empty title="No staff yet" text="Add waiters and kitchen staff to get started." />}
        <section className="card">
          {staff.map((s) => (
            <div className="list-row" key={s._id}>
              <div>
                <b>{s.name}</b>
                <p className="muted small">@{s.username} · <span className="cap">{s.role}</span></p>
              </div>
              <input type="checkbox" className="switch" checked={s.isActive} onChange={() => toggle(s)} aria-label="Active" />
            </div>
          ))}
        </section>
      </main>
      {open && <StaffSheet onClose={() => setOpen(false)} onSaved={() => { setOpen(false); reload(); }} />}
    </>
  );
}

function StaffSheet({ onClose, onSaved }) {
  const [f, setF] = useState({ name: '', username: '', role: 'waiter', password: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save() {
    try {
      await api('/staff', { method: 'POST', body: f });
      onSaved();
    } catch (e) {
      setErr(e.message);
    }
  }
  return (
    <Sheet
      title="Add staff"
      onClose={onClose}
      footer={<button className="btn btn-primary" disabled={!f.name || !f.username || f.password.length < 6} onClick={save}>Create Account</button>}
    >
      {err && <Notice type="error">{err}</Notice>}
      <Field label="Full name"><input className="input" value={f.name} onChange={set('name')} /></Field>
      <Field label="Username"><input className="input" value={f.username} onChange={set('username')} autoCapitalize="none" /></Field>
      <Field label="Role">
        <select className="input" value={f.role} onChange={set('role')}>
          <option value="waiter">Waiter</option>
          <option value="kitchen">Kitchen</option>
        </select>
      </Field>
      <Field label="Temporary password (min 6)"><input className="input" type="password" value={f.password} onChange={set('password')} /></Field>
    </Sheet>
  );
}
