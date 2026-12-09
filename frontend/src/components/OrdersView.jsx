import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChefHat, ClipboardList, Clock, CookingPot, Receipt, Armchair } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Sheet from './Sheet.jsx';
import { Empty, Loader, Notice, SearchBar, StatusPill, Tabs } from './ui.jsx';
import { BILL_STATUS, ORDER_STATUS, liveItems, money, orderTotal, shortId, tableLabel, time } from '../utils/format.js';

const STATUS_ICON = { new: ClipboardList, preparing: CookingPot, ready: ChefHat, served: Check, cancelled: Clock };

// Shared Orders screen. Owner sees it read-only; waiter can also mark ready orders as served and search by table.
export default function OrdersView() {
  const { user } = useAuth();
  const isWaiter = user.role === 'waiter';
  const nav = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState('all');
  const [range, setRange] = useState('today');
  const [q, setQ] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [mineOnly, setMineOnly] = useState(false);
  const [busy, setBusy] = useState('');

  const live = useFetch('/orders?status=new,preparing,ready&sort=desc');
  const all = useFetch(`/orders?status=new,preparing,ready,served,cancelled&range=${range}&sort=desc`);
  const bills = useFetch(`/bills?status=unpaid,pending,paid&range=${range === 'today' ? 'today' : range}`);
  const tables = useFetch(isWaiter ? '/tables' : null);

  const needle = q.trim().toLowerCase();
  const matchTable = (name) => !needle || String(name).toLowerCase().includes(needle);
  const liveOrders = live.data?.orders || [];
  const allOrders = all.data?.orders || [];
  const billList = bills.data?.bills || [];
  const billBySession = useMemo(() => new Map(billList.map((b) => [String(b.session), b])), [billList]);

  const activeOrders = liveOrders.filter((o) => o.status === 'new' || o.status === 'preparing');
  const readyOrders = liveOrders.filter((o) => o.status === 'ready');
  const pendingBills = billList.filter((b) => b.status === 'unpaid' || b.status === 'pending');

  const mine = (o) => !mineOnly || String(o.waiter?._id) === user.id;
  const byFilters = (o) => matchTable(o.tableName) && mine(o);
  const allShown = allOrders.filter((o) => byFilters(o) && (statusFilter === 'all' || o.status === statusFilter));
  const activeShown = activeOrders.filter(byFilters);
  const readyShown = readyOrders.filter(byFilters);
  const billsShown = pendingBills.filter((b) => matchTable(b.tableName));

  // Occupied tables where nothing has been ordered yet (waiter only).
  const withOrders = new Set([...liveOrders, ...allOrders].map((o) => String(o.session)));
  const notOrdered = (tables.data?.tables || []).filter(
    (t) => t.status === 'occupied' && t.currentSession && !withOrders.has(String(t.currentSession._id)) && matchTable(t.name) &&
      (!mineOnly || String(t.currentSession.waiter?._id) === user.id)
  );

  async function serve(e, o) {
    e.stopPropagation();
    setBusy(o._id);
    try {
      await api(`/orders/${o._id}/status`, { method: 'PATCH', body: { status: 'served' } });
      toast('Marked as served');
    } catch (ex) {
      toast(ex.message, 'error');
    } finally {
      setBusy('');
      live.reload();
      all.reload();
    }
  }

  const open = (tableId, qs = '') => isWaiter && tableId && nav(`/waiter/table/${tableId}${qs}`);

  const OrderCard = ({ o }) => {
    const Icon = STATUS_ICON[o.status] || ClipboardList;
    const items = liveItems(o);
    const bill = billBySession.get(String(o.session));
    return (
      <article className={`card ocard ${isWaiter ? 'tap' : ''}`} onClick={() => open(o.table)}>
        <div className="ocard-top">
          <span className={`ico ico-${ORDER_STATUS[o.status]?.cls || 'grey'}`}><Icon size={17} /></span>
          <div className="grow">
            <b>{tableLabel(o.tableName)} <span className="muted">· #{shortId(o._id)}</span></b>
            <p className="muted sm">{time(o.createdAt)} · {o.roundNo > 1 ? `Additional order ${o.roundNo - 1}` : 'First order'}</p>
          </div>
          <StatusPill map={ORDER_STATUS} status={o.status} />
        </div>
        <ul className="olines">
          {items.slice(0, 4).map((i) => (
            <li key={i._id}><span>{i.qty}× {i.name}{i.notes && <em> · {i.notes}</em>}</span></li>
          ))}
          {items.length > 4 && <li className="muted">+{items.length - 4} more</li>}
          {!items.length && <li className="muted">All dishes cancelled</li>}
        </ul>
        <div className="ocard-foot">
          <span className="muted sm">{money(orderTotal(o))}</span>
          {bill && <StatusPill map={BILL_STATUS} status={bill.status} />}
          {isWaiter && o.status === 'ready' && (
            <button className="btn btn-primary btn-sm" disabled={busy === o._id} onClick={(e) => serve(e, o)}><Check size={14} /> Mark served</button>
          )}
        </div>
      </article>
    );
  };

  const NotOrdered = ({ t }) => (
    <article className="card ocard tap" onClick={() => open(t._id)}>
      <div className="ocard-top">
        <span className="ico ico-amber"><Armchair size={17} /></span>
        <div className="grow"><b>{tableLabel(t.name)}</b><p className="muted sm">{t.currentSession?.guests} guests · {t.currentSession?.customerName || 'Walk-in'}</p></div>
        <span className="pill pill-amber"><i />Not Ordered Yet</span>
      </div>
    </article>
  );

  const loading = (live.loading && !live.data) || (all.loading && !all.data);
  const err = live.error || all.error;
  const list =
    tab === 'all' ? allShown : tab === 'active' ? activeShown : readyShown;
  const showNot = isWaiter && (tab === 'all' || tab === 'active') && notOrdered.length > 0;

  return (
    <>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'all', label: 'All Orders' },
          { value: 'active', label: 'Active', count: activeOrders.length },
          { value: 'ready', label: 'Ready', count: readyOrders.length },
          { value: 'billing', label: 'Billing', count: pendingBills.length },
        ]}
      />
      {isWaiter && <SearchBar value={q} onChange={setQ} placeholder="Search table, e.g. T01" onFilter={() => setFilterOpen(true)} filterActive={statusFilter !== 'all' || mineOnly} />}
      {err && <Notice type="error">{err}</Notice>}
      {loading && <Loader />}

      {tab === 'all' && !loading && (
        <>
          <div className="sumrow">
            <button onClick={() => setTab('active')}><CookingPot size={16} /><b>{activeOrders.length}</b><span>Active</span></button>
            <button onClick={() => setTab('ready')}><ChefHat size={16} /><b>{readyOrders.length}</b><span>Ready</span></button>
            <button onClick={() => setTab('billing')}><Receipt size={16} /><b>{pendingBills.length}</b><span>Billing</span></button>
          </div>
          <div className="chips">
            {['today', 'week', 'month'].map((r) => (
              <button key={r} className={`chip ${range === r ? 'on' : ''}`} onClick={() => setRange(r)}>{r === 'today' ? 'Today' : r === 'week' ? 'This week' : 'This month'}</button>
            ))}
          </div>
        </>
      )}

      <div className="scrollbox">
        {tab !== 'billing' && showNot && notOrdered.map((t) => <NotOrdered key={t._id} t={t} />)}
        {tab !== 'billing' && list.map((o) => <OrderCard key={o._id} o={o} />)}
        {tab !== 'billing' && !loading && list.length === 0 && !showNot && (
          <Empty icon={ClipboardList} title={needle ? `No orders for “${q.trim()}”` : tab === 'ready' ? 'Nothing is ready' : 'No orders here'} text="Updates appear live." />
        )}

        {tab === 'billing' && billsShown.map((b) => (
          <article key={b._id} className={`card ocard ${isWaiter ? 'tap' : ''}`} onClick={() => open(b.table, '?tab=details')}>
            <div className="ocard-top">
              <span className="ico ico-amber"><Receipt size={17} /></span>
              <div className="grow"><b>{tableLabel(b.tableName)}</b><p className="muted sm">{b.billNo} · {time(b.createdAt)}</p></div>
              <StatusPill map={BILL_STATUS} status={b.status} />
            </div>
            <ul className="olines">{b.items.slice(0, 4).map((i, k) => <li key={k}><span>{i.qty}× {i.name}</span><span>{money(i.lineTotal)}</span></li>)}</ul>
            <div className="ocard-foot"><span className="muted sm">Total incl. tax</span><b>{money(b.total)}</b></div>
          </article>
        ))}
        {tab === 'billing' && !loading && billsShown.length === 0 && <Empty icon={Receipt} title="No bills waiting" text="Generated bills appear here until paid." />}
      </div>

      {filterOpen && (
        <Sheet title="Filter orders" onClose={() => setFilterOpen(false)} footer={<button className="btn btn-primary btn-block" onClick={() => setFilterOpen(false)}>Apply</button>}>
          <span className="field-label">Status (All Orders tab)</span>
          <div className="chips wrap">
            {['all', 'new', 'preparing', 'ready', 'served', 'cancelled'].map((s) => (
              <button key={s} className={`chip ${statusFilter === s ? 'on' : ''}`} onClick={() => setStatusFilter(s)}>{s === 'all' ? 'All' : ORDER_STATUS[s].label}</button>
            ))}
          </div>
          <label className="check-row"><span>Only my tables</span><input type="checkbox" className="switch" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /></label>
          <button className="btn btn-outline btn-block" onClick={() => { setStatusFilter('all'); setMineOnly(false); }}>Reset filters</button>
        </Sheet>
      )}
    </>
  );
}
