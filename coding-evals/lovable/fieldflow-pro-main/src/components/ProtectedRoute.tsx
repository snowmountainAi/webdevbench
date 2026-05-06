import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

type AppRole = "super_admin" | "org_admin" | "dispatcher" | "technician" | "client";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: AppRole[];
  requireOrg?: boolean;
}

export function ProtectedRoute({ children, allowedRoles, requireOrg = true }: ProtectedRouteProps) {
  const { user, roles, orgId, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const hasAllowedRole = allowedRoles.some((r) => roles.includes(r));
    if (!hasAllowedRole) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  if (requireOrg && !orgId && !roles.includes("super_admin")) {
    return <Navigate to="/setup" replace />;
  }

  return <>{children}</>;
}
