import { useLocation, Link } from "wouter";
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  ScrollText,
  Settings,
  LogOut,
  Coins,
} from "lucide-react";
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
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { Shield } from "lucide-react";

const navItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Cases", url: "/cases", icon: Briefcase },
  { title: "Reports", url: "/reports", icon: FileText },
  { title: "Audit Trail", url: "/audit-trail", icon: ScrollText },
  { title: "Settings", url: "/settings", icon: Settings },
];

function getRoleBadgeVariant(role?: string): "default" | "secondary" | "outline" {
  switch (role) {
    case "firm_admin":
      return "default";
    case "lead_analyst":
      return "default";
    case "compliance_officer":
      return "secondary";
    default:
      return "outline";
  }
}

function formatRole(role?: string): string {
  if (!role) return "User";
  return role
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function getInitials(name?: string): string {
  if (!name) return "U";
  return name
    .split(/[\s_]+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout, logoutPending } = useAuth();

  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-3 px-2 py-1 flex-wrap">
          <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary shrink-0">
            <Shield className="w-4 h-4 text-primary-foreground" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold truncate" data-testid="text-sidebar-app-name">VettAI</h2>
            <p className="text-xs text-muted-foreground truncate" data-testid="text-sidebar-workspace">
              {user?.workspaceName || "Workspace"}
            </p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive =
                  item.url === "/"
                    ? location === "/"
                    : location.startsWith(item.url);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                    >
                      <Link href={item.url} data-testid={`link-nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator />

        <SidebarGroup>
          <SidebarGroupLabel>Credits</SidebarGroupLabel>
          <SidebarGroupContent>
            <div className="flex items-center gap-2 px-2 py-1.5 flex-wrap">
              <Coins className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="text-sm text-muted-foreground">Balance:</span>
              <Badge variant="secondary" data-testid="text-credit-balance">
                {user?.credits ?? 0}
              </Badge>
            </div>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter>
        <div className="flex items-center gap-3 px-2 py-1 flex-wrap">
          <Avatar className="w-8 h-8 shrink-0">
            <AvatarFallback className="text-xs">
              {getInitials(user?.username)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" data-testid="text-sidebar-username">
              {user?.username || "User"}
            </p>
            <Badge
              variant={getRoleBadgeVariant(user?.role)}
              className="text-[10px] px-1.5 py-0"
              data-testid="text-sidebar-role"
            >
              {formatRole(user?.role)}
            </Badge>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => logout()}
            disabled={logoutPending}
            data-testid="button-logout"
          >
            <LogOut />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
