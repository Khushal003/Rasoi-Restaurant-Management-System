import { useState } from 'react';
import { Navigate, useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, LogIn, Mail, Lock } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const ROLE_CONFIG = {
  owner: { title: 'Owner', accepts: ['owner', 'manager'], home: '/owner', tone: 'owner' },
  waiter: { title: 'Waiter', accepts: ['waiter', 'cashier'], home: '/waiter', tone: 'waiter' },
  kitchen: { title: 'Kitchen Staff', accepts: ['kitchen'], home: '/kitchen', tone: 'kitchen' },
};

export default function RoleLogin() {
  const { role } = useParams();
  const cfg = ROLE_CONFIG[role];
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!cfg) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const data = await api.login(email.trim(), password);
      if (!cfg.accepts.includes(data.user.role)) {
        setError(`This account is not a ${cfg.title} account. Go back and choose the right role.`);
        return;
      }
      signIn('restaurant', { token: data.token, user: data.user });
      navigate(data.user.mustChangePassword ? '/change-password' : cfg.home, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`auth auth--${cfg.tone}`} data-module={cfg.tone}>
      <header className="auth__top">
        <Link to="/" className="icon-btn" aria-label="Back to role selection">
          <ArrowLeft size={20} />
        </Link>
      </header>

      <div className="auth__card">
        <p className="eyebrow">{cfg.title}</p>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to continue to your {cfg.title.toLowerCase()} workspace.</p>

        <form onSubmit={submit} className="form" noValidate>
          <label className="field">
            <span>Email</span>
            <div className="input-wrap">
              <Mail size={18} />
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@restaurant.com"
              />
            </div>
          </label>

          <label className="field">
            <span>Password</span>
            <div className="input-wrap">
              <Lock size={18} />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
              />
              <button
                type="button"
                className="input-wrap__action"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          {error && <p className="form-error" role="alert">{error}</p>}

          <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={busy}>
            <LogIn size={18} /> {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
