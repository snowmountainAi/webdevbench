import { useLocation, Link } from "wouter";
import { useAuth } from "@/lib/auth";
import {
  LayoutDashboard,
  Ticket,
  Users,
  Building2,
  Package,
  Calendar,
  Settings,
  LogOut,
  Wrench,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const ROLE_LABELS: Record<string, string> = {
  org_admin: "Org Admin",
  dispatcher: "Dispatcher",
  technician: "Technician",
  client: "Client",
};

const ROLE_COLORS: Record<string, string> = {
  org_admin: "bg-primary/10 text-primary",
  dispatcher: "bg-chart-2/10 text-chart-2",
  technician: "bg-chart-3/10 text-chart-3",
  client: "bg-chart-4/10 text-chart-4",
};

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  if (!user) return null;

  const navItems = getNavItems(user.role);
  const initials = user.fullName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <Sidebar>
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <Link href="/">
          <div className="flex items-center gap-3 cursor-pointer">
            <div className="flex items-center justify-center w-9 h-9 rounded-md bg-primary text-primary-foreground">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-sm tracking-tight">FieldOps Pro</span>
              <span className="text-xs text-muted-foreground block leading-tight">Field Service Mgmt</span>
            </div>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    data-active={location === item.url}
                  >
                    <Link href={item.url} data-testid={`link-nav-${item.title.toLowerCase().replace(/\s/g, "-")}`}>
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 mb-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback className="text-xs font-medium bg-muted">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" data-testid="text-user-name">{user.fullName}</p>
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-sm ${ROLE_COLORS[user.role] || ""}`}>
              {ROLE_LABELS[user.role] || user.role}
            </span>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="w-full justify-start"
          onClick={logout}
          data-testid="button-logout"
        >
          <LogOut className="w-4 h-4 mr-2" />
          Sign out
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}

function getNavItems(role: string) {
  const items = [
    { title: "Dashboard", url: "/", icon: LayoutDashboard, roles: ["org_admin", "dispatcher", "technician"] },
    { title: "Tickets", url: "/tickets", icon: Ticket, roles: ["org_admin", "dispatcher", "technician"] },
    { title: "Schedule", url: "/schedule", icon: Calendar, roles: ["org_admin", "dispatcher", "technician"] },
    { title: "Clients", url: "/clients", icon: Users, roles: ["org_admin", "dispatcher"] },
    { title: "Parts", url: "/parts", icon: Package, roles: ["org_admin", "dispatcher", "technician"] },
    { title: "Team", url: "/team", icon: Building2, roles: ["org_admin"] },
    { title: "Settings", url: "/settings", icon: Settings, roles: ["org_admin"] },
  ];
  return items.filter((item) => item.roles.includes(role));
}
