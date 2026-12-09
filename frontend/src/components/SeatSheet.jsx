import { useState } from 'react';
import { api } from '../services/api.js';
import Sheet from './Sheet.jsx';
import { Field, Notice, Stepper } from './ui.jsx';
import { OCCASIONS, tableLabel } from '../utils/format.js';

// Bottom popup for seating guests. Guests default to the table's capacity and can be adjusted.
export default function SeatSheet({ table, onClose, onSeated }) {
  const [guests, setGuests] = useState(table.capacity);
  const [occasion, setOccasion] = useState('Casual dining');
  const [custom, setCustom] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const other = occasion === '__other';
  const finalOccasion = other ? custom.trim() : occasion;

  async function seat() {
    setBusy(true);
    setErr('');
    try {
      await api(`/tables/${table._id}/seat`, { method: 'POST', body: { guests, occasion: finalOccasion, customerName: name } });
      onSeated(table._id);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={`Seat guests · ${tableLabel(table.name)}`}
      onClose={onClose}
      footer={<button className="btn btn-primary btn-block" disabled={busy || (other && !custom.trim())} onClick={seat}>{busy ? 'Seating…' : 'Seat customers'}</button>}
    >
      {err && <Notice type="error">{err}</Notice>}
      <div className="kv"><span>Table</span><b>{tableLabel(table.name)} · seats {table.capacity}</b></div>
      <div className="kv"><span>Number of guests</span><Stepper value={guests} onChange={setGuests} min={1} max={table.capacity} /></div>
      <span className="field-label">Occasion</span>
      <div className="chips wrap">
        {OCCASIONS.map((o) => <button key={o} className={`chip ${occasion === o ? 'on' : ''}`} onClick={() => setOccasion(o)}>{o}</button>)}
        <button className={`chip ${other ? 'on' : ''}`} onClick={() => setOccasion('__other')}>Other…</button>
      </div>
      {other && <input className="input" autoFocus maxLength={80} placeholder="Type the occasion" value={custom} onChange={(e) => setCustom(e.target.value)} />}
      <Field label="Guest name (optional)"><input className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
    </Sheet>
  );
}
