import { useRef, useState } from 'react';
import TableGlyph from './TableGlyph.jsx';
import { TABLE_STATUS, minutesSince, durationLabel } from '../utils/format.js';
import { assetUrl } from '../services/api.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;

// Top-down floor plan. Each section of the floor is its own zone (with its own optional background photo);
// tables are drawn with their chairs and coloured by status. In edit mode tables can be dragged; the parent saves positions.
// `dim` is an optional Set of table ids to fade (status filter). `mine` is a Set of ids to ring (waiter's tables).
export default function FloorPlan({ floor, tables, editable = false, onTap, onMove, variant = 'owner', dim, mine }) {
  if (!floor) return null;
  return (
    <div className="plan">
      {floor.sections.map((s) => (
        <Zone
          key={s._id}
          section={s}
          tables={tables.filter((t) => t.floor === floor.name && t.section === s.name)}
          editable={editable}
          onTap={onTap}
          onMove={onMove}
          variant={variant}
          dim={dim}
          mine={mine}
        />
      ))}
    </div>
  );
}

function Zone({ section, tables, editable, onTap, onMove, variant, dim, mine }) {
  const boxRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const cur = useRef(null);
  const moved = useRef(false);

  const down = (e, t) => {
    if (!editable) return;
    moved.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    cur.current = { id: t._id, sx: e.clientX, sy: e.clientY, ox: t.x, oy: t.y };
  };
  const move = (e) => {
    const c = cur.current;
    if (!c || !boxRef.current) return;
    const r = boxRef.current.getBoundingClientRect();
    const dx = e.clientX - c.sx;
    const dy = e.clientY - c.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved.current = true;
    c.latest = { id: c.id, x: clamp(c.ox + (dx / r.width) * 100, 9, 91), y: clamp(c.oy + (dy / r.height) * 100, 14, 86) };
    setDrag(c.latest);
  };
  const up = () => {
    const c = cur.current;
    cur.current = null;
    setDrag(null);
    if (c?.latest && moved.current) onMove?.(c.id, round1(c.latest.x), round1(c.latest.y));
  };
  const click = (t) => {
    if (moved.current) {
      moved.current = false;
      return;
    }
    onTap?.(t);
  };

  const bg = section.bgImage ? { backgroundImage: `url("${assetUrl(section.bgImage)}")` } : undefined;
  return (
    <section className="zone">
      <div className="zone-label">{section.name}<span>{tables.length} table{tables.length === 1 ? '' : 's'}</span></div>
      <div
        ref={boxRef}
        className={`zone-canvas ${section.bgImage ? 'has-bg' : ''} ${editable ? 'editing' : ''}`}
        style={bg}
        onPointerMove={editable ? move : undefined}
        onPointerUp={editable ? up : undefined}
        onPointerCancel={editable ? up : undefined}
      >
        {tables.map((t) => {
          const p = drag && drag.id === t._id ? drag : t;
          const st = TABLE_STATUS[t.status] || TABLE_STATUS.available;
          const mins = t.currentSession?.startedAt ? minutesSince(t.currentSession.startedAt) : null;
          return (
            <button
              key={t._id}
              className={`ptable t-${st.cls} ${dim?.has(t._id) ? 'faded' : ''} ${mine?.has(t._id) ? 'mine' : ''} ${editable ? 'draggable' : ''}`}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              onPointerDown={(e) => down(e, t)}
              onClick={() => click(t)}
              aria-label={`${t.name}, ${st.label}, seats ${t.capacity}`}
            >
              <TableGlyph shape={t.shape} capacity={t.capacity} name={t.name} size={variant === 'waiter' ? 60 : 54} />
              {variant === 'waiter' && t.status === 'occupied' && mins !== null && <span className="ptag">{durationLabel(mins)}</span>}
            </button>
          );
        })}
        {tables.length === 0 && <div className="zone-empty">No tables in this section</div>}
      </div>
    </section>
  );
}
