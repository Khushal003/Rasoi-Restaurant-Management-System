import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field, Notice, PageHead, Avatar } from '../components/ui.jsx';
import { roleLabel } from '../utils/format.js';

// Personal settings for waiter and kitchen staff: name, phone and password. Role and login ID are not editable.
export default function ProfileSettings({ back, embedded = false }) {
  const { user, setUser, login, logout } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [p, setP] = useState({ name: user.name, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [err, setErr] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function saveProfile() {
    setBusy(true);
    setErr('');
    try {
      const { user: u } = await api('/auth/profile', { method: 'PATCH', body: p });
      setUser(u);
      toast('Settings saved');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function savePassword() {
    setBusy(true);
    setPwErr('');
    try {
      const { token, user: u } = await api('/auth/change-password', { method: 'POST', body: pw });
      login(token, u);
      setPw({ currentPassword: '', newPassword: '' });
      toast('Password changed');
    } catch (e) {
      setPwErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  const dirty = p.name !== user.name || p.phone !== (user.phone || '');
  return (
    <>
      {!embedded && <PageHead title="Settings" back={back} />}
      <section className="card">
        <div className="profile-top">
          <Avatar name={user.name} size={46} />
          <div><b>{user.name}</b><p className="muted sm">{roleLabel(user.role)} · {user.restaurant.name}</p></div>
        </div>
        {err && <Notice type="error">{err}</Notice>}
        <Field label="Full name"><input className="input" value={p.name} maxLength={80} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
        <Field label="Phone"><input className="input" inputMode="tel" value={p.phone} maxLength={20} onChange={(e) => setP({ ...p, phone: e.target.value })} /></Field>
        <Field label="Login ID" hint="Only your owner can change this"><input className="input" value={user.username} disabled /></Field>
        <button className="btn btn-primary btn-block" disabled={busy || !dirty || !p.name.trim()} onClick={saveProfile}>Save changes</button>
      </section>

      <section className="card">
        <h3>Change password</h3>
        {pwErr && <Notice type="error">{pwErr}</Notice>}
        <Field label="Current password"><input className="input" type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} autoComplete="current-password" /></Field>
        <Field label="New password" hint="At least 8 characters, with a letter and a number"><input className="input" type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} autoComplete="new-password" /></Field>
        <button className="btn btn-outline btn-block" disabled={busy || !pw.currentPassword || pw.newPassword.length < 8} onClick={savePassword}>Update password</button>
      </section>

      {!embedded && <button className="btn btn-danger btn-block" onClick={() => { logout(); nav('/login', { replace: true }); }}><LogOut size={16} /> Logout</button>}
    </>
  );
}
