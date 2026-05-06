import { useState, useMemo } from "react";
import { Outlet, useLocation, Link } from "react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  ScrollText,
  Coins,
  Settings as SettingsIcon,
  Users as UsersIcon,
  Globe,
  Search,
  Menu,
  ChevronLeft,
  LogOut,
  ArrowLeftRight,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/auth";
import { useTranslation } from "@/lib/i18n";
import { ROUTES, ROLES } from "@/constants";
import { Button } from "@/components/ui/button";
import GlobalSearch from "@/components/search/GlobalSearch";
import NotificationBell from "@/components/notifications/NotificationBell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// ═══════════════════════════════════════════════════════════════════════════════
// NAV ITEMS CONFIG
// ═══════════════════════════════════════════════════════════════════════════════

interface NavItem {
  labelKey: string;
  path: string;
  icon: React.ElementType;
  roles: string[]; // empty = all roles
}

const ALL_ROLES = [
  ROLES.FIRM_ADMIN,
  ROLES.LEAD_ANALYST,
  ROLES.JUNIOR_ANALYST,
  ROLES.COMPLIANCE_OFFICER,
  ROLES.VIEWER,
];

const NAV_ITEMS: NavItem[] = [
  {
    labelKey: "nav.dashboard",
    path: ROUTES.DASHBOARD,
    icon: LayoutDashboard,
    roles: ALL_ROLES,
  },
  {
    labelKey: "nav.cases",
    path: ROUTES.CASES,
    icon: Briefcase,
    roles: [ROLES.FIRM_ADMIN, ROLES.LEAD_ANALYST, ROLES.JUNIOR_ANALYST],
  },
  {
    labelKey: "nav.reports",
    path: ROUTES.REPORTS,
    icon: FileText,
    roles: [
      ROLES.FIRM_ADMIN,
      ROLES.LEAD_ANALYST,
      ROLES.JUNIOR_ANALYST,
      ROLES.COMPLIANCE_OFFICER,
    ],
  },
  {
    labelKey: "nav.audit_trail",
    path: ROUTES.AUDIT_TRAIL,
    icon: ScrollText,
    roles: [ROLES.FIRM_ADMIN, ROLES.COMPLIANCE_OFFICER],
  },
  {
    labelKey: "nav.credit_management",
    path: ROUTES.CREDITS,
    icon: Coins,
    roles: [ROLES.FIRM_ADMIN],
  },
  {
    labelKey: "nav.workspace_settings",
    path: ROUTES.SETTINGS,
    icon: SettingsIcon,
    roles: [ROLES.FIRM_ADMIN],
  },
  {
    labelKey: "nav.team_management",
    path: ROUTES.TEAM,
    icon: UsersIcon,
    roles: [ROLES.FIRM_ADMIN],
  },
];

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function getInitials(name?: string | null): string {
  if (!name) return "U";
  return name
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getRoleLabel(role?: string | null): string {
  switch (role) {
    case ROLES.FIRM_ADMIN:
      return "Firm Admin";
    case ROLES.LEAD_ANALYST:
      return "Lead Analyst";
    case ROLES.JUNIOR_ANALYST:
      return "Junior Analyst";
    case ROLES.COMPLIANCE_OFFICER:
      return "Compliance Officer";
    case ROLES.VIEWER:
      return "Viewer";
    default:
      return role ?? "Member";
  }
}

function getPageTitle(pathname: string, t: (key: string) => string): string {
  const map: Record<string, string> = {
    [ROUTES.DASHBOARD]: t("nav.dashboard"),
    [ROUTES.CASES]: t("nav.cases"),
    [ROUTES.REPORTS]: t("nav.reports"),
    [ROUTES.AUDIT_TRAIL]: t("nav.audit_trail"),
    [ROUTES.CREDITS]: t("nav.credit_management"),
    [ROUTES.SETTINGS]: t("nav.workspace_settings"),
    [ROUTES.TEAM]: t("nav.team_management"),
  };
  return map[pathname] ?? t("nav.dashboard");
}

// ═══════════════════════════════════════════════════════════════════════════════
// SIDEBAR NAV LINK
// ═══════════════════════════════════════════════════════════════════════════════

function SidebarNavLink({
  item,
  isActive,
  collapsed,
  t,
  onClick,
}: {
  item: NavItem;
  isActive: boolean;
  collapsed: boolean;
  t: (key: string) => string;
  onClick?: () => void;
}) {
  const Icon = item.icon;
  const label = t(item.labelKey);

  const linkContent = (
    <Link
      to={item.path}
      onClick={onClick}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
        isActive
          ? "bg-blue-500/15 text-blue-400 shadow-sm shadow-blue-500/20"
          : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
      )}
    >
      {isActive && (
        <motion.div
          layoutId="sidebar-active-pill"
          className="absolute inset-0 rounded-xl bg-blue-500/10 border border-blue-500/20"
          transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
        />
      )}
      <Icon
        className={cn(
          "relative z-10 h-5 w-5 shrink-0 transition-colors",
          isActive ? "text-blue-400" : "text-slate-500 group-hover:text-slate-300"
        )}
      />
      {!collapsed && (
        <span className="relative z-10 truncate">{label}</span>
      )}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
        <TooltipContent side="right" className="bg-slate-800 text-slate-100 border-slate-700">
          {label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return linkContent;
}

// ═══════════════════════════════════════════════════════════════════════════════
// APPSHELL COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function AppShell() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { workspace, workspaceUser, logout } = useAuth();
  const { t, language, setLanguage } = useTranslation();

  const userRole = workspace?.role ?? "";
  const userName = workspaceUser?.name ?? workspaceUser?.email ?? "User";
  const userEmail = workspaceUser?.email ?? "";
  const workspaceName = workspace?.name ?? "Workspace";

  const visibleNavItems = useMemo(() => {
    return NAV_ITEMS.filter(
      (item) => item.roles.length === 0 || item.roles.includes(userRole)
    );
  }, [userRole]);

  const pageTitle = getPageTitle(location.pathname, t);

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "hi" : "en");
  };

  // ═══════════════════════════════════════════════════════════════════════
  // SIDEBAR CONTENT (shared between desktop and mobile)
  // ═══════════════════════════════════════════════════════════════════════

  const sidebarContent = (mobile = false) => (
    <div className="flex h-full flex-col">
      {/* Logo + Workspace */}
      <div className={cn("flex items-center gap-3 px-4 pt-6 pb-4", mobile ? "" : sidebarCollapsed ? "justify-center" : "")}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 shadow-lg shadow-blue-500/25">
          <Shield className="h-5 w-5 text-white" />
        </div>
        {(!sidebarCollapsed || mobile) && (
          <motion.div
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: "auto" }}
            exit={{ opacity: 0, width: 0 }}
            className="overflow-hidden"
          >
            <h1 className="text-lg font-bold bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent leading-tight">
              VettAI
            </h1>
            <p className="text-[10px] text-slate-500 truncate max-w-[140px]">
              {workspaceName}
            </p>
          </motion.div>
        )}
      </div>

      {/* Divider */}
      <div className="mx-4 h-px bg-gradient-to-r from-transparent via-slate-700/50 to-transparent" />

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {visibleNavItems.map((item) => {
          // Use startsWith for sub-route matching (e.g., /cases/:id highlights /cases)
          // But use exact match for dashboard to avoid false positives
          const isActive =
            item.path === ROUTES.DASHBOARD
              ? location.pathname === item.path
              : location.pathname === item.path ||
                location.pathname.startsWith(item.path + "/");
          return (
            <SidebarNavLink
              key={item.path}
              item={item}
              isActive={isActive}
              collapsed={!mobile && sidebarCollapsed}
              t={t}
              onClick={mobile ? () => setMobileMenuOpen(false) : undefined}
            />
          );
        })}
      </nav>

      {/* Divider */}
      <div className="mx-4 h-px bg-gradient-to-r from-transparent via-slate-700/50 to-transparent" />

      {/* User Info */}
      <div className={cn("p-4", !mobile && sidebarCollapsed ? "flex justify-center" : "")}>
        <div
          className={cn(
            "flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/5",
            !mobile && sidebarCollapsed ? "justify-center" : ""
          )}
        >
          <Avatar className="h-9 w-9 shrink-0 border border-slate-700">
            <AvatarFallback className="bg-gradient-to-br from-blue-600 to-purple-600 text-white text-xs font-semibold">
              {getInitials(userName)}
            </AvatarFallback>
          </Avatar>
          {(!sidebarCollapsed || mobile) && (
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-200 truncate">
                {userName}
              </p>
              <Badge
                variant="outline"
                className="mt-0.5 text-[10px] px-1.5 py-0 border-blue-500/30 text-blue-400 bg-blue-500/10"
              >
                {getRoleLabel(userRole)}
              </Badge>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="dark flex h-screen overflow-hidden bg-slate-950">
      {/* ═══════════════ DESKTOP SIDEBAR ═══════════════ */}
      <motion.aside
        animate={{ width: sidebarCollapsed ? 72 : 280 }}
        transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
        className="relative hidden lg:flex flex-col border-r border-white/[0.06] bg-slate-900/80 backdrop-blur-xl"
      >
        {/* Subtle gradient overlay */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-blue-500/[0.02] to-transparent" />
        <div className="relative z-10 h-full">
          {sidebarContent(false)}
        </div>

        {/* Collapse toggle */}
        <button
          onClick={() => setSidebarCollapsed((p) => !p)}
          className="absolute -right-3 top-20 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-slate-400 shadow-md transition-all hover:bg-slate-700 hover:text-slate-200"
        >
          <motion.div
            animate={{ rotate: sidebarCollapsed ? 180 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </motion.div>
        </button>
      </motion.aside>

      {/* ═══════════════ MOBILE SIDEBAR (Sheet) ═══════════════ */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          side="left"
          className="w-[280px] border-r border-white/[0.06] bg-slate-900 p-0"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
          </SheetHeader>
          {sidebarContent(true)}
        </SheetContent>
      </Sheet>

      {/* ═══════════════ MAIN AREA ═══════════════ */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* ═══════════════ HEADER ═══════════════ */}
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-white/[0.06] bg-slate-950/80 backdrop-blur-xl px-4 lg:px-6">
          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden text-slate-400 hover:text-slate-200 hover:bg-white/5"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>

          {/* Breadcrumb */}
          <Breadcrumb className="hidden sm:flex">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to={ROUTES.DASHBOARD} className="text-slate-500 hover:text-slate-300 text-xs">
                    {workspaceName}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="text-slate-600" />
              <BreadcrumbItem>
                <BreadcrumbPage className="text-slate-200 text-xs font-medium">
                  {pageTitle}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          {/* Search (center) */}
          <div className="flex-1 flex justify-center max-w-md mx-auto">
            <div className="relative w-full hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder={t("shell.search_placeholder")}
                readOnly
                className="w-full h-9 rounded-xl border border-white/[0.06] bg-white/[0.03] pl-9 pr-4 text-sm text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-blue-500/30 focus:bg-white/[0.05] transition-colors cursor-pointer"
                onClick={() => {
                  // Dispatch Cmd+K to open global search
                  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
                }}
              />
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-medium text-slate-600 border border-slate-700/50 rounded px-1.5 py-0.5 bg-slate-800/50">
                ⌘K
              </kbd>
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-1">
            {/* Notifications */}
            <NotificationBell />

            {/* Language toggle */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleLanguage}
                  className="text-slate-400 hover:text-slate-200 hover:bg-white/5"
                >
                  <Globe className="h-4.5 w-4.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className="bg-slate-800 text-slate-100 border-slate-700">
                {language === "en" ? "हिंदी" : "English"}
              </TooltipContent>
            </Tooltip>

            {/* User menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-white/5 focus:outline-none">
                  <Avatar className="h-8 w-8 border border-slate-700">
                    <AvatarFallback className="bg-gradient-to-br from-blue-600 to-purple-600 text-white text-xs font-semibold">
                      {getInitials(userName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden lg:block text-sm text-slate-300 font-medium max-w-[100px] truncate">
                    {userName}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-56 bg-slate-900 border-slate-700/50 text-slate-200"
              >
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium text-slate-100 truncate">
                      {userName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{userEmail}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-slate-700/50" />
                <DropdownMenuGroup>
                  <DropdownMenuItem className="text-slate-300 focus:bg-white/5 focus:text-slate-100 cursor-pointer">
                    <ArrowLeftRight className="mr-2 h-4 w-4 text-slate-500" />
                    {t("shell.switch_workspace")}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator className="bg-slate-700/50" />
                <DropdownMenuItem
                  onClick={logout}
                  className="text-red-400 focus:bg-red-500/10 focus:text-red-300 cursor-pointer"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  {t("btn.sign_out")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* ═══════════════ MAIN CONTENT ═══════════════ */}
        <main className="flex-1 overflow-y-auto bg-slate-950">
          {/* Subtle gradient background */}
          <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-blue-500/[0.02] via-transparent to-purple-500/[0.02]" />

          <div className="relative z-10 p-4 lg:p-6 max-w-7xl mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Global Search - always rendered for keyboard shortcut listener */}
      <GlobalSearch />
    </div>
  );
}
