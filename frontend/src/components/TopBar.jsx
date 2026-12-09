import { ArrowLeft, Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useLive } from '../context/LiveContext.jsx';
import Logo from './Logo.jsx';

export function UserChip() {
  const { user } = useAuth();
  const initials = (user?.name || '').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="user-chip">
      <span className="avatar">{initials}</span>
      <span className="user-chip-text">
        <b>{user?.name}</b>
        <i className="cap">{user?.role}</i>
      </span>
    </div>
  );
}

// Brand bar: logo, live indicator, bell, user chip. `title` renders as a second row (page heading).
export default function TopBar({ title, subtitle, back = false, right, brand = true }) {
  const nav = useNavigate();
  const { connected } = useLive();

  return (
    <header className="topbar">
      <div className="topbar-main">
        {brand ? (
          <Logo />
        ) : (
          <>
            <button className="back-btn" onClick={() => nav(-1)} aria-label="Go back">
              <ArrowLeft size={20} />
            </button>
            {title && <h1 className="inline-title">{title}</h1>}
          </>
        )}
        <div className="grow" />
        <div className="topbar-right">
          <span className={`live-dot ${connected ? 'on' : ''}`} title={connected ? 'Live updates on' : 'Offline'}>
            <i />
          </span>
          <button className="bell" aria-label="Notifications"><Bell size={19} /></button>
          <UserChip />
        </div>
      </div>
      {brand && (title || back) && (
        <div className="topbar-title">
          {back && brand && (
            <button className="back-btn" onClick={() => nav(-1)} aria-label="Go back">
              <ArrowLeft size={20} />
            </button>
          )}
          <div className="grow">
            {title && <h1>{title}</h1>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {right}
        </div>
      )}
    </header>
  );
}
