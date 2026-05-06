import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider, RequireAuth } from "@/lib/auth";
import { WorkspaceProvider } from "@/hooks/use-workspace";
import { AppLayout } from "@/components/AppLayout";
import Auth from "./pages/Auth";
import CreateWorkspace from "./pages/CreateWorkspace";
import Dashboard from "./pages/Dashboard";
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
            <Route path="/auth" element={<Auth />} />
            <Route
              path="/*"
              element={
                <RequireAuth>
                  <WorkspaceProvider>
                    <Routes>
                      <Route path="/create-workspace" element={<CreateWorkspace />} />
                      <Route
                        path="/"
                        element={
                          <AppLayout>
                            <Dashboard />
                          </AppLayout>
                        }
                      />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </WorkspaceProvider>
                </RequireAuth>
              }
            />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
