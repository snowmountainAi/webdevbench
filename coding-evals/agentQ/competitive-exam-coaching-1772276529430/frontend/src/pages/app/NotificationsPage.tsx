import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import { useNotificationStore } from "@/stores/notificationStore";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

import {
  Bell,
  UserCheck,
  IndianRupee,
  TrendingDown,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
} from "lucide-react";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Notification {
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
  data: Notification[];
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

function formatFullDate(dateString: string): string {
  const date = new Date(dateString);
  return (
    date.toLocaleDateString("en-GB") +
    " " +
    date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
  );
}

function getTypeConfig(type: string) {
  switch (type) {
    case "attendance":
      return {
        Icon: UserCheck,
        gradient: "bg-gradient-to-br from-amber-400 to-yellow-500",
        color: "text-amber-600",
        label: "Attendance",
      };
    case "fee":
      return {
        Icon: IndianRupee,
        gradient: "bg-gradient-to-br from-rose-400 to-red-500",
        color: "text-rose-600",
        label: "Fees",
      };
    case "score":
      return {
        Icon: TrendingDown,
        gradient: "bg-gradient-to-br from-orange-400 to-orange-500",
        color: "text-orange-600",
        label: "Scores",
      };
    default:
      return {
        Icon: Bell,
        gradient: "bg-gradient-to-br from-indigo-400 to-blue-500",
        color: "text-indigo-600",
        label: "General",
      };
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
// ANIMATION VARIANTS
// ═══════════════════════════════════════════════════════════════════════════════

const pageVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" },
  },
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.3, ease: "easeOut" },
  },
  exit: {
    opacity: 0,
    x: 20,
    transition: { duration: 0.2 },
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// ERROR MODAL
// ═══════════════════════════════════════════════════════════════════════════════

function ErrorModal({
  open,
  onClose,
  error,
}: {
  open: boolean;
  onClose: () => void;
  error: string;
}) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(error);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            API Error
          </DialogTitle>
          <DialogDescription>
            To fix this error, please copy and paste this error in the coding
            agent chat.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          readOnly
          value={error}
          className="min-h-[200px] font-mono text-xs"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => void handleCopy()}>
            {copied ? (
              <>
                <Check className="h-4 w-4 mr-2" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 mr-2" /> Copy Error
              </>
            )}
          </Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// FILTER TABS
// ═══════════════════════════════════════════════════════════════════════════════

const FILTER_TABS = [
  { key: "all", label: "All" },
  { key: "attendance", label: "Attendance" },
  { key: "fee", label: "Fees" },
  { key: "score", label: "Scores" },
  { key: "general", label: "General" },
] as const;

