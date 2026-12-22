import { Navigate, Outlet, useLocation } from 'react-router';
import { LoadingState } from '@/components/shared/loading-state';
import { useAuth } from '@/app/auth-provider';
import { buildAuthLink } from '@/lib/redirect';
import type { Role } from '@/types';

export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingState label="Checking your session" />;
  }
  if (!user) {
    return <Navigate to={buildAuthLink('/login', location)} replace />;
  }
  if (roles && !roles.includes(user.role)) {
    if (user.role === 'STAFF' && location.pathname === '/admin') {
      return <Navigate to="/admin/orders" replace />;
    }
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
