import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, CheckCircle2, UserCheck } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import TopBar from '../components/TopBar.jsx';
import FloorView from '../components/FloorView.jsx';
import Sheet from '../components/Sheet.jsx';
import { Loader, Notice, Empty, Tabs, Field } from '../components/ui.jsx';
import { TABLE_STATUS } from '../utils/format.js';

const FILTERS = ['all', 'available', 'occupied', 'cleaning', 'away'];

export default function FloorPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const isOwner = user.role === 'owner';
  const tablesQ = useFetch('/tables');
  const restQ = useFetch('/restaurant');
  const floors = restQ.data?.restaurant?.floors || [];
  const sections = restQ.data?.restaurant?.sections || [];

  const [floorPick, setFloorPick] = useState(null);
  const floor = floorPick && floors.includes(floorPick) ? floorPick : floors[0];
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editTable, setEditTable] = useState(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [overrides, setOverrides] = useState({});
  const [err, setErr] = useState('');

  const tables = (tablesQ.data?.tables || []).map((t) => (overrides[t._id] ? { ...t, ...overrides[t._id] } : t));
  const onFloor = tables.filter((t) => t.floor === floor);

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

  function tap(t) {
    if (editing) setEditTable(t);
    else nav(`/table/${t._id}`);
  }

  if (tablesQ.loading && !tablesQ.data) return (<><TopBar /><Loader /></>);

  const count = (st) => onFloor.filter((t) => t.status === st).length;
  const dim = filter === 'all' ? null : new Set(onFloor.filter((t) => t.status !== filter).map((t) => t._id));
  const waiterFilters = FILTERS.filter((s) => s !== 'away' || count('away') > 0);

  return (
    <>
      <TopBar
        brand={!isOwner}
        back={isOwner}
        title={isOwner ? 'Floor Layout' : undefined}
      />
      <main className="page">
        {err && <Notice type="error">{err}</Notice>}
        {tablesQ.error && <Notice type="error">{tablesQ.error}</Notice>}

        {isOwner ? (
          <div className="floor-tools">
            {floors.map((f) => (
              <button key={f} className={`tab ${f === floor ? 'active' : ''}`} onClick={() => setFloorPick(f)}>{f}</button>
            ))}
            <button className={`chip-btn ${editing ? 'on' : ''}`} onClick={() => { setEditing((e) => !e); setFilter('all'); }}>
              <Pencil size={14} /> {editing ? 'Done' : 'Edit Layout'}
            </button>
          </div>
        ) : (
          <>
            {floors.length > 1 && (
              <Tabs value={floor} onChange={setFloorPick} items={floors.map((f) => ({ value: f, label: f }))} />
            )}
            <div className="chips">
              {waiterFilters.map((s) => (
                <button key={s} className={`chip ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>
                  {s === 'all' ? 'All Tables' : TABLE_STATUS[s].label}
                </button>
              ))}
            </div>
          </>
        )}

        {isOwner && (
          <div className="floor-legend">
            {['available', 'occupied', 'cleaning'].map((k) => (
              <span key={k}><i className={`dot dot-${TABLE_STATUS[k].cls}`} />{TABLE_STATUS[k].label}</span>
            ))}
          </div>
        )}
        {editing && <div className="edit-banner">Drag tables to arrange the floor. Tap a table to edit it.</div>}

        {onFloor.length === 0 ? (
          <Empty title="No tables on this floor" text={isOwner ? 'Tap Add Table to create one.' : ''} />
        ) : (
          <FloorView
            tables={onFloor}
            sections={sections}
            editable={editing}
            onTap={tap}
            onMove={moveTable}
            variant={isOwner ? 'owner' : 'waiter'}
            dim={dim}
          />
        )}

        {!isOwner && (
          <div className="floor-legend">
            {['available', 'occupied', 'cleaning'].map((k) => (
              <span key={k}><i className={`dot dot-${TABLE_STATUS[k].cls}`} />{TABLE_STATUS[k].label}</span>
            ))}
          </div>
        )}

        {isOwner && (
          <button className="btn btn-primary add-table-btn" onClick={() => setAddOpen(true)}>
            <Plus size={18} /> Add Table
          </button>
        )}

        {!isOwner && (
          <div className="floor-actions">
            <button className="btn btn-outline" onClick={() => nav('/orders')}><CheckCircle2 size={17} /> View Orders</button>
            <button className="btn btn-primary" onClick={() => setAssignOpen(true)}><UserCheck size={17} /> Assign Table</button>
          </div>
        )}
      </main>

      {addOpen && (
        <TableSheet floors={floors} sections={sections} onClose={() => setAddOpen(false)} onSaved={() => { setAddOpen(false); tablesQ.reload(); }} />
      )}
      {editTable && (
        <TableSheet table={editTable} floors={floors} sections={sections} onClose={() => setEditTable(null)} onSaved={() => { setEditTable(null); tablesQ.reload(); }} />
      )}
      {assignOpen && (
        <Sheet title="Assign a table" onClose={() => setAssignOpen(false)}>
          <p className="muted small">Pick an available table to seat guests.</p>
          <div className="pick-grid">
            {tables.filter((t) => t.status === 'available').map((t) => (
              <button key={t._id} className="pick" onClick={() => nav(`/table/${t._id}`)}>
                <b>Table {t.name}</b>
                <span className="muted small">{t.capacity} seats · {t.section}</span>
              </button>
            ))}
          </div>
          {tables.every((t) => t.status !== 'available') && <Empty title="No available tables" />}
        </Sheet>
      )}
    </>
  );
}

function TableSheet({ table, floors, sections, onClose, onSaved }) {
  const isNew = !table;
  const [f, setF] = useState({
    name: table?.name || '',
    capacity: table?.capacity || 4,
    shape: table?.shape || 'square',
    floor: table?.floor || floors[0] || '',
    section: table?.section || sections[0] || '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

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
    if (!window.confirm(`Delete table ${table.name}? This cannot be undone.`)) return;
    try {
      await api(`/tables/${table._id}`, { method: 'DELETE' });
      onSaved();
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <Sheet
      title={isNew ? 'Add table' : `Edit table ${table.name}`}
      onClose={onClose}
      footer={
        <>
          {!isNew && <button className="btn btn-danger" onClick={remove}>Delete</button>}
          <button className="btn btn-primary" disabled={busy || !f.name} onClick={save}>{isNew ? 'Add Table' : 'Save'}</button>
        </>
      }
    >
      {err && <Notice type="error">{err}</Notice>}
      <Field label="Table name / number"><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={20} /></Field>
      <Field label="Capacity (seats)"><input className="input" type="number" min={1} max={30} value={f.capacity} onChange={(e) => set('capacity', e.target.value)} /></Field>
      <span className="field-label">Shape</span>
      <div className="seg-group" style={{ marginBottom: 12 }}>
        {['circle', 'square', 'rect'].map((s) => (
          <button key={s} className={f.shape === s ? 'on' : ''} onClick={() => set('shape', s)}>
            {s === 'rect' ? 'Rectangle' : s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>
      <Field label="Floor">
        <select className="input" value={f.floor} onChange={(e) => set('floor', e.target.value)}>
          {floors.map((x) => <option key={x}>{x}</option>)}
        </select>
      </Field>
      <Field label="Section">
        <select className="input" value={f.section} onChange={(e) => set('section', e.target.value)}>
          {sections.map((x) => <option key={x}>{x}</option>)}
        </select>
      </Field>
    </Sheet>
  );
}
