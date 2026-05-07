import { Navigate } from "react-router";
import { toast } from "sonner";
import { useEffect, useRef } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/auth";
import { ROUTES } from "@/constants";

interface ProtectedRouteProps {
  requiredRoles?: string[];
  children: React.ReactNode;
}

export default function ProtectedRoute({
  requiredRoles,
  children,
}: ProtectedRouteProps) {
  const { isAuthenticated, authState, canAccess } = useAuth();
  const toastShownRef = useRef(false);

  const isLoading = authState.isLoading;
  const hasAccess: boolean =
    !requiredRoles || requiredRoles.length === 0 || canAccess(requiredRoles ?? []);

  useEffect(() => {
    if (!isLoading && isAuthenticated && !hasAccess && !toastShownRef.current) {
      toastShownRef.current = true;
      toast.error("Access denied: insufficient permissions");
    }
  }, [isLoading, isAuthenticated, hasAccess]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-96" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl mt-8">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  if (!hasAccess) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  return <>{children}</>;
}
