import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import TopBar from '../components/TopBar.jsx';
import { Loader, Notice, Field } from '../components/ui.jsx';

const splitList = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

export default function SettingsPage() {
  const { logout } = useAuth();
  const nav = useNavigate();
  const { data, reload } = useFetch('/restaurant');
  const r = data?.restaurant;
  const [f, setF] = useState(null);
  const [qrChanged, setQrChanged] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  // Populate the form once. Later refetches must not overwrite what the owner is typing.
  useEffect(() => {
    if (r && !f) {
      setF({
        name: r.name, address: r.address || '', phone: r.phone || '',
        taxEnabled: r.taxEnabled, cgstRate: r.cgstRate, sgstRate: r.sgstRate,
        upiId: r.upiId || '', upiQrImage: r.upiQrImage || '',
        floors: r.floors.join(', '), sections: r.sections.join(', '),
      });
    }
  }, [r, f]);

  if (!f) return (<><TopBar back title="Settings" />{data ? null : <Loader />}</>);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  function pickQr(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) return setErr('QR image must be under 1 MB');
    const reader = new FileReader();
    reader.onload = () => { set('upiQrImage', reader.result); setQrChanged(true); };
    reader.readAsDataURL(file);
  }

  async function save() {
    setBusy(true);
    setErr('');
    setMsg('');
    const body = {
      name: f.name, address: f.address, phone: f.phone, taxEnabled: f.taxEnabled,
      cgstRate: Number(f.cgstRate), sgstRate: Number(f.sgstRate), upiId: f.upiId,
      floors: splitList(f.floors), sections: splitList(f.sections),
    };
    if (qrChanged) body.upiQrImage = f.upiQrImage;
    try {
      await api('/restaurant', { method: 'PATCH', body });
      setMsg('Settings saved');
      setQrChanged(false);
      reload();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar back title="Settings" />
      <main className="page">
        {msg && <Notice type="success">{msg}</Notice>}
        {err && <Notice type="error">{err}</Notice>}

        <section className="card">
          <h3>Restaurant</h3>
          <Field label="Name"><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Address"><input className="input" value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
          <Field label="Phone"><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        </section>

        <section className="card">
          <h3>Tax &amp; payments</h3>
          <label className="check-row">
            <span>Apply CGST / SGST</span>
            <input type="checkbox" className="switch" checked={f.taxEnabled} onChange={(e) => set('taxEnabled', e.target.checked)} />
          </label>
          <div className="row">
            <Field label="CGST %"><input className="input" type="number" step="0.1" value={f.cgstRate} onChange={(e) => set('cgstRate', e.target.value)} /></Field>
            <Field label="SGST %"><input className="input" type="number" step="0.1" value={f.sgstRate} onChange={(e) => set('sgstRate', e.target.value)} /></Field>
          </div>
          <Field label="UPI ID"><input className="input" value={f.upiId} onChange={(e) => set('upiId', e.target.value)} /></Field>
          <span className="field-label">UPI QR code</span>
          {f.upiQrImage ? <img className="qr-preview" src={f.upiQrImage} alt="UPI QR" /> : <p className="muted small">No QR code added yet.</p>}
          <div className="row">
            <label className="btn btn-outline file-btn">
              Add QR Code
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={pickQr} hidden />
            </label>
            {f.upiQrImage && (
              <button className="btn btn-danger" onClick={() => { set('upiQrImage', ''); setQrChanged(true); }}>Remove</button>
            )}
          </div>
        </section>

        <section className="card">
          <h3>Floors &amp; sections</h3>
          <Field label="Floors (comma separated)"><input className="input" value={f.floors} onChange={(e) => set('floors', e.target.value)} /></Field>
          <Field label="Sections (comma separated)"><input className="input" value={f.sections} onChange={(e) => set('sections', e.target.value)} /></Field>
        </section>

        <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save Settings'}</button>
        <button className="btn btn-danger" onClick={() => { logout(); nav('/login', { replace: true }); }}>
          <LogOut size={16} /> Log out
        </button>
      </main>
    </>
  );
}
