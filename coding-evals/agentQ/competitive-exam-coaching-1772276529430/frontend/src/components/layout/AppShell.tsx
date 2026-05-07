// src/components/layout/AppShell.tsx
//
// Main application shell with sidebar navigation, header, and content area.

import { useState, useEffect, useMemo, useCallback } from "react";
import { Outlet, useNavigate, useLocation, Link } from "react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth, useCurrentUser } from "@/auth";
import type { AppRole } from "@/auth";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  GraduationCap,
  Menu,
  Bell,
  LogOut,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Calendar,
  ClipboardCheck,
  FileText,
  CreditCard,
  BookOpen,
  MessageSquare,
  ClipboardList,
  TrendingUp,
  Settings,
  Building2,
  Users as UsersIcon,
  User as UserIcon,
  DoorOpen,
  Layers,
} from "lucide-react";
import { useNotificationStore } from "@/stores/notificationStore";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";

// ═══════════════════════════════════════════════════════════════════════════════
// NAVIGATION CONFIG
// ═══════════════════════════════════════════════════════════════════════════════

interface NavItem {
  icon: React.ElementType;
  label: string;
  path: string;
  roles: AppRole[];
}

const NAV_ITEMS: NavItem[] = [
  { icon: LayoutDashboard, label: "Dashboard", path: ROUTES.DASHBOARD, roles: ["superadmin", "admin", "teacher", "student", "parent"] },
  { icon: UsersIcon, label: "Users", path: ROUTES.USERS, roles: ["superadmin", "admin"] },
  { icon: Building2, label: "Branches", path: ROUTES.BRANCHES, roles: ["superadmin", "admin"] },
  { icon: BookOpen, label: "Subjects", path: ROUTES.SUBJECTS, roles: ["superadmin", "admin"] },
  { icon: DoorOpen, label: "Rooms", path: ROUTES.ROOMS, roles: ["superadmin", "admin"] },
  { icon: Layers, label: "Batches", path: ROUTES.BATCHES, roles: ["superadmin", "admin", "teacher"] },
  { icon: Calendar, label: "Class Schedule", path: ROUTES.SCHEDULE, roles: ["superadmin", "admin", "teacher", "student"] },
  // Attendance: role-specific links
  { icon: ClipboardCheck, label: "Attendance", path: ROUTES.ATTENDANCE_ADMIN, roles: ["superadmin", "admin"] },
  { icon: ClipboardCheck, label: "Mark Attendance", path: ROUTES.ATTENDANCE_MARK, roles: ["teacher"] },
  { icon: ClipboardCheck, label: "My Attendance", path: ROUTES.MY_ATTENDANCE, roles: ["student"] },
  { icon: ClipboardCheck, label: "Child Attendance", path: ROUTES.CHILD_ATTENDANCE, roles: ["parent"] },
  { icon: FileText, label: "Tests & Scores", path: ROUTES.TESTS, roles: ["superadmin", "admin", "teacher", "student", "parent"] },
  { icon: TrendingUp, label: "Performance", path: ROUTES.PERFORMANCE, roles: ["superadmin", "admin", "teacher", "student", "parent"] },
  { icon: CreditCard, label: "Fee Management", path: ROUTES.FEES, roles: ["superadmin", "admin", "parent", "student"] },
  { icon: BookOpen, label: "Study Materials", path: ROUTES.MATERIALS, roles: ["superadmin", "admin", "teacher", "student"] },
  { icon: ClipboardList, label: "Assignments", path: ROUTES.ASSIGNMENTS, roles: ["student"] },
  { icon: MessageSquare, label: "Messages", path: ROUTES.MESSAGES, roles: ["superadmin", "admin", "teacher", "parent"] },
  { icon: Bell, label: "Notifications", path: ROUTES.NOTIFICATIONS, roles: ["superadmin", "admin", "teacher", "student", "parent"] },
];

