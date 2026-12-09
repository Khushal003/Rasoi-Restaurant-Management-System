import { ChefHat, MapPin, LayoutGrid, Wallet, ClipboardList, Receipt, Sparkles, CheckCircle2 } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import TopBar from '../components/TopBar.jsx';
import { Loader, Notice, Empty, Stat } from '../components/ui.jsx';
import { money, time } from '../utils/format.js';

export default function DashboardPage() {
  const dash = useFetch('/dashboard');
  const rest = useFetch('/restaurant');
  const d = dash.data;
  const r = rest.data?.restaurant;

  return (
    <>
      <TopBar />
      <main className="page">
        <section className="card restaurant-card">
          <div className="rest-thumb"><ChefHat size={28} /></div>
          <div className="grow">
            <h2>{r?.name || '—'}</h2>
            <p className="muted small"><MapPin size={11} /> {r?.address || 'Add your address in Settings'}</p>
          </div>
          <span className="badge-open">Open</span>
        </section>

        {dash.loading && !d && <Loader />}
        {dash.error && <Notice type="error">{dash.error}</Notice>}

        {d && (
          <>
            <div className="stat-grid">
              <Stat icon={LayoutGrid} tone="green" label="Total Tables" value={d.tables.total} sub={`${d.tables.available} available · ${d.tables.occupied} occupied${d.tables.cleaning ? ` · ${d.tables.cleaning} cleaning` : ''}`} />
              <Stat icon={Wallet} tone="amber" label="Today's Sales" value={money(d.sales.today)} sub={`${d.sales.count} paid bill${d.sales.count === 1 ? '' : 's'}`} />
              <Stat icon={ClipboardList} tone="red" label="Active Orders" value={d.orders.new + d.orders.preparing + d.orders.ready} sub={`${d.orders.preparing} preparing · ${d.orders.ready} ready`} />
              <Stat icon={Receipt} tone="purple" label="Bills Awaiting Payment" value={d.billsAwaiting.count} sub={money(d.billsAwaiting.amount)} />
              <Stat icon={Sparkles} tone="blue" label="Tables Cleaning" value={d.tables.cleaning} sub="In progress" />
              <Stat icon={CheckCircle2} tone="green" label="Completed Orders" value={d.completedOrdersToday} sub="Today" />
            </div>

            <section className="card live-card">
              <h3>Live Overview</h3>
              <div className="live-row">
                <div><span><i className="dot-green" />Available</span><b>{d.tables.available}</b></div>
                <div><span><i className="dot-orange" />Occupied</span><b>{d.tables.occupied}</b></div>
                <div><span><i className="dot-purple" />Cleaning</span><b>{d.tables.cleaning}</b></div>
              </div>
            </section>

            <section className="card">
              <h3>Recent Payments</h3>
              {d.recentPayments.length === 0 && <Empty title="No payments yet" text="Successful payments appear here." />}
              {d.recentPayments.map((p) => (
                <div className="list-row" key={p._id}>
                  <div>
                    <b>Table {p.tableName}</b>
                    <p className="muted small">{p.method.toUpperCase()} · {time(p.createdAt)}</p>
                  </div>
                  <b className="green">{money(p.amount)}</b>
                </div>
              ))}
            </section>
          </>
        )}
      </main>
    </>
  );
}
