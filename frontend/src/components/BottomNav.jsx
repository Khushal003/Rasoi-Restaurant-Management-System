import { NavLink } from 'react-router-dom';
import { LayoutDashboard, LayoutGrid, ClipboardList, BookOpen, History, Sparkles, Flame } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const NAV = {
  owner: [
    { to: '/owner', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/floor', label: 'Tables', icon: LayoutGrid },
    { to: '/orders', label: 'Orders', icon: ClipboardList },
    { to: '/menu', label: 'Menu', icon: BookOpen },
    { to: '/more', label: 'More', icon: History },
  ],
  waiter: [
    { to: '/floor', label: 'Tables', icon: LayoutGrid },
    { to: '/orders', label: 'Orders', icon: ClipboardList },
    { to: '/cleaning', label: 'Cleaning', icon: Sparkles },
  ],
  kitchen: [{ to: '/kitchen', label: 'Kitchen', icon: Flame }],
};

export default function BottomNav() {
  const { user } = useAuth();
  const items = NAV[user?.role] || [];
  if (!items.length) return null;
  return (
    <nav className="bottom-nav" aria-label="Main">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className="nav-item">
          <Icon size={22} strokeWidth={2} />
          <span>{label}</span>
        </NavLink>
      ))}
      <span className="home-bar" />
    </nav>
  );
}
