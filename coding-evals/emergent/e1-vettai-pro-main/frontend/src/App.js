import React from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardLayout } from './components/DashboardLayout';

// Pages
import LandingPage from './pages/LandingPage';
import AuthCallback from './pages/AuthCallback';
import OnboardingPage from './pages/OnboardingPage';
import DashboardPage from './pages/DashboardPage';
import CasesListPage from './pages/CasesListPage';
import CreateCasePage from './pages/CreateCasePage';
import CaseDetailPage from './pages/CaseDetailPage';
import AuditTrailPage from './pages/AuditTrailPage';
import SettingsPage from './pages/SettingsPage';

import './App.css';

function AppRouter() {
  const location = useLocation();

  // CRITICAL: Check URL fragment for session_id BEFORE any route renders
  // This prevents race conditions with ProtectedRoute
  if (location.hash?.includes('session_id=')) {
    return <AuthCallback />;
  }

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<LandingPage />} />
      
      {/* Onboarding - requires auth but not workspace */}
      <Route 
        path="/onboarding" 
        element={
          <ProtectedRoute requireWorkspace={false}>
            <OnboardingPage />
          </ProtectedRoute>
        } 
      />

      {/* Protected routes with dashboard layout */}
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <DashboardPage />
            </DashboardLayout>
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/cases" 
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <CasesListPage />
            </DashboardLayout>
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/cases/new" 
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <CreateCasePage />
            </DashboardLayout>
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/cases/:caseId" 
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <CaseDetailPage />
            </DashboardLayout>
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/audit" 
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <AuditTrailPage />
            </DashboardLayout>
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/settings" 
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <SettingsPage />
            </DashboardLayout>
          </ProtectedRoute>
        } 
      />

      {/* Catch-all redirect */}
      <Route path="*" element={<LandingPage />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
        <Toaster 
          position="top-right" 
          richColors 
          closeButton
          toastOptions={{
            style: {
              fontFamily: 'IBM Plex Sans, sans-serif',
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
