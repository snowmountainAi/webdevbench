// src/pages/app/Dashboard.tsx
//
// Role-specific dashboard that detects user role and renders the appropriate
// sub-dashboard with real API data, stunning animations, and glassmorphism.

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import { useCurrentUser } from "@/auth";
import type { AppRole } from "@/auth";
import { ROUTES } from "@/constants";
import { api } from "@/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { ProgressRing } from "@/components/ui/progress-ring";
import {
  Users as UsersIcon,
  BookOpen,
  Layers,
  Clock,
  ClipboardCheck,
  CreditCard,
  Calendar,
  CalendarOff,
  FileText,
  MessageSquare,
  TrendingUp,
  UserPlus,
  BarChart3,
  AlertCircle,
  Activity,
  MapPin,
  GraduationCap,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatDateDDMMYYYY(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  } catch {
    return "—";
  }
}

function formatTime12h(time: string | null | undefined): string {
  if (!time) return "—";
  const parts = time.split(":");
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

function timeAgo(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "";
    const now = Date.now();
    const diff = Math.floor((now - d.getTime()) / 1000);
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)} minutes ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)} days ago`;
    return formatDateDDMMYYYY(dateStr);
  } catch {
    return "";
  }
}

function getTodayDDMMYYYY(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

const ROLE_BADGE_COLORS: Record<string, string> = {
  student: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  teacher: "bg-blue-500/15 text-blue-600 border-blue-500/30",
  admin: "bg-purple-500/15 text-purple-600 border-purple-500/30",
  superadmin: "bg-purple-500/15 text-purple-600 border-purple-500/30",
  parent: "bg-orange-500/15 text-orange-600 border-orange-500/30",
};

const SUBJECT_COLORS: Record<string, string> = {
  physics: "bg-blue-500",
  chemistry: "bg-emerald-500",
  mathematics: "bg-purple-500",
  biology: "bg-green-500",
  default: "bg-slate-400",
};

function getSubjectDot(name: string): string {
  const lower = (name ?? "").toLowerCase();
  for (const [key, val] of Object.entries(SUBJECT_COLORS)) {
    if (lower.includes(key)) return val;
  }
  return SUBJECT_COLORS.default;
}

function getInitials(name: string): string {
  return (name ?? "")
    .split(" ")
    .map((w) => w.charAt(0))
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

// ═══════════════════════════════════════════════════════════════════════════════
// SHARED UI COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

function WelcomeBanner({ name, role }: { name: string; role: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-6 lg:p-8 text-white shadow-xl"
    >
      <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
      <div className="absolute bottom-0 left-0 w-40 h-40 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />
      <div className="absolute top-1/2 right-1/4 w-20 h-20 bg-white/5 rounded-full" />
      <div className="relative">
        <p className="text-indigo-100 text-sm font-medium mb-1">{getTodayDDMMYYYY()}</p>
        <h1 className="text-2xl lg:text-3xl font-bold mb-1">
          Welcome back, {name?.split(" ")[0] ?? "there"}!
        </h1>
        <p className="text-indigo-100 text-sm lg:text-base">
          You're logged in as{" "}
          <span className="font-semibold text-white capitalize">{role}</span>
        </p>
      </div>
    </motion.div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-16"
    >
      <Card className="max-w-md w-full rounded-2xl border-destructive/20">
        <CardContent className="flex flex-col items-center text-center p-8">
          <div className="h-14 w-14 rounded-2xl bg-destructive/10 flex items-center justify-center mb-4">
            <AlertCircle className="h-7 w-7 text-destructive" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">
            Failed to load dashboard
          </h3>
          <p className="text-sm text-muted-foreground mb-6">{message}</p>
          <Button onClick={onRetry} variant="outline" className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function QuickActionButton({
  icon: Icon,
  label,
  route,
  delay = 0,
}: {
  icon: React.ElementType;
  label: string;
  route: string;
  delay?: number;
}) {
  const navigate = useNavigate();
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay }}
    >
      <Button
        variant="outline"
        className="w-full h-auto py-4 flex flex-col items-center gap-2 rounded-xl border-border/50 hover:bg-primary/5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300"
        onClick={() => void navigate(route)}
      >
        <Icon className="h-5 w-5 text-primary" />
        <span className="text-xs font-medium">{label}</span>
      </Button>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN DASHBOARD TYPES & COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

interface AdminDashboardData {
  attendance_summary: {
    today_present: number;
    today_absent: number;
    today_total: number;
    percentage: number;
  };
  fee_summary: {
    total_billed: number;
    total_collected: number;
    total_pending: number;
    total_overdue: number;
  };
  student_count: number;
  teacher_count: number;
  active_batches: number;
  pending_approvals: number;
  recent_activity: Array<{
    id: string;
    fullName: string;
    role: string;
    createdAt: string;
  }>;
}

function AdminDashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Banner skeleton */}
      <Skeleton className="h-32 w-full rounded-2xl" />
      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      {/* Content area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
      <Skeleton className="h-48 w-full rounded-2xl" />
    </div>
  );
}

function AdminDashboard() {
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<AdminDashboardData>("/api/dashboard/admin");
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  if (loading) return <AdminDashboardSkeleton />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={() => void fetchData()} />;

  const statCards = [
    {
      label: "Total Students",
      value: data.student_count,
      icon: UsersIcon,
      gradient: "from-blue-500/10 to-blue-500/5",
      iconBg: "bg-blue-500/15 text-blue-600",
    },
    {
      label: "Total Teachers",
      value: data.teacher_count,
      icon: BookOpen,
      gradient: "from-purple-500/10 to-purple-500/5",
      iconBg: "bg-purple-500/15 text-purple-600",
    },
    {
      label: "Active Batches",
      value: data.active_batches,
      icon: Layers,
      gradient: "from-emerald-500/10 to-emerald-500/5",
      iconBg: "bg-emerald-500/15 text-emerald-600",
    },
    {
      label: "Pending Approvals",
      value: data.pending_approvals,
      icon: Clock,
      gradient: "from-amber-500/10 to-amber-500/5",
      iconBg: "bg-amber-500/15 text-amber-600",
    },
  ];

  const feeBilled = data.fee_summary.total_billed || 1;

  return (
    <div className="space-y-6">
      <WelcomeBanner name={user?.fullName ?? ""} role={user?.role ?? "admin"} />

      {/* Quick Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.1 }}
              className={cn(
                "group relative overflow-hidden rounded-2xl border border-white/20 backdrop-blur-xl bg-white/60 dark:bg-gray-900/60 p-5 shadow-sm transition-all duration-300 hover:shadow-lg hover:scale-[1.02]",
              )}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </p>
                  <p className="text-2xl font-bold text-foreground mt-1">
                    <AnimatedCounter target={stat.value} duration={1800} />
                  </p>
                </div>
                <div
                  className={cn(
                    "h-11 w-11 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110",
                    stat.iconBg,
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Attendance + Fee Collection */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Summary Card - spans 2 cols */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.45 }}
          className="lg:col-span-2 rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
        >
          <div className="flex items-center gap-2.5 mb-5">
            <div className="h-9 w-9 rounded-lg bg-indigo-500/15 flex items-center justify-center">
              <ClipboardCheck className="h-4.5 w-4.5 text-indigo-600" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">Today's Attendance</h3>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-8">
            <ProgressRing
              value={data.attendance_summary.percentage}
              size={140}
              strokeWidth={10}
              label="Attendance"
            />
            <div className="flex-1 space-y-4 w-full">
              <div className="flex items-center gap-3">
                <div className="h-3 w-3 rounded-full bg-emerald-500" />
                <span className="text-sm text-muted-foreground flex-1">Present</span>
                <span className="text-sm font-bold text-foreground">
                  {data.attendance_summary.today_present}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-3 w-3 rounded-full bg-rose-500" />
                <span className="text-sm text-muted-foreground flex-1">Absent</span>
                <span className="text-sm font-bold text-foreground">
                  {data.attendance_summary.today_absent}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-3 w-3 rounded-full bg-blue-500" />
                <span className="text-sm text-muted-foreground flex-1">Total</span>
                <span className="text-sm font-bold text-foreground">
                  {data.attendance_summary.today_total}
                </span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Fee Collection Card - spans 1 col */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.55 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
        >
          <div className="flex items-center gap-2.5 mb-5">
            <div className="h-9 w-9 rounded-lg bg-teal-500/15 flex items-center justify-center">
              <CreditCard className="h-4.5 w-4.5 text-teal-600" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">Fee Collection</h3>
          </div>
          <p className="text-sm text-muted-foreground mb-1">Total Billed</p>
          <p className="text-2xl font-bold text-foreground mb-5">
            <AnimatedCounter target={data.fee_summary.total_billed} prefix="₹" duration={2000} />
          </p>
          <div className="space-y-3">
            {/* Collected */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-muted-foreground">Collected</span>
                <span className="font-semibold text-emerald-600">
                  ₹{Number(data.fee_summary.total_collected).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-emerald-500"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.min((data.fee_summary.total_collected / feeBilled) * 100, 100)}%`,
                  }}
                  transition={{ duration: 1, delay: 0.6 }}
                />
              </div>
            </div>
            {/* Pending */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-muted-foreground">Pending</span>
                <span className="font-semibold text-amber-600">
                  ₹{Number(data.fee_summary.total_pending).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-amber-500"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.min((data.fee_summary.total_pending / feeBilled) * 100, 100)}%`,
                  }}
                  transition={{ duration: 1, delay: 0.7 }}
                />
              </div>
            </div>
            {/* Overdue */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-muted-foreground">Overdue</span>
                <span className="font-semibold text-rose-600">
                  ₹{Number(data.fee_summary.total_overdue).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-rose-500"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.min((data.fee_summary.total_overdue / feeBilled) * 100, 100)}%`,
                  }}
                  transition={{ duration: 1, delay: 0.8 }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Recent Activity Feed */}
      {data.recent_activity.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.65 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
        >
          <div className="flex items-center gap-2.5 mb-5">
            <div className="h-9 w-9 rounded-lg bg-violet-500/15 flex items-center justify-center">
              <Activity className="h-4.5 w-4.5 text-violet-600" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">Recent Activity</h3>
          </div>
          <div className="relative pl-6">
            {/* Timeline line */}
            <div className="absolute left-2.5 top-2 bottom-2 w-px bg-border/60" />
            <div className="space-y-4">
              {data.recent_activity.slice(0, 8).map((item, i) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.7 + i * 0.05 }}
                  className="flex items-center gap-3 relative"
                >
                  {/* Timeline dot */}
                  <div
                    className={cn(
                      "absolute -left-6 h-2.5 w-2.5 rounded-full ring-2 ring-background",
                      item.role === "student"
                        ? "bg-emerald-500"
                        : item.role === "teacher"
                          ? "bg-blue-500"
                          : item.role === "parent"
                            ? "bg-orange-500"
                            : "bg-purple-500",
                    )}
                  />
                  {/* Avatar */}
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0 text-xs font-bold text-primary">
                    {getInitials(item.fullName ?? "")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {item.fullName ?? "Unknown"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      joined {timeAgo(item.createdAt)}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs capitalize shrink-0",
                      ROLE_BADGE_COLORS[item.role ?? ""] ?? ROLE_BADGE_COLORS.student,
                    )}
                  >
                    {item.role}
                  </Badge>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <QuickActionButton icon={UserPlus} label="Add User" route={ROUTES.USERS} delay={0.2} />
          <QuickActionButton icon={ClipboardCheck} label="View Attendance" route={ROUTES.ATTENDANCE} delay={0.25} />
          <QuickActionButton icon={BarChart3} label="View Reports" route={ROUTES.TESTS} delay={0.3} />
          <QuickActionButton icon={CreditCard} label="Manage Fees" route={ROUTES.FEES} delay={0.35} />
          <QuickActionButton icon={TrendingUp} label="Performance" route={ROUTES.PERFORMANCE} delay={0.4} />
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEACHER DASHBOARD TYPES & COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

interface TeacherDashboardData {
  today_classes: Array<{
    scheduleId: string;
    batchName: string;
    subjectName: string;
    roomName: string;
    startTime: string;
    endTime: string;
  }>;
  pending_tasks: { unmarked_attendance: number; draft_tests: number };
  recent_test_results: Array<{
    testId: string;
    testName: string;
    subjectName: string;
    averageScore: number;
    maxMarks: number;
    testDate: string;
  }>;
  my_batches_summary: Array<{
    batchId: string;
    batchName: string;
    subjectName: string;
    studentCount: number;
  }>;
}

function TeacherDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-32 w-full rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}

