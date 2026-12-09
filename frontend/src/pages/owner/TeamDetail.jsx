import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { KeyRound, Trash2, UserCheck, UserX } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import Sheet, { ConfirmSheet } from '../../components/Sheet.jsx';
import CredentialsSheet from '../../components/CredentialsSheet.jsx';
import { Avatar, Loader, Notice, PageHead } from '../../components/ui.jsx';
import { dateOnly, dateTime, roleLabel } from '../../utils/format.js';

export default function TeamDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { data, error, loading, reload } = useFetch(`/staff/${id}`);
  const [sheet, setSheet] = useState(null); // 'deactivate' | 'reset' | 'delete'
  const [creds, setCreds] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const u = data?.user;

  async function run(fn) {
    setBusy(true);
    setErr('');
    try {
      await fn();
    } catch (e) {
      setErr(e.message);
      setSheet(null);
    } finally {
      setBusy(false);
    }
  }
  const setActive = (isActive) => run(async () => {
    await api(`/staff/${id}`, { method: 'PATCH', body: { isActive } });
    setSheet(null);
    toast(isActive ? 'Employee activated' : 'Employee deactivated');
    reload();
  });
  const reset = () => run(async () => {
    const r = await api(`/staff/${id}/reset-login`, { method: 'POST' });
    setCreds(r.credentials);
    setSheet(null);
    reload();
  });
  const remove = () => run(async () => {
    await api(`/staff/${id}`, { method: 'DELETE' });
    toast('Employee deleted');
    nav('/owner/team', { replace: true });
  });

  return (
    <>
      <PageHead title="Employee" back="/owner/team" />
      {loading && !data && <Loader />}
      {error && <Notice type="error">{error}</Notice>}
      {err && <Notice type="error">{err}</Notice>}
      {u && (
        <>
          <section className="card emp">
            <Avatar name={u.name} size={56} />
            <h2>{u.name}</h2>
            <p className="muted">{roleLabel(u.role)}</p>
            <span className={`pill pill-${u.isActive ? 'green' : 'grey'}`}><i />{u.isActive ? 'Active' : 'Deactivated'}</span>
          </section>
          <section className="card">
            <div className="kv"><span>Role</span><b>{roleLabel(u.role)}</b></div>
            <div className="kv"><span>Login ID</span><b>{u.username}</b></div>
            <div className="kv"><span>Phone</span><b>{u.phone || '—'}</b></div>
            <div className="kv"><span>Added on</span><b>{dateOnly(u.createdAt)}</b></div>
            <div className="kv"><span>Last sign-in</span><b>{u.lastLoginAt ? dateTime(u.lastLoginAt) : 'Never'}</b></div>
            {u.mustChangePassword && <div className="kv"><span>Password</span><span className="pill pill-amber"><i />Change pending</span></div>}
          </section>

          <h3 className="sect-title">Manage</h3>
          <section className="card manage">
            {u.isActive ? (
              <button className="manage-row" onClick={() => setSheet('deactivate')}><UserX size={17} /><span className="grow left"><b>Deactivate</b><small>Blocks sign-in. History is kept.</small></span></button>
            ) : (
              <button className="manage-row" onClick={() => setActive(true)}><UserCheck size={17} /><span className="grow left"><b>Activate</b><small>Allow this employee to sign in again.</small></span></button>
            )}
            <button className="manage-row" onClick={() => setSheet('reset')}><KeyRound size={17} /><span className="grow left"><b>Reset Login</b><small>Issue a new one-time password.</small></span></button>
            <button className="manage-row danger" onClick={() => setSheet('delete')}><Trash2 size={17} /><span className="grow left"><b>Delete Employee</b><small>Removes them from the team. Past orders stay.</small></span></button>
          </section>
        </>
      )}

      {sheet === 'deactivate' && <ConfirmSheet title="Deactivate employee?" text={`${u.name} will be signed out and cannot sign in until you activate them again.`} confirmLabel="Confirm Deactivate" tone="danger" busy={busy} onConfirm={() => setActive(false)} onClose={() => setSheet(null)} />}
      {sheet === 'delete' && <ConfirmSheet title="Delete employee?" text={`${u.name} will be removed from your team and can no longer sign in. Their past orders and activity are kept.`} confirmLabel="Delete" tone="danger" busy={busy} onConfirm={remove} onClose={() => setSheet(null)} />}
      {sheet === 'reset' && (
        <Sheet title="Reset login" onClose={() => setSheet(null)} footer={
          <>
            <button className="btn btn-outline" onClick={() => setSheet(null)}>Cancel</button>
            <button className="btn btn-primary grow" disabled={busy} onClick={reset}>{busy ? 'Resetting…' : 'Generate new password'}</button>
          </>
        }>
          <p className="muted">This creates a new one-time password for <b>{u.name}</b>. Their current password stops working immediately and they must choose a new one at next sign-in.</p>
          <div className="kv"><span>Login ID</span><b>{u.username}</b></div>
        </Sheet>
      )}
      {creds && <CredentialsSheet title="Login reset" name={u?.name} credentials={creds} onClose={() => setCreds(null)} />}
    </>
  );
}
