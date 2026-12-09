import { Link, useNavigate } from 'react-router-dom';
import { Activity, UserCog, Sparkles, Settings, ChevronRight, LogOut } from 'lucide-react';
import TopBar from '../components/TopBar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const ITEMS = [
  { to: '/activity', label: 'Recent Activity', icon: Activity },
  { to: '/staff', label: 'Staff', icon: UserCog },
  { to: '/cleaning', label: 'Table Cleaning', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function MorePage() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <>
      <TopBar title="More" />
      <main className="page">
        <section className="card">
          <b>{user?.name}</b>
          <p className="muted small">{user?.restaurant?.name} · Owner</p>
        </section>
        <section className="card menu-links">
          {ITEMS.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="menu-link">
              <Icon size={18} /> <span className="grow">{label}</span> <ChevronRight size={18} className="muted" />
            </Link>
          ))}
        </section>
        <button className="btn btn-danger" onClick={() => { logout(); nav('/login', { replace: true }); }}>
          <LogOut size={16} /> Log out
        </button>
      </main>
    </>
  );
}
