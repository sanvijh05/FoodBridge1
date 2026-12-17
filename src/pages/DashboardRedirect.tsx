import { Navigate } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner.tsx';
import { useAuth } from '../context/AuthContext.tsx';

export default function DashboardRedirect() {
  const { profile, loading } = useAuth();
  if (loading || !profile) {
    return <LoadingSpinner fullPage label="Opening your workspace..." />;
  }
  if (!profile.onboardingComplete) {
    return <Navigate to="/auth?mode=register" replace />;
  }
  if (profile.role === 'ngo') return <Navigate to="/dashboard/ngo" replace />;
  if (profile.role === 'volunteer') return <Navigate to="/dashboard/volunteer" replace />;
  return <Navigate to="/dashboard/donor" replace />;
}
