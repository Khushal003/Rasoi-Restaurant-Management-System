import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Sparkles } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useRealtime } from '../../hooks/useRealtime.js';
import { durationLabel } from '../../services/format.js';
import Sheet from '../../components/Sheet.jsx';
import { PageHead, Loading, ErrorState, EmptyState, Legend, TABLE_META } from '../../components/ui.jsx';

const FILTERS = [
  { value: 'all', label: 'All tables' },
  { value: 'available', label: 'Available' },
  { value: 'occupied', label: 'Occupied' },
  { value: 'cleaning', label: 'Cleaning' },
];

// The live floor is shared by every waiter. The list is always reloaded from the server.
export default function LiveFloor() {
  const navigate = useNavigate();
  const { restaurant } = useAuth();
  const [tables, setTables] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [seating, setSeating] = useState(null);

  const load = useCallback(async () => {
    try {
      setTables(await api.tables());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useRealtime(['floor:changed', 'session:changed', 'bills:changed'], load);

  const counts = useMemo(() => {
    const c = { available: 0, occupied: 0, cleaning: 0 };
    (tables || []).forEach((t) => {
      if (c[t.status] !== undefined) c[t.status] += 1;
    });
    return c;
  }, [tables]);

  const visible = (tables || []).filter((t) => filter === 'all' || t.status === filter);

  function openTable(table) {
    if (table.status === 'available') setSeating(table);
    else if (table.sessionId) navigate(`/waiter/session/${table.sessionId}`);
    else if (table.status === 'cleaning') navigate('/waiter/cleaning');
  }

  return (
    <>
      <PageHead title="Live floor" subtitle={`${restaurant.user.name.split(' ')[0]}, tap a table to seat or serve`} />

      <div className="summary-strip">
        <span className="summary-strip__item summary-strip__item--green">
          <strong>{counts.available}</strong> available
        </span>
        <span className="summary-strip__item summary-strip__item--orange">
          <strong>{counts.occupied}</strong> occupied
        </span>
        <span className="summary-strip__item summary-strip__item--amber">
          <strong>{counts.cleaning}</strong> cleaning
        </span>
      </div>

      <div className="chip-row chip-row--scroll">
        {FILTERS.map((f) => (
          <button key={f.value} className={`chip${filter === f.value ? ' is-on' : ''}`} onClick={() => setFilter(f.value)}>
            {f.label}
          </button>
        ))}
      </div>

      <div style={{ marginBottom: 12 }}>
        <Legend />
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!tables && !error && <Loading />}
      {tables && tables.length === 0 && <EmptyState title="No tables set up" text="Ask the owner to add tables to the floor." />}
      {tables && tables.length > 0 && visible.length === 0 && <EmptyState title="No tables here" text="Try another filter." />}

      {visible.length > 0 && (
        <div className="floor-grid--round">
          {visible.map((t) => {
            const meta = TABLE_META[t.status] || TABLE_META.available;
            const elapsed = t.sessionStartedAt ? durationLabel(t.sessionStartedAt) : '';
            return (
              <button key={t._id} className={`round-tile ${meta.toneClass}`} onClick={() => openTable(t)} aria-label={`${t.name}, ${meta.label}`}>
                <span className="round-tile__disc">
                  <strong>{t.name}</strong>
                  <span>
                    <Users size={10} style={{ verticalAlign: '-1px' }} /> {t.capacity}
                  </span>
                </span>
                <span className={`round-tile__time${t.status === 'occupied' ? '' : ' is-ok'}`}>
                  {t.status === 'occupied' ? elapsed : t.status === 'cleaning' ? 'Cleaning' : 'Free'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="assign-bar">
        <div className="assign-bar__inner">
          <button className="btn btn--primary btn--lg" onClick={() => setFilter('available')}>
            Assign table
          </button>
          <button className="btn btn--outline btn--lg" style={{ background: '#fff' }} onClick={() => navigate('/waiter/cleaning')}>
            <Sparkles size={18} /> Cleaning
          </button>
        </div>
      </div>

      <SeatSheet table={seating} onClose={() => setSeating(null)} onSeated={(sessionId) => navigate(`/waiter/session/${sessionId}`)} />
    </>
  );
}

function SeatSheet({ table, onClose, onSeated }) {
  const toast = useToast();
  const [party, setParty] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (table) {
      setParty(Math.min(2, table.capacity));
      setError('');
    }
  }, [table]);

  async function seat() {
    if (busy || !table) return;
    setBusy(true);
    setError('');
    try {
      const session = await api.startSession(table._id, party);
      toast(`${table.name} seated for ${party}`);
      onSeated(session._id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={Boolean(table)} title={table ? `Seat ${table.name}` : ''} onClose={onClose}>
      {table && (
        <div className="form">
          <div className="field">
            <span>Number of guests (up to {table.capacity})</span>
            <div className="chip-row">
              {Array.from({ length: table.capacity }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" className={`chip${party === n ? ' is-on' : ''}`} onClick={() => setParty(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn--primary btn--block btn--lg" onClick={seat} disabled={busy}>
            {busy ? 'Seating…' : `Seat ${party} ${party === 1 ? 'guest' : 'guests'}`}
          </button>
        </div>
      )}
    </Sheet>
  );
}
