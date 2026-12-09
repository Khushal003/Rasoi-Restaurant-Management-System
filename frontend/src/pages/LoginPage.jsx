import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../utils/roles.js';
import Logo from '../components/Logo.jsx';
import { Notice } from '../components/ui.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ restaurantCode: '', username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: form, auth: false });
      login(token, user);
      nav(homeFor(user.role), { replace: true });
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <Logo size="lg" />
        <p className="tagline">Restaurant Process<br />Management System</p>
        <p className="script">Better Food<br />Better Operations</p>
      </div>
      <form className="card auth-card" onSubmit={submit}>
        {err && <Notice type="error">{err}</Notice>}
        <label className="field">
          <span>Restaurant code</span>
          <input className="input" value={form.restaurantCode} onChange={set('restaurantCode')} autoCapitalize="characters" required />
        </label>
        <label className="field">
          <span>Username</span>
          <input className="input" value={form.username} onChange={set('username')} autoCapitalize="none" required />
        </label>
        <label className="field">
          <span>Password</span>
          <input className="input" type="password" value={form.password} onChange={set('password')} required />
        </label>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</button>
        {import.meta.env.DEV && (
          <p className="hint muted small">Demo: SPICEHUB · owner / Owner@123 · waiter amit / Waiter@123 · kitchen rohit / Kitchen@123</p>
        )}
      </form>
    </div>
  );
}
