import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { homeFor } from './utils/format.js';
import Logo from './components/Logo.jsx';
import RoleShell from './components/RoleShell.jsx';
import OrdersView from './components/OrdersView.jsx';
import { PageHead } from './components/ui.jsx';
import Login from './pages/auth/Login.jsx';
import ChangePassword from './pages/auth/ChangePassword.jsx';
import ProfileSettings from './pages/ProfileSettings.jsx';
import MasterApp from './pages/master/MasterApp.jsx';
import OwnerDashboard from './pages/owner/Dashboard.jsx';
import OwnerFloor from './pages/owner/Floor.jsx';
import OwnerMenu from './pages/owner/Menu.jsx';
import OwnerTeam from './pages/owner/Team.jsx';
import TeamDetail from './pages/owner/TeamDetail.jsx';
import OwnerMore from './pages/owner/More.jsx';
import OwnerBilling from './pages/owner/Billing.jsx';
import OwnerActivity from './pages/owner/Activity.jsx';
import OwnerSettings from './pages/owner/Settings.jsx';
import WaiterFloor from './pages/waiter/Floor.jsx';
import WaiterTable from './pages/waiter/Table.jsx';
import WaiterCleaning from './pages/waiter/Cleaning.jsx';
import KitchenBoard from './pages/kitchen/Board.jsx';

const Splash = () => <div className="splash"><Logo size="lg" /></div>;

// Any signed-in restaurant user. Redirects to sign-in, or to the forced password change screen.
function Authed() {
  const { user, ready } = useAuth();
  if (!ready) return <Splash />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  return <RoleShell />;
}

// Frontend route guard for a better experience. The backend still enforces every permission.
function Only({ role }) {
  const { user } = useAuth();
  return user.role === role ? <Outlet /> : <Navigate to={homeFor(user.role)} replace />;
}

function Root() {
  const { user, ready } = useAuth();
  if (!ready) return <Splash />;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

const Plain = () => <div className="app app-plain"><Outlet /></div>;

export default function App() {
  return (
    <Routes>
      <Route element={<Plain />}>
        <Route path="/login" element={<Login />} />
        <Route path="/change-password" element={<ChangePassword />} />
      </Route>

      {/* Private Master Admin area. Not linked anywhere in the restaurant app. */}
      <Route path="/master/*" element={<MasterApp />} />

      <Route element={<Authed />}>
        <Route element={<Only role="owner" />}>
          <Route path="/owner" element={<OwnerDashboard />} />
          <Route path="/owner/floor" element={<OwnerFloor />} />
          <Route path="/owner/orders" element={<><PageHead title="Orders" sub="View only" /><OrdersView /></>} />
          <Route path="/owner/menu" element={<OwnerMenu />} />
          <Route path="/owner/more" element={<OwnerMore />} />
          <Route path="/owner/team" element={<OwnerTeam />} />
          <Route path="/owner/team/:id" element={<TeamDetail />} />
          <Route path="/owner/billing" element={<OwnerBilling />} />
          <Route path="/owner/activity" element={<OwnerActivity />} />
          <Route path="/owner/settings" element={<OwnerSettings />} />
        </Route>

        <Route element={<Only role="waiter" />}>
          <Route path="/waiter" element={<WaiterFloor />} />
          <Route path="/waiter/table/:id" element={<WaiterTable />} />
          <Route path="/waiter/orders" element={<><PageHead title="Orders" /><OrdersView /></>} />
          <Route path="/waiter/cleaning" element={<WaiterCleaning />} />
          <Route path="/waiter/settings" element={<ProfileSettings back="/waiter" />} />
        </Route>

        <Route element={<Only role="kitchen" />}>
          <Route path="/kitchen" element={<KitchenBoard tab="new" />} />
          <Route path="/kitchen/preparing" element={<KitchenBoard tab="preparing" />} />
          <Route path="/kitchen/ready" element={<KitchenBoard tab="ready" />} />
          <Route path="/kitchen/settings" element={<ProfileSettings back="/kitchen" />} />
        </Route>
      </Route>

      <Route path="*" element={<Root />} />
    </Routes>
  );
}
