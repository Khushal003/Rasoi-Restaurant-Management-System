import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { BarChart3, Bell, LayoutDashboard, LogOut, Settings as Cog, Store } from 'lucide-react';
import { api, getMasterToken, setMasterToken } from '../../services/api.js';
import Logo from '../../components/Logo.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import AuthLayout from '../../components/AuthLayout.jsx';
import ResponsiveNav from '../../components/ResponsiveNav.jsx';
import { Field, Notice } from '../../components/ui.jsx';
import MasterDashboard from './Dashboard.jsx';
import { RestroList, RestroDetail } from './Restro.jsx';
import { MasterUsers, MasterReports, MasterNotifications, MasterSettings } from './Sections.jsx';

// Master Admin lives at /master only. It has its own login, its own token and its own bottom navigation,
// and is never linked from the restaurant app.
export default function MasterApp() {
  const [token, setToken] = useState(getMasterToken());

  useEffect(() => {
    const out = () => setToken(null);
    window.addEventListener('rasoi:master-logout', out);
    return () => window.removeEventListener('rasoi:master-logout', out);
  }, []);

  const signIn = (t) => { setMasterToken(t); setToken(t); };
  const signOut = () => { setMasterToken(null); setToken(null); };

  if (!token) return <MasterLogin onToken={signIn} />;
  return <MasterShell onSignOut={signOut} onToken={signIn} />;
}

function MasterLogin({ onToken }) {
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const { token } = await api('/master/login', { method: 'POST', body: f, scope: 'none' });
      onToken(token);
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
    }
  }
  return (
    <div className="app app-plain">
      <AuthLayout title="Master Admin">
        <form className="auth-card" onSubmit={submit}>
          <p className="eyebrow">Platform access</p>
          <h2>Platform sign in</h2>
          {err && <Notice type="error">{err}</Notice>}
          <Field label="Username"><input className="input" value={f.username} autoCapitalize="none" autoComplete="username" onChange={(e) => setF({ ...f, username: e.target.value })} required /></Field>
          <Field label="Password"><input className="input" type="password" value={f.password} autoComplete="current-password" onChange={(e) => setF({ ...f, password: e.target.value })} required /></Field>
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </AuthLayout>
    </div>
  );
}

function MasterShell({ onSignOut, onToken }) {
  const nav = useNavigate();
  const items = [
    { to: '/master', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/master/restro', label: 'Restro', icon: Store },
    { to: '/master/reports', label: 'Reports', icon: BarChart3 },
    { to: '/master/settings', label: 'Settings', icon: Cog },
  ];
  return (
    <div className="app shell">
      <ResponsiveNav
        items={items}
        label="Master"
        brand={<><Logo /><span className="tag">Master</span></>}
        footer={<><ThemeToggle variant="menu" /><button className="pop-item danger" onClick={onSignOut}><LogOut size={16} /> Sign out</button></>}
      />
      <header className="hdr">
        <span className="hdr-brand"><Logo /></span>
        <span className="tag hdr-tag">Master</span>
        <div className="hdr-ctx"><b>Platform administration</b><span>All restaurants</span></div>
        <div className="grow" />
        <ThemeToggle />
        <button className="icon-btn" onClick={() => nav('/master/notifications')} aria-label="Notifications"><Bell size={18} /></button>
      </header>
      <main className="main">
        <Routes>
          <Route index element={<MasterDashboard />} />
          <Route path="restro" element={<RestroList />} />
          <Route path="restro/:id" element={<RestroDetail />} />
          <Route path="users" element={<MasterUsers />} />
          <Route path="reports" element={<MasterReports />} />
          <Route path="notifications" element={<MasterNotifications />} />
          <Route path="settings" element={<MasterSettings onSignOut={onSignOut} onToken={onToken} />} />
          <Route path="*" element={<Navigate to="/master" replace />} />
        </Routes>
      </main>
    </div>
  );
}
