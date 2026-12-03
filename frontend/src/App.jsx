import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ResourcesPage from './pages/ResourcesPage';
import ResourceDetailPage from './pages/ResourceDetailPage';
import BookingFormPage from './pages/BookingFormPage';
import BookingHistoryPage from './pages/BookingHistoryPage';
import AIAdvisorPage from './pages/AIAdvisorPage';
import AdminResourcesPage from './pages/AdminResourcesPage';
import AdminBookingsPage from './pages/AdminBookingsPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ProfilePage from './pages/ProfilePage';

function WithLayout({ children, roles }) {
  return (
    <ProtectedRoute roles={roles}>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

function PublicOrAuthedLayout({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated) {
    return <AppLayout>{children}</AppLayout>;
  }
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link to="/" className="font-bold text-slate-900">
          CampusSlot <span className="text-brand-600">Pro</span>
        </Link>
        <div className="flex gap-3">
          <Link to="/login" className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100">
            Sign In
          </Link>
          <Link to="/register" className="px-3.5 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700">
            Get Started
          </Link>
        </div>
      </header>
      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Publicly browsable resource catalog when logged out, or inside AppLayout when signed in */}
            <Route
              path="/resources"
              element={
                <PublicOrAuthedLayout>
                  <ResourcesPage />
                </PublicOrAuthedLayout>
              }
            />
            <Route
              path="/resources/:id"
              element={
                <PublicOrAuthedLayout>
                  <ResourceDetailPage />
                </PublicOrAuthedLayout>
              }
            />

            <Route
              path="/dashboard"
              element={
                <WithLayout>
                  <DashboardPage />
                </WithLayout>
              }
            />
            <Route
              path="/bookings/new"
              element={
                <WithLayout>
                  <BookingFormPage />
                </WithLayout>
              }
            />
            <Route
              path="/bookings"
              element={
                <WithLayout>
                  <BookingHistoryPage />
                </WithLayout>
              }
            />
            <Route
              path="/advisor"
              element={
                <WithLayout>
                  <AIAdvisorPage />
                </WithLayout>
              }
            />
            <Route
              path="/profile"
              element={
                <WithLayout>
                  <ProfilePage />
                </WithLayout>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin/resources"
              element={
                <WithLayout roles={['ADMIN']}>
                  <AdminResourcesPage />
                </WithLayout>
              }
            />
            <Route
              path="/admin/bookings"
              element={
                <WithLayout roles={['ADMIN']}>
                  <AdminBookingsPage />
                </WithLayout>
              }
            />
            <Route
              path="/admin/users"
              element={
                <WithLayout roles={['ADMIN']}>
                  <AdminUsersPage />
                </WithLayout>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <WithLayout roles={['ADMIN']}>
                  <AnalyticsPage />
                </WithLayout>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
