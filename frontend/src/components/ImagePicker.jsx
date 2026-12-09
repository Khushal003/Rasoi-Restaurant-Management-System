import { useRef, useState } from 'react';
import { Link2, Upload, X } from 'lucide-react';
import { api, assetUrl } from '../services/api.js';
import { fileToResizedDataUrl } from '../utils/image.js';
import { Notice } from './ui.jsx';

// Image link or local upload. Uploads are resized in the browser and saved to the backend; `value` is
// always a saved reference ("/api/assets/<id>" or an https link), never a temporary preview.
export default function ImagePicker({ value, onChange, label = 'Image' }) {
  const [mode, setMode] = useState('upload');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [link, setLink] = useState(value && !value.startsWith('/api/') ? value : '');
  const fileRef = useRef(null);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setErr('');
    try {
      const dataUrl = await fileToResizedDataUrl(file);
      const { url } = await api('/assets', { method: 'POST', body: { dataUrl } });
      onChange(url);
      setLink('');
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="imgpick">
      <span className="field-label">{label}</span>
      <div className="imgpick-row">
        <div className="imgpick-prev">
          {value ? <img src={assetUrl(value)} alt="" onError={() => setErr('This image could not be loaded')} /> : <span>No image</span>}
          {value && <button className="imgpick-x" onClick={() => { onChange(''); setLink(''); }} aria-label="Remove image"><X size={12} /></button>}
        </div>
        <div className="grow">
          <div className="seg">
            <button className={mode === 'upload' ? 'on' : ''} onClick={() => setMode('upload')}><Upload size={13} /> Upload</button>
            <button className={mode === 'link' ? 'on' : ''} onClick={() => setMode('link')}><Link2 size={13} /> Link</button>
          </div>
          {mode === 'upload' ? (
            <>
              <button className="btn btn-outline btn-sm btn-block" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Uploading…' : 'Choose photo'}</button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick} />
            </>
          ) : (
            <input
              className="input"
              placeholder="https://…"
              value={link}
              onChange={(e) => { setLink(e.target.value); setErr(''); onChange(e.target.value.trim()); }}
            />
          )}
        </div>
      </div>
      {err && <Notice type="error">{err}</Notice>}
    </div>
  );
}
