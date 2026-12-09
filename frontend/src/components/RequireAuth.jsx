import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Where each role lands after sign-in. Used for redirects only. The backend still enforces every permission.
export function homeFor(role) {
  return { owner: '/owner', manager: '/owner', waiter: '/waiter', cashier: '/waiter', kitchen: '/kitchen' }[role] || '/';
}

// Frontend route guard for user experience. Real access control is enforced by the API.
export default function RequireAuth({ scope = 'restaurant', roles, children }) {
  const { restaurant, platform } = useAuth();
  const location = useLocation();

  if (scope === 'platform') {
    if (!platform) return <Navigate to="/platform-admin/login" replace />;
    return children;
  }

  if (!restaurant) return <Navigate to="/" replace state={{ from: location.pathname }} />;
  if (restaurant.user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }
  if (roles && !roles.includes(restaurant.user.role)) {
    return <Navigate to={homeFor(restaurant.user.role)} replace />;
  }
  return children;
}
