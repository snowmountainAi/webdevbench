import { type ReactNode } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { GraduationCap } from "lucide-react";

const sidebarStyle = {
  "--sidebar-width": "16rem",
  "--sidebar-width-icon": "3rem",
};

export function AppLayout({
  children,
  role,
}: {
  children: ReactNode;
  role?: string;
}) {
  return (
    <SidebarProvider style={sidebarStyle as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar role={role} />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center gap-2 p-2 border-b sticky top-0 z-50 bg-background">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
          </header>
          <main className="flex-1 overflow-auto">
            {children}
          </main>
          <footer className="border-t py-3 px-4 text-center" data-testid="footer-brand">
            <div className="flex items-center justify-center gap-2">
              <GraduationCap className="w-4 h-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Powered by ExamEdge Academy</span>
            </div>
          </footer>
        </div>
      </div>
    </SidebarProvider>
  );
}
