import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import {
  ClipboardCheck,
  BookOpen,
  FileText,
  MessageCircle,
  AlertCircle,
  RefreshCw,
  Megaphone,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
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

interface StudentDashboardData {
  student: { name: string; batchName: string; branchName: string };
  feeStatus: { hasDueFee: boolean; amount: number | null; dueDate: string | null; status: string | null };
  attendanceSummary: { percentage: number; present: number; total: number };
  recentTestScores: Array<{
    testName: string;
    subject: string;
    score: number;
    totalMarks: number;
    percentage: number;
    testDate: string;
  }>;
  pendingAssignments: Array<{
    id: number;
    title: string;
    subject: string;
    batchName: string;
    deadline: string;
    daysRemaining: number;
  }>;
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
// Quick Link Card
// ═══════════════════════════════════════════════════════════════════════════════

function QuickLinkCard({
  icon,
  label,
  onClick,
  gradient,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  gradient: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -6, scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
      onClick={onClick}
      className="group cursor-pointer"
    >
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-card p-5 transition-all duration-300 group-hover:border-primary/30 group-hover:shadow-lg">
        <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-bl from-primary/5 to-transparent rounded-bl-full opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center mb-3 bg-gradient-to-br shadow-lg", gradient)}>
          {icon}
        </div>
        <h3 className="font-semibold text-sm text-foreground">{label}</h3>
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export default function StudentDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { authState } = useAuth();

  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<StudentDashboardData>("/dashboard/student");
      setData(res);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load dashboard";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // ── Loading State ──────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-8">
        <div className="space-y-3">
          <Skeleton className="h-10 w-80" />
          <Skeleton className="h-5 w-48" />
        </div>
        <Skeleton className="h-16 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-52 rounded-2xl lg:col-span-2" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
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
        <Button onClick={() => void fetchData()} variant="outline" className="gap-2">
          <RefreshCw className="w-4 h-4" />
          {t("common.tryAgain")}
        </Button>
      </div>
    );
  }

  const student = data?.student;
  const feeStatus = data?.feeStatus;
  const attendance = data?.attendanceSummary ?? { percentage: 0, present: 0, total: 0 };
  const recentScores = (data?.recentTestScores ?? []).slice(0, 3);
  const pendingAssignments = (data?.pendingAssignments ?? []).sort(
    (a, b) => (a.daysRemaining ?? 99) - (b.daysRemaining ?? 99)
  );
  const announcements = (data?.recentAnnouncements ?? []).slice(0, 3);
  const leaderboard = data?.leaderboard ?? [];

  const studentName = student?.name ?? authState.user?.role ?? "";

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
          <span className="bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 bg-clip-text text-transparent">
            {studentName}
          </span>
        </h1>
        <div className="flex items-center gap-2 flex-wrap">
          {student?.batchName && (
            <Badge variant="outline" className="text-xs">
              {student.batchName}
            </Badge>
          )}
          {student?.branchName && (
            <Badge variant="secondary" className="text-xs">
              {student.branchName}
            </Badge>
          )}
        </div>
      </motion.div>

      {/* ═══════════ FEE DUE BANNER ═══════════ */}
      {feeStatus?.hasDueFee && (
        <motion.div variants={fadeUp}>
          <AlertBanner
            type="warning"
            title={t("dashboardPage.feeDue")}
            message={`₹${Number(feeStatus.amount ?? 0).toLocaleString()} — ${t("commonExtra.dueDate")}: ${formatDate(feeStatus.dueDate)}`}
            action={{
              label: t("dashboardPage.viewFees"),
              onClick: () => void navigate(ROUTES.STUDENT_FEES),
            }}
          />
        </motion.div>
      )}

      {/* ═══════════ ATTENDANCE + RECENT SCORES ═══════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Summary */}
        <motion.div
          variants={fadeUp}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 flex flex-col items-center justify-center"
        >
          <h2 className="text-sm font-semibold text-muted-foreground mb-4">
            {t("dashboardPage.attendanceSummary")}
          </h2>
          <CircularProgress
            percentage={attendance.percentage}
            size={140}
            strokeWidth={10}
            label={t("dashboardPage.attendance")}
            sublabel={`${attendance.present}/${attendance.total} ${t("dashboardPage.days")}`}
          />
        </motion.div>

        {/* Recent Test Scores */}
        <motion.div
          variants={fadeUp}
          className="lg:col-span-2 rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-6"
        >
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            {t("dashboardPage.recentScores")}
          </h2>
          {recentScores.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              {t("dashboardPage.noData")}
            </p>
          ) : (
            <div className="space-y-3">
              {recentScores.map((score, idx) => {
                const pct = Number(score.percentage ?? 0);
                return (
                  <motion.div
                    key={`${score.testName}-${idx}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="rounded-xl border border-border/30 p-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-semibold text-sm text-foreground">
                          {score.testName ?? "—"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(score.testDate)}
                        </p>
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
                    <div className="h-2 rounded-full overflow-hidden bg-muted">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.8, delay: idx * 0.1 }}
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
      </div>

      {/* ═══════════ PENDING ASSIGNMENTS ═══════════ */}
      <motion.div
        variants={fadeUp}
        className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-6"
      >
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-primary" />
          {t("dashboardPage.pendingAssignments")}
        </h2>
        {pendingAssignments.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("dashboardPage.noData")}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pendingAssignments.map((a, idx) => {
              const isOverdue = (a.daysRemaining ?? 0) < 0;
              const isUrgent = (a.daysRemaining ?? 99) <= 1 && !isOverdue;
              const isSoon = (a.daysRemaining ?? 99) <= 3 && !isUrgent && !isOverdue;

              return (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className={cn(
                    "rounded-xl border p-4 transition-all duration-200",
                    isOverdue && "border-red-500/30 bg-red-500/5",
                    isUrgent && "border-red-500/20 bg-red-500/5",
                    isSoon && "border-amber-500/20 bg-amber-500/5",
                    !isOverdue && !isUrgent && !isSoon && "border-border/30"
                  )}
                >
                  <div className="flex items-start justify-between mb-2">
                    <p className="font-semibold text-sm text-foreground truncate flex-1">
                      {a.title ?? "—"}
                    </p>
                    <Badge variant="secondary" className="text-[10px] shrink-0 ml-2">
                      {a.subject ?? "—"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">
                    {t("commonExtra.dueDate")}: {formatDate(a.deadline)}
                  </p>
                  {isOverdue ? (
                    <Badge className="bg-red-500 text-white text-[10px]">
                      <AlertTriangle className="w-3 h-3 mr-1" />
                      {t("dashboardPage.overdue")}
                    </Badge>
                  ) : isUrgent ? (
                    <Badge className="bg-red-500/90 text-white text-[10px]">
                      <Clock className="w-3 h-3 mr-1" />
                      Due Tomorrow!
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px]",
                        isSoon
                          ? "border-amber-500/30 text-amber-600 dark:text-amber-400"
                          : "text-muted-foreground"
                      )}
                    >
                      <Clock className="w-3 h-3 mr-1" />
                      {t("dashboardPage.dueIn")} {a.daysRemaining ?? 0} {t("dashboardPage.days")}
                    </Badge>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>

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

      {/* ═══════════ QUICK LINKS ═══════════ */}
      <motion.div variants={fadeUp}>
        <h2 className="text-lg font-semibold text-foreground mb-4">
          {t("dashboardPage.quickLinks")}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <QuickLinkCard
            icon={<ClipboardCheck className="w-6 h-6 text-white" />}
            label={t("dashboardPage.viewAttendance")}
            onClick={() => void navigate(ROUTES.STUDENT_ATTENDANCE)}
            gradient="from-emerald-500 to-teal-600"
          />
          <QuickLinkCard
            icon={<BookOpen className="w-6 h-6 text-white" />}
            label={t("dashboardPage.myAssignments")}
            onClick={() => void navigate(ROUTES.STUDENT_ASSIGNMENTS)}
            gradient="from-blue-500 to-indigo-600"
          />
          <QuickLinkCard
            icon={<FileText className="w-6 h-6 text-white" />}
            label={t("dashboardPage.myScores")}
            onClick={() => void navigate(ROUTES.STUDENT_TESTS)}
            gradient="from-purple-500 to-pink-600"
          />
          <QuickLinkCard
            icon={<MessageCircle className="w-6 h-6 text-white" />}
            label={t("dashboardPage.askDoubt")}
            onClick={() => void navigate(ROUTES.STUDENT_DOUBTS)}
            gradient="from-orange-500 to-red-600"
          />
        </div>
      </motion.div>

      {/* ═══════════ LEADERBOARD ═══════════ */}
      <motion.div variants={fadeUp}>
        <LeaderboardWidget leaderboard={leaderboard} />
      </motion.div>
    </motion.div>
  );
}
