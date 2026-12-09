import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChefHat, ClipboardList, Receipt, Armchair, Plus, UserPlus, UtensilsCrossed, Users, TrendingUp, CheckCircle2, MapPin, Wallet, Trophy } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import BarChart from '../../components/BarChart.jsx';
import Donut from '../../components/Donut.jsx';
import { HeroWave, PlateBadge, Sprig } from '../../components/Art.jsx';
import { Empty, Loader, Notice, Section, Tabs } from '../../components/ui.jsx';
import { money, compactMoney, pctLabel, time, tableLabel } from '../../utils/format.js';

const RANGE_TITLE = { today: "Today's Sales", week: "This Week's Sales", month: "This Month's Sales" };

export default function OwnerDashboard() {
  const nav = useNavigate();
  const [range, setRange] = useState('today');
  const dash = useFetch(`/dashboard?range=${range}`);
  const rest = useFetch('/restaurant');
  const d = dash.data;
  const r = rest.data?.restaurant;
  const change = d ? pctLabel(d.sales.changePct) : null;

  const t = d?.tables;
  const totalTables = t ? t.available + t.occupied + t.cleaning : 0;

  return (
    <div className="dash">
      <section className="rest-card dash-hero">
        <Sprig className="hero-sprig" />
        <span className="rest-ico"><PlateBadge size={58} /></span>
        <div className="grow">
          <h2>{r?.name || 'Your restaurant'}</h2>
          <p className="muted sm"><MapPin size={11} /> {r?.address || 'Add your address in Settings'}</p>
          {t && <p className="hero-chips"><span>{totalTables} tables</span><span>{t.occupied} occupied</span><span>{t.available} free</span></p>}
        </div>
      </section>

      <div className="dash-range">
        <Tabs value={range} onChange={setRange} items={[{ value: 'today', label: 'Today' }, { value: 'week', label: 'This Week' }, { value: 'month', label: 'This Month' }]} />
      </div>
      {dash.error && <Notice type="error">{dash.error}</Notice>}
      {!d && <Loader />}

      {d && (
        <>
          <div className="tiles dash-kpis">
            <div className="tile t-green wide tile-hero">
              <HeroWave />
              <span className="tile-ico"><Wallet size={18} /></span>
              <div><small>{RANGE_TITLE[range]}</small><b>{money(d.sales.total)}</b></div>
              {change && <em className={d.sales.changePct < 0 ? 'down' : 'up'}>{change}</em>}
            </div>
            <Tile icon={ClipboardList} tone="orange" label="Total orders" value={d.orders.total} />
            <Tile icon={CheckCircle2} tone="green" label="Completed orders" value={d.orders.completed} />
            <Tile icon={Users} tone="blue" label="Active sessions" value={d.sessionsActive} />
            <Tile icon={Receipt} tone="purple" label="Pending bills" value={d.billsAwaiting.count} sub={money(d.billsAwaiting.amount)} />
            <Tile icon={ChefHat} tone="amber" label="Kitchen ready" value={d.orders.ready} sub={`${d.orders.preparing} preparing`} />
            <Tile icon={TrendingUp} tone="green" label="Avg. bill" value={money(d.sales.average)} sub={`${d.sales.count} paid`} />
          </div>

          <div className="dash-over">
            <Section title="Table overview" right={<button className="link" onClick={() => nav('/owner/floor')}>View all</button>}>
              <div className="card over-card">
                <Donut
                  segments={[{ value: t.available, tone: 'green', label: 'Available' }, { value: t.occupied, tone: 'orange', label: 'Occupied' }, { value: t.cleaning, tone: 'amber', label: 'Cleaning' }]}
                  center={totalTables}
                  caption="tables"
                />
                <div className="tstat">
                  <div className="t-green"><Armchair size={16} /><b>{t.available}</b><span>Available</span></div>
                  <div className="t-orange"><Armchair size={16} /><b>{t.occupied}</b><span>Occupied</span></div>
                  <div className="t-amber"><Armchair size={16} /><b>{t.cleaning}</b><span>Cleaning</span></div>
                </div>
              </div>
            </Section>
          </div>

          <div className="dash-chart">
            <Section title="Sales">
              <div className="card">
                <div className="mini3">
                  <div><small>Today</small><b>{compactMoney(d.sales.today)}</b></div>
                  <div><small>This week</small><b>{compactMoney(d.sales.week)}</b></div>
                  <div><small>This month</small><b>{compactMoney(d.sales.month)}</b></div>
                </div>
                <BarChart series={d.sales.series} />
              </div>
            </Section>
          </div>

          <div className="dash-qa">
            <Section title="Quick actions">
              <div className="qa">
                <button className="qa-green" onClick={() => nav('/owner/floor?add=1')}><span className="qa-ico"><Plus size={18} /></span>Add Table</button>
                <button className="qa-orange" onClick={() => nav('/owner/menu?add=1')}><span className="qa-ico"><UtensilsCrossed size={18} /></span>Add Menu Item</button>
                <button className="qa-blue" onClick={() => nav('/owner/team?add=1')}><span className="qa-ico"><UserPlus size={18} /></span>Add Staff</button>
              </div>
            </Section>
          </div>

          <div className="dash-top">
            <Section title="Top selling items">
              <div className="card">
                {d.topItems.length === 0 && <Empty art="plate" title="No sales yet" text="Paid bills in this period appear here." />}
                {d.topItems.map((i, k) => (
                  <div className="list-row" key={i.name}>
                    <span className={`rank rank-${k + 1}`}>{k + 1}</span>
                    <div className="grow"><b>{i.name}</b><p className="muted sm">{i.qty} sold</p></div>
                    <b>{money(i.amount)}</b>
                  </div>
                ))}
              </div>
            </Section>
          </div>

          <div className="dash-staff">
            <Section title="Staff performance">
              <div className="card">
                {d.staff.length === 0 && <Empty art="table" title="No waiters yet" text="Add waiters from Team." />}
                {d.staff.map((s) => (
                  <div className="list-row" key={s.id}>
                    <span className="ico ico-brand"><Trophy size={15} /></span>
                    <div className="grow"><b>{s.name}</b><p className="muted sm">{s.orders} orders · {s.bills} bills paid</p></div>
                    <b>{money(s.sales)}</b>
                  </div>
                ))}
              </div>
            </Section>
          </div>

          <div className="dash-pay">
            <Section title="Recent payments" right={<button className="link" onClick={() => nav('/owner/activity')}>View all</button>}>
              <div className="card">
                {d.recentPayments.length === 0 && <Empty art="receipt" title="No payments yet" text="Successful payments appear here." />}
                {d.recentPayments.map((p) => (
                  <div className="list-row" key={p._id}>
                    <span className="ico ico-green"><Receipt size={15} /></span>
                    <div className="grow"><b>{tableLabel(p.tableName)}</b><p className="muted sm">{p.method.toUpperCase()} · {time(p.createdAt)}</p></div>
                    <b className="green">{money(p.amount)}</b>
                  </div>
                ))}
              </div>
            </Section>
          </div>
        </>
      )}
    </div>
  );
}

function Tile({ icon: Icon, tone, label, value, sub }) {
  return (
    <div className={`tile t-${tone}`}>
      <span className="tile-ico"><Icon size={16} /></span>
      <div><small>{label}</small><b>{value}</b>{sub && <i>{sub}</i>}</div>
    </div>
  );
}
