import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Shield, Mail, Lock, LogIn } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

// Platform admin sign-in. It is reached by its own address and is not linked from the public landing page.
export default function AdminLogin() {
  const navigate = useNavigate();
  const { platform, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (platform) return <Navigate to="/platform-admin" replace />;

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setError('');
    setBusy(true);
    try {
      const data = await api.platformLogin(email.trim(), password);
      signIn('platform', { token: data.token, user: data.admin });
      navigate('/platform-admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth auth--admin" data-module="admin">
      <div className="auth__card">
        <span className="empty__icon empty__icon--lg">
          <Shield size={26} />
        </span>
        <p className="eyebrow">Platform administration</p>
        <h1>Admin sign in</h1>
        <form onSubmit={submit} className="form" noValidate>
          <label className="field">
            <span>Email</span>
            <div className="input-wrap">
              <Mail size={18} />
              <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </label>
          <label className="field">
            <span>Password</span>
            <div className="input-wrap">
              <Lock size={18} />
              <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn--admin btn--block btn--lg" type="submit" disabled={busy}>
            <LogIn size={18} /> {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
