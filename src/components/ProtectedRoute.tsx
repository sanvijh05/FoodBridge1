import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import type { UserRole } from '../shared/types.ts';
import LoadingSpinner from './LoadingSpinner.tsx';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
  requireOnboarding?: boolean;
}

export default function ProtectedRoute({
  children,
  allowedRoles,
  requireOnboarding = true,
}: ProtectedRouteProps) {
  const { firebaseUser, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner fullPage label="Checking your session..." />;
  }

  if (!firebaseUser) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/auth?next=${redirect}`} replace />;
  }

  if (requireOnboarding && profile && !profile.onboardingComplete) {
    return <Navigate to="/auth?mode=register" replace />;
  }

  if (allowedRoles && profile && !allowedRoles.includes(profile.role)) {
    const fallback =
      profile.role === 'ngo'
        ? '/dashboard/ngo'
        : profile.role === 'volunteer'
          ? '/dashboard/volunteer'
          : '/dashboard/donor';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
}
