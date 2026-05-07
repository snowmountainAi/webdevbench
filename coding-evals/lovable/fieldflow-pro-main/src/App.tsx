import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Setup from "./pages/Setup";
import Dashboard from "./pages/Dashboard";
import Tickets from "./pages/Tickets";
import Schedule from "./pages/Schedule";
import ClientsPage from "./pages/Clients";
import Inventory from "./pages/Inventory";
import Invoices from "./pages/Invoices";
import OrgSettings from "./pages/OrgSettings";
import AdminPanel from "./pages/AdminPanel";
import Notifications from "./pages/Notifications";
import ClientPortal from "./pages/ClientPortal";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/setup" element={<ProtectedRoute requireOrg={false}><Setup /></ProtectedRoute>} />
            <Route path="/client-portal" element={<ClientPortal />} />

            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/tickets" element={<ProtectedRoute><Tickets /></ProtectedRoute>} />
            <Route path="/schedule" element={<ProtectedRoute allowedRoles={["org_admin", "dispatcher", "technician"]}><Schedule /></ProtectedRoute>} />
            <Route path="/clients" element={<ProtectedRoute allowedRoles={["org_admin", "dispatcher"]}><ClientsPage /></ProtectedRoute>} />
            <Route path="/inventory" element={<ProtectedRoute allowedRoles={["org_admin", "dispatcher"]}><Inventory /></ProtectedRoute>} />
            <Route path="/invoices" element={<ProtectedRoute allowedRoles={["org_admin", "dispatcher"]}><Invoices /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute allowedRoles={["org_admin"]}><OrgSettings /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute allowedRoles={["super_admin"]}><AdminPanel /></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
