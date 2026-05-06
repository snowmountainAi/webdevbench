// src/lib/auth/guards.tsx
//
// Role-based route guards for the application

import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth, useAuthStore } from "@/auth";
import type { AppRole } from "@/auth";
import { ROUTES } from "@/constants";
import { Spinner } from "@/components/ui/spinner";

// ═══════════════════════════════════════════════════════════════════════════════
// PROTECTED ROUTE - Wraps routes that require authentication
// ═══════════════════════════════════════════════════════════════════════════════

interface ProtectedRouteProps {
  allowedRoles?: AppRole[];
  children?: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { isAuthenticated, authState, redirectTo, appUser } = useAuth();
  const isExtending = useAuthStore((s) => s.isExtending);
  const jwt = useAuthStore((s) => s.jwt);
  const location = useLocation();

  // If auth is still loading (extending token), show spinner
  if (authState.isLoading || isExtending) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <Spinner className="size-12 text-primary" />
        <p className="mt-4 text-lg text-muted-foreground">Signing you in...</p>
      </div>
    );
  }

  // If redirectTo is set (e.g., waiting room), redirect there
  if (redirectTo && location.pathname !== redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  // Not authenticated at all → redirect to landing
  if (!isAuthenticated) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  // Token exists but appUser is null and no redirectTo
  // → extend token is likely still in progress, show loading
  if (jwt && !appUser && !redirectTo) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <Spinner className="size-12 text-primary" />
        <p className="mt-4 text-lg text-muted-foreground">Loading your profile...</p>
      </div>
    );
  }

  // Authenticated but no appUser (edge case: token exists but couldn't parse)
  if (!appUser) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <Spinner className="size-12 text-primary" />
        <p className="mt-4 text-lg text-muted-foreground">Loading your profile...</p>
      </div>
    );
  }

  // Role check
  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = appUser.role as AppRole;
    if (!allowedRoles.includes(userRole)) {
      // Redirect to dashboard if not authorized for this specific route
      return <Navigate to={ROUTES.DASHBOARD} replace />;
    }
  }

  // All checks passed
  return children ? <>{children}</> : <Outlet />;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ROLE GUARD - Conditionally renders children based on user role
// ═══════════════════════════════════════════════════════════════════════════════

interface RoleGuardProps {
  roles: AppRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function RoleGuard({ roles, children, fallback }: RoleGuardProps) {
  const { appUser } = useAuth();

  if (!appUser) return fallback ? <>{fallback}</> : null;

  const userRole = appUser.role as AppRole;
  if (!roles.includes(userRole)) {
    return fallback ? <>{fallback}</> : null;
  }

  return <>{children}</>;
}