type FilterKey = (typeof FILTER_TABS)[number]["key"];

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function NotificationsPage() {
  const user = useCurrentUser();
  const navigate = useNavigate();
  const decrementNotificationCount = useNotificationStore(
    (s) => s.decrementNotificationCount
  );
  const resetNotificationCount = useNotificationStore(
    (s) => s.resetNotificationCount
  );

  // State
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [apiError, setApiError] = useState<string | null>(null);

  const PAGE_LIMIT = 20;

  // Fetch notifications
  const fetchNotifications = useCallback(
    async (pageNum: number, filter: FilterKey, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      try {
        let url = `/api/notifications?page=${pageNum}&limit=${PAGE_LIMIT}`;
        if (filter !== "all") {
          url += `&type=${filter}`;
        }

        const result = await api<NotificationsResponse>(url);
        const data = result?.data ?? [];
        const totalCount = result?.total ?? 0;

        if (append) {
          setNotifications((prev) => [...prev, ...data]);
        } else {
          setNotifications(data);
        }
        setTotal(totalCount);
        setPage(pageNum);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setApiError(`GET /api/notifications?page=${pageNum}&limit=${PAGE_LIMIT}${filter !== "all" ? `&type=${filter}` : ""}\nError: ${message}`);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  // Initial load + filter change
  useEffect(() => {
    void fetchNotifications(1, activeFilter, false);
  }, [activeFilter, fetchNotifications]);

  // Filter change handler
  const handleFilterChange = useCallback((filter: FilterKey) => {
    setActiveFilter(filter);
    setPage(1);
    setNotifications([]);
  }, []);

  // Load more
  const handleLoadMore = useCallback(() => {
    void fetchNotifications(page + 1, activeFilter, true);
  }, [page, activeFilter, fetchNotifications]);

  // Mark single notification as read + navigate
  const handleNotificationClick = useCallback(
    async (notification: Notification) => {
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
      toast.success("All notifications marked as read");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setApiError(`PUT /api/notifications/read-all\nError: ${message}`);
    } finally {
      setMarkingAll(false);
    }
  }, [resetNotificationCount]);

  const hasMore = notifications.length < total;
  const hasUnread = notifications.some((n) => !n.isRead);

  return (
    <motion.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
      className="max-w-4xl mx-auto space-y-6"
    >
      {/* Error Modal */}
      <ErrorModal
        open={!!apiError}
        onClose={() => setApiError(null)}
        error={apiError ?? ""}
      />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Bell className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Notifications
            </h1>
            <p className="text-sm text-muted-foreground">
              Stay updated with your latest alerts
            </p>
          </div>
        </div>

        {hasUnread && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleMarkAllRead()}
            disabled={markingAll}
            className="rounded-xl"
          >
            {markingAll ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4 mr-2" />
            )}
            Mark All as Read
          </Button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => handleFilterChange(tab.key)}
            className={cn(
              "px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200",
              activeFilter === tab.key
                ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Separator />

      {/* Notification List */}
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-3"
          >
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex items-start gap-4 p-4 rounded-2xl border border-border/50 bg-card"
              >
                <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </motion.div>
        ) : notifications.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col items-center justify-center py-20"
          >
            <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center mb-4">
              <Bell className="h-10 w-10 text-muted-foreground/50" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-1">
              No notifications
            </h3>
            <p className="text-sm text-muted-foreground">
              You're all caught up!
            </p>
          </motion.div>
        ) : (
          <motion.div
            key={`list-${activeFilter}`}
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-2"
          >
            {notifications.map((notification, index) => {
              const { Icon, gradient } = getTypeConfig(notification.type);

              return (
                <motion.div
                  key={notification.id}
                  variants={itemVariants}
                  custom={index}
                  whileHover={{ scale: 1.01 }}
                  onClick={() => void handleNotificationClick(notification)}
                  className={cn(
                    "flex items-start gap-4 p-4 rounded-2xl border transition-all duration-300 cursor-pointer group",
                    "hover:shadow-lg hover:border-border",
                    notification.isRead
                      ? "border-border/30 bg-card"
                      : "border-l-2 border-l-primary border-border/50 bg-primary/5"
                  )}
                >
                  {/* Type Icon */}
                  <div
                    className={cn(
                      "h-10 w-10 rounded-full flex items-center justify-center shrink-0 text-white shadow-md",
                      gradient
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "text-sm font-semibold text-foreground",
                        !notification.isRead && "text-foreground"
                      )}
                    >
                      {notification.title}
                    </p>
                    <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
                      {notification.message}
                    </p>
                    <p
                      className="text-xs text-muted-foreground/70 mt-1.5"
                      title={formatFullDate(notification.createdAt)}
                    >
                      {formatRelativeTime(notification.createdAt)}
                    </p>
                  </div>

                  {/* Unread indicator */}
                  {!notification.isRead && (
                    <div className="mt-2 h-2.5 w-2.5 rounded-full bg-primary shrink-0 animate-pulse" />
                  )}
                </motion.div>
              );
            })}

            {/* Load More */}
            {hasMore && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-center pt-4"
              >
                <Button
                  variant="outline"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="rounded-xl"
                >
                  {loadingMore ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : null}
                  Load {Math.min(PAGE_LIMIT, total - notifications.length)} more
                  of {total}
                </Button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
