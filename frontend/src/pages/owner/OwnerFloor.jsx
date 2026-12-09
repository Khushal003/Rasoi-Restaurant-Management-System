import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Users, CheckCircle2, Clock } from 'lucide-react';
import { api } from '../../services/api.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { useToast } from '../../context/ToastContext.jsx';
import { durationLabel } from '../../services/format.js';
import Sheet from '../../components/Sheet.jsx';
import { PageHead, Loading, ErrorState, EmptyState, StatusPill, TABLE_META, Legend } from '../../components/ui.jsx';

const SEAT_OPTIONS = [2, 4, 6, 8, 12];
const SHAPES = [
  { value: 'round', label: 'Round' },
  { value: 'square', label: 'Square' },
  { value: 'rectangle', label: 'Rectangle' },
];

// Places tables from their saved coordinates, scaled into the canvas.
// Tables with no usable coordinates are placed in a tidy grid instead.
function planPositions(list) {
  const n = list.length;
  const xs = list.map((t) => t.x || 0);
  const ys = list.map((t) => t.y || 0);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const useCoords = n > 1 && (spanX > 0 || spanY > 0);

  return list.map((t, i) => {
    if (useCoords) {
      const left = spanX > 0 ? 9 + ((t.x - Math.min(...xs)) / spanX) * 82 : 50;
      const top = spanY > 0 ? 12 + ((t.y - Math.min(...ys)) / spanY) * 74 : 50;
      return { t, left, top };
    }
    const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
    const rows = Math.max(1, Math.ceil(n / cols));
    const col = i % cols;
    const row = Math.floor(i / cols);
    return { t, left: 10 + ((col + 0.5) / cols) * 80, top: 12 + ((row + 0.5) / rows) * 74 };
  });
}

