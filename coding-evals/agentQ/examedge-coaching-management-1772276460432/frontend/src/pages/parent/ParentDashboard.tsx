import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import {
  AlertCircle,
  RefreshCw,
  Megaphone,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/api";
import { useAuth } from "@/auth";
import { useTranslation } from "@/i18n";
import { ROUTES } from "@/constants";
import {
  LeaderboardWidget,
  CircularProgress,
  AlertBanner,
} from "@/components/dashboard";
import type { LeaderboardEntry } from "@/components/dashboard";
import { cn } from "@/lib/utils";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface ChildInfo {
  childId: number;
  childName: string;
  batchName: string;
  branchName: string;
}

interface ParentDashboardData {
  children: ChildInfo[];
  selectedChildId: number | null;
  absenceAlert: { hasAbsenceAlert: boolean; consecutiveAbsences: number };
  feeOverdueAlert: { hasFeeOverdue: boolean; overdueAmount: number | null; monthLabel: string | null };
  weeklyReport: {
    weeklyAttendance: { present: number; total: number; percentage: number };
    lastTest: {
      testName: string;
      score: number;
      totalMarks: number;
      percentage: number;
    } | null;
  };
  monthlyAttendance: { present: number; total: number; percentage: number };
  recentTestScores: Array<{
    testName: string;
    subject: string;
    score: number;
    totalMarks: number;
    percentage: number;
    testDate: string;
    isBelowThreshold: boolean;
  }>;
  feeStatus: { status: string; amount: number | null; dueDate: string | null };
  recentAnnouncements: Array<{
    id: number;
    title: string;
    body: string;
    createdAt: string;
  }>;
  leaderboard: LeaderboardEntry[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function formatDate(dateStr: string | undefined | null): string {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-GB");
  } catch {
    return "—";
  }
}

function getScoreColor(pct: number): string {
  if (pct >= 75) return "text-emerald-600 dark:text-emerald-400";
  if (pct >= 50) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export default function ParentDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { authState } = useAuth();

  const [data, setData] = useState<ParentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  const fetchData = useCallback(async (childId?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const apiPath = childId
        ? `/dashboard/parent?childId=${childId}`
        : "/dashboard/parent";
      const res = await api<ParentDashboardData>(apiPath);
      setData(res);
      // Set default selected child if not already set
      if (!childId && res?.children?.length && !selectedChildId) {
        const firstChildId = res.children[0]?.childId;
        if (firstChildId != null) {
          setSelectedChildId(String(firstChildId));
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load dashboard";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => {
    void fetchData(selectedChildId);
  }, []);// eslint-disable-line react-hooks/exhaustive-deps

  const handleChildChange = (value: string) => {
    setSelectedChildId(value);
    void fetchData(value);
  };

  // ── Loading State ──────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-8">
        <div className="space-y-3">
          <Skeleton className="h-10 w-80" />
          <Skeleton className="h-5 w-48" />
        </div>
        <Skeleton className="h-14 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-52 rounded-2xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  // ── Error State ────────────────────────────────────────────────
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8 text-red-500" />
        </div>
        <h2 className="text-xl font-semibold text-foreground mb-2">{t("common.error")}</h2>
        <p className="text-muted-foreground mb-6 max-w-md">{error}</p>
        <Button onClick={() => void fetchData(selectedChildId)} variant="outline" className="gap-2">
          <RefreshCw className="w-4 h-4" />
          {t("common.tryAgain")}
        </Button>
      </div>
    );
  }

  const children = data?.children ?? [];
  const selectedChild = children.find((c) => c.childId === data?.selectedChildId) ?? null;
  const absenceAlert = data?.absenceAlert;
  const feeOverdue = data?.feeOverdueAlert;
  const weeklyReport = data?.weeklyReport;
  const monthlyAttendance = data?.monthlyAttendance;
  const recentScores = (data?.recentTestScores ?? []).slice(0, 5);
  const feeStatus = data?.feeStatus;
  const announcements = (data?.recentAnnouncements ?? []).slice(0, 3);
  const leaderboard = data?.leaderboard ?? [];

  const parentName = authState.user?.role ?? "Parent";

  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      {/* ═══════════ WELCOME HEADER ═══════════ */}
      <motion.div variants={fadeUp} className="space-y-2">
        <h1 className="text-3xl lg:text-4xl font-bold">
          {t("dashboardPage.welcome")},{" "}
          <span className="bg-gradient-to-r from-purple-500 via-pink-500 to-rose-500 bg-clip-text text-transparent">
            {parentName}
          </span>
        </h1>
      </motion.div>

      {/* ═══════════ CHILD SELECTOR ═══════════ */}
      {children.length > 1 && (
        <motion.div variants={fadeUp}>
          <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-4">
            <label className="text-sm font-medium text-muted-foreground mb-2 block">
              {t("dashboardPage.childSelector")}
            </label>
            <Select
              value={selectedChildId ?? undefined}
              onValueChange={handleChildChange}
            >
              <SelectTrigger className="w-full max-w-sm h-12 rounded-xl">
                <SelectValue placeholder={t("dashboardPage.childSelector")} />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.childId} value={String(child.childId)}>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                        {(child.childName ?? "?").charAt(0).toUpperCase()}
                      </div>
                      {child.childName ?? "—"} — {child.batchName ?? ""}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </motion.div>
      )}

      {/* ═══════════ CHILD INFO CARD ═══════════ */}
      {selectedChild && (
        <motion.div
          variants={fadeUp}
          className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/5 via-purple-500/5 to-pink-500/5 p-5"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-primary/5 to-transparent rounded-bl-full" />
          <div className="relative flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-primary/30">
              {(selectedChild.childName ?? "?").charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-xl font-bold text-foreground">
                {selectedChild.childName ?? "—"}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="outline" className="text-xs">
                  {selectedChild.batchName ?? "—"}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {selectedChild.branchName ?? "—"}
                </Badge>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* ═══════════ ALERT CARDS ═══════════ */}
      {absenceAlert?.hasAbsenceAlert && (
        <motion.div
          variants={fadeUp}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: [5, -5, 3, -3, 0] }}
          transition={{ duration: 0.5 }}
        >
          <AlertBanner
            type="danger"
            title={t("dashboardPage.absenceAlert")}
            message={t("dashboardPage.consecutiveAbsences", {
              count: String(absenceAlert.consecutiveAbsences ?? 0),
            })}
          />
        </motion.div>
      )}

      {feeOverdue?.hasFeeOverdue === true && (
        <motion.div variants={fadeUp}>
          <AlertBanner
            type="warning"
            title={t("dashboardPage.feeOverdue")}
            message={t("dashboardPage.feeOverdueMsg", {
              amount: String(Number(feeOverdue?.overdueAmount ?? 0).toLocaleString()),
              month: feeOverdue?.monthLabel ?? "",
            })}
            action={{
              label: t("dashboardPage.viewFees"),
              onClick: () => void navigate(ROUTES.PARENT_FEES),
            }}
          />
        </motion.div>
      )}

      {/* ═══════════ WEEKLY REPORT + MONTHLY ATTENDANCE ═══════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Report */}
        {weeklyReport && (
          <motion.div
            variants={fadeUp}
            className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6"
          >
            <h2 className="text-lg font-semibold text-foreground mb-5">
              {t("dashboardPage.weeklyReport")}
            </h2>
            <div className="grid grid-cols-2 gap-6">
              <div className="flex flex-col items-center">
                <CircularProgress
                  percentage={weeklyReport.weeklyAttendance?.percentage ?? 0}
                  size={100}
                  strokeWidth={8}
                  label={t("dashboardPage.weeklyAttendance")}
                />
              </div>
              <div className="flex flex-col items-center justify-center">
                <p className="text-xs text-muted-foreground font-medium mb-2">
                  {t("dashboardPage.lastTestScore")}
                </p>
                {weeklyReport.lastTest ? (
                  <>
                    <p
                      className={cn(
                        "text-3xl font-bold tabular-nums",
                        (weeklyReport.lastTest.percentage ?? 0) < 40
                          ? "text-red-600 dark:text-red-400"
                          : "text-foreground"
                      )}
                    >
                      {weeklyReport.lastTest.score ?? 0}
                    </p>
                    <p
                      className={cn(
                        "text-sm font-medium tabular-nums",
                        (weeklyReport.lastTest.percentage ?? 0) < 40
                          ? "text-red-600 dark:text-red-400"
                          : "text-muted-foreground"
                      )}
                    >
                      {Number(weeklyReport.lastTest.percentage ?? 0).toFixed(1)}%
                      {(weeklyReport.lastTest.percentage ?? 0) < 40 && (
                        <AlertTriangle className="inline w-4 h-4 ml-1 text-red-500" />
                      )}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("dashboardPage.noData")}</p>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* Monthly Attendance */}
        <motion.div
          variants={fadeUp}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 flex flex-col items-center justify-center"
        >
          <h2 className="text-sm font-semibold text-muted-foreground mb-4">
            {t("dashboardPage.monthlyAttendance")}
          </h2>
          <CircularProgress
            percentage={monthlyAttendance?.percentage ?? 0}
            size={160}
            strokeWidth={12}
            label={t("dashboardPage.attendance")}
          />
        </motion.div>
      </div>

      {/* ═══════════ RECENT TEST SCORES ═══════════ */}
      <motion.div
        variants={fadeUp}
        className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-6"
      >
        <h2 className="text-lg font-semibold text-foreground mb-4">
          {t("dashboardPage.recentScores")}
        </h2>
        {recentScores.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("dashboardPage.noData")}
          </p>
        ) : (
          <div className="space-y-3">
            {recentScores.map((score, idx) => {
              const pct = Number(score.percentage ?? 0);
              const isBad = score.isBelowThreshold || pct < 40;

              return (
                <motion.div
                  key={`${score.testName}-${idx}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.08 }}
                  className={cn(
                    "rounded-xl border p-4 transition-all",
                    isBad
                      ? "border-red-500/30 bg-red-500/5"
                      : "border-border/30 hover:bg-muted/30"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {isBad && (
                        <span className="text-lg">⚠️</span>
                      )}
                      <div>
                        <p className="font-semibold text-sm text-foreground">
                          {score.testName ?? "—"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(score.testDate)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={cn("text-lg font-bold tabular-nums", getScoreColor(pct))}>
                        {score.score ?? 0}/{score.totalMarks ?? 0}
                      </p>
                      <p className={cn("text-xs font-medium tabular-nums", getScoreColor(pct))}>
                        {pct.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                  {/* Progress bar */}
                  <div className="mt-2 h-2 rounded-full overflow-hidden bg-muted">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(pct, 100)}%` }}
                      transition={{ duration: 0.8, delay: idx * 0.08 }}
                      className={cn(
                        "h-full rounded-full",
                        pct >= 75 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-500" : "bg-red-500"
                      )}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* ═══════════ FEE STATUS ═══════════ */}
      {feeStatus && (
        <motion.div variants={fadeUp}>
          <div
            className={cn(
              "rounded-2xl border p-6 flex items-center gap-5",
              feeStatus.status === "paid"
                ? "border-emerald-500/20 bg-emerald-500/5"
                : feeStatus.status === "overdue"
                  ? "border-red-500/20 bg-red-500/5"
                  : "border-amber-500/20 bg-amber-500/5"
            )}
          >
            <div
              className={cn(
                "w-14 h-14 rounded-xl flex items-center justify-center text-2xl",
                feeStatus.status === "paid"
                  ? "bg-emerald-500/15"
                  : feeStatus.status === "overdue"
                    ? "bg-red-500/15"
                    : "bg-amber-500/15"
              )}
            >
              {feeStatus.status === "paid" ? (
                <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
              ) : feeStatus.status === "overdue" ? (
                <AlertTriangle className="w-7 h-7 text-red-600 dark:text-red-400" />
              ) : (
                <Clock className="w-7 h-7 text-amber-600 dark:text-amber-400" />
              )}
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-muted-foreground">
                {t("dashboardPage.feeStatus")}
              </p>
              <p
                className={cn(
                  "text-2xl font-bold",
                  feeStatus.status === "paid"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : feeStatus.status === "overdue"
                      ? "text-red-600 dark:text-red-400"
                      : "text-amber-600 dark:text-amber-400"
                )}
              >
                {feeStatus.status === "paid"
                  ? t("dashboardPage.feePaid")
                  : feeStatus.status === "overdue"
                    ? t("dashboardPage.feeOverdueStatus")
                    : t("dashboardPage.feePending")}
              </p>
            </div>
            <p className="text-xl font-bold text-foreground tabular-nums">
              ₹{Number(feeStatus.amount ?? 0).toLocaleString()}
            </p>
          </div>
        </motion.div>
      )}

      {/* ═══════════ ANNOUNCEMENTS ═══════════ */}
      {announcements.length > 0 && (
        <motion.div
          variants={fadeUp}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-6"
        >
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-primary" />
            {t("dashboardPage.recentAnnouncements")}
          </h2>
          <div className="space-y-3">
            {announcements.map((a, idx) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                className="rounded-xl border border-border/30 p-4 hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-center justify-between mb-1">
                  <p className="font-semibold text-sm text-foreground">{a.title ?? "—"}</p>
                  <span className="text-[10px] text-muted-foreground shrink-0 ml-2">
                    {formatDate(a.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {a.body ?? ""}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* ═══════════ LEADERBOARD ═══════════ */}
      <motion.div variants={fadeUp}>
        <LeaderboardWidget leaderboard={leaderboard} />
      </motion.div>
    </motion.div>
  );
}
