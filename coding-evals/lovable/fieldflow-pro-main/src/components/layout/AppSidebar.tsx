import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  Ticket,
  Calendar,
  Users,
  Package,
  FileText,
  Settings,
  Shield,
  LogOut,
  Bell,
  Wrench,
} from "lucide-react";

interface NavItem {
  title: string;
  url: string;
  icon: React.ElementType;
  roles?: string[];
}

const mainNavItems: NavItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Tickets", url: "/tickets", icon: Ticket },
  { title: "Schedule", url: "/schedule", icon: Calendar, roles: ["org_admin", "dispatcher", "technician"] },
  { title: "Clients", url: "/clients", icon: Users, roles: ["org_admin", "dispatcher"] },
  { title: "Inventory", url: "/inventory", icon: Package, roles: ["org_admin", "dispatcher"] },
  { title: "Invoices", url: "/invoices", icon: FileText, roles: ["org_admin", "dispatcher"] },
];

const adminNavItems: NavItem[] = [
  { title: "Settings", url: "/settings", icon: Settings, roles: ["org_admin"] },
  { title: "Admin Panel", url: "/admin", icon: Shield, roles: ["super_admin"] },
];

export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { roles, profile, signOut } = useAuth();

  const isAllowed = (item: NavItem) => {
    if (!item.roles) return true;
    return item.roles.some((r) => roles.includes(r as any));
  };

  const filteredMain = mainNavItems.filter(isAllowed);
  const filteredAdmin = adminNavItems.filter(isAllowed);

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg fieldops-gradient">
            <Wrench className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-sidebar-foreground">FieldOps Pro</h2>
            <p className="text-xs text-sidebar-foreground/60">Field Service Management</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Main</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredMain.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    isActive={location.pathname.startsWith(item.url)}
                    onClick={() => navigate(item.url)}
                    tooltip={item.title}
                  >
                    <item.icon className="h-4 w-4" />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {filteredAdmin.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Administration</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {filteredAdmin.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      isActive={location.pathname.startsWith(item.url)}
                      onClick={() => navigate(item.url)}
                      tooltip={item.title}
                    >
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => navigate("/notifications")} tooltip="Notifications">
              <Bell className="h-4 w-4" />
              <span>Notifications</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={async () => {
                await signOut();
                navigate("/login");
              }}
              tooltip="Sign Out"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {profile?.full_name && (
          <p className="px-2 text-xs text-sidebar-foreground/50 truncate mt-1">{profile.full_name}</p>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
