// src/App.tsx

import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "@/auth";
import { ScrollToTop } from "@/components/ScrollToTop";
import { ROUTES } from "@/constants";
import { LandingPage } from "@/pages/LandingPage";
import { Loader2 } from "lucide-react";

// ═══════════════════════════════════════════════════════════════════════════════
// LAZY-LOADED PAGES
// ═══════════════════════════════════════════════════════════════════════════════

const AppShell = lazy(() => import("@/components/AppShell"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const PlaceholderPage = lazy(() => import("@/pages/PlaceholderPage"));
const Onboarding = lazy(() => import("@/pages/Onboarding"));
const WaitingRoom = lazy(() => import("@/pages/WaitingRoom"));
const TeamManagement = lazy(() => import("@/pages/TeamManagement"));
const WorkspaceSettings = lazy(() => import("@/pages/WorkspaceSettings"));
const CasesPage = lazy(() => import("@/pages/CasesPage"));
const CaseDetailPage = lazy(() => import("@/pages/CaseDetailPage"));
const CreditsPage = lazy(() => import("@/pages/CreditsPage"));
const ReportViewer = lazy(() => import("@/pages/ReportViewer"));
const SharedReport = lazy(() => import("@/pages/SharedReport"));
const AuditTrail = lazy(() => import("@/pages/AuditTrail"));

// ═══════════════════════════════════════════════════════════════════════════════
// LOADING FALLBACK
// ═══════════════════════════════════════════════════════════════════════════════

function PageLoader() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-slate-950">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
        <p className="text-sm text-slate-500">Loading...</p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROTECTED ROUTE WRAPPER
// ═══════════════════════════════════════════════════════════════════════════════

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  return <>{children}</>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// LANDING PAGE WRAPPER
// ═══════════════════════════════════════════════════════════════════════════════

function LandingPageWrapper() {
  const { isAuthenticated, triggerSignIn, authState, clearError } = useAuth();

  // If authenticated, redirect to dashboard
  if (isAuthenticated) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  return (
    <LandingPage
      onSignIn={() => triggerSignIn()}
      isLoading={authState.isLoading}
      loadingMessage="Signing you in..."
      error={authState.error}
      onClearError={clearError}
    />
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// APP COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public routes */}
          <Route path={ROUTES.HOME} element={<LandingPageWrapper />} />
          <Route path={ROUTES.ONBOARDING} element={<Onboarding />} />
          <Route path={ROUTES.WAITING_ROOM} element={<WaitingRoom />} />
          <Route path={ROUTES.SHARED_REPORT} element={<SharedReport />} />

          {/* Protected routes with AppShell layout */}
          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />
            <Route path={ROUTES.CASES} element={<CasesPage />} />
            <Route path={ROUTES.CASE_DETAIL} element={<CaseDetailPage />} />
            <Route
              path={ROUTES.REPORTS}
              element={<PlaceholderPage title="Reports" />}
            />
            <Route path={ROUTES.REPORT_VIEWER} element={<ReportViewer />} />
            <Route path={ROUTES.AUDIT_TRAIL} element={<AuditTrail />} />
            <Route path={ROUTES.CREDITS} element={<CreditsPage />} />
            <Route path={ROUTES.SETTINGS} element={<WorkspaceSettings />} />
            <Route path={ROUTES.TEAM} element={<TeamManagement />} />
          </Route>

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
