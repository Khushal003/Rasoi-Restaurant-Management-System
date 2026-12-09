import { useEffect, useState } from 'react';
import { QrCode } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import QrSheet from '../../components/QrSheet.jsx';
import ProfileSettings from '../ProfileSettings.jsx';
import { Field, Loader, Notice, PageHead } from '../../components/ui.jsx';

export default function OwnerSettings() {
  const toast = useToast();
  const { data, reload } = useFetch('/restaurant');
  const r = data?.restaurant;
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState(false);

  // Fill the form once so live refreshes never overwrite what the owner is typing.
  useEffect(() => {
    if (r && !f) setF({ name: r.name, address: r.address || '', phone: r.phone || '', email: r.email || '', taxEnabled: r.taxEnabled, cgstRate: r.cgstRate, sgstRate: r.sgstRate, upiId: r.upiId || '' });
  }, [r, f]);

  if (!f) return <><PageHead title="Settings" back="/owner/more" /><Loader /></>;
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    setBusy(true);
    setErr('');
    try {
      await api('/restaurant', { method: 'PATCH', body: { ...f, cgstRate: Number(f.cgstRate), sgstRate: Number(f.sgstRate) } });
      toast('Settings saved');
      reload();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead title="Restaurant settings" back="/owner/more" />
      {err && <Notice type="error">{err}</Notice>}
      <section className="card">
        <h3>Restaurant</h3>
        <Field label="Name"><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Address"><input className="input" value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <div className="grid2">
          <Field label="Phone"><input className="input" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="Email"><input className="input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
        </div>
      </section>
      <section className="card">
        <h3>Tax & payments</h3>
        <label className="check-row"><span>Apply CGST / SGST</span><input type="checkbox" className="switch" checked={f.taxEnabled} onChange={(e) => set('taxEnabled', e.target.checked)} /></label>
        <div className="grid2">
          <Field label="CGST %"><input className="input" type="number" step="0.1" value={f.cgstRate} onChange={(e) => set('cgstRate', e.target.value)} /></Field>
          <Field label="SGST %"><input className="input" type="number" step="0.1" value={f.sgstRate} onChange={(e) => set('sgstRate', e.target.value)} /></Field>
        </div>
        <Field label="UPI ID"><input className="input" value={f.upiId} onChange={(e) => set('upiId', e.target.value)} /></Field>
        <button className="btn btn-outline btn-block" onClick={() => setQr(true)}><QrCode size={15} /> {r.upiQrImage ? 'Change QR code' : 'Add QR Code'}</button>
      </section>
      <button className="btn btn-primary btn-block" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save settings'}</button>
      <h3 className="sect-title">Your account</h3>
      <ProfileSettings embedded />
      {qr && <QrSheet onClose={() => { setQr(false); reload(); }} canEdit />}
    </>
  );
}