const BATCH_GRADIENT_BORDERS = [
  "border-t-indigo-500",
  "border-t-emerald-500",
  "border-t-purple-500",
  "border-t-amber-500",
];

function TeacherDashboard() {
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [data, setData] = useState<TeacherDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<TeacherDashboardData>("/api/dashboard/teacher");
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  if (loading) return <TeacherDashboardSkeleton />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={() => void fetchData()} />;

  const hasPending =
    data.pending_tasks.unmarked_attendance > 0 || data.pending_tasks.draft_tests > 0;

  return (
    <div className="space-y-6">
      <WelcomeBanner name={user?.fullName ?? ""} role="teacher" />

      {/* Pending Tasks Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.15 }}
        className={cn(
          "rounded-2xl border p-5 shadow-sm transition-all duration-300",
          hasPending
            ? "border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20"
            : "border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20",
        )}
      >
        {hasPending ? (
          <div className="flex flex-wrap items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <AlertCircle className="h-5 w-5 text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">Pending Tasks</p>
              <div className="flex flex-wrap gap-3 mt-1.5">
                {data.pending_tasks.unmarked_attendance > 0 && (
                  <button
                    onClick={() => void navigate(ROUTES.ATTENDANCE_MARK)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
                  >
                    <Badge variant="outline" className="bg-amber-500/15 text-amber-600 border-amber-500/30 text-xs">
                      {data.pending_tasks.unmarked_attendance}
                    </Badge>
                    classes need attendance
                  </button>
                )}
                {data.pending_tasks.draft_tests > 0 && (
                  <button
                    onClick={() => void navigate(ROUTES.TESTS)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
                  >
                    <Badge variant="outline" className="bg-amber-500/15 text-amber-600 border-amber-500/30 text-xs">
                      {data.pending_tasks.draft_tests}
                    </Badge>
                    tests in draft
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <ClipboardCheck className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              All caught up! No pending tasks.
            </p>
          </div>
        )}
      </motion.div>

      {/* Today's Schedule */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.25 }}
        className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
      >
        <div className="flex items-center gap-2.5 mb-5">
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <Calendar className="h-4.5 w-4.5 text-primary" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">Today's Schedule</h3>
        </div>
        {data.today_classes.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <CalendarOff className="h-10 w-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm font-medium text-muted-foreground">No classes today</p>
          </div>
        ) : (
          <div className="relative pl-10">
            <div className="absolute left-3 top-2 bottom-2 w-px bg-border/50" />
            <div className="space-y-3">
              {data.today_classes.map((cls, i) => (
                <motion.div
                  key={cls.scheduleId}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.3 + i * 0.07 }}
                  className="flex gap-4 relative"
                >
                  <div className="absolute -left-10 top-3">
                    <div
                      className={cn(
                        "h-2.5 w-2.5 rounded-full ring-2 ring-background",
                        getSubjectDot(cls.subjectName ?? ""),
                      )}
                    />
                  </div>
                  <div className="shrink-0 w-16 pt-1 text-right">
                    <p className="text-xs font-semibold text-foreground">
                      {formatTime12h(cls.startTime)}
                    </p>
                  </div>
                  <div className="flex-1 rounded-xl border border-border/40 bg-background/60 p-3 hover:shadow-md hover:border-primary/20 transition-all duration-200">
                    <p className="font-semibold text-sm text-foreground">
                      {cls.subjectName ?? "Unknown"}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        {cls.batchName ?? "—"}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {cls.roomName ?? "—"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTime12h(cls.startTime)} – {formatTime12h(cls.endTime)}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      {/* My Batches Grid */}
      {data.my_batches_summary.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.35 }}
        >
          <h2 className="text-lg font-semibold text-foreground mb-3">My Batches</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.my_batches_summary.map((batch, i) => (
              <motion.div
                key={batch.batchId}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.4 + i * 0.07 }}
                className={cn(
                  "rounded-2xl border border-border/50 bg-card/80 p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 border-t-2",
                  BATCH_GRADIENT_BORDERS[i % BATCH_GRADIENT_BORDERS.length],
                )}
              >
                <h4 className="font-semibold text-foreground">{batch.batchName ?? "—"}</h4>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {batch.subjectName ?? "—"}
                </p>
                <div className="flex items-center gap-1.5 mt-3 text-xs text-muted-foreground">
                  <UsersIcon className="h-3.5 w-3.5" />
                  <span>{batch.studentCount} students</span>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Recent Test Results */}
      {data.recent_test_results.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.45 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
        >
          <div className="flex items-center gap-2.5 mb-5">
            <div className="h-9 w-9 rounded-lg bg-blue-500/15 flex items-center justify-center">
              <FileText className="h-4.5 w-4.5 text-blue-600" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">Recent Test Results</h3>
          </div>
          <div className="space-y-3">
            {data.recent_test_results.map((t) => {
              const pct =
                Number(t.maxMarks) > 0
                  ? (Number(t.averageScore) / Number(t.maxMarks)) * 100
                  : 0;
              const barColor =
                pct >= 75
                  ? "bg-emerald-500"
                  : pct >= 40
                    ? "bg-amber-500"
                    : "bg-rose-500";
              return (
                <div key={t.testId} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-foreground">{t.testName}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.subjectName} · {formatDateDDMMYYYY(t.testDate)}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs font-bold",
                        pct >= 75
                          ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                          : pct >= 40
                            ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
                            : "bg-rose-500/15 text-rose-600 border-rose-500/30",
                      )}
                    >
                      Avg {pct.toFixed(1)}%
                    </Badge>
                  </div>
                  <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
                    <motion.div
                      className={cn("h-full rounded-full", barColor)}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(pct, 100)}%` }}
                      transition={{ duration: 1 }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <QuickActionButton icon={ClipboardCheck} label="Mark Attendance" route={ROUTES.ATTENDANCE_MARK} delay={0.2} />
          <QuickActionButton icon={FileText} label="Create Test" route={ROUTES.TESTS} delay={0.25} />
          <QuickActionButton icon={BookOpen} label="Upload Material" route={ROUTES.MATERIALS} delay={0.3} />
          <QuickActionButton icon={TrendingUp} label="Performance" route={ROUTES.PERFORMANCE} delay={0.35} />
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STUDENT DASHBOARD TYPES & COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

interface StudentDashboardData {
  today_classes: Array<{
    scheduleId: string;
    batchName: string;
    subjectName: string;
    teacherName: string;
    roomName: string;
    startTime: string;
    endTime: string;
  }>;
  recent_scores: Array<{
    testId: string;
    testName: string;
    subjectName: string;
    marksObtained: number;
    maxMarks: number;
    percentage: number;
  }>;
  attendance_summary: {
    total_classes: number;
    present: number;
    absent: number;
    percentage: number;
  };
  upcoming_tests: Array<{
    testId: string;
    testName: string;
    subjectName: string;
    testDate: string;
    maxMarks: number;
  }>;
}

function StudentDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-32 w-full rounded-2xl" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-52 rounded-2xl" />
      </div>
      <Skeleton className="h-48 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}

function StudentDashboard() {
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<StudentDashboardData>("/api/dashboard/student");
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  if (loading) return <StudentDashboardSkeleton />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={() => void fetchData()} />;

  return (
    <div className="space-y-6">
      <WelcomeBanner name={user?.fullName ?? ""} role="student" />

      {/* Top row: Attendance Ring + Today's Classes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Ring */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.15 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm flex flex-col items-center justify-center"
        >
          <h3 className="text-lg font-semibold text-foreground mb-4 self-start flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            Monthly Attendance
          </h3>
          <ProgressRing
            value={data.attendance_summary.percentage}
            size={160}
            strokeWidth={12}
            label="This Month"
          />
          <p className="text-sm text-muted-foreground mt-4">
            {data.attendance_summary.present} present out of{" "}
            {data.attendance_summary.total_classes} classes
          </p>
        </motion.div>

        {/* Today's Classes */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.25 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
        >
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Today's Classes
          </h3>
          {data.today_classes.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <CalendarOff className="h-10 w-10 text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No classes today</p>
            </div>
          ) : (
            <div className="relative pl-8 space-y-3">
              <div className="absolute left-2 top-2 bottom-2 w-px bg-border/50" />
              {data.today_classes.map((cls, i) => (
                <motion.div
                  key={cls.scheduleId}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.3 + i * 0.06 }}
                  className="relative"
                >
                  <div
                    className={cn(
                      "absolute -left-8 top-3 h-2.5 w-2.5 rounded-full ring-2 ring-background",
                      getSubjectDot(cls.subjectName ?? ""),
                    )}
                  />
                  <div className="rounded-xl border border-border/40 bg-background/60 p-3 hover:shadow-md transition-all duration-200">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-sm text-foreground">
                        {cls.subjectName ?? "—"}
                      </p>
                      <span className="text-xs text-muted-foreground">
                        {formatTime12h(cls.startTime)} – {formatTime12h(cls.endTime)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 mt-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        {cls.batchName ?? "—"}
                      </span>
                      <span className="flex items-center gap-1">
                        <GraduationCap className="h-3 w-3" />
                        {cls.teacherName ?? "—"}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {cls.roomName ?? "—"}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* Recent Scores */}
      {data.recent_scores.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.35 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
        >
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Recent Scores
          </h3>
          <div className="space-y-3">
            {data.recent_scores.slice(0, 5).map((s) => {
              const pct = Number(s.percentage) || 0;
              const barColor =
                pct >= 75
                  ? "bg-emerald-500"
                  : pct >= 40
                    ? "bg-amber-500"
                    : "bg-rose-500";
              return (
                <div key={s.testId} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {s.testName}
                      </p>
                      <p className="text-xs text-muted-foreground">{s.subjectName}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      <span className="text-xs text-muted-foreground">
                        {s.marksObtained}/{s.maxMarks}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs font-bold",
                          pct >= 75
                            ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                            : pct >= 40
                              ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
                              : "bg-rose-500/15 text-rose-600 border-rose-500/30",
                        )}
                      >
                        {pct.toFixed(1)}%
                      </Badge>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
                    <motion.div
                      className={cn("h-full rounded-full", barColor)}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(pct, 100)}%` }}
                      transition={{ duration: 1 }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Upcoming Tests */}
      {data.upcoming_tests.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.45 }}
        >
          <h2 className="text-lg font-semibold text-foreground mb-3">Upcoming Tests</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.upcoming_tests.map((t, i) => (
              <motion.div
                key={t.testId}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.5 + i * 0.07 }}
                className="rounded-2xl border border-border/50 bg-card/80 p-5 shadow-sm hover:shadow-lg hover:border-primary/20 transition-all duration-300"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-foreground">{t.testName}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {t.subjectName}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs shrink-0">
                    {t.maxMarks} marks
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5 mt-3 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{formatDateDDMMYYYY(t.testDate)}</span>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {data.upcoming_tests.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.45 }}
          className="rounded-2xl border border-border/50 bg-card/80 p-6 text-center"
        >
          <p className="text-sm text-muted-foreground">No upcoming tests this week</p>
        </motion.div>
      )}

      {/* Quick Links */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">Quick Links</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <QuickActionButton icon={Calendar} label="My Schedule" route={ROUTES.SCHEDULE} delay={0.2} />
          <QuickActionButton icon={BookOpen} label="Study Materials" route={ROUTES.MATERIALS} delay={0.25} />
          <QuickActionButton icon={FileText} label="My Scores" route={ROUTES.TESTS} delay={0.3} />
          <QuickActionButton icon={TrendingUp} label="Performance" route={ROUTES.PERFORMANCE} delay={0.35} />
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PARENT DASHBOARD TYPES & COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

interface ParentDashboardData {
  child_info: {
    childId: string;
    childName: string;
    branchName: string;
    batches: string[];
  };
  recent_attendance: Array<{
    date: string;
    status: string;
    subjectName: string;
  }>;
  fee_status: {
    outstanding_amount: number;
    next_due_date: string | null;
    overdue_count: number;
  };
  recent_scores: Array<{
    testName: string;
    subjectName: string;
    marksObtained: number;
    maxMarks: number;
    percentage: number;
  }>;
  unread_messages: { count: number };
}

interface ParentNoChildData {
  message: string;
  children: [];
  data: null;
}

function ParentDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-32 w-full rounded-2xl" />
      <Skeleton className="h-24 rounded-2xl" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-52 rounded-2xl" />
      </div>
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}

