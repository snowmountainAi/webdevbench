import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router";
import { Bell, Check, CheckCheck, Loader2, Inbox } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/constants";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  type Notification,
} from "@/lib/reports-api";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

// ═══════════════════════════════════════════════════════════════════════════════
// NOTIFICATION ICON MAP
// ═══════════════════════════════════════════════════════════════════════════════

function getNotificationIcon(type: string): { icon: string; color: string } {
  switch (type) {
    case "report_approved":
      return { icon: "✅", color: "text-emerald-400" };
    case "report_flagged":
      return { icon: "🚩", color: "text-red-400" };
    case "changes_requested":
      return { icon: "📝", color: "text-amber-400" };
    case "report_ready":
      return { icon: "📊", color: "text-blue-400" };
    case "analysis_complete":
      return { icon: "🔬", color: "text-cyan-400" };
    case "document_processed":
      return { icon: "📄", color: "text-purple-400" };
    default:
      return { icon: "🔔", color: "text-slate-400" };
  }
}

function getNotificationRoute(notification: Notification): string | null {
  const entityType = notification.entityType;
  const entityId = notification.entityId;
  if (!entityType || !entityId) return null;

  switch (entityType) {
    case "case":
      return ROUTES.CASE_DETAIL.replace(":id", entityId);
    case "report":
      return ROUTES.REPORT_VIEWER.replace(":id", entityId);
    default:
      return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// NOTIFICATION BELL COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function NotificationBell() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const resp = await fetchNotifications();
      setNotifications(resp?.notifications ?? []);
      setUnreadCount(resp?.unread_count ?? 0);
    } catch {
      // silent fail for polling
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    loadNotifications().finally(() => setIsLoading(false));

    // Poll every 30 seconds
    intervalRef.current = setInterval(loadNotifications, 30000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    setIsMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success("All notifications marked as read");
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to mark all as read");
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    // Mark as read
    if (!notification.isRead) {
      try {
        await markNotificationRead(notification.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // silent
      }
    }

    // Navigate
    const route = getNotificationRoute(notification);
    if (route) {
      setIsOpen(false);
      navigate(route);
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-slate-400 hover:text-slate-200 hover:bg-white/5"
        >
          <Bell className="h-4.5 w-4.5" />
          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white shadow-lg shadow-red-500/30 animate-pulse"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[380px] p-0 bg-slate-900 border-white/[0.08] shadow-2xl shadow-black/40"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
          <h3 className="text-sm font-semibold text-slate-200">Notifications</h3>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleMarkAllRead}
              disabled={isMarkingAll}
              className="text-xs text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 h-7 px-2"
            >
              {isMarkingAll ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <CheckCheck className="h-3 w-3 mr-1" />
              )}
              Mark all read
            </Button>
          )}
        </div>

        {/* Notification List */}
        <div className="max-h-[400px] overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-800/60 mb-3">
                <Inbox className="h-6 w-6 text-slate-600" />
              </div>
              <p className="text-sm text-slate-500">No notifications yet</p>
              <p className="text-xs text-slate-600 mt-1">
                You'll see updates about your cases and reports here
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {notifications.slice(0, 20).map((notification) => {
                const { icon, color } = getNotificationIcon(notification.type);
                const route = getNotificationRoute(notification);
                let timeAgo = "";
                try {
                  timeAgo = formatDistanceToNow(new Date(notification.createdAt), {
                    addSuffix: true,
                  });
                } catch {
                  timeAgo = "";
                }

                return (
                  <button
                    key={notification.id}
                    onClick={() => handleNotificationClick(notification)}
                    className={cn(
                      "w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]",
                      !notification.isRead && "bg-blue-500/[0.04]"
                    )}
                  >
                    <span className="text-lg shrink-0 mt-0.5">{icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            "text-sm leading-snug",
                            notification.isRead
                              ? "text-slate-400"
                              : "text-slate-200 font-medium"
                          )}
                        >
                          {notification.title}
                        </p>
                        {!notification.isRead && (
                          <div className="h-2 w-2 shrink-0 rounded-full bg-blue-500 mt-1.5" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                        {notification.message}
                      </p>
                      <p className="text-[10px] text-slate-600 mt-1">{timeAgo}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
