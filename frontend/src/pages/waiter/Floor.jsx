import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, UserCheck } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import FloorPlan from '../../components/FloorPlan.jsx';
import SeatSheet from '../../components/SeatSheet.jsx';
import Sheet from '../../components/Sheet.jsx';
import { Empty, Loader, Notice, PageHead } from '../../components/ui.jsx';
import { tableLabel } from '../../utils/format.js';

const FILTERS = [
  ['all', 'All'],
  ['available', 'Available'],
  ['occupied', 'Occupied'],
  ['cleaning', 'Cleaning'],
  ['mine', 'My tables'],
];

export default function WaiterFloor() {
  const { user } = useAuth();
  const nav = useNavigate();
  const floorsQ = useFetch('/floors');
  const tablesQ = useFetch('/tables');
  const floors = floorsQ.data?.floors || [];
  const tables = tablesQ.data?.tables || [];
  const [pick, setPick] = useState(null);
  const floor = floors.find((f) => f._id === pick) || floors[0];
  const [filter, setFilter] = useState('all');
  const [seat, setSeat] = useState(null);
  const [assign, setAssign] = useState(false);

  // Tables whose current dining session was seated by this waiter (assignment comes from the backend).
  const mineSet = useMemo(
    () => new Set(tables.filter((t) => t.currentSession && String(t.currentSession.waiter?._id) === user.id).map((t) => t._id)),
    [tables, user.id]
  );
  const onFloor = floor ? tables.filter((t) => t.floor === floor.name) : [];
  const count = (k) => (k === 'all' ? tables.length : k === 'mine' ? mineSet.size : tables.filter((t) => t.status === k).length);
  const dim = filter === 'all' ? null : new Set(onFloor.filter((t) => (filter === 'mine' ? !mineSet.has(t._id) : t.status !== filter)).map((t) => t._id));
  const free = tables.filter((t) => t.status === 'available');

  function tap(t) {
    if (t.status === 'available') setSeat(t);
    else nav(`/waiter/table/${t._id}`);
  }

  if ((floorsQ.loading && !floorsQ.data) || (tablesQ.loading && !tablesQ.data)) return <Loader />;
  return (
    <>
      <PageHead title="All tables" sub={`${count('available')} free · ${count('occupied')} occupied · ${count('cleaning')} cleaning`} />
      {(floorsQ.error || tablesQ.error) && <Notice type="error">{floorsQ.error || tablesQ.error}</Notice>}
      <div className="chips">
        {FILTERS.map(([k, l]) => <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l}{k !== 'all' && <span className="n">{count(k)}</span>}</button>)}
      </div>
      {floors.length > 1 && (
        <div className="tabs">{floors.map((f) => <button key={f._id} className={`tab ${floor?._id === f._id ? 'on' : ''}`} onClick={() => setPick(f._id)}>{f.name}</button>)}</div>
      )}
      {!floor && <Empty title="No floor set up yet" text="Ask the owner to add floors and tables." />}
      {floor && <FloorPlan floor={floor} tables={onFloor} variant="waiter" onTap={tap} dim={dim} mine={mineSet} />}
      {floor && (
        <div className="legend">
          <span><i className="dot d-green" />Available</span><span><i className="dot d-orange" />Occupied</span><span><i className="dot d-amber" />Cleaning</span><span><i className="dot ring" />Mine</span>
        </div>
      )}
      <div className="row actions2">
        <button className="btn btn-outline" onClick={() => nav('/waiter/orders')}><ClipboardList size={16} /> View orders</button>
        <button className="btn btn-primary" onClick={() => setAssign(true)} disabled={!free.length}><UserCheck size={16} /> Assign table</button>
      </div>

      {assign && (
        <Sheet title="Assign a table" onClose={() => setAssign(false)}>
          <p className="muted">Pick an available table to seat guests.</p>
          <div className="pick-grid">
            {free.map((t) => <button key={t._id} className="pick" onClick={() => { setAssign(false); setSeat(t); }}><b>{tableLabel(t.name)}</b><span className="muted sm">{t.capacity} seats · {t.section}</span></button>)}
          </div>
        </Sheet>
      )}
      {seat && <SeatSheet table={seat} onClose={() => setSeat(null)} onSeated={(id) => nav(`/waiter/table/${id}`)} />}
    </>
  );
}
