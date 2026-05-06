import { useState, useEffect, useMemo, useCallback } from "react";
import { Outlet, useLocation, useNavigate, Link } from "react-router";
import {
  LayoutDashboard,
  GraduationCap,
  Building2,
  Layers,
  ClipboardCheck,
  FileText,
  CreditCard,
  BarChart3,
  Megaphone,
  BookOpen,
  MessageCircle,
  Bell,
  ChevronLeft,
  ChevronRight,
  Menu,
  LogOut,
  Settings as SettingsIcon,
  Users as UsersIcon,
  UserCheck,
  AlertTriangle,
  CheckCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/auth";
import { api } from "@/api";
import { ROUTES } from "@/constants";
import { useTranslation } from "@/i18n";
import { FeeDueBanner } from "@/components/FeeDueBanner";
import type { LucideIcon } from "lucide-react";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface NavItem {
  label: string;
  icon: LucideIcon;
  path: string;
}

interface UserProfile {
  full_name?: string;
  email?: string;
  role?: string;
  branch_name?: string;
  branch_id?: string;
}

interface NotificationItem {
  id: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = Math.floor((now - then) / 1000);
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 172800) return "Yesterday";
  const d = new Date(dateStr);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function getNotifIcon(type: string) {
  switch (type) {
    case "announcement": return { icon: Megaphone, color: "text-indigo-500", bg: "bg-indigo-500/10" };
    case "fee_reminder": return { icon: CreditCard, color: "text-amber-500", bg: "bg-amber-500/10" };
    case "fee_overdue": return { icon: CreditCard, color: "text-red-500", bg: "bg-red-500/10" };
    case "absence_alert": return { icon: AlertTriangle, color: "text-orange-500", bg: "bg-orange-500/10" };
    case "weekly_report": return { icon: BarChart3, color: "text-emerald-500", bg: "bg-emerald-500/10" };
    default: return { icon: Bell, color: "text-muted-foreground", bg: "bg-muted" };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Nav items config per role
// ═══════════════════════════════════════════════════════════════════════════════

function getNavItems(role: string, t: (key: string) => string): NavItem[] {
  switch (role) {
    case "superadmin":
      return [
        { label: t("nav.dashboard"), icon: LayoutDashboard, path: ROUTES.ADMIN_DASHBOARD },
        { label: t("nav.students"), icon: GraduationCap, path: ROUTES.ADMIN_STUDENTS },
        { label: t("nav.teachers"), icon: UsersIcon, path: ROUTES.ADMIN_TEACHERS },
        { label: t("nav.parents"), icon: UserCheck, path: ROUTES.ADMIN_PARENTS },
        { label: t("nav.branches"), icon: Building2, path: ROUTES.ADMIN_BRANCHES },
        { label: t("nav.batches"), icon: Layers, path: ROUTES.ADMIN_BATCHES },
        { label: t("nav.attendance"), icon: ClipboardCheck, path: ROUTES.ADMIN_ATTENDANCE },
        { label: t("nav.tests"), icon: FileText, path: ROUTES.ADMIN_TESTS },
        { label: t("nav.feeManagement"), icon: CreditCard, path: ROUTES.ADMIN_FEES },
        { label: t("fees.feePlans"), icon: CreditCard, path: ROUTES.ADMIN_FEE_PLANS },
        { label: t("nav.feeReports"), icon: BarChart3, path: ROUTES.ADMIN_FEE_REPORTS },
        { label: t("nav.announcements"), icon: Megaphone, path: ROUTES.ADMIN_ANNOUNCEMENTS },
        { label: t("nav.userManagement"), icon: UsersIcon, path: ROUTES.ADMIN_USER_MANAGEMENT },
        { label: t("nav.batchManagement"), icon: Layers, path: ROUTES.ADMIN_BATCH_MANAGEMENT },
        { label: t("nav.settings"), icon: SettingsIcon, path: ROUTES.ADMIN_SETTINGS },
      ];
    case "teacher":
      return [
        { label: t("nav.dashboard"), icon: LayoutDashboard, path: ROUTES.TEACHER_DASHBOARD },
        { label: t("nav.myBatches"), icon: Layers, path: ROUTES.TEACHER_BATCHES },
        { label: t("nav.attendance"), icon: ClipboardCheck, path: ROUTES.TEACHER_ATTENDANCE },
        { label: t("nav.assignments"), icon: BookOpen, path: ROUTES.TEACHER_ASSIGNMENTS },
        { label: t("nav.testsAndScores"), icon: FileText, path: ROUTES.TEACHER_TESTS },
        { label: t("nav.doubtForum"), icon: MessageCircle, path: ROUTES.TEACHER_DOUBTS },
      ];
    case "student":
      return [
        { label: t("nav.dashboard"), icon: LayoutDashboard, path: ROUTES.STUDENT_DASHBOARD },
        { label: t("nav.myAttendance"), icon: ClipboardCheck, path: ROUTES.STUDENT_ATTENDANCE },
        { label: t("nav.assignments"), icon: BookOpen, path: ROUTES.STUDENT_ASSIGNMENTS },
        { label: t("nav.testsAndScores"), icon: FileText, path: ROUTES.STUDENT_TESTS },
        { label: t("fees.myFees"), icon: CreditCard, path: ROUTES.STUDENT_FEES },
        { label: t("nav.doubtForum"), icon: MessageCircle, path: ROUTES.STUDENT_DOUBTS },
      ];
    case "parent":
      return [
        { label: t("nav.dashboard"), icon: LayoutDashboard, path: ROUTES.PARENT_DASHBOARD },
        { label: t("nav.childsAttendance"), icon: ClipboardCheck, path: ROUTES.PARENT_ATTENDANCE },
        { label: t("nav.testsAndScores"), icon: FileText, path: ROUTES.PARENT_TESTS },
        { label: t("nav.assignments"), icon: BookOpen, path: ROUTES.PARENT_ASSIGNMENTS },
        { label: t("fees.childFees"), icon: CreditCard, path: ROUTES.PARENT_FEES },
        { label: t("nav.notificationsAlerts"), icon: Bell, path: ROUTES.PARENT_NOTIFICATIONS },
      ];
    default:
      return [];
  }
}

function getRoleColor(role: string): string {
  switch (role) {
    case "superadmin": return "text-indigo-600 bg-indigo-100 dark:text-indigo-400 dark:bg-indigo-950/50";
    case "teacher": return "text-emerald-600 bg-emerald-100 dark:text-emerald-400 dark:bg-emerald-950/50";
    case "student": return "text-blue-600 bg-blue-100 dark:text-blue-400 dark:bg-blue-950/50";
    case "parent": return "text-purple-600 bg-purple-100 dark:text-purple-400 dark:bg-purple-950/50";
    default: return "text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-900/50";
  }
}

function getAvatarColor(role: string): string {
  switch (role) {
    case "superadmin": return "bg-gradient-to-br from-indigo-500 to-purple-600";
    case "teacher": return "bg-gradient-to-br from-emerald-500 to-teal-600";
    case "student": return "bg-gradient-to-br from-blue-500 to-cyan-600";
    case "parent": return "bg-gradient-to-br from-purple-500 to-pink-600";
    default: return "bg-gradient-to-br from-gray-500 to-gray-600";
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// AppShell Component
// ═══════════════════════════════════════════════════════════════════════════════

export function AppShell() {
  const { authState, logout } = useAuth();
  const { t, language, changeLanguage } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const userRole = authState.user?.role ?? "";
  const navItems = useMemo(() => getNavItems(userRole, t), [userRole, t]);

  // Fetch user profile
  useEffect(() => {
    let cancelled = false;
    const fetchProfile = async () => {
      try {
        const data = await api<UserProfile>("/profile/me");
        if (!cancelled && data) {
          setProfile(data);
        }
      } catch (err) {
        console.warn("Failed to fetch profile:", err);
      }
    };
    void fetchProfile();
    return () => { cancelled = true; };
  }, []);

  // Fetch unread notification count with polling every 60s
  const fetchUnreadCount = useCallback(async () => {
    try {
      const data = await api<{ count: number }>("/notifications/unread-count");
      if (data) {
        setUnreadCount(data.count ?? 0);
      }
    } catch {
      // silently fail - notifications may not be set up yet
    }
  }, []);

  useEffect(() => {
    void fetchUnreadCount();
    const interval = setInterval(() => {
      void fetchUnreadCount();
    }, 60000);
    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

  // Fetch notifications when popover opens
  const fetchNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await api<{ data: NotificationItem[] }>("/notifications?limit=10");
      setNotifications(res?.data ?? []);
    } catch {
      setNotifications([]);
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    if (notifOpen) {
      void fetchNotifications();
    }
  }, [notifOpen, fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await api("/notifications/read-all", undefined, { method: "PUT" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // silently fail
    }
  };

  const handleNotifClick = async (notif: NotificationItem) => {
    // Mark as read
    if (!notif.isRead) {
      try {
        await api(`/notifications/${notif.id}/read`, undefined, { method: "PUT" });
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // silently fail
      }
    }
    // Navigate based on type and role
    setNotifOpen(false);
    if (notif.type === "fee_reminder" || notif.type === "fee_overdue") {
      if (userRole === "parent") void navigate(ROUTES.PARENT_FEES);
      else if (userRole === "student") void navigate(ROUTES.STUDENT_FEES);
    } else if (notif.type === "absence_alert") {
      if (userRole === "parent") void navigate(ROUTES.PARENT_ATTENDANCE);
    } else if (notif.type === "weekly_report") {
      if (userRole === "parent") void navigate(ROUTES.PARENT_NOTIFICATIONS);
    }
  };

  // Close mobile sheet on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const displayName = profile?.full_name ?? profile?.email ?? "User";
  const displayRole = t(`roles.${userRole}`) !== `roles.${userRole}` ? t(`roles.${userRole}`) : userRole;
  const displayInitial = displayName.charAt(0).toUpperCase();

  const handleLogout = () => {
    logout();
    void navigate(ROUTES.HOME);
  };

  // ─── Nav Link Component ──────────────────────────────────────────────
  function NavLink({ item, showLabel = true }: { item: NavItem; showLabel?: boolean }) {
    const isActive = location.pathname === item.path;
    const Icon = item.icon;

    const link = (
      <Link
        to={item.path}
        className={`
          group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium
          transition-all duration-200 
          ${isActive
            ? "bg-primary/10 text-primary border-l-[3px] border-primary shadow-sm shadow-primary/5"
            : "text-muted-foreground hover:bg-muted/80 hover:text-foreground border-l-[3px] border-transparent"
          }
        `}
      >
        <Icon className={`w-5 h-5 flex-shrink-0 transition-colors duration-200 ${isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}`} />
        {showLabel && (
          <span className="truncate transition-opacity duration-200">{item.label}</span>
        )}
        {isActive && (
          <div className="absolute right-2 w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
        )}
      </Link>
    );

    if (!showLabel) {
      return (
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>{link}</TooltipTrigger>
          <TooltipContent side="right" className="font-medium">
            {item.label}
          </TooltipContent>
        </Tooltip>
      );
    }

    return link;
  }

  // ─── Sidebar Content ─────────────────────────────────────────────────
  function SidebarContent({ isMobile = false }: { isMobile?: boolean }) {
    const showLabels = isMobile || !collapsed;
    return (
      <nav className="flex flex-col gap-1 px-3 py-4">
        {navItems.map((item) => (
          <NavLink key={item.path} item={item} showLabel={showLabels} />
        ))}
      </nav>
    );
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        {/* ══════════════ HEADER ══════════════ */}
        <header className="fixed top-0 left-0 right-0 z-50 h-16 border-b border-border/50 backdrop-blur-xl bg-background/80">
          <div className="flex h-full items-center justify-between px-4">
            {/* Left: Mobile menu + Logo */}
            <div className="flex items-center gap-3">
              {/* Mobile hamburger */}
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="md:hidden h-9 w-9">
                    <Menu className="w-5 h-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-72 p-0">
                  <SheetHeader className="p-4 border-b border-border/50">
                    <SheetTitle className="text-lg font-bold bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
                      ExamEdge Academy
                    </SheetTitle>
                  </SheetHeader>
                  <SidebarContent isMobile />
                </SheetContent>
              </Sheet>

              {/* Logo */}
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                  <span className="text-sm font-black text-white tracking-tighter">EE</span>
                </div>
                <span className="hidden sm:inline text-lg font-bold bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
                  ExamEdge Academy
                </span>
              </div>
            </div>

            {/* Right: Branch badge + Language + Notifications + User */}
            <div className="flex items-center gap-2">
              {/* Branch badge */}
              {profile?.branch_name && (
                <Badge variant="outline" className="hidden sm:flex text-xs font-medium">
                  <Building2 className="w-3 h-3 mr-1" />
                  {profile.branch_name}
                </Badge>
              )}

              {/* Language toggle */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void changeLanguage(language === "en" ? "hi" : "en")}
                className="h-8 px-2.5 rounded-full text-xs font-semibold border border-border/50 hover:border-primary/30 transition-all"
              >
                {language === "en" ? "हिं" : "EN"}
              </Button>

              {/* Notification bell */}
              <Popover open={notifOpen} onOpenChange={setNotifOpen}>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative h-9 w-9">
                    <Bell className={`w-5 h-5 ${unreadCount > 0 ? "animate-[bellRing_2s_ease-in-out_infinite]" : ""}`} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white animate-pulse">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-96 p-0 max-h-[500px] flex flex-col">
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
                    <h3 className="font-semibold text-sm">{t("notifications.title")}</h3>
                    {unreadCount > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleMarkAllRead()}
                        className="h-7 text-xs text-primary hover:text-primary/80 gap-1"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        {t("notifications.markAllRead")}
                      </Button>
                    )}
                  </div>
                  {/* Notification list */}
                  <div className="flex-1 overflow-y-auto max-h-[380px]">
                    {notifLoading ? (
                      <div className="p-4 space-y-3">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="flex gap-3">
                            <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
                            <div className="flex-1 space-y-1.5">
                              <Skeleton className="h-3 w-3/4" />
                              <Skeleton className="h-2.5 w-full" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 px-4">
                        <div className="w-12 h-12 rounded-xl bg-muted/50 flex items-center justify-center mb-3">
                          <Bell className="w-6 h-6 text-muted-foreground" />
                        </div>
                        <p className="text-sm font-medium text-foreground">{t("notifications.empty")}</p>
                        <p className="text-xs text-muted-foreground mt-1">{t("notifications.emptyDescription")}</p>
                      </div>
                    ) : (
                      <div>
                        {notifications.map((notif) => {
                          const meta = getNotifIcon(notif.type);
                          const NIcon = meta.icon;
                          return (
                            <button
                              key={notif.id}
                              onClick={() => void handleNotifClick(notif)}
                              className={`w-full text-left flex gap-3 px-4 py-3 transition-colors hover:bg-muted/50 ${
                                !notif.isRead ? "bg-primary/[0.04]" : ""
                              }`}
                            >
                              <div className={`w-8 h-8 rounded-lg ${meta.bg} flex items-center justify-center shrink-0 mt-0.5`}>
                                <NIcon className={`w-4 h-4 ${meta.color}`} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  {!notif.isRead && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                                  )}
                                  <p className={`text-sm truncate ${!notif.isRead ? "font-semibold" : "font-medium"} text-foreground`}>
                                    {notif.title}
                                  </p>
                                </div>
                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                  {notif.message}
                                </p>
                                <p className="text-[10px] text-muted-foreground/70 mt-1">
                                  {timeAgo(notif.createdAt)}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {/* Footer */}
                  <Separator />
                  <div className="p-2">
                    <Button
                      variant="ghost"
                      className="w-full text-primary text-sm font-medium h-9 rounded-lg"
                      onClick={() => {
                        setNotifOpen(false);
                        void navigate(ROUTES.NOTIFICATIONS);
                      }}
                    >
                      {t("notifications.viewAll")}
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>

              {/* User avatar dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full p-0">
                    <Avatar className={`h-8 w-8 ${getAvatarColor(userRole)} border-2 border-background shadow-md`}>
                      <AvatarFallback className="bg-transparent text-white font-bold text-sm">
                        {displayInitial}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="flex flex-col gap-1">
                    <span className="font-semibold truncate">{displayName}</span>
                    <Badge className={`w-fit text-[10px] px-1.5 py-0 ${getRoleColor(userRole)}`} variant="secondary">
                      {displayRole}
                    </Badge>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    className="text-destructive focus:text-destructive cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    {t("common.logout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* ══════════════ SIDEBAR (Desktop) ══════════════ */}
        <aside
          className={`
            fixed top-16 left-0 bottom-0 z-40 hidden md:flex flex-col
            border-r border-border/50 backdrop-blur-xl bg-background/95
            transition-all duration-300 ease-in-out
            ${collapsed ? "w-[72px]" : "w-[260px]"}
          `}
        >
          {/* Collapse toggle */}
          <div className={`flex items-center px-3 pt-3 ${collapsed ? "justify-center" : "justify-end"}`}>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed(!collapsed)}
              className="h-7 w-7 rounded-lg hover:bg-muted"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </Button>
          </div>

          {/* Navigation */}
          <div className="flex-1 overflow-y-auto">
            <SidebarContent />
          </div>
        </aside>

        {/* ══════════════ CONTENT AREA ══════════════ */}
        <main
          className={`
            pt-16 min-h-screen transition-all duration-300 ease-in-out
            ${collapsed ? "md:pl-[72px]" : "md:pl-[260px]"}
          `}
        >
          <div className="h-[calc(100vh-4rem)] overflow-y-auto">
            <div className="p-4 sm:p-6">
              {/* Fee banner for students and parents */}
              {(userRole === "student" || userRole === "parent") && <FeeDueBanner />}

              {/* Child route content */}
              <Outlet />
            </div>

            {/* Footer */}
            <footer className="py-4 text-center border-t border-border/30 mt-8">
              <p className="text-sm text-muted-foreground">
                {t("common.poweredBy")}
              </p>
            </footer>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
