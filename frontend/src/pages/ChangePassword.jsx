import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../components/RequireAuth.jsx';

export default function ChangePassword() {
  const { restaurant, updateUser } = useAuth();
  const navigate = useNavigate();
  const forced = restaurant.user.mustChangePassword;

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (next.length < 8) return setError('Use at least 8 characters.');
    if (next !== confirm) return setError('The new passwords do not match.');
    setError('');
    setBusy(true);
    try {
      const data = await api.changePassword(current, next);
      updateUser(data.user);
      navigate(homeFor(data.user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth auth--owner" data-module="owner">
      <div className="auth__card">
        <span className="empty__icon empty__icon--lg">
          <KeyRound size={26} />
        </span>
        <h1>{forced ? 'Set your password' : 'Change password'}</h1>
        <p className="muted">
          {forced
            ? 'Your account was created with a temporary password. Choose your own to continue.'
            : 'Choose a new password for your account.'}
        </p>

        <form onSubmit={submit} className="form" noValidate>
          <label className="field">
            <span>{forced ? 'Temporary password' : 'Current password'}</span>
            <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </label>
          <label className="field">
            <span>New password</span>
            <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </label>
          <label className="field">
            <span>Confirm new password</span>
            <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save password'}
          </button>
        </form>
      </div>
    </div>
  );
}
