import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, ChefHat, ChevronDown, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar } from './ui.jsx';

const ROLE_LABEL = {
  owner: 'Owner',
  manager: 'Manager',
  waiter: 'Waiter',
  cashier: 'Cashier',
  kitchen: 'Kitchen Staff',
};

// Top bar: Rasoi logo on the left (opens the account menu with logout),
// notification bell and the signed-in user on the right.
export default function AppShell({ module, scope = 'restaurant', back, bellTo, children }) {
  const { restaurant, platform, signOut } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const user = scope === 'platform' ? platform?.user : restaurant?.user;
  const name = scope === 'platform' ? 'Platform admin' : user?.name || '';
  const roleText = scope === 'platform' ? 'Rasoi platform' : ROLE_LABEL[user?.role] || '';

  function logout() {
    signOut(scope);
    navigate(scope === 'platform' ? '/platform-admin/login' : '/', { replace: true });
  }

  return (
    <div className={`app app--${module}`} data-module={module}>
      <header className="topbar">
        <div className="topbar__left">
          {back && (
            <button className="icon-btn" onClick={() => navigate(back)} aria-label="Back">
              <ArrowLeft size={20} />
            </button>
          )}
          <div className="brand-wrap">
            <button className="brand" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label="Account menu">
              <span className="brand__mark">
                <ChefHat size={18} />
              </span>
              <span className="brand__name">Rasoi</span>
              <ChevronDown size={15} className={menuOpen ? 'chev is-open' : 'chev'} />
            </button>

            {menuOpen && (
              <>
                <div className="menu-scrim" onClick={() => setMenuOpen(false)} />
                <div className="account-menu" role="menu">
                  <div className="account-menu__who">
                    <Avatar name={name} />
                    <div>
                      <strong>{name}</strong>
                      <span>{roleText}</span>
                    </div>
                  </div>
                  <button className="menu-item menu-item--danger" role="menuitem" onClick={logout}>
                    <LogOut size={16} /> Log out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="topbar__right">
          {bellTo && (
            <button className="icon-btn icon-btn--bell" onClick={() => navigate(bellTo)} aria-label="Recent activity">
              <Bell size={19} />
            </button>
          )}
          <div className="user-chip">
            <Avatar name={name} />
            <div className="user-chip__text">
              <strong>{name}</strong>
              <span>{roleText}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="page">{children}</main>
    </div>
  );
}
