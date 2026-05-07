import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AppLayout } from "@/components/AppLayout";
import Login from "@/pages/Login";
import AdminDashboard from "@/pages/AdminDashboard";
import TeacherDashboard from "@/pages/TeacherDashboard";
import StudentDashboard from "@/pages/StudentDashboard";
import ParentDashboard from "@/pages/ParentDashboard";
import Notifications from "@/pages/Notifications";
import Leaderboard from "@/pages/Leaderboard";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

const DashboardRouter = () => {
  const { role } = useAuth();
  switch (role) {
    case "admin": return <AdminDashboard />;
    case "teacher": return <TeacherDashboard />;
    case "student": return <StudentDashboard />;
    case "parent": return <ParentDashboard />;
    default: return <div className="p-8 text-center text-muted-foreground">Loading dashboard...</div>;
  }
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { session, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading...</div>;
  if (!session) return <Navigate to="/login" replace />;
  return <AppLayout>{children}</AppLayout>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <LanguageProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/" element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />
              <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
              <Route path="/leaderboard" element={<ProtectedRoute><Leaderboard /></ProtectedRoute>} />
              <Route path="/attendance" element={<ProtectedRoute><div className="text-muted-foreground">Attendance page coming soon.</div></ProtectedRoute>} />
              <Route path="/assignments" element={<ProtectedRoute><div className="text-muted-foreground">Assignments page coming soon.</div></ProtectedRoute>} />
              <Route path="/tests" element={<ProtectedRoute><div className="text-muted-foreground">Tests & Scores page coming soon.</div></ProtectedRoute>} />
              <Route path="/doubts" element={<ProtectedRoute><div className="text-muted-foreground">Doubts page coming soon.</div></ProtectedRoute>} />
              <Route path="/fees" element={<ProtectedRoute><div className="text-muted-foreground">Fee Management page coming soon.</div></ProtectedRoute>} />
              <Route path="/students" element={<ProtectedRoute><div className="text-muted-foreground">Student Management page coming soon.</div></ProtectedRoute>} />
              <Route path="/teachers" element={<ProtectedRoute><div className="text-muted-foreground">Teacher Management page coming soon.</div></ProtectedRoute>} />
              <Route path="/announcements" element={<ProtectedRoute><div className="text-muted-foreground">Announcements page coming soon.</div></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </LanguageProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
