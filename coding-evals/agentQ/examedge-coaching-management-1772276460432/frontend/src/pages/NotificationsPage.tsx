import { useState, useEffect, useCallback } from "react";
import {
  Bell,
  Megaphone,
  CreditCard,
  AlertTriangle,
  BarChart3,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { api } from "@/api";
import { useTranslation } from "@/i18n";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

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

interface NotifResponse {
  data: NotificationItem[];
  total: number;
  page: number;
  limit: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${d.getFullYear()} ${hours}:${mins}`;
}

function getNotifMeta(type: string) {
  switch (type) {
    case "announcement":
      return { icon: Megaphone, color: "text-indigo-500", bg: "bg-indigo-500/10", border: "border-l-indigo-500", badge: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400" };
    case "fee_reminder":
      return { icon: CreditCard, color: "text-amber-500", bg: "bg-amber-500/10", border: "border-l-amber-500", badge: "bg-amber-500/10 text-amber-600 dark:text-amber-400" };
    case "fee_overdue":
      return { icon: CreditCard, color: "text-red-500", bg: "bg-red-500/10", border: "border-l-red-500", badge: "bg-red-500/10 text-red-600 dark:text-red-400" };
    case "absence_alert":
      return { icon: AlertTriangle, color: "text-orange-500", bg: "bg-orange-500/10", border: "border-l-orange-500", badge: "bg-orange-500/10 text-orange-600 dark:text-orange-400" };
    case "weekly_report":
      return { icon: BarChart3, color: "text-emerald-500", bg: "bg-emerald-500/10", border: "border-l-emerald-500", badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" };
    default:
      return { icon: Bell, color: "text-muted-foreground", bg: "bg-muted", border: "border-l-muted-foreground", badge: "bg-muted text-muted-foreground" };
  }
}

function getTypeLabel(type: string, t: (key: string) => string): string {
  const key = `notifications.types.${type}`;
  const val = t(key);
  return val !== key ? val : type;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export default function NotificationsPage() {
  const { t } = useTranslation();

  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("all_types");
  const LIMIT = 20;

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const fetchNotifs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
      if (typeFilter !== "all_types") params.set("type", typeFilter);
      const res = await api<NotifResponse>(`/notifications?${params.toString()}`);
      setNotifs(res?.data ?? []);
      setTotal(res?.total ?? 0);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to fetch notifications";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter]);

  useEffect(() => {
    void fetchNotifs();
  }, [fetchNotifs]);

  const markAllRead = async () => {
    try {
      await api("/notifications/read-all", undefined, { method: "PUT" });
      toast.success(t("notifications.markedAllRead"));
      setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to mark all as read";
      toast.error(message);
    }
  };

  const markOneRead = async (id: number) => {
    try {
      await api(`/notifications/${id}/read`, undefined, { method: "PUT" });
      setNotifs((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      // silently fail
    }
  };

  const hasUnread = notifs.some((n) => !n.isRead);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* CSS */}
      <style>{`
        @keyframes notifSlide {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .notif-card { animation: notifSlide 0.35s ease-out both; }
      `}</style>

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-3xl font-bold">
          <span className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
            {t("notifications.title")}
          </span>
        </h1>
        {hasUnread && (
          <Button
            variant="outline"
            onClick={() => void markAllRead()}
            className="gap-2 rounded-xl"
          >
            <CheckCheck className="w-4 h-4" />
            {t("notifications.markAllRead")}
          </Button>
        )}
      </div>

      {/* ── Filter ─────────────────────────────────────────────────── */}
      <div>
        <Select
          value={typeFilter}
          onValueChange={(v) => {
            setTypeFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-56 rounded-xl">
            <SelectValue placeholder={t("notifications.filterAll")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all_types">{t("notifications.filterAll")}</SelectItem>
            <SelectItem value="announcement">{t("notifications.types.announcement")}</SelectItem>
            <SelectItem value="fee_reminder">{t("notifications.types.fee_reminder")}</SelectItem>
            <SelectItem value="fee_overdue">{t("notifications.types.fee_overdue")}</SelectItem>
            <SelectItem value="absence_alert">{t("notifications.types.absence_alert")}</SelectItem>
            <SelectItem value="weekly_report">{t("notifications.types.weekly_report")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* ── Loading ────────────────────────────────────────────────── */}
      {loading && (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="rounded-2xl border border-border/50 p-5">
              <div className="flex gap-4">
                <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Empty State ────────────────────────────────────────────── */}
      {!loading && notifs.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center notif-card">
          <div className="relative mb-6">
            <div className="absolute inset-0 blur-3xl bg-gradient-to-r from-indigo-500/15 to-purple-500/15 rounded-full" />
            <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 flex items-center justify-center">
              <Bell className="w-10 h-10 text-indigo-400" />
            </div>
          </div>
          <h3 className="text-xl font-semibold text-foreground mb-2">
            {t("notifications.empty")}
          </h3>
          <p className="text-muted-foreground max-w-sm">
            {t("notifications.emptyDescription")}
          </p>
        </div>
      )}

      {/* ── Notification Cards ─────────────────────────────────────── */}
      {!loading && notifs.length > 0 && (
        <div className="space-y-3">
          {notifs.map((notif, idx) => {
            const meta = getNotifMeta(notif.type);
            const Icon = meta.icon;
            return (
              <div
                key={notif.id}
                onClick={() => { if (!notif.isRead) void markOneRead(notif.id); }}
                className={`notif-card group relative overflow-hidden rounded-2xl border border-border/50 ${
                  !notif.isRead ? "bg-primary/[0.03] border-primary/20" : "bg-card/80"
                } backdrop-blur-sm cursor-pointer transition-all duration-300 hover:shadow-lg hover:scale-[1.003] border-l-4 ${meta.border}`}
                style={{ animationDelay: `${idx * 60}ms` }}
              >
                <div className="p-5">
                  <div className="flex gap-4">
                    {/* Icon */}
                    <div className={`w-10 h-10 rounded-xl ${meta.bg} flex items-center justify-center shrink-0`}>
                      <Icon className={`w-5 h-5 ${meta.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${meta.badge}`}>
                              {getTypeLabel(notif.type, t)}
                            </Badge>
                            {!notif.isRead && (
                              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                            )}
                          </div>
                          <h4 className={`text-sm ${!notif.isRead ? "font-semibold" : "font-medium"} text-foreground truncate`}>
                            {notif.title}
                          </h4>
                        </div>
                        <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                          {formatDateTime(notif.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {notif.message}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Pagination ─────────────────────────────────────────────── */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-4">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-xl"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            {t("common.back")}
          </Button>
          <span className="text-sm text-muted-foreground">
            {t("notifications.page", { current: page, total: totalPages })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-xl"
          >
            {t("common.next")}
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      )}
    </div>
  );
}