const ROLE_BADGE_COLORS: Record<string, string> = {
  superadmin: "bg-red-500/15 text-red-600 border-red-500/30",
  admin: "bg-purple-500/15 text-purple-600 border-purple-500/30",
  teacher: "bg-blue-500/15 text-blue-600 border-blue-500/30",
  student: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  parent: "bg-orange-500/15 text-orange-600 border-orange-500/30",
};

const ROLE_GRADIENT: Record<string, string> = {
  superadmin: "from-red-500 to-rose-600",
  admin: "from-purple-500 to-violet-600",
  teacher: "from-blue-500 to-indigo-600",
  student: "from-emerald-500 to-teal-600",
  parent: "from-orange-500 to-amber-600",
};

function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// ═══════════════════════════════════════════════════════════════════════════════
// SIDEBAR NAVIGATION
// ═══════════════════════════════════════════════════════════════════════════════

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onNavClick?: () => void;
}

function SidebarContent({ collapsed, onToggle, onNavClick }: SidebarProps) {
  const user = useCurrentUser();
  const location = useLocation();
  const navigate = useNavigate();

  const role = user?.role ?? "student";

  const filteredNav = useMemo(
    () => NAV_ITEMS.filter((item) => (item.roles as string[]).includes(role)),
    [role],
  );

  const handleNav = useCallback(
    (path: string) => {
      void navigate(path);
      onNavClick?.();
    },
    [navigate, onNavClick],
  );

  return (
    <div className="flex flex-col h-full">
      {/* User info */}
      {!collapsed && (
        <div className="p-5 pb-3">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "h-11 w-11 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-lg bg-gradient-to-br",
                ROLE_GRADIENT[role],
              )}
            >
              {getInitials(user?.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground truncate">
                {user?.fullName ?? "User"}
              </p>
              <Badge
                variant="outline"
                className={cn("text-[10px] px-1.5 py-0 font-medium capitalize", ROLE_BADGE_COLORS[role])}
              >
                {role}
              </Badge>
            </div>
          </div>
        </div>
      )}

      {collapsed && (
        <div className="flex justify-center py-4">
          <div
            className={cn(
              "h-9 w-9 rounded-lg flex items-center justify-center text-white font-bold text-xs shadow-md bg-gradient-to-br",
              ROLE_GRADIENT[role],
            )}
          >
            {getInitials(user?.fullName)}
          </div>
        </div>
      )}

      <Separator className="mx-3 opacity-50" />

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        <TooltipProvider delayDuration={0}>
          {filteredNav.map((item) => {
            const isActive =
              location.pathname === item.path ||
              (item.path !== ROUTES.DASHBOARD && location.pathname.startsWith(item.path));
            const Icon = item.icon;

            const navButton = (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group relative",
                  collapsed && "justify-center px-0",
                  isActive
                    ? "bg-primary/10 text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full bg-gradient-to-b from-indigo-500 to-purple-500"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <Icon
                  className={cn(
                    "shrink-0 transition-transform duration-200 group-hover:scale-110",
                    collapsed ? "h-5 w-5" : "h-4.5 w-4.5",
                    isActive ? "text-primary" : "",
                  )}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.path}>
                  <TooltipTrigger asChild>{navButton}</TooltipTrigger>
                  <TooltipContent side="right" sideOffset={8}>
                    {item.label}
                  </TooltipContent>
                </Tooltip>
              );
            }
            return navButton;
          })}
        </TooltipProvider>
      </nav>

      {/* Bottom section */}
      <div className="mt-auto px-2 pb-3 space-y-1">
        <Separator className="mx-1 mb-2 opacity-50" />
        <TooltipProvider delayDuration={0}>
          {(() => {
            const settingsBtn = (
              <button
                onClick={() => handleNav(ROUTES.SETTINGS)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all duration-200",
                  collapsed && "justify-center px-0",
                  location.pathname === ROUTES.SETTINGS && "bg-primary/10 text-primary",
                )}
              >
                <Settings className={cn("shrink-0", collapsed ? "h-5 w-5" : "h-4.5 w-4.5")} />
                {!collapsed && <span>Settings</span>}
              </button>
            );

            if (collapsed) {
              return (
                <Tooltip>
                  <TooltipTrigger asChild>{settingsBtn}</TooltipTrigger>
                  <TooltipContent side="right" sideOffset={8}>
                    Settings
                  </TooltipContent>
                </Tooltip>
              );
            }
            return settingsBtn;
          })()}
        </TooltipProvider>

        {/* Collapse toggle (desktop only) */}
        <button
          onClick={onToggle}
          className="hidden lg:flex w-full items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN APP SHELL
