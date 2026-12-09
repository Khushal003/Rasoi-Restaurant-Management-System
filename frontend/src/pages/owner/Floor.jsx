import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { api, assetUrl } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import FloorPlan from '../../components/FloorPlan.jsx';
import Sheet, { ConfirmSheet } from '../../components/Sheet.jsx';
import ImagePicker from '../../components/ImagePicker.jsx';
import { Empty, Field, Loader, Notice, PageHead, StatusPill } from '../../components/ui.jsx';
import { TABLE_STATUS, durationLabel, minutesSince, tableLabel } from '../../utils/format.js';

export default function OwnerFloor() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const floorsQ = useFetch('/floors');
  const tablesQ = useFetch('/tables');
  const floors = floorsQ.data?.floors || [];
  const [pick, setPick] = useState(null);
  const floor = floors.find((f) => f._id === pick) || floors[0];
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState(null); // 'addTable' | 'manage' | 'newFloor' | { table } | { info }
  const [overrides, setOverrides] = useState({});
  const [err, setErr] = useState('');

  useEffect(() => {
    if (params.get('add') && floors.length) {
      setSheet('addTable');
      setParams({}, { replace: true });
    }
  }, [params, floors.length, setParams]);

  const tables = (tablesQ.data?.tables || []).map((t) => (overrides[t._id] ? { ...t, ...overrides[t._id] } : t));
  const onFloor = floor ? tables.filter((t) => t.floor === floor.name) : [];

  // Dragging saves the new position to the backend; the plan keeps the dragged spot until the save returns.
  async function moveTable(id, x, y) {
    setOverrides((o) => ({ ...o, [id]: { x, y } }));
    try {
      await api(`/tables/${id}`, { method: 'PATCH', body: { x, y } });
    } catch (e) {
      setErr(e.message);
    } finally {
      await tablesQ.reload();
      setOverrides((o) => {
        const n = { ...o };
        delete n[id];
        return n;
      });
    }
  }

  const tap = (t) => setSheet(editing ? { table: t } : { info: t });
  const refresh = () => { floorsQ.reload(); tablesQ.reload(); };

  if (floorsQ.loading && !floorsQ.data) return <Loader />;

  return (
    <>
      <PageHead title="Floor & Tables" right={floor && (
        <button className={`btn btn-sm ${editing ? 'btn-primary' : 'btn-soft'}`} onClick={() => setEditing(!editing)}><Pencil size={14} /> {editing ? 'Done' : 'Edit layout'}</button>
      )} />
      {(err || floorsQ.error) && <Notice type="error">{err || floorsQ.error}</Notice>}

      <div className="chips">
        {floors.map((f) => <button key={f._id} className={`chip ${floor?._id === f._id ? 'on' : ''}`} onClick={() => setPick(f._id)}>{f.name}</button>)}
        <button className="chip chip-add" onClick={() => setSheet('newFloor')} aria-label="Add floor"><Plus size={14} /></button>
      </div>

      {!floor && <Empty icon={Layers} title="Create your first floor" text="Add a floor, then place tables on it."><button className="btn btn-primary" onClick={() => setSheet('newFloor')}>Add floor</button></Empty>}

      {floor && (
        <>
          <div className="legend">
            {['available', 'occupied', 'cleaning'].map((k) => <span key={k}><i className={`dot d-${TABLE_STATUS[k].cls}`} />{TABLE_STATUS[k].label}</span>)}
            <button className="link" onClick={() => setSheet('manage')}>Manage floor</button>
          </div>
          {editing && <div className="banner">Drag tables to arrange them. Positions are saved automatically. Tap a table to edit it.</div>}
          {onFloor.length === 0 && <Notice type="info">No tables on this floor yet. Tap “Add table” below.</Notice>}
          <FloorPlan floor={floor} tables={onFloor} editable={editing} onTap={tap} onMove={moveTable} />
          <button className="btn btn-primary btn-block" onClick={() => setSheet('addTable')}><Plus size={17} /> Add table</button>
        </>
      )}

      {sheet === 'addTable' && <TableSheet floors={floors} floor={floor} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); refresh(); }} />}
      {sheet?.table && <TableSheet table={sheet.table} floors={floors} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); refresh(); }} />}
      {sheet?.info && <TableInfo table={sheet.info} onClose={() => setSheet(null)} />}
      {sheet === 'newFloor' && <NewFloorSheet onClose={() => setSheet(null)} onSaved={(f) => { setSheet(null); setPick(f._id); refresh(); toast('Floor added'); }} />}
      {sheet === 'manage' && floor && <ManageFloor floor={floor} onClose={() => setSheet(null)} onChanged={refresh} onDeleted={() => { setSheet(null); setPick(null); refresh(); }} />}
    </>
  );
}

