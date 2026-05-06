import { useState, useEffect, useCallback } from "react";
import { Outlet, useLocation, useNavigate, Link } from "react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  TrendingUp,
  Shield,
  CreditCard,
  Users as UsersIcon,
  Settings,
  ChevronLeft,
  Bell,
  Search,
  LogOut,
  Menu,
  X,
  Globe,
  Building2,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/auth";
import { ROUTES, LOCAL_STORAGE_KEYS, ROLES } from "@/constants";
import { useTranslation } from "@/lib/i18n";
// Language type imported for type safety
import { useIsMobile } from "@/hooks/use-mobile";

// ═══════════════════════════════════════════════════════════════════════════════
// NAV ITEMS
// ═══════════════════════════════════════════════════════════════════════════════

interface NavItem {
  labelKey: string;
  icon: React.ElementType;
  path: string;
  roles?: string[];
}

const navItems: NavItem[] = [
  { labelKey: "nav.dashboard", icon: LayoutDashboard, path: ROUTES.DASHBOARD },
  {
    labelKey: "nav.cases",
    icon: Briefcase,
    path: ROUTES.CASES,
    roles: [ROLES.FIRM_ADMIN, ROLES.LEAD_ANALYST, ROLES.JUNIOR_ANALYST],
  },
  {
    labelKey: "nav.reports",
    icon: FileText,
    path: ROUTES.REPORTS,
    roles: [ROLES.FIRM_ADMIN, ROLES.LEAD_ANALYST, ROLES.JUNIOR_ANALYST, ROLES.COMPLIANCE_OFFICER],
  },
  {
    labelKey: "nav.simulations",
    icon: TrendingUp,
    path: "/simulations",
    roles: [ROLES.LEAD_ANALYST],
  },
  {
    labelKey: "nav.audit_trail",
    icon: Shield,
    path: ROUTES.AUDIT_TRAIL,
    roles: [ROLES.FIRM_ADMIN, ROLES.COMPLIANCE_OFFICER],
  },
  {
    labelKey: "nav.credit_management",
    icon: CreditCard,
    path: ROUTES.CREDITS,
    roles: [ROLES.FIRM_ADMIN],
  },
  {
    labelKey: "nav.team_management",
    icon: UsersIcon,
    path: ROUTES.TEAM,
    roles: [ROLES.FIRM_ADMIN],
  },
  {
    labelKey: "nav.workspace_settings",
    icon: Settings,
    path: ROUTES.SETTINGS,
    roles: [ROLES.FIRM_ADMIN],
  },
];

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function getInitials(name?: string): string {
  if (!name) return "U";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getRoleBadgeVariant(role?: string): "default" | "secondary" | "destructive" | "outline" {
  switch (role) {
    case ROLES.FIRM_ADMIN:
      return "default";
    case ROLES.LEAD_ANALYST:
      return "secondary";
    default:
      return "outline";
  }
}

function getPageTitle(pathname: string, t: (key: string) => string): string {
  if (pathname.startsWith("/cases/")) return t("nav.cases");
  if (pathname.startsWith("/reports/")) return t("nav.reports");

  const match = navItems.find((item) => item.path === pathname);
  return match ? t(match.labelKey) : "";
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { authState, logout, canAccess, switchWorkspace } = useAuth();
  const { t, language, setLanguage } = useTranslation();
  const isMobile = useIsMobile();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(LOCAL_STORAGE_KEYS.SIDEBAR_COLLAPSED) === "true";
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev: boolean) => {
      const next = !prev;
      try {
        localStorage.setItem(LOCAL_STORAGE_KEYS.SIDEBAR_COLLAPSED, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Close mobile menu on navigation
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    void navigate(ROUTES.HOME, { replace: true });
  };

  const userRole = authState.workspace?.role ?? authState.user?.role ?? "";
  const userName = authState.workspaceUser?.name ?? "User";
  const userEmail = authState.workspaceUser?.email ?? "";
  const workspaceName = authState.workspace?.name ?? "Workspace";

  const visibleNavItems = navItems.filter(
    (item) => !item.roles || canAccess(item.roles),
  );

  const pageTitle = getPageTitle(location.pathname, t);

  // ─────────────────────────────────────────────────────────────────────────
  // SIDEBAR CONTENT
  // ─────────────────────────────────────────────────────────────────────────

  const SidebarContent = ({ collapsed = false }: { collapsed?: boolean }) => (
    <div className="flex flex-col h-full">
      {/* Workspace header */}
      <div className="px-4 py-5 border-b border-white/5">
        <div className="h-1 w-8 rounded-full bg-gradient-to-r from-blue-500 to-cyan-500 mb-3" />
        {!collapsed && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <p className="text-white font-semibold text-sm truncate">
              {workspaceName}
            </p>
            <p className="text-white/30 text-xs mt-0.5 truncate">
              {t("onboarding.title")}
            </p>
          </motion.div>
        )}
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {visibleNavItems.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (item.path !== ROUTES.DASHBOARD &&
              location.pathname.startsWith(item.path));
          const Icon = item.icon;

          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group relative ${
                isActive
                  ? "bg-gradient-to-r from-blue-600/20 to-cyan-600/10 text-blue-300 border-l-2 border-blue-400"
                  : "text-white/50 hover:text-white/80 hover:bg-white/5"
              } ${collapsed ? "justify-center px-2" : ""}`}
            >
              <Icon className={`w-5 h-5 shrink-0 ${isActive ? "text-blue-400" : ""}`} />
              {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}

              {/* Tooltip for collapsed sidebar */}
              {collapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-slate-800 text-white text-xs rounded-md opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity whitespace-nowrap z-50">
                  {t(item.labelKey)}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      {!isMobile && (
        <div className="px-3 py-4 border-t border-white/5">
          <button
            onClick={toggleSidebar}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors text-xs"
          >
            <ChevronLeft
              className={`w-4 h-4 transition-transform duration-300 ${
                collapsed ? "rotate-180" : ""
              }`}
            />
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      )}
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      {!isMobile && (
        <motion.aside
          initial={false}
          animate={{ width: sidebarCollapsed ? 72 : 280 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          className="fixed left-0 top-0 h-full bg-slate-950 border-r border-white/5 z-40 overflow-hidden"
        >
          <SidebarContent collapsed={sidebarCollapsed} />
        </motion.aside>
      )}

      {/* Mobile Sidebar */}
      {isMobile && (
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent side="left" className="w-[280px] bg-slate-950 border-white/5 p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Navigation Menu</SheetTitle>
            </SheetHeader>
            <SidebarContent />
          </SheetContent>
        </Sheet>
      )}

      {/* Main content area */}
      <div
        className="flex-1 flex flex-col min-h-screen transition-all duration-300"
        style={{
          marginLeft: isMobile ? 0 : sidebarCollapsed ? 72 : 280,
        }}
      >
        {/* Header */}
        <header className="sticky top-0 z-30 h-16 bg-background/80 backdrop-blur-lg border-b border-border/50 flex items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            {isMobile && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden"
              >
                <Menu className="w-5 h-5" />
              </Button>
            )}
            <h1 className="text-lg font-semibold text-foreground">
              {pageTitle}
            </h1>
          </div>

          {/* Center - Search */}
          <div className="hidden md:flex flex-1 max-w-md mx-8">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder={t("shell.search_placeholder")}
                className="w-full h-9 rounded-lg border border-border/50 bg-muted/50 pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-ring/50 transition-all"
                readOnly
              />
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {/* Notifications */}
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="w-5 h-5 text-muted-foreground" />
              <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-blue-500 text-[10px] text-white flex items-center justify-center font-bold">
                0
              </span>
            </Button>

            {/* User dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex items-center gap-2 px-2 h-9"
                >
                  <Avatar className="w-7 h-7">
                    <AvatarFallback className="bg-gradient-to-br from-blue-600 to-cyan-600 text-white text-xs">
                      {getInitials(userName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden md:inline text-sm font-medium max-w-[120px] truncate">
                    {userName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground hidden md:inline" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>
                  <div>
                    <p className="font-medium">{userName}</p>
                    <p className="text-xs text-muted-foreground">{userEmail}</p>
                    <Badge
                      variant={getRoleBadgeVariant(userRole)}
                      className="mt-1 text-[10px]"
                    >
                      {t(`role.${userRole}`) || userRole}
                    </Badge>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                {/* Switch Workspace */}
                {(authState.workspaces?.length ?? 0) > 1 && (
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <Building2 className="w-4 h-4 mr-2" />
                      {t("shell.switch_workspace")}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      {(authState.workspaces ?? []).map((ws) => (
                        <DropdownMenuItem
                          key={ws.id}
                          onClick={() => void switchWorkspace(ws.id)}
                          className={
                            ws.id === authState.workspace?.id
                              ? "bg-accent"
                              : ""
                          }
                        >
                          {ws.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                )}

                {/* Language toggle */}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Globe className="w-4 h-4 mr-2" />
                    {t("shell.language")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuItem
                      onClick={() => setLanguage("en")}
                      className={language === "en" ? "bg-accent" : ""}
                    >
                      English
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setLanguage("hi")}
                      className={language === "hi" ? "bg-accent" : ""}
                    >
                      हिन्दी
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  {t("btn.sign_out")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