function ParentDashboard() {
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [data, setData] = useState<ParentDashboardData | null>(null);
  const [noChild, setNoChild] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNoChild(false);
    try {
      const res = await api<ParentDashboardData | ParentNoChildData>(
        "/api/dashboard/parent",
      );
      // Check if no child linked
      const resAny = res as Record<string, unknown>;
      if (
        res &&
        "data" in res &&
        resAny.data === null
      ) {
        setNoChild(true);
        setData(null);
      } else {
        setData(res as ParentDashboardData);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  if (loading) return <ParentDashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void fetchData()} />;

  if (noChild) {
    return (
      <div className="space-y-6">
        <WelcomeBanner name={user?.fullName ?? ""} role="parent" />
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 p-8 text-center"
        >
          <UsersIcon className="h-12 w-12 text-amber-500 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-foreground mb-2">
            No Children Linked
          </h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            No children are linked to your account yet. Please contact the
            admin to link your child's profile.
          </p>
        </motion.div>
      </div>
    );
  }

  if (!data) return <ErrorState message="No data" onRetry={() => void fetchData()} />;

  const attendanceStatusColor: Record<string, string> = {
    present: "bg-emerald-500",
    late: "bg-amber-500",
    absent: "bg-rose-500",
  };

  // Calculate attendance percentage from recent_attendance
  const totalAtt = data.recent_attendance.length;
  const presentAtt = data.recent_attendance.filter(
    (a) => a.status === "present" || a.status === "late",
  ).length;
  const attPct = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 0;

  return (
    <div className="space-y-6">
      <WelcomeBanner name={user?.fullName ?? ""} role="parent" />

      {/* Child Info Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.15 }}
        className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
      >
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center text-xl font-bold text-primary">
            {getInitials(data.child_info.childName ?? "")}
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">
              {data.child_info.childName}
            </h2>
            <p className="text-sm text-muted-foreground">
              {data.child_info.branchName ?? "—"}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {(data.child_info.batches ?? []).map((b, i) => (
                <Badge key={i} variant="outline" className="text-xs">
                  {b}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Unread Messages Banner */}
      {data.unread_messages.count > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.2 }}
          className="rounded-2xl border border-blue-500/30 bg-blue-50/50 dark:bg-blue-950/20 p-5 cursor-pointer hover:shadow-lg transition-all duration-300"
          onClick={() => void navigate(ROUTES.MESSAGES)}
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-500/15 flex items-center justify-center">
              <MessageSquare className="h-5 w-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-foreground">
                You have {data.unread_messages.count} unread message
                {data.unread_messages.count > 1 ? "s" : ""}
              </p>
              <p className="text-xs text-muted-foreground">Tap to view messages</p>
            </div>
            <Badge className="bg-blue-500 text-white">{data.unread_messages.count}</Badge>
          </div>
        </motion.div>
      )}

      {/* Two-column: Attendance + Fee Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.25 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
        >
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            Recent Attendance
          </h3>
          {/* Last 7 days as colored circles */}
          <div className="flex justify-center gap-3 mb-5">
            {data.recent_attendance.slice(0, 7).map((a, i) => {
              const dd = formatDateDDMMYYYY(a.date).split("/")[0] ?? "";
              return (
                <div key={i} className="flex flex-col items-center gap-1">
                  <div
                    className={cn(
                      "h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-white",
                      attendanceStatusColor[a.status ?? "absent"] ?? "bg-gray-400",
                    )}
                  >
                    {dd}
                  </div>
                  <span className="text-[10px] text-muted-foreground capitalize">
                    {(a.status ?? "—").slice(0, 1).toUpperCase()}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex justify-center">
            <ProgressRing value={attPct} size={100} strokeWidth={8} label="Recent" />
          </div>
        </motion.div>

        {/* Fee Status Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.35 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
        >
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            Fee Status
          </h3>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground mb-1">Outstanding Amount</p>
              <p className="text-3xl font-bold text-rose-600">
                <AnimatedCounter
                  target={data.fee_status.outstanding_amount}
                  prefix="₹"
                  duration={1500}
                />
              </p>
            </div>
            {data.fee_status.next_due_date && (
              <div>
                <p className="text-sm text-muted-foreground">Next Due Date</p>
                <p className="text-sm font-semibold text-foreground">
                  {formatDateDDMMYYYY(data.fee_status.next_due_date)}
                </p>
              </div>
            )}
            {data.fee_status.overdue_count > 0 && (
              <Badge className="bg-rose-500/15 text-rose-600 border-rose-500/30">
                {data.fee_status.overdue_count} overdue payment
                {data.fee_status.overdue_count > 1 ? "s" : ""}
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              className="w-full mt-2"
              onClick={() => void navigate(ROUTES.FEES)}
            >
              View Fee Details →
            </Button>
          </div>
        </motion.div>
      </div>

      {/* Recent Scores */}
      {data.recent_scores.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.45 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-sm"
        >
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Recent Scores
          </h3>
          <div className="space-y-3">
            {data.recent_scores.map((s, i) => {
              const pct = Number(s.percentage) || 0;
              const barColor =
                pct >= 75
                  ? "bg-emerald-500"
                  : pct >= 40
                    ? "bg-amber-500"
                    : "bg-rose-500";
              return (
                <div key={i} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {s.testName}
                      </p>
                      <p className="text-xs text-muted-foreground">{s.subjectName}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      <span className="text-xs text-muted-foreground">
                        {s.marksObtained}/{s.maxMarks}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs font-bold",
                          pct >= 75
                            ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                            : pct >= 40
                              ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
                              : "bg-rose-500/15 text-rose-600 border-rose-500/30",
                        )}
                      >
                        {pct.toFixed(1)}%
                      </Badge>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-muted/40 overflow-hidden">
                    <motion.div
                      className={cn("h-full rounded-full", barColor)}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(pct, 100)}%` }}
                      transition={{ duration: 1 }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <QuickActionButton icon={ClipboardCheck} label="Check Attendance" route={ROUTES.CHILD_ATTENDANCE} delay={0.2} />
          <QuickActionButton icon={CreditCard} label="Fee Status" route={ROUTES.FEES} delay={0.25} />
          <QuickActionButton icon={MessageSquare} label="Send Message" route={ROUTES.MESSAGES} delay={0.3} />
          <QuickActionButton icon={TrendingUp} label="Performance" route={ROUTES.PERFORMANCE} delay={0.35} />
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN DASHBOARD COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function AppDashboard() {
  const user = useCurrentUser();
  const role = user?.role ?? "student";
  const roleKey = role === "superadmin" ? "admin" : role;

  switch (roleKey) {
    case "admin":
      return <AdminDashboard />;
    case "teacher":
      return <TeacherDashboard />;
    case "student":
      return <StudentDashboard />;
    case "parent":
      return <ParentDashboard />;
    default:
      return <StudentDashboard />;
  }
}

export default AppDashboard;