// ═══════════════════════════════════════════════════════════════════════════════

export function AppShell() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const user = useCurrentUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const role = user?.role ?? "student";

  // Notification polling
  const { messageCount, startPolling, stopPolling } = useNotificationStore();

  useEffect(() => {
    startPolling();
    return () => stopPolling();
  }, [startPolling, stopPolling]);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background">
      {/* Top accent bar */}
      <div className="h-[3px] w-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 shrink-0" />

      {/* Header */}
      <header className="h-16 shrink-0 border-b border-border/50 bg-background/80 backdrop-blur-xl flex items-center px-4 lg:px-6 z-30">
        {/* Left: Mobile hamburger + Brand */}
        <div className="flex items-center gap-3">
          {/* Mobile menu */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden h-9 w-9"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px] p-0">
              <SidebarContent
                collapsed={false}
                onToggle={() => {}}
                onNavClick={() => setMobileOpen(false)}
              />
            </SheetContent>
          </Sheet>

          <Link to={ROUTES.DASHBOARD} className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md shadow-indigo-500/25">
              <GraduationCap className="h-4.5 w-4.5 text-white" />
            </div>
            <span className="font-bold text-lg text-foreground hidden sm:block tracking-tight">
              SmartCoach <span className="text-primary/70">Academy</span>
            </span>
          </Link>
        </div>

        {/* Right: Messages + Notification + User menu */}
        <div className="ml-auto flex items-center gap-2">
          {/* Messages button */}
          <Button
            variant="ghost"
            size="icon"
            className="relative h-9 w-9"
            onClick={() => void navigate(ROUTES.MESSAGES)}
          >
            <MessageSquare className="h-4.5 w-4.5" />
            {messageCount > 0 && (
              <motion.span
                key={messageCount}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-0.5 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center ring-2 ring-background animate-pulse"
              >
                {messageCount > 99 ? "99+" : messageCount}
              </motion.span>
            )}
          </Button>

          {/* Notification dropdown */}
          <NotificationDropdown />

          {/* User dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl hover:bg-muted/60 transition-colors">
                <div
                  className={cn(
                    "h-8 w-8 rounded-lg flex items-center justify-center text-white font-semibold text-xs bg-gradient-to-br shadow-sm",
                    ROLE_GRADIENT[role],
                  )}
                >
                  {getInitials(user?.fullName)}
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-sm font-medium text-foreground leading-tight truncate max-w-[120px]">
                    {user?.fullName ?? "User"}
                  </p>
                  <p className="text-[11px] text-muted-foreground capitalize leading-tight">
                    {role}
                  </p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => void navigate(ROUTES.PROFILE)}>
                <UserIcon className="mr-2 h-4 w-4" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  logout();
                  void navigate(ROUTES.HOME);
                }}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Body: Sidebar + Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Desktop Sidebar */}
        <motion.aside
          initial={false}
          animate={{ width: sidebarCollapsed ? 72 : 264 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="hidden lg:flex flex-col shrink-0 border-r border-border/50 bg-background/95 backdrop-blur-xl overflow-hidden z-20"
        >
          <SidebarContent
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed((p) => !p)}
          />
        </motion.aside>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto">
          <div className="min-h-full flex flex-col">
            <div className="flex-1 p-4 lg:p-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                >
                  <Outlet />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Footer */}
            <footer className="py-4 px-6 text-center border-t border-border/30">
              <p className="text-xs text-muted-foreground">
                Powered by{" "}
                <span className="font-semibold bg-gradient-to-r from-indigo-500 to-purple-500 bg-clip-text text-transparent">
                  SmartCoach Academy
                </span>
              </p>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}

export default AppShell;
