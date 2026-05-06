import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/api";
import { useNotificationStore } from "@/stores/notificationStore";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Bell,
  CheckCircle,
  UserCheck,
  IndianRupee,
  TrendingDown,
  Loader2,
} from "lucide-react";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  referenceType: string | null;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationsResponse {
  data: NotificationItem[];
  total: number;
  page: number;
  limit: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatRelativeTime(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-GB");
}

function getTypeIcon(type: string) {
  switch (type) {
    case "attendance":
      return { Icon: UserCheck, color: "text-amber-500", bg: "bg-amber-500/10" };
    case "fee":
      return { Icon: IndianRupee, color: "text-rose-500", bg: "bg-rose-500/10" };
    case "score":
      return { Icon: TrendingDown, color: "text-orange-500", bg: "bg-orange-500/10" };
    default:
      return { Icon: Bell, color: "text-indigo-500", bg: "bg-indigo-500/10" };
  }
}

function getNavigationRoute(referenceType: string | null): string | null {
  switch (referenceType) {
    case "attendance":
      return ROUTES.ATTENDANCE;
    case "fee":
      return ROUTES.FEES;
    case "score":
      return ROUTES.TESTS;
    default:
      return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function NotificationDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const notificationCount = useNotificationStore((s) => s.notificationCount);
  const decrementNotificationCount = useNotificationStore((s) => s.decrementNotificationCount);
  const resetNotificationCount = useNotificationStore((s) => s.resetNotificationCount);

  // Fetch recent notifications when dropdown opens
  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api<NotificationsResponse>(
        "/api/notifications?page=1&limit=5"
      );
      setNotifications(result?.data ?? []);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void fetchNotifications();
    }
  }, [isOpen, fetchNotifications]);

  // Click outside handler
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Handle marking a single notification as read + navigate
  const handleNotificationClick = useCallback(
    async (notification: NotificationItem) => {
      if (!notification.isRead) {
        try {
          await api(`/api/notifications/${notification.id}/read`, undefined, {
            method: "PUT",
          });
          setNotifications((prev) =>
            prev.map((n) =>
              n.id === notification.id ? { ...n, isRead: true } : n
            )
          );
          decrementNotificationCount();
        } catch {
          // silently fail
        }
      }

      const route = getNavigationRoute(notification.referenceType);
      if (route) {
        void navigate(route);
      }
      setIsOpen(false);
    },
    [navigate, decrementNotificationCount]
  );

  // Mark all as read
  const handleMarkAllRead = useCallback(async () => {
    setMarkingAll(true);
    try {
      await api("/api/notifications/read-all", undefined, { method: "PUT" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      resetNotificationCount();
    } catch {
      // silently fail
    } finally {
      setMarkingAll(false);
    }
  }, [resetNotificationCount]);

  const handleViewAll = useCallback(() => {
    setIsOpen(false);
    void navigate(ROUTES.NOTIFICATIONS);
  }, [navigate]);

  return (
    <div ref={dropdownRef} className="relative">
      {/* Bell Trigger Button */}
      <Button
        variant="ghost"
        size="icon"
        className="relative h-9 w-9"
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <Bell className="h-4.5 w-4.5" />
        {notificationCount > 0 && (
          <motion.span
            key={notificationCount}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-0.5 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center ring-2 ring-background"
          >
            {notificationCount > 99 ? "99+" : notificationCount}
          </motion.span>
        )}
      </Button>

      {/* Dropdown Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="absolute right-0 top-full mt-2 w-80 md:w-96 rounded-2xl border border-border/50 bg-card/95 backdrop-blur-xl shadow-2xl z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3">
              <h3 className="text-sm font-semibold text-foreground">
                Notifications
              </h3>
              {notifications.some((n) => !n.isRead) && (
                <button
                  onClick={() => void handleMarkAllRead()}
                  disabled={markingAll}
                  className="text-xs text-primary hover:text-primary/80 font-medium transition-colors disabled:opacity-50"
                >
                  {markingAll ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    "Mark all read"
                  )}
                </button>
              )}
            </div>

            <Separator />

            {/* Notification Items */}
            <div className="max-h-80 overflow-y-auto scrollbar-thin">
              {loading ? (
                <div className="p-3 space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-start gap-3 p-2">
                      <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : notifications.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center justify-center py-8 px-4"
                >
                  <div className="h-12 w-12 rounded-full bg-emerald-500/10 flex items-center justify-center mb-3">
                    <CheckCircle className="h-6 w-6 text-emerald-500" />
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    All caught up!
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    No new notifications
                  </p>
                </motion.div>
              ) : (
                <div className="py-1">
                  {notifications.map((notification, index) => {
                    const { Icon, color, bg } = getTypeIcon(notification.type);
                    return (
                      <motion.button
                        key={notification.id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05, duration: 0.2 }}
                        onClick={() => void handleNotificationClick(notification)}
                        className={cn(
                          "w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60",
                          !notification.isRead && "bg-primary/5"
                        )}
                      >
                        <div
                          className={cn(
                            "h-8 w-8 rounded-full flex items-center justify-center shrink-0",
                            bg
                          )}
                        >
                          <Icon className={cn("h-4 w-4", color)} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {notification.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {formatRelativeTime(notification.createdAt)}
                          </p>
                        </div>
                        {!notification.isRead && (
                          <div className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0 animate-pulse" />
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>

            <Separator />

            {/* Footer */}
            <button
              onClick={handleViewAll}
              className="w-full py-3 text-center text-sm font-medium text-primary hover:bg-muted/40 transition-colors"
            >
              View All Notifications
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
