import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Notification from './components/Notification.tsx';
import ProtectedRoute from './components/ProtectedRoute.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { NotificationProvider } from './context/NotificationContext.tsx';
import AddDonationPage from './pages/AddDonationPage.tsx';
import AuthPage from './pages/AuthPage.tsx';
import BrowsePage from './pages/BrowsePage.tsx';
import DashboardRedirect from './pages/DashboardRedirect.tsx';
import DonationDetailPage from './pages/DonationDetailPage.tsx';
import DonorDashboard from './pages/DonorDashboard.tsx';
import LandingPage from './pages/LandingPage.tsx';
import NgoDashboard from './pages/NgoDashboard.tsx';
import ProfilePage from './pages/ProfilePage.tsx';
import TrackingPage from './pages/TrackingPage.tsx';
import VolunteerDashboard from './pages/VolunteerDashboard.tsx';

export default function App() {
  return (
    <BrowserRouter>
      <NotificationProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/donations/:id" element={<DonationDetailPage />} />

            <Route path="/auth" element={<AuthPage />} />
            <Route path="/login" element={<AuthPage defaultMode="login" />} />
            <Route path="/register" element={<AuthPage defaultMode="register" />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardRedirect />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/donor"
              element={
                <ProtectedRoute allowedRoles={['donor']}>
                  <DonorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/ngo"
              element={
                <ProtectedRoute allowedRoles={['ngo']}>
                  <NgoDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/volunteer"
              element={
                <ProtectedRoute allowedRoles={['volunteer']}>
                  <VolunteerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/donate"
              element={
                <ProtectedRoute allowedRoles={['donor']}>
                  <AddDonationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/donations/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['donor']}>
                  <AddDonationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tracking"
              element={
                <ProtectedRoute>
                  <TrackingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Notification />
        </AuthProvider>
      </NotificationProvider>
    </BrowserRouter>
  );
}
