import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { useLanguageProvider, LanguageContext } from "@/hooks/use-language";
import { AppLayout } from "@/components/app-layout";
import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import LandingPage from "@/pages/landing";
import ProfileSetup from "@/pages/profile-setup";
import NotFound from "@/pages/not-found";
import AdminDashboard from "@/pages/admin/dashboard";
import AdminStudents from "@/pages/admin/students";
import AdminTeachers from "@/pages/admin/teachers";
import AdminFees from "@/pages/admin/fees";
import AdminAnnouncements from "@/pages/admin/announcements";
import TeacherDashboard from "@/pages/teacher/dashboard";
import TeacherAttendance from "@/pages/teacher/attendance";
import TeacherAssignments from "@/pages/teacher/assignments";
import TeacherTests from "@/pages/teacher/tests";
import TeacherDoubts from "@/pages/teacher/doubts";
import StudentDashboard from "@/pages/student/dashboard";
import StudentAttendance from "@/pages/student/attendance";
import StudentAssignments from "@/pages/student/assignments";
import StudentScores from "@/pages/student/scores";
import StudentDoubts from "@/pages/student/doubts";
import ParentDashboard from "@/pages/parent/dashboard";
import LeaderboardPage from "@/pages/leaderboard";
import AnnouncementsPage from "@/pages/announcements";

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold" data-testid={`text-page-${title.toLowerCase().replace(/\s/g, "-")}`}>
        {title}
      </h1>
      <p className="text-muted-foreground mt-2">This page is coming soon.</p>
    </div>
  );
}

function AuthenticatedApp() {
  const { data: profile, isLoading: profileLoading } = useQuery<{
    id: number;
    userId: string;
    role: string;
    branchId: number | null;
    language: string;
  } | null>({
    queryKey: ["/api/profile"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
    );
  }

  const role = profile?.role;

  if (!profile) {
    return (
      <Switch>
        <Route path="/profile-setup">
          <ProfileSetup />
        </Route>
        <Route>
          <ProfileRedirect />
        </Route>
      </Switch>
    );
  }

  return (
    <AppLayout role={role}>
      <Switch>
        <Route path="/admin" component={AdminDashboard} />
        <Route path="/admin/students" component={AdminStudents} />
        <Route path="/admin/teachers" component={AdminTeachers} />
        <Route path="/admin/fees" component={AdminFees} />
        <Route path="/admin/announcements" component={AdminAnnouncements} />

        <Route path="/teacher" component={TeacherDashboard} />
        <Route path="/teacher/attendance" component={TeacherAttendance} />
        <Route path="/teacher/assignments" component={TeacherAssignments} />
        <Route path="/teacher/tests" component={TeacherTests} />
        <Route path="/teacher/doubts" component={TeacherDoubts} />

        <Route path="/student" component={StudentDashboard} />
        <Route path="/student/attendance" component={StudentAttendance} />
        <Route path="/student/assignments" component={StudentAssignments} />
        <Route path="/student/scores" component={StudentScores} />
        <Route path="/student/doubts" component={StudentDoubts} />

        <Route path="/parent" component={ParentDashboard} />

        <Route path="/leaderboard" component={LeaderboardPage} />
        <Route path="/announcements" component={AnnouncementsPage} />

        <Route path="/">
          <RoleRedirect role={role} />
        </Route>
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function ProfileRedirect() {
  return <Redirect to="/profile-setup" />;
}

function RoleRedirect({ role }: { role?: string }) {
  const target =
    role === "admin"
      ? "/admin"
      : role === "teacher"
        ? "/teacher"
        : role === "student"
          ? "/student"
          : role === "parent"
            ? "/parent"
            : "/profile-setup";

  return <Redirect to={target} />;
}

function AppContent() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  return <AuthenticatedApp />;
}

function App() {
  const langCtx = useLanguageProvider();

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <LanguageContext.Provider value={langCtx}>
          <AppContent />
          <Toaster />
        </LanguageContext.Provider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