// Read-only look at a table (owner does not seat or serve).
function TableInfo({ table, onClose }) {
  const s = table.currentSession;
  return (
    <Sheet title={tableLabel(table.name)} onClose={onClose}>
      <div className="kv"><span>Status</span><StatusPill map={TABLE_STATUS} status={table.status} /></div>
      <div className="kv"><span>Seats</span><b>{table.capacity}</b></div>
      <div className="kv"><span>Section</span><b>{table.floor} · {table.section}</b></div>
      {s && (
        <>
          <div className="kv"><span>Guests</span><b>{s.guests}{s.customerName ? ` · ${s.customerName}` : ''}</b></div>
          <div className="kv"><span>Waiter</span><b>{s.waiter?.name || '—'}</b></div>
          <div className="kv"><span>Seated for</span><b>{durationLabel(minutesSince(s.startedAt))}</b></div>
        </>
      )}
    </Sheet>
  );
}

function TableSheet({ table, floors, floor, onClose, onSaved }) {
  const isNew = !table;
  const [f, setF] = useState({
    name: table?.name || '',
    capacity: table?.capacity || 4,
    shape: table?.shape || 'square',
    floor: table?.floor || floor?.name || floors[0]?.name || '',
    section: table?.section || floor?.sections[0]?.name || floors[0]?.sections[0]?.name || '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const sections = floors.find((x) => x.name === f.floor)?.sections || [];

  async function save() {
    setBusy(true);
    setErr('');
    const body = { ...f, capacity: Number(f.capacity) };
    try {
      if (isNew) await api('/tables', { method: 'POST', body: { ...body, x: 50, y: 50 } });
      else await api(`/tables/${table._id}`, { method: 'PATCH', body });
      onSaved();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      await api(`/tables/${table._id}`, { method: 'DELETE' });
      onSaved();
    } catch (e) {
      setErr(e.message);
      setConfirmDel(false);
      setBusy(false);
    }
  }

  return (
    <>
      <Sheet
        title={isNew ? 'Add table' : `Edit ${table.name}`}
        onClose={onClose}
        footer={
          <>
            {!isNew && <button className="btn btn-danger" onClick={() => setConfirmDel(true)}><Trash2 size={15} /></button>}
            <button className="btn btn-primary grow" disabled={busy || !f.name.trim()} onClick={save}>{isNew ? 'Add table' : 'Save'}</button>
          </>
        }
      >
        {err && <Notice type="error">{err}</Notice>}
        <div className="grid2">
          <Field label="Table name"><input className="input" value={f.name} maxLength={20} placeholder="e.g. T01" onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Seats"><input className="input" type="number" min={1} max={30} value={f.capacity} onChange={(e) => set('capacity', e.target.value)} /></Field>
        </div>
        <span className="field-label">Shape</span>
        <div className="seg">
          {[['circle', 'Round'], ['square', 'Square'], ['rect', 'Long']].map(([v, l]) => <button key={v} className={f.shape === v ? 'on' : ''} onClick={() => set('shape', v)}>{l}</button>)}
        </div>
        <Field label="Floor">
          <select className="input" value={f.floor} onChange={(e) => { set('floor', e.target.value); set('section', floors.find((x) => x.name === e.target.value)?.sections[0]?.name || ''); }}>
            {floors.map((x) => <option key={x._id}>{x.name}</option>)}
          </select>
        </Field>
        <Field label="Section">
          <select className="input" value={f.section} onChange={(e) => set('section', e.target.value)}>
            {sections.map((x) => <option key={x._id}>{x.name}</option>)}
          </select>
        </Field>
      </Sheet>
      {confirmDel && <ConfirmSheet title={`Delete ${table.name}?`} text="This removes the table from the floor. Past orders are not affected." confirmLabel="Delete" tone="danger" busy={busy} onConfirm={remove} onClose={() => setConfirmDel(false)} />}
    </>
  );
}

function NewFloorSheet({ onClose, onSaved }) {
  const [f, setF] = useState({ name: '', sectionName: '', bgImage: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const { floor } = await api('/floors', { method: 'POST', body: f });
      onSaved(floor);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }
  return (
    <Sheet title="Add floor" onClose={onClose} footer={<button className="btn btn-primary btn-block" disabled={busy || !f.name.trim()} onClick={save}>Add floor</button>}>
      {err && <Notice type="error">{err}</Notice>}
      <Field label="Floor name"><input className="input" value={f.name} maxLength={40} placeholder="e.g. Ground Floor, Terrace" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="First section name" hint="You can add more sections later"><input className="input" value={f.sectionName} maxLength={40} placeholder="e.g. Main hall, Garden" onChange={(e) => setF({ ...f, sectionName: e.target.value })} /></Field>
      <ImagePicker label="Background image (optional)" value={f.bgImage} onChange={(v) => setF({ ...f, bgImage: v })} />
    </Sheet>
  );
}

function ManageFloor({ floor, onClose, onChanged, onDeleted }) {
  const toast = useToast();
  const [name, setName] = useState(floor.name);
  const [section, setSection] = useState(null); // section being edited, or {} for new
  const [confirmDel, setConfirmDel] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function rename() {
    setErr('');
    try {
      await api(`/floors/${floor._id}`, { method: 'PATCH', body: { name } });
      toast('Floor renamed');
      onChanged();
    } catch (e) {
      setErr(e.message);
    }
  }
  async function del() {
    setBusy(true);
    try {
      if (confirmDel.kind === 'floor') {
        await api(`/floors/${floor._id}`, { method: 'DELETE' });
        onDeleted();
        return;
      }
      await api(`/floors/${floor._id}/sections/${confirmDel.id}`, { method: 'DELETE' });
      toast('Section deleted');
      setConfirmDel(null);
      onChanged();
    } catch (e) {
      setErr(e.message);
      setConfirmDel(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Sheet title="Manage floor" onClose={onClose} tall>
        {err && <Notice type="error">{err}</Notice>}
        <Field label="Floor name">
          <div className="row">
            <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-soft" disabled={!name.trim() || name === floor.name} onClick={rename}>Save</button>
          </div>
        </Field>
        <div className="sect-head"><h3>Sections</h3><button className="link" onClick={() => setSection({})}>+ Add section</button></div>
        {floor.sections.map((s) => (
          <div className="list-row" key={s._id}>
            <span className="thumb">{s.bgImage ? <img src={assetUrl(s.bgImage)} alt="" /> : <Layers size={16} />}</span>
            <div className="grow"><b>{s.name}</b><p className="muted sm">{s.bgImage ? 'Custom background' : 'Default background'}</p></div>
            <button className="icon-btn" onClick={() => setSection(s)} aria-label="Edit section"><Pencil size={15} /></button>
            <button className="icon-btn" onClick={() => setConfirmDel({ kind: 'section', id: s._id, label: s.name })} aria-label="Delete section"><Trash2 size={15} /></button>
          </div>
        ))}
        <button className="btn btn-danger btn-block" onClick={() => setConfirmDel({ kind: 'floor', label: floor.name })}>Delete this floor</button>
      </Sheet>
      {section && <SectionSheet floor={floor} section={section} onClose={() => setSection(null)} onSaved={() => { setSection(null); onChanged(); }} />}
      {confirmDel && <ConfirmSheet title={`Delete ${confirmDel.label}?`} text={confirmDel.kind === 'floor' ? 'Only floors without tables can be deleted.' : 'Only sections without tables can be deleted.'} confirmLabel="Delete" tone="danger" busy={busy} onConfirm={del} onClose={() => setConfirmDel(null)} />}
    </>
  );
}

function SectionSheet({ floor, section, onClose, onSaved }) {
  const isNew = !section._id;
  const [name, setName] = useState(section.name || '');
  const [bg, setBg] = useState(section.bgImage || '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      if (isNew) await api(`/floors/${floor._id}/sections`, { method: 'POST', body: { name, bgImage: bg } });
      else await api(`/floors/${floor._id}/sections/${section._id}`, { method: 'PATCH', body: { name, bgImage: bg } });
      onSaved();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }
  return (
    <Sheet title={isNew ? 'Add section' : 'Edit section'} onClose={onClose} footer={<button className="btn btn-primary btn-block" disabled={busy || !name.trim()} onClick={save}>Save</button>}>
      {err && <Notice type="error">{err}</Notice>}
      <Field label="Section name"><input className="input" value={name} maxLength={40} placeholder="e.g. Garden, Rooftop" onChange={(e) => setName(e.target.value)} /></Field>
      <ImagePicker label="Background image (optional)" value={bg} onChange={setBg} />
    </Sheet>
  );
}
