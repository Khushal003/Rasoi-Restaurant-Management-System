import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { homeFor } from '../../utils/format.js';
import AuthLayout from '../../components/AuthLayout.jsx';
import { Field, Notice } from '../../components/ui.jsx';

export default function Login() {
  const { user, ready, login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (ready && user) return <Navigate to={user.mustChangePassword ? '/change-password' : homeFor(user.role)} replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const { token, user: u } = await api('/auth/login', { method: 'POST', body: form, scope: 'none' });
      login(token, u);
      nav(u.mustChangePassword ? '/change-password' : homeFor(u.role), { replace: true });
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={submit}>
        <p className="eyebrow">Welcome back</p>
        <h2>Sign in</h2>
        <p className="muted auth-lead">Sign in to run your restaurant, floor and kitchen.</p>
        {err && <Notice type="error">{err}</Notice>}
        <Field label="Login ID">
          <input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoCapitalize="none" autoComplete="username" required />
        </Field>
        <Field label="Password">
          <div className="input-wrap">
            <input className="input" type={show ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" required />
            <button type="button" className="input-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          </div>
        </Field>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </AuthLayout>
  );
}
