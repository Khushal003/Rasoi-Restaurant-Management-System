import { useNavigate } from 'react-router-dom';
import { Bell, BarChart3, ChefHat, ChevronRight, Store, UserCog, Users, UtensilsCrossed, CheckCircle2, XCircle, TrendingUp, Plus } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import BarChart from '../../components/BarChart.jsx';
import { Loader, Notice, PageHead, Section } from '../../components/ui.jsx';
import { agoLabel } from '../../utils/format.js';

export default function MasterDashboard() {
  const nav = useNavigate();
  const { data: d, error } = useFetch('/master/overview', { scope: 'master', live: false });
  if (error) return <Notice type="error">{error}</Notice>;
  if (!d) return <Loader />;

  const growth = d.growth.map((g) => ({ label: g.label, amount: g.total }));
  const links = [
    { to: '/master/restro', label: 'Manage Restaurants', sub: `${d.restaurants.total} registered`, icon: Store },
    { to: '/master/users', label: 'Manage Users', sub: `${d.users.owners + d.users.waiters + d.users.kitchen} accounts`, icon: UserCog },
    { to: '/master/reports', label: 'Reports & Analytics', sub: 'Growth and registrations', icon: BarChart3 },
    { to: '/master/notifications', label: 'Notifications', sub: 'Platform events', icon: Bell },
  ];
  return (
    <div className="dash dash-master">
      <div className="dash-head"><PageHead title="Platform dashboard" right={<button className="btn btn-primary btn-sm" onClick={() => nav('/master/restro?new=1')}><Plus size={14} /> New</button>} /></div>
      <div className="tiles dash-kpis">
        <Tile icon={Store} tone="green" label="Total restaurants" value={d.restaurants.total} />
        <Tile icon={CheckCircle2} tone="green" label="Active" value={d.restaurants.active} />
        <Tile icon={XCircle} tone="red" label="Inactive" value={d.restaurants.inactive} />
        <Tile icon={TrendingUp} tone="purple" label="New registrations" value={d.registrations.thisMonth} sub={`${d.registrations.last30Days} in 30 days`} />
        <Tile icon={Users} tone="blue" label="Registered owners" value={d.users.owners} />
        <Tile icon={Users} tone="orange" label="Waiters" value={d.users.waiters} />
        <Tile icon={ChefHat} tone="amber" label="Kitchen staff" value={d.users.kitchen} />
      </div>

      <div className="dash-chart"><Section title="Monthly restaurant growth">
        <div className="card">
          <BarChart series={growth} fmt={(v) => String(v)} empty="No restaurants registered yet" />
          <p className="muted sm center">Total restaurants at the end of each month</p>
        </div>
      </Section></div>

      <div className="dash-qa"><Section title="Manage">
        <section className="card links">
          {links.map(({ to, label, sub, icon: Icon }) => (
            <button key={to} className="link-row" onClick={() => nav(to)}>
              <span className="ico ico-brand"><Icon size={17} /></span>
              <span className="grow left"><b>{label}</b><small>{sub}</small></span>
              <ChevronRight size={16} className="muted" />
            </button>
          ))}
        </section>
      </Section></div>

      <div className="dash-top"><Section title="Recent platform events">
        <div className="card">
          {d.recent.length === 0 && <p className="muted center pad">Nothing yet</p>}
          {d.recent.map((n) => <div className="list-row" key={n._id}><span className="ico ico-brand"><UtensilsCrossed size={15} /></span><div className="grow"><b>{n.message}</b><p className="muted sm">{agoLabel(n.createdAt)}</p></div></div>)}
        </div>
      </Section></div>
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
