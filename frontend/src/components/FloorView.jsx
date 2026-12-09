import { useRef, useState } from 'react';
import { Leaf } from 'lucide-react';
import { TABLE_STATUS, minutesSince, durationLabel } from '../utils/format.js';
import TableGlyph from './TableGlyph.jsx';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;

// A top-down floor plan. Each restaurant section is a tiled zone of the same plan, tables are drawn with
// their chairs, and status decides color. In edit mode tables can be dragged (positions saved by the parent).
// variant="waiter" shows how long each occupied table has been seated underneath it.
// `dim` is an optional set of table ids to fade out (used by the status filter).
export default function FloorView({ tables, sections, editable = false, onTap, onMove, variant = 'owner', dim }) {
  return (
    <div className={`plan plan-${variant}`}>
      {sections.map((name, i) => (
        <Zone
          key={name}
          name={name}
          first={i === 0}
          tables={tables.filter((t) => t.section === name)}
          editable={editable}
          onTap={onTap}
          onMove={onMove}
          variant={variant}
          dim={dim}
        />
      ))}
    </div>
  );
}

function Zone({ name, first, tables, editable, onTap, onMove, variant, dim }) {
  const boxRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  const justDragged = useRef(false);

  const onPointerDown = (e, t) => {
    if (!editable) return;
    justDragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id: t._id, sx: e.clientX, sy: e.clientY, ox: t.x, oy: t.y, moved: false };
  };
  const onPointerMove = (e) => {
    const cur = dragRef.current;
    if (!cur || !boxRef.current) return;
    const r = boxRef.current.getBoundingClientRect();
    const dx = e.clientX - cur.sx;
    const dy = e.clientY - cur.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) cur.moved = true;
    const next = { id: cur.id, x: clamp(cur.ox + (dx / r.width) * 100, 9, 91), y: clamp(cur.oy + (dy / r.height) * 100, 14, 86) };
    cur.latest = next;
    setDrag(next);
  };
  const onPointerUp = () => {
    const cur = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (cur?.moved && cur.latest) {
      justDragged.current = true;
      onMove(cur.id, round1(cur.latest.x), round1(cur.latest.y));
    }
  };
  const handleClick = (t) => {
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    onTap?.(t);
  };

  return (
    <section className={`zone ${first ? 'zone-first' : ''}`}>
      <div className="zone-label">{name} <span>{tables.length} table{tables.length === 1 ? '' : 's'}</span></div>
      <div
        ref={boxRef}
        className={`zone-canvas ${editable ? 'editing' : ''}`}
        onPointerMove={editable ? onPointerMove : undefined}
        onPointerUp={editable ? onPointerUp : undefined}
        onPointerCancel={editable ? onPointerUp : undefined}
      >
        <Leaf className="plant p1" size={22} />
        <Leaf className="plant p2" size={18} />
        {tables.map((t) => {
          const p = drag && drag.id === t._id ? drag : t;
          const st = TABLE_STATUS[t.status] || TABLE_STATUS.available;
          const faded = dim && dim.has(t._id);
          const mins = t.currentSession?.startedAt ? minutesSince(t.currentSession.startedAt) : null;
          return (
            <button
              key={t._id}
              className={`ptable t-${st.cls} ${faded ? 'faded' : ''} ${editable ? 'draggable' : ''}`}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              onPointerDown={(e) => onPointerDown(e, t)}
              onClick={() => handleClick(t)}
              aria-label={`Table ${t.name}, ${st.label}, seats ${t.capacity}`}
            >
              <TableGlyph shape={t.shape} capacity={t.capacity} name={t.name} size={variant === 'waiter' ? 62 : 56} />
              {variant === 'waiter' && (
                <span className={`ptag ${mins !== null ? '' : 'ptag-none'}`}>
                  {mins !== null && t.status !== 'available' ? durationLabel(mins) : t.status === 'cleaning' ? 'Clean' : '–'}
                </span>
              )}
            </button>
          );
        })}
        {tables.length === 0 && <div className="floor-empty">No tables in this section</div>}
      </div>
    </section>
  );
}
