import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { homeFor } from '../../utils/format.js';
import AuthLayout from '../../components/AuthLayout.jsx';
import { Field, Notice } from '../../components/ui.jsx';

// Shown instead of the app whenever an account was just created or its login was reset.
export default function ChangePassword() {
  const { user, ready, login, logout } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to={homeFor(user.role)} replace />;

  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (f.newPassword !== f.confirm) return setErr('The new passwords do not match');
    setBusy(true);
    try {
      const { token, user: u } = await api('/auth/change-password', {
        method: 'POST',
        body: { currentPassword: f.currentPassword, newPassword: f.newPassword },
      });
      login(token, u);
      nav(homeFor(u.role), { replace: true });
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
    }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={submit}>
        <p className="eyebrow">One last step</p>
        <h2>Set a new password</h2>
        <p className="muted">Hi {user.name.split(' ')[0]}, for your security please replace the one-time password before you continue.</p>
        {err && <Notice type="error">{err}</Notice>}
        <Field label="One-time password"><input className="input" type="password" value={f.currentPassword} onChange={set('currentPassword')} autoComplete="current-password" required /></Field>
        <Field label="New password" hint="At least 8 characters, with a letter and a number"><input className="input" type="password" value={f.newPassword} onChange={set('newPassword')} autoComplete="new-password" required minLength={8} /></Field>
        <Field label="Confirm new password"><input className="input" type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" required /></Field>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button>
        <button type="button" className="btn btn-outline btn-block" onClick={() => { logout(); nav('/login', { replace: true }); }}>Sign out</button>
      </form>
    </AuthLayout>
  );
}
