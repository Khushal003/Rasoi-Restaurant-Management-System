import { useRef, useState } from 'react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { fileToResizedDataUrl } from '../utils/image.js';
import Sheet from './Sheet.jsx';
import { Notice } from './ui.jsx';

// The only QR feature: the restaurant's own UPI QR image can be added (owner) and shown at billing.
// There is no scanning and no scan counting.
export default function QrSheet({ onClose, canEdit = false }) {
  const toast = useToast();
  const { data, reload } = useFetch('/restaurant');
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const r = data?.restaurant;

  async function save(upiQrImage) {
    setBusy(true);
    setErr('');
    try {
      await api('/restaurant', { method: 'PATCH', body: { upiQrImage } });
      toast(upiQrImage ? 'QR code saved' : 'QR code removed');
      reload();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await save(await fileToResizedDataUrl(file, { max: 700, quality: 0.92 }));
    } catch (ex) {
      setErr(ex.message);
    }
  }

  return (
    <Sheet title="UPI QR code" onClose={onClose}>
      {err && <Notice type="error">{err}</Notice>}
      {r?.upiQrImage ? <img className="qr" src={r.upiQrImage} alt="UPI QR code" /> : <Notice type="info">{canEdit ? 'No QR code yet. Add your UPI QR image so waiters can show it to guests.' : 'No QR code yet. Ask the owner to add one.'}</Notice>}
      {r?.upiId && <p className="center muted sm">UPI ID: {r.upiId}</p>}
      {canEdit && (
        <div className="row">
          <button className="btn btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>{r?.upiQrImage ? 'Replace image' : 'Add QR Code'}</button>
          {r?.upiQrImage && <button className="btn btn-danger" disabled={busy} onClick={() => save('')}>Remove</button>}
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick} />
        </div>
      )}
    </Sheet>
  );
}
