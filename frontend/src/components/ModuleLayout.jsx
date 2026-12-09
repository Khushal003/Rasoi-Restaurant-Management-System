import { Outlet, useLocation } from 'react-router-dom';
import AppShell from './AppShell.jsx';
import BottomNav from './BottomNav.jsx';

// Shared frame for a role module: top bar, page content, and a bottom tab bar on phones.
// `detail` pages (such as a live table) hide the tab bar and show a back button instead.
export default function ModuleLayout({ module, items = [], detail = false, back, scope }) {
  const location = useLocation();
  const resolvedScope = scope || (module === 'admin' ? 'platform' : 'restaurant');
  // The order screen goes back to its session, not to the parent screen.
  const backTo = location.pathname.endsWith('/order') ? location.pathname.replace(/\/order$/, '') : back;
  const bellTo = !detail && module !== 'kitchen' && module !== 'admin' ? `/${module}/activity` : undefined;

  return (
    <>
      <AppShell module={module} scope={resolvedScope} back={detail ? backTo : undefined} bellTo={bellTo}>
        <Outlet />
      </AppShell>
      {!detail && items.length > 0 && <BottomNav items={items} />}
    </>
  );
}
