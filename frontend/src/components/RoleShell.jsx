import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, ClipboardList, Flame, LayoutDashboard, LayoutGrid, LogOut, MoreHorizontal, Settings, Sparkles, UtensilsCrossed, CheckCircle2, ChefHat,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLive } from '../context/LiveContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import useFetch from '../hooks/useFetch.js';
import Logo from './Logo.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { Popover } from './Sheet.jsx';
import ResponsiveNav from './ResponsiveNav.jsx';
import { Avatar } from './ui.jsx';
import { agoLabel, money, roleLabel, tableLabel } from '../utils/format.js';

const NAV = {
  owner: [
    { to: '/owner', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/owner/floor', label: 'Tables', icon: LayoutGrid },
    { to: '/owner/orders', label: 'Orders', icon: ClipboardList },
    { to: '/owner/menu', label: 'Menu', icon: UtensilsCrossed },
    { to: '/owner/more', label: 'More', icon: MoreHorizontal },
  ],
  waiter: [
    { to: '/waiter', label: 'Tables', icon: LayoutGrid, end: true },
    { to: '/waiter/orders', label: 'Orders', icon: ClipboardList },
    { to: '/waiter/cleaning', label: 'Cleaning', icon: Sparkles },
  ],
  kitchen: [
    { to: '/kitchen', label: 'New Orders', icon: ChefHat, end: true },
    { to: '/kitchen/preparing', label: 'Preparing', icon: Flame },
    { to: '/kitchen/ready', label: 'Ready', icon: CheckCircle2 },
  ],
};

const SETTINGS = { owner: '/owner/settings', waiter: '/waiter/settings', kitchen: '/kitchen/settings' };

// Mobile app frame for every restaurant role: compact header (logo left, bell + profile right),
// floating bottom navigation, and a profile popup that opens from the right.
export default function RoleShell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const { subscribe, connected } = useLive();
  const [pop, setPop] = useState(null); // 'profile' | 'bell' | null

  const items = NAV[user.role] || [];
  const hideNav = items.length === 0 || pathname.startsWith('/waiter/table/') || pathname.startsWith('/owner/team/');

  // Silent in-app notice for the waiter when the kitchen finishes a whole order.
  useEffect(() => {
    if (user.role !== 'waiter') return undefined;
    return subscribe('order:ready', (p) => toast(`${tableLabel(p.tableName)}: order is ready to serve`, 'info'));
  }, [user.role, subscribe, toast]);

  const goLogout = () => { logout(); nav('/login', { replace: true }); };

  return (
    <div className="app shell">
      <ResponsiveNav
        items={items}
        label="Main"
        hideBottom={hideNav}
        brand={<Logo />}
        footer={(
          <>
            <div className="side-user">
              <Avatar name={user.name} size={38} />
              <div className="grow"><b>{user.name}</b><span>{roleLabel(user.role)}</span></div>
            </div>
            <ThemeToggle variant="menu" />
            <button className="pop-item" onClick={() => nav(SETTINGS[user.role])}><Settings size={16} /> Settings</button>
            <button className="pop-item danger" onClick={goLogout}><LogOut size={16} /> Logout</button>
          </>
        )}
      />

      <header className="hdr">
        <button className="hdr-brand" onClick={() => setPop(pop === 'profile' ? null : 'profile')} aria-label="Account menu"><Logo /></button>
        <div className="hdr-ctx"><b>{user.restaurant.name}</b><span>{roleLabel(user.role)}</span></div>
        <div className="grow" />
        <span className={`live-pill ${connected ? 'on' : ''}`} title={connected ? 'Live updates on' : 'Reconnecting…'}><i />{connected ? 'Live' : 'Offline'}</span>
        {user.role !== 'kitchen' && <Bell_ open={pop === 'bell'} toggle={() => setPop(pop === 'bell' ? null : 'bell')} close={() => setPop(null)} user={user} nav={nav} />}
        <button className="hdr-avatar" onClick={() => setPop(pop === 'profile' ? null : 'profile')} aria-label="Profile"><Avatar name={user.name} size={32} /></button>
      </header>

      {pop === 'profile' && (
        <Popover onClose={() => setPop(null)}>
          <div className="pop-who">
            <Avatar name={user.name} size={38} />
            <div><b>{user.name}</b><span>{roleLabel(user.role)} · {user.restaurant.name}</span></div>
          </div>
          <ThemeToggle variant="menu" onDone={() => setPop(null)} />
          <button className="pop-item" onClick={() => { setPop(null); nav(SETTINGS[user.role]); }}><Settings size={16} /> Settings</button>
          <button className="pop-item danger" onClick={goLogout}><LogOut size={16} /> Logout</button>
        </Popover>
      )}

      <main className={`main ${hideNav ? 'main-flush' : ''}`}><Outlet /></main>
    </div>
  );
}

// Notification bell: successful payments only, no sound, unread dot kept per user in this browser.
function Bell_({ open, toggle, close, user, nav }) {
  const key = `rasoi.seen.${user.id}`;
  const [seen, setSeen] = useState(() => Number(localStorage.getItem(key)) || 0);
  const { data } = useFetch('/notifications?limit=20');
  const list = data?.activity || [];
  const unread = list.filter((a) => new Date(a.createdAt).getTime() > seen).length;

  useEffect(() => {
    if (open) {
      const now = Date.now();
      localStorage.setItem(key, String(now));
      const t = setTimeout(() => setSeen(now), 1500);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open, key]);

  return (
    <>
      <button className="icon-btn bell" onClick={toggle} aria-label="Notifications">
        <Bell size={18} />
        {unread > 0 && <i className="bell-dot">{unread > 9 ? '9+' : unread}</i>}
      </button>
      {open && (
        <Popover onClose={close} wide>
          <div className="pop-title"><b>Payments</b><span>Successful payments only</span></div>
          <div className="pop-list">
            {list.length === 0 && <p className="muted center pad">No payments yet</p>}
            {list.map((a) => (
              <button key={a._id} className="notif" onClick={() => { close(); if (user.role === 'owner') nav('/owner/activity'); }}>
                <span className="ico ico-green"><CheckCircle2 size={16} /></span>
                <div className="grow">
                  <b>{tableLabel(a.tableName)} · {money(a.amount)}</b>
                  <p>Payment successful{a.method ? ` · ${a.method.toUpperCase()}` : ''}</p>
                </div>
                <small>{agoLabel(a.createdAt)}</small>
              </button>
            ))}
          </div>
        </Popover>
      )}
    </>
  );
}