export default function OwnerFloor() {
  const toast = useToast();
  const [tables, setTables] = useState(null);
  const [sections, setSections] = useState([]);
  const [error, setError] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    try {
      const [list, sectionList] = await Promise.all([api.tables(), api.sections()]);
      setTables(list);
      setSections(sectionList);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useRealtime(['floor:changed', 'session:changed'], load);

  // Group tables by section. Tables without a section appear on the main floor.
  const groups = useMemo(() => {
    if (!tables) return [];
    const byId = new Map(sections.map((s) => [String(s._id), s.name]));
    const map = new Map();
    tables.forEach((t) => {
      const key = t.sectionId && byId.has(t.sectionId) ? t.sectionId : 'main';
      if (!map.has(key)) map.set(key, { key, name: key === 'main' ? 'Main floor' : byId.get(key), list: [] });
      map.get(key).list.push(t);
    });
    return [...map.values()];
  }, [tables, sections]);

  async function act(table, fn, message) {
    if (busyId) return;
    setBusyId(table._id);
    try {
      await fn();
      toast(message);
      setSelected(null);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyId('');
    }
  }

  return (
    <>
      <PageHead
        title="Table management"
        subtitle="Tap a table to view or manage it"
        right={
          <button className="btn btn--primary" onClick={() => setAddOpen(true)}>
            <Plus size={18} /> Add Table
          </button>
        }
      />

      <div className="card" style={{ marginBottom: 12, padding: '12px 14px' }}>
        <Legend />
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!tables && !error && <Loading />}
      {tables && tables.length === 0 && (
        <EmptyState
          title="No tables yet"
          text="Add your first table to start seating guests."
          action={
            <button className="btn btn--primary" onClick={() => setAddOpen(true)}>
              <Plus size={18} /> Add Table
            </button>
          }
        />
      )}

      {groups.map((group) => {
        const placed = planPositions(group.list);
        return (
          <section key={group.key} className="floor-section">
            <div className="floor-section__head">
              <h2>{group.name}</h2>
              <span className="muted small">{group.list.length} tables</span>
            </div>
            <div className="floor-canvas">
              {placed.map(({ t, left, top }) => {
                const meta = TABLE_META[t.status] || TABLE_META.available;
                const shape = t.shape || 'round';
                const size = shape === 'rectangle' ? { w: 76, h: 50 } : { w: 58, h: 58 };
                return (
                  <button
                    key={t._id}
                    className={`plan-table plan-table--${shape === 'round' ? 'round' : 'box'} ${meta.toneClass}`}
                    style={{
                      left: `${left}%`,
                      top: `${top}%`,
                      width: size.w,
                      height: size.h,
                      transform: 'translate(-50%, -50%)',
                      borderRadius: shape === 'round' ? '50%' : shape === 'square' ? 12 : 12,
                    }}
                    onClick={() => setSelected(t)}
                    aria-label={`${t.name}, ${meta.label}, ${t.capacity} seats`}
                  >
                    <strong>{t.name}</strong>
                    <span>
                      <Users size={9} style={{ verticalAlign: '-1px' }} /> {t.capacity}
                    </span>
                    {t.status === 'occupied' && t.sessionStartedAt && <span>{durationLabel(t.sessionStartedAt)}</span>}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      <TableSheet
        table={selected}
        busy={busyId === selected?._id}
        onClose={() => setSelected(null)}
        onCleaned={(t) => act(t, () => api.cleaningComplete(t._id), `${t.name} is available`)}
        onRemove={(t) => act(t, () => api.deleteTable(t._id), `${t.name} removed`)}
      />

      <AddTableSheet open={addOpen} onClose={() => setAddOpen(false)} onSaved={() => { setAddOpen(false); load(); }} />
    </>
  );
}

function TableSheet({ table, busy, onClose, onCleaned, onRemove }) {
  if (!table) return <Sheet open={false} title="" onClose={onClose} />;
  const meta = TABLE_META[table.status] || TABLE_META.available;
  return (
    <Sheet open title={table.name} onClose={onClose}>
      <div className="form">
        <div className="card-head">
          <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
          <span className="muted small">{table.capacity} seats · {table.shape || 'round'}</span>
        </div>
        {table.waiterName && (
          <p className="muted small">
            Waiter: <strong style={{ color: 'var(--ink)' }}>{table.waiterName}</strong>
          </p>
        )}
        {table.sessionStartedAt && (
          <p className="muted small">
            <Clock size={13} style={{ verticalAlign: '-2px' }} /> Seated for {durationLabel(table.sessionStartedAt)}
          </p>
        )}
        {table.status === 'cleaning' && (
          <button className="btn btn--primary btn--block btn--lg" disabled={busy} onClick={() => onCleaned(table)}>
            <CheckCircle2 size={18} /> {busy ? 'Saving…' : 'Mark cleaned'}
          </button>
        )}
        {table.status === 'available' && (
          <button className="btn btn--ghost btn--block" disabled={busy} onClick={() => onRemove(table)}>
            <Trash2 size={16} /> Remove table
          </button>
        )}
        {table.status === 'occupied' && (
          <p className="muted small">Occupied tables are managed from the waiter screen.</p>
        )}
      </div>
    </Sheet>
  );
}

function AddTableSheet({ open, onClose, onSaved }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState(4);
  const [shape, setShape] = useState('round');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(event) {
    event?.preventDefault();
    if (busy) return;
    if (!name.trim()) return setError('Give the table a name or number.');
    setError('');
    setBusy(true);
    try {
      await api.createTable({ name: name.trim(), capacity, shape });
      toast(`${name.trim()} added`);
      setName('');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} title="Add a table" onClose={onClose}>
      <form className="form" onSubmit={save} noValidate>
        <label className="field">
          <span>Table name or number</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. T09" maxLength={30} />
        </label>
        <div className="field">
          <span>Seats</span>
          <div className="chip-row">
            {SEAT_OPTIONS.map((n) => (
              <button type="button" key={n} className={`chip${capacity === n ? ' is-on' : ''}`} onClick={() => setCapacity(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>Shape</span>
          <div className="chip-row">
            {SHAPES.map((s) => (
              <button type="button" key={s.value} className={`chip${shape === s.value ? ' is-on' : ''}`} onClick={() => setShape(s.value)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Add table'}
        </button>
      </form>
    </Sheet>
  );
}
