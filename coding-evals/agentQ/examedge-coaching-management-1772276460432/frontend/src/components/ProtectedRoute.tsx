import { Navigate } from "react-router";
import { useAuth } from "@/auth";
import { ROUTES } from "@/constants";
import { getRoleDashboard } from "@/components/getRoleDashboard";
import type { ReactNode } from "react";

interface ProtectedRouteProps {
  allowedRoles: string[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { authState, isAuthenticated } = useAuth();

  // Loading / initializing state
  if (authState.isLoading || !authState.jwt) {
    if (!isAuthenticated) {
      // Not authenticated at all - show loading or redirect
      if (authState.isLoading) {
        return (
          <div className="min-h-screen flex flex-col items-center justify-center bg-background">
            <div className="relative flex flex-col items-center gap-6">
              {/* Pulsing logo */}
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 blur-xl opacity-30 animate-pulse" />
                <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-2xl">
                  <span className="text-3xl font-black text-white tracking-tighter">EE</span>
                </div>
              </div>
              <div className="flex flex-col items-center gap-2">
                <h2 className="text-xl font-bold bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
                  ExamEdge Academy
                </h2>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:0ms]" />
                  <div className="w-2 h-2 rounded-full bg-purple-500 animate-bounce [animation-delay:150ms]" />
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            </div>
          </div>
        );
      }
      return <Navigate to={ROUTES.HOME} replace />;
    }
  }

  // Not authenticated
  if (!isAuthenticated) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  // Check role authorization
  const userRole = authState.user?.role ?? "";
  if (!allowedRoles.includes(userRole)) {
    // Redirect to user's own dashboard
    const correctDashboard = getRoleDashboard(userRole);
    return <Navigate to={correctDashboard} replace />;
  }

  return <>{children}</>;
}
