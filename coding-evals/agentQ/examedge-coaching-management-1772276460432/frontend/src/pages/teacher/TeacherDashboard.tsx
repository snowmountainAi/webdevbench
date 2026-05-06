import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import {
  ClipboardCheck,
  FileUp,
  Edit3,
  CheckCircle2,
  Clock,
  Calendar,
  MessageCircle,
  BookOpen,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { api } from "@/api";
import { useAuth } from "@/auth";
import { useTranslation } from "@/i18n";
import { ROUTES } from "@/constants";
import { LeaderboardWidget } from "@/components/dashboard";
import type { LeaderboardEntry } from "@/components/dashboard";
import { cn } from "@/lib/utils";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface TeacherDashboardData {
  teacher: { name: string; branchName: string };
  batchAttendance: Array<{
    batchId: number;
    batchName: string;
    attendanceMarked: boolean;
  }>;
  recentAssignments: Array<{
    id: number;
    title: string;
    subject: string;
    batchName: string;
    deadline: string;
    submissionCount: number;
    totalStudents: number;
  }>;
  upcomingTests: Array<{
    id: number;
    name: string;
    subject: string;
    testDate: string;
    batchName: string;
    totalMarks: number;
  }>;
  unresolvedDoubtsCount: number;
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

// Animation variants
const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

// ═══════════════════════════════════════════════════════════════════════════════
// Quick Action Card
// ═══════════════════════════════════════════════════════════════════════════════

function QuickActionCard({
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
      whileHover={{ y: -8, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
      onClick={onClick}
      className="group relative cursor-pointer"
    >
      {/* Gradient border wrapper */}
      <div className={cn("absolute inset-0 rounded-2xl bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-sm", gradient)} />
      <div className={cn("absolute inset-0 rounded-2xl bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity duration-500", gradient)} />
      <div className="relative rounded-2xl border border-border/50 bg-card p-6 transition-all duration-300 group-hover:border-transparent m-[1px]">
        <div className={cn("w-14 h-14 rounded-xl flex items-center justify-center mb-4 bg-gradient-to-br shadow-lg", gradient)}>
          {icon}
        </div>
        <h3 className="font-semibold text-foreground text-base">{label}</h3>
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export default function TeacherDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { authState } = useAuth();

  const [data, setData] = useState<TeacherDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<TeacherDashboardData>("/dashboard/teacher");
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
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
        <h2 className="text-xl font-semibold text-foreground mb-2">
          {t("common.error")}
        </h2>
        <p className="text-muted-foreground mb-6 max-w-md">{error}</p>
        <Button onClick={() => void fetchData()} variant="outline" className="gap-2">
          <RefreshCw className="w-4 h-4" />
          {t("common.tryAgain")}
        </Button>
      </div>
    );
  }

  const teacher = data?.teacher;
  const todayAttendance = data?.batchAttendance ?? [];
  const recentAssignments = (data?.recentAssignments ?? []).slice(0, 5);
  const upcomingTests = (data?.upcomingTests ?? []).slice(0, 5);
  const unresolvedDoubtsCount = data?.unresolvedDoubtsCount ?? 0;
  const leaderboard = data?.leaderboard ?? [];

  const teacherName = teacher?.name ?? authState.user?.role ?? "";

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
          <span className="bg-gradient-to-r from-primary via-purple-500 to-pink-500 bg-clip-text text-transparent">
            {teacherName}
          </span>
        </h1>
        {teacher?.branchName && (
          <p className="text-muted-foreground flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {teacher.branchName}
            </Badge>
          </p>
        )}
      </motion.div>

      {/* ═══════════ QUICK ACTIONS ═══════════ */}
      <motion.div variants={fadeUp}>
        <h2 className="text-lg font-semibold text-foreground mb-4">
          {t("dashboardPage.quickActions")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <QuickActionCard
            icon={<ClipboardCheck className="w-7 h-7 text-white" />}
            label={t("dashboardPage.markAttendance")}
            onClick={() => void navigate(ROUTES.TEACHER_ATTENDANCE)}
            gradient="from-emerald-500 to-teal-600"
          />
          <QuickActionCard
            icon={<FileUp className="w-7 h-7 text-white" />}
            label={t("dashboardPage.uploadAssignment")}
            onClick={() => void navigate(ROUTES.TEACHER_ASSIGNMENTS)}
            gradient="from-blue-500 to-indigo-600"
          />
          <QuickActionCard
            icon={<Edit3 className="w-7 h-7 text-white" />}
            label={t("dashboardPage.enterTestScores")}
            onClick={() => void navigate(ROUTES.TEACHER_TESTS)}
            gradient="from-purple-500 to-pink-600"
          />
        </div>
      </motion.div>

      {/* ═══════════ TODAY'S ATTENDANCE ═══════════ */}
      {todayAttendance.length > 0 && (
        <motion.div variants={fadeUp}>
          <h2 className="text-lg font-semibold text-foreground mb-4">
            {t("dashboardPage.todayAttendance")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {todayAttendance.map((batch) => (
              <motion.div
                key={batch.batchId}
                variants={fadeUp}
                className={cn(
                  "relative overflow-hidden rounded-2xl border p-5 transition-all duration-300",
                  batch.attendanceMarked
                    ? "bg-emerald-500/5 border-emerald-500/20"
                    : "bg-amber-500/5 border-amber-500/20"
                )}
              >
                <div className="flex items-center gap-3">
                  {batch.attendanceMarked ? (
                    <motion.div
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                      className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center"
                    >
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    </motion.div>
                  ) : (
                    <motion.div
                      animate={{ y: [0, -3, 0] }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                      className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center"
                    >
                      <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                    </motion.div>
                  )}
                  <div>
                    <p className="font-semibold text-foreground">{batch.batchName ?? "—"}</p>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] mt-1",
                        batch.attendanceMarked
                          ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                          : "border-amber-500/30 text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {batch.attendanceMarked
                        ? `${t("dashboardPage.attendanceMarked")} ✓`
                        : t("dashboardPage.attendancePending")}
                    </Badge>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* ═══════════ MIDDLE SECTIONS GRID ═══════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Recent Assignments ────────────────────────────────── */}
        <motion.div
          variants={fadeUp}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-6"
        >
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            {t("dashboardPage.recentAssignments")}
          </h2>
          {recentAssignments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              {t("dashboardPage.noData")}
            </p>
          ) : (
            <div className="space-y-3">
              {recentAssignments.map((a, idx) => {
                const pct =
                  a.totalStudents > 0
                    ? Math.round((a.submissionCount / a.totalStudents) * 100)
                    : 0;
                return (
                  <motion.div
                    key={a.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="rounded-xl border border-border/30 p-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold text-sm text-foreground truncate">
                        {a.title ?? "—"}
                      </p>
                      <Badge variant="secondary" className="text-[10px] shrink-0 ml-2">
                        {a.subject ?? "—"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">
                      {t("commonExtra.dueDate")}: {formatDate(a.deadline)}
                    </p>
                    <div className="flex items-center gap-2">
                      <Progress
                        value={pct}
                        className="h-2 flex-1"
                      />
                      <span className="text-xs font-medium text-muted-foreground tabular-nums">
                        {a.submissionCount ?? 0}/{a.totalStudents ?? 0} ({pct}%)
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* ── Upcoming Tests ───────────────────────────────────── */}
        <motion.div
          variants={fadeUp}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-6"
        >
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            {t("dashboardPage.upcomingTests")}
          </h2>
          {upcomingTests.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              {t("dashboardPage.noData")}
            </p>
          ) : (
            <div className="space-y-2">
              {upcomingTests.map((test, idx) => (
                <motion.div
                  key={test.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  className="flex items-center gap-3 rounded-xl border border-border/30 p-3 hover:bg-muted/30 transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {test.name ?? "—"}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="outline" className="text-[10px]">
                        {test.subject ?? "—"}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">
                        {formatDate(test.testDate)}
                      </span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="text-[10px] shrink-0">
                    {test.batchName ?? "—"}
                  </Badge>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* ═══════════ UNRESOLVED DOUBTS ═══════════ */}
      {unresolvedDoubtsCount > 0 && (
        <motion.div
          variants={fadeUp}
          onClick={() => void navigate(ROUTES.TEACHER_DOUBTS)}
          className="relative cursor-pointer overflow-hidden rounded-2xl border border-rose-500/20 bg-gradient-to-r from-rose-500/5 via-pink-500/5 to-rose-500/5 p-5 transition-all hover:shadow-lg hover:border-rose-500/30"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-rose-500/15 flex items-center justify-center">
              <MessageCircle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-foreground">
                {t("dashboardPage.unresolvedDoubts")}
              </p>
              <p className="text-sm text-muted-foreground">
                {unresolvedDoubtsCount} {t("dashboardPage.doubtsAwaiting")}
              </p>
            </div>
            <motion.div
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            >
              <Badge className="bg-rose-500 text-white text-lg px-3 py-1 rounded-full font-bold shadow-lg shadow-rose-500/30">
                {unresolvedDoubtsCount}
              </Badge>
            </motion.div>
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
