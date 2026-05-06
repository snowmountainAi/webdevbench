import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, Loader2 } from 'lucide-react';

export function ProtectedRoute({ children, requireWorkspace = true }) {
  const location = useLocation();
  const { isAuthenticated, hasWorkspace, loading, user } = useAuth();

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-6">
            <Shield className="h-10 w-10 text-slate-900" />
            <span className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>VettAI</span>
          </div>
          <div className="flex items-center justify-center gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-slate-600" />
            <span className="text-slate-600">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  // Redirect to landing if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  // Redirect to onboarding if no workspace but workspace is required
  if (requireWorkspace && !hasWorkspace) {
    return <Navigate to="/onboarding" replace />;
  }

  return children;
}
