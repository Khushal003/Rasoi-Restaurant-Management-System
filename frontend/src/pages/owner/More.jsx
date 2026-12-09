import { Link, useNavigate } from 'react-router-dom';
import { Activity, ChevronRight, LogOut, Receipt, Settings, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Avatar, PageHead } from '../../components/ui.jsx';

const ITEMS = [
  { to: '/owner/team', label: 'Team', sub: 'Waiters and kitchen staff', icon: Users },
  { to: '/owner/billing', label: 'Billing', sub: 'Bills, payments and receipts', icon: Receipt },
  { to: '/owner/activity', label: 'Recent activity', sub: 'Successful payments', icon: Activity },
  { to: '/owner/settings', label: 'Restaurant settings', sub: 'Details, tax and UPI', icon: Settings },
];

export default function OwnerMore() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <>
      <PageHead title="More" />
      <section className="card profile-top">
        <Avatar name={user.name} size={44} />
        <div><b>{user.name}</b><p className="muted sm">Owner · {user.restaurant.name}</p></div>
      </section>
      <section className="card links">
        {ITEMS.map(({ to, label, sub, icon: Icon }) => (
          <Link key={to} to={to} className="link-row">
            <span className="ico ico-brand"><Icon size={17} /></span>
            <span className="grow"><b>{label}</b><small>{sub}</small></span>
            <ChevronRight size={16} className="muted" />
          </Link>
        ))}
      </section>
      <button className="btn btn-danger btn-block" onClick={() => { logout(); nav('/login', { replace: true }); }}><LogOut size={16} /> Logout</button>
    </>
  );
}
