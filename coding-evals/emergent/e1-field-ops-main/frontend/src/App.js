import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Toaster } from './components/ui/sonner';

// Pages
import LoginPage from './pages/LoginPage';
import SuperAdminSetup from './pages/SuperAdminSetup';
import Dashboard from './pages/Dashboard';
import OrganizationsPage from './pages/OrganizationsPage';
import UsersPage from './pages/UsersPage';
import ClientsPage from './pages/ClientsPage';
import TicketsPage from './pages/TicketsPage';
import TicketDetailPage from './pages/TicketDetailPage';
import PartsPage from './pages/PartsPage';
import SchedulePage from './pages/SchedulePage';
import InvoicesPage from './pages/InvoicesPage';
import SLAConfigPage from './pages/SLAConfigPage';
import AuditLogsPage from './pages/AuditLogsPage';
import ReportsPage from './pages/ReportsPage';

// Client Portal Pages
import ClientPortalLogin from './pages/client-portal/ClientPortalLogin';
import ClientPortalDashboard from './pages/client-portal/ClientPortalDashboard';
import ClientPortalNewRequest from './pages/client-portal/ClientPortalNewRequest';
import ClientPortalRequestDetail from './pages/client-portal/ClientPortalRequestDetail';

// Layouts
import MainLayout from './layouts/MainLayout';
import TechnicianLayout from './layouts/TechnicianLayout';

// Technician Pages
import TechnicianDashboard from './pages/technician/TechnicianDashboard';
import TechnicianTicketDetail from './pages/technician/TechnicianTicketDetail';

import './App.css';

// Offline indicator component
const OfflineIndicator = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="offline-banner" data-testid="offline-banner">
      You are offline. Changes will be saved locally and synced when back online.
    </div>
  );
};

// Protected Route component
const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { isAuthenticated, user, loading, isClientPortal } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (isClientPortal) {
    return <Navigate to="/client-portal" replace />;
  }

  if (allowedRoles.length > 0 && user) {
    const hasAccess = allowedRoles.some((role) => user.roles?.includes(role));
    if (!hasAccess) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
};

// Client Portal Protected Route
const ClientProtectedRoute = ({ children }) => {
  const { isAuthenticated, isClientPortal, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (!isAuthenticated || !isClientPortal) {
    return <Navigate to="/client-portal/login" replace />;
  }

  return children;
};

// Technician-only route
const TechnicianRoute = ({ children }) => {
  const { isAuthenticated, user, loading, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // If user only has technician role (not dispatcher or admin), use technician layout
  if (hasRole('technician') && !hasRole('org_admin') && !hasRole('dispatcher') && !hasRole('super_admin')) {
    return <TechnicianLayout>{children}</TechnicianLayout>;
  }

  // Otherwise, redirect to main dashboard
  return <Navigate to="/dashboard" replace />;
};

function AppRoutes() {
  const { isAuthenticated, loading, user, isClientPortal } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Public Routes */}
      <Route
        path="/login"
        element={isAuthenticated && !isClientPortal ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />
      <Route path="/setup" element={<SuperAdminSetup />} />

      {/* Client Portal Routes */}
      <Route
        path="/client-portal/login"
        element={isAuthenticated && isClientPortal ? <Navigate to="/client-portal" replace /> : <ClientPortalLogin />}
      />
      <Route
        path="/client-portal"
        element={
          <ClientProtectedRoute>
            <ClientPortalDashboard />
          </ClientProtectedRoute>
        }
      />
      <Route
        path="/client-portal/new-request"
        element={
          <ClientProtectedRoute>
            <ClientPortalNewRequest />
          </ClientProtectedRoute>
        }
      />
      <Route
        path="/client-portal/requests/:id"
        element={
          <ClientProtectedRoute>
            <ClientPortalRequestDetail />
          </ClientProtectedRoute>
        }
      />

      {/* Technician-Only Routes (Mobile optimized) */}
      <Route
        path="/technician"
        element={
          <TechnicianRoute>
            <TechnicianDashboard />
          </TechnicianRoute>
        }
      />
      <Route
        path="/technician/tickets/:id"
        element={
          <TechnicianRoute>
            <TechnicianTicketDetail />
          </TechnicianRoute>
        }
      />

      {/* Main Application Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <MainLayout>
              <Dashboard />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/organizations"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <MainLayout>
              <OrganizationsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/users"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'org_admin']}>
            <MainLayout>
              <UsersPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/clients"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'org_admin', 'dispatcher']}>
            <MainLayout>
              <ClientsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/tickets"
        element={
          <ProtectedRoute>
            <MainLayout>
              <TicketsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/tickets/:id"
        element={
          <ProtectedRoute>
            <MainLayout>
              <TicketDetailPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/parts"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'org_admin', 'dispatcher']}>
            <MainLayout>
              <PartsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/schedule"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'org_admin', 'dispatcher']}>
            <MainLayout>
              <SchedulePage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/invoices"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'org_admin', 'dispatcher']}>
            <MainLayout>
              <InvoicesPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/sla-config"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'org_admin']}>
            <MainLayout>
              <SLAConfigPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/audit-logs"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'org_admin']}>
            <MainLayout>
              <AuditLogsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/reports"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'org_admin', 'dispatcher']}>
            <MainLayout>
              <ReportsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      {/* Redirect root based on auth status */}
      <Route
        path="/"
        element={
          isAuthenticated ? (
            isClientPortal ? (
              <Navigate to="/client-portal" replace />
            ) : user?.roles?.includes('technician') &&
              !user?.roles?.includes('org_admin') &&
              !user?.roles?.includes('dispatcher') &&
              !user?.roles?.includes('super_admin') ? (
              <Navigate to="/technician" replace />
            ) : (
              <Navigate to="/dashboard" replace />
            )
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      {/* 404 - Redirect to dashboard */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OfflineIndicator />
        <AppRoutes />
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
