import { useLocation, Link } from "wouter";
import {
  LayoutDashboard,
  ClipboardCheck,
  FileText,
  BarChart3,
  MessageCircleQuestion,
  CreditCard,
  Users,
  GraduationCap,
  Megaphone,
  Trophy,
  LogOut,
  Languages,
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";

type NavItem = {
  titleKey: string;
  url: string;
  icon: typeof LayoutDashboard;
};

const adminNav: NavItem[] = [
  { titleKey: "nav.dashboard", url: "/admin", icon: LayoutDashboard },
  { titleKey: "nav.students", url: "/admin/students", icon: Users },
  { titleKey: "nav.teachers", url: "/admin/teachers", icon: GraduationCap },
  { titleKey: "nav.fees", url: "/admin/fees", icon: CreditCard },
  { titleKey: "nav.announcements", url: "/admin/announcements", icon: Megaphone },
];

const teacherNav: NavItem[] = [
  { titleKey: "nav.dashboard", url: "/teacher", icon: LayoutDashboard },
  { titleKey: "nav.attendance", url: "/teacher/attendance", icon: ClipboardCheck },
  { titleKey: "nav.assignments", url: "/teacher/assignments", icon: FileText },
  { titleKey: "nav.tests", url: "/teacher/tests", icon: BarChart3 },
  { titleKey: "nav.doubts", url: "/teacher/doubts", icon: MessageCircleQuestion },
];

const studentNav: NavItem[] = [
  { titleKey: "nav.dashboard", url: "/student", icon: LayoutDashboard },
  { titleKey: "nav.attendance", url: "/student/attendance", icon: ClipboardCheck },
  { titleKey: "nav.assignments", url: "/student/assignments", icon: FileText },
  { titleKey: "nav.tests", url: "/student/scores", icon: BarChart3 },
  { titleKey: "nav.doubts", url: "/student/doubts", icon: MessageCircleQuestion },
];

const parentNav: NavItem[] = [
  { titleKey: "nav.dashboard", url: "/parent", icon: LayoutDashboard },
];

const commonNav: NavItem[] = [
  { titleKey: "nav.leaderboard", url: "/leaderboard", icon: Trophy },
  { titleKey: "nav.announcements", url: "/announcements", icon: Megaphone },
];

function getNavItems(role: string | undefined): NavItem[] {
  switch (role) {
    case "admin":
      return adminNav;
    case "teacher":
      return teacherNav;
    case "student":
      return studentNav;
    case "parent":
      return parentNav;
    default:
      return [];
  }
}

export function AppSidebar({ role }: { role?: string }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const navItems = getNavItems(role);

  const initials = user
    ? `${(user.firstName || "")[0] || ""}${(user.lastName || "")[0] || ""}`.toUpperCase() || "U"
    : "U";

  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="flex items-center justify-center w-9 h-9 rounded-md bg-primary">
            <GraduationCap className="w-5 h-5 text-primary-foreground" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-sm truncate" data-testid="text-sidebar-app-name">
              {t("common.appName")}
            </span>
            <span className="text-xs text-muted-foreground truncate">
              {role ? t(`roles.${role}`) : ""}
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("nav.dashboard")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    tooltip={t(item.titleKey)}
                  >
                    <Link href={item.url} data-testid={`link-nav-${item.url.replace(/\//g, "-").slice(1)}`}>
                      <item.icon />
                      <span>{t(item.titleKey)}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {role !== "admin" && (
          <SidebarGroup>
            <SidebarGroupLabel>{t("common.appName")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {commonNav.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={location === item.url}
                      tooltip={t(item.titleKey)}
                    >
                      <Link href={item.url} data-testid={`link-nav-${item.url.replace(/\//g, "-").slice(1)}`}>
                        <item.icon />
                        <span>{t(item.titleKey)}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter>
        <div className="flex items-center gap-2 px-2 mb-2">
          <Button
            variant={language === "en" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setLanguage("en")}
            data-testid="button-lang-en"
          >
            EN
          </Button>
          <Button
            variant={language === "hi" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setLanguage("hi")}
            data-testid="button-lang-hi"
          >
            HI
          </Button>
          <Languages className="w-4 h-4 text-muted-foreground ml-auto" />
        </div>

        <div className="flex items-center gap-3 px-2 py-2">
          <Avatar className="h-8 w-8">
            <AvatarImage src={user?.profileImageUrl || undefined} />
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-sm font-medium truncate" data-testid="text-user-name">
              {user?.firstName || user?.email || "User"}
            </span>
            <span className="text-xs text-muted-foreground truncate" data-testid="text-user-email">
              {user?.email || ""}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => logout()}
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
