import { useState, useEffect, useCallback, useRef } from "react";
import {
  GraduationCap,
  Users as UsersIcon,
  UserCheck,
  Building2,
  Trophy,
  Calendar,
  CreditCard,
  RefreshCw,
  TrendingUp,
  Clock,
  Sparkles,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/auth";
import { useTranslation } from "@/i18n";
import { useDashboardStore } from "@/stores/dashboardStore";
import LeaderboardWidget from "@/components/LeaderboardWidget";

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION KEYFRAMES — injected once
// ═══════════════════════════════════════════════════════════════════════════════
const STYLE_ID = "admin-dashboard-animations";
function ensureAnimationStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    @keyframes pulse-glow {
      0%, 100% { box-shadow: 0 0 0 0 rgba(99,102,241,0.15); }
      50% { box-shadow: 0 0 24px 4px rgba(99,102,241,0.10); }
    }
    .animate-fadeInUp {
      animation: fadeInUp 0.6s ease-out forwards;
      opacity: 0;
    }
    .animate-pulse-glow {
      animation: pulse-glow 3s ease-in-out infinite;
    }
  `;
  document.head.appendChild(style);
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED COUNTER
// ═══════════════════════════════════════════════════════════════════════════════
function AnimatedCounter({
  targetValue,
  duration = 2000,
}: {
  targetValue: number;
  duration?: number;
}) {
  const [displayValue, setDisplayValue] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (targetValue === 0) {
      setDisplayValue(0);
      return;
    }

    startTimeRef.current = null;

    const animate = (timestamp: number) => {
      if (startTimeRef.current === null) startTimeRef.current = timestamp;
      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(eased * targetValue));

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [targetValue, duration]);

  return <span>{displayValue.toLocaleString()}</span>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAT CARD
// ═══════════════════════════════════════════════════════════════════════════════
function StatCard({
  title,
  value,
  icon: Icon,
  gradient,
  delay,
}: {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  gradient: string;
  delay: number;
}) {
  return (
    <div
      className="animate-fadeInUp"
      style={{ animationDelay: `${delay}ms` }}
    >
      <Card className="relative overflow-hidden backdrop-blur-xl bg-card/80 border-border/50 transition-all duration-500 hover:scale-[1.02] hover:shadow-2xl hover:border-primary/30 animate-pulse-glow group">
        {/* Gradient overlay */}
        <div
          className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-10 group-hover:opacity-20 transition-opacity duration-500`}
        />
        {/* Decorative circle */}
        <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-gradient-to-br opacity-[0.07] group-hover:opacity-[0.12] transition-opacity duration-500" />

        <CardContent className="relative pt-6 pb-6">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} shadow-lg`}
            >
              <Icon className="h-7 w-7 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-3xl font-bold text-foreground tracking-tight">
                <AnimatedCounter targetValue={value} />
              </p>
              <p className="text-sm font-medium text-muted-foreground truncate mt-0.5">
                {title}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════
function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-GB");
  } catch {
    return dateStr;
  }
}

function getRoleBadgeVariant(
  role: string,
): "destructive" | "default" | "secondary" | "outline" {
  const r = role?.toLowerCase() ?? "";
  if (r === "admin" || r === "superadmin") return "destructive";
  if (r === "teacher") return "default";
  if (r === "student") return "secondary";
  return "outline";
}

// Chart colors
const CHART_COLORS = {
  indigo: "#6366f1",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
};

const PIE_PLACEHOLDER = [
  { name: "Collected", value: 40 },
  { name: "Pending", value: 35 },
  { name: "Overdue", value: 25 },
];
const PIE_COLORS = [CHART_COLORS.emerald, CHART_COLORS.amber, CHART_COLORS.rose];

// ═══════════════════════════════════════════════════════════════════════════════
// LOADING SKELETON
// ═══════════════════════════════════════════════════════════════════════════════
function DashboardSkeleton() {
  return (
    <div className="space-y-6 p-6">
      {/* Welcome skeleton */}
      <Skeleton className="h-28 w-full rounded-2xl" />
      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      {/* Chart skeletons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Skeleton className="h-[400px] rounded-2xl" />
        <Skeleton className="h-[400px] rounded-2xl" />
      </div>
      {/* Table skeletons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Skeleton className="h-[350px] rounded-2xl" />
        <Skeleton className="h-[350px] rounded-2xl" />
      </div>
      {/* Recent users skeleton */}
      <Skeleton className="h-[300px] rounded-2xl" />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN DASHBOARD COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════
export default function AdminDashboard() {
  const { t } = useTranslation();
  const { authState, role } = useAuth();
  const user = authState?.user;

  const stats = useDashboardStore((s) => s.stats);
  const leaderboard = useDashboardStore((s) => s.leaderboard);
  const leaderboardMessage = useDashboardStore((s) => s.leaderboardMessage);
  const loading = useDashboardStore((s) => s.loading);
  const leaderboardLoading = useDashboardStore((s) => s.leaderboardLoading);
  const error = useDashboardStore((s) => s.error);
  const fetchDashboardStats = useDashboardStore((s) => s.fetchDashboardStats);
  const fetchLeaderboard = useDashboardStore((s) => s.fetchLeaderboard);

  const [isRefreshing, setIsRefreshing] = useState(false);

  // Inject animations
  useEffect(() => {
    ensureAnimationStyles();
  }, []);

  // Fetch data on mount
  useEffect(() => {
    fetchDashboardStats();
    fetchLeaderboard();
  }, [fetchDashboardStats, fetchLeaderboard]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await Promise.all([fetchDashboardStats(), fetchLeaderboard()]);
    setIsRefreshing(false);
  }, [fetchDashboardStats, fetchLeaderboard]);

  const currentDate = new Date().toLocaleDateString("en-GB");

  // ─── Merge branch data for chart ───
  const branchChartData = (() => {
    const studentData = stats?.branchWiseStudents ?? [];
    const teacherData = stats?.branchWiseTeachers ?? [];
    const branchMap = new Map<string, { branchName: string; students: number; teachers: number }>();

    for (const s of studentData) {
      branchMap.set(s.branchName, {
        branchName: s.branchName,
        students: s.count,
        teachers: 0,
      });
    }
    for (const te of teacherData) {
      const existing = branchMap.get(te.branchName);
      if (existing) {
        existing.teachers = te.count;
      } else {
        branchMap.set(te.branchName, {
          branchName: te.branchName,
          students: 0,
          teachers: te.count,
        });
      }
    }
    return Array.from(branchMap.values());
  })();

  // ─── Loading state ───
  if (loading && !stats) {
    return <DashboardSkeleton />;
  }

  // ─── Error state ───
  if (error && !stats) {
    return (
      <div className="p-6">
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center gap-4 py-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
                <TrendingUp className="h-8 w-8 text-destructive" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-destructive">
                  {t("common.error")}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground max-w-md">
                  {error}
                </p>
              </div>
              <button
                onClick={handleRefresh}
                className="mt-2 inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/25 transition-all duration-300 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5"
              >
                <RefreshCw className="h-4 w-4" />
                {t("common.tryAgain")}
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* ═══════════════════ ROW 1 — Welcome Banner ═══════════════════ */}
      <div
        className="animate-fadeInUp"
        style={{ animationDelay: "0ms" }}
      >
        <Card className="relative overflow-hidden border-border/30 bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-pink-500/10 backdrop-blur-xl">
          {/* Decorative blobs */}
          <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-indigo-500/10 blur-3xl" />
          <div className="absolute -bottom-8 -left-8 h-32 w-32 rounded-full bg-purple-500/10 blur-2xl" />

          <CardContent className="relative pt-6 pb-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              {/* Left */}
              <div className="space-y-2">
                <h1 className="text-2xl font-bold sm:text-3xl">
                  <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                    {t("dashboard.welcome")}, {user?.id ? (user as Record<string, unknown>)?.name as string ?? role : role}!
                  </span>
                </h1>
                <div className="flex items-center gap-3">
                  <Badge className="bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/20 hover:bg-indigo-500/20">
                    {role ?? t("roles.admin")}
                  </Badge>
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{currentDate}</span>
                  </div>
                </div>
              </div>

              {/* Right — Refresh */}
              <button
                onClick={handleRefresh}
                disabled={isRefreshing || loading}
                className="inline-flex items-center gap-2 self-start rounded-xl border border-border/50 bg-card/60 px-5 py-2.5 text-sm font-medium text-foreground shadow-sm backdrop-blur-sm transition-all duration-300 hover:bg-card hover:shadow-md hover:border-primary/30 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshing || loading ? "animate-spin" : ""}`}
                />
                {t("dashboard.refreshData")}
              </button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══════════════════ ROW 2 — Stat Cards ═══════════════════ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title={t("dashboard.totalStudents")}
          value={stats?.totalStudents ?? 0}
          icon={GraduationCap}
          gradient="from-indigo-500 to-blue-500"
          delay={0}
        />
        <StatCard
          title={t("dashboard.totalTeachers")}
          value={stats?.totalTeachers ?? 0}
          icon={UsersIcon}
          gradient="from-emerald-500 to-teal-500"
          delay={100}
        />
        <StatCard
          title={t("dashboard.totalParents")}
          value={stats?.totalParents ?? 0}
          icon={UserCheck}
          gradient="from-amber-500 to-orange-500"
          delay={200}
        />
        <StatCard
          title={t("dashboard.totalBranches")}
          value={stats?.totalBranches ?? 0}
          icon={Building2}
          gradient="from-purple-500 to-pink-500"
          delay={300}
        />
      </div>

      {/* ═══════════════════ ROW 3 — Charts ═══════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Branch Distribution Chart */}
        <div
          className="animate-fadeInUp"
          style={{ animationDelay: "400ms" }}
        >
          <Card className="overflow-hidden border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-500 hover:shadow-xl hover:border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-500 shadow-lg shadow-indigo-500/25">
                  <TrendingUp className="h-5 w-5 text-white" />
                </div>
                <CardTitle className="text-lg">{t("dashboard.branchDistribution")}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {branchChartData.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted/50 mb-4">
                    <Building2 className="h-8 w-8 text-muted-foreground/50" />
                  </div>
                  <p className="text-sm text-muted-foreground">{t("dashboard.noDataYet")}</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={branchChartData} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis
                      dataKey="branchName"
                      tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
                      axisLine={{ stroke: "var(--color-border)" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--popover))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "12px",
                        boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)",
                        fontSize: "13px",
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: "13px", paddingTop: "12px" }}
                    />
                    <Bar
                      dataKey="students"
                      name={t("dashboard.students")}
                      fill={CHART_COLORS.indigo}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                    />
                    <Bar
                      dataKey="teachers"
                      name={t("dashboard.teachers")}
                      fill={CHART_COLORS.emerald}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Fee Overview */}
        <div
          className="animate-fadeInUp"
          style={{ animationDelay: "500ms" }}
        >
          <Card className="relative overflow-hidden border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-500 hover:shadow-xl hover:border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 shadow-lg shadow-amber-500/25">
                  <CreditCard className="h-5 w-5 text-white" />
                </div>
                <CardTitle className="text-lg">{t("dashboard.feeOverview")}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="relative">
              {/* Faded Pie Chart behind overlay */}
              <div className="opacity-20">
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={PIE_PLACEHOLDER}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {PIE_PLACEHOLDER.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Coming Soon Overlay */}
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/60 backdrop-blur-[2px]">
                <div className="flex flex-col items-center gap-3 text-center px-6">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/20">
                    <Sparkles className="h-8 w-8 text-amber-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">
                    {t("dashboard.comingSoon")}
                  </h3>
                  <p className="text-sm text-muted-foreground max-w-xs">
                    {t("dashboard.feeOverview")} — {t("dashboard.collected")}, {t("dashboard.pending")}, {t("dashboard.overdue")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ═══════════════════ ROW 4 — Tables ═══════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Tests */}
        <div
          className="animate-fadeInUp"
          style={{ animationDelay: "600ms" }}
        >
          <Card className="overflow-hidden border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-500 hover:shadow-xl hover:border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-lg shadow-blue-500/25">
                  <Calendar className="h-5 w-5 text-white" />
                </div>
                <CardTitle className="text-lg">{t("dashboard.upcomingTests")}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {(stats?.upcomingTests ?? []).length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted/50 mb-4">
                    <Calendar className="h-8 w-8 text-muted-foreground/40" />
                  </div>
                  <p className="text-sm text-muted-foreground">{t("dashboard.noUpcomingTests")}</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("dashboard.name")}</TableHead>
                      <TableHead>{t("dashboard.branch")}</TableHead>
                      <TableHead>{t("dashboard.score")}</TableHead>
                      <TableHead>{t("dashboard.joinedOn")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(stats?.upcomingTests ?? []).map((test: Record<string, unknown>, idx: number) => (
                      <TableRow key={idx} className="hover:bg-muted/30 transition-colors">
                        <TableCell className="font-medium">{String(test?.name ?? "")}</TableCell>
                        <TableCell>{String(test?.batch ?? "")}</TableCell>
                        <TableCell>{String(test?.subject ?? "")}</TableCell>
                        <TableCell>{formatDate(String(test?.date ?? ""))}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Leaderboard */}
        <div
          className="animate-fadeInUp"
          style={{ animationDelay: "700ms" }}
        >
          <LeaderboardWidget />
        </div>
      </div>

      {/* ═══════════════════ ROW 5 — Recent Users ═══════════════════ */}
      <div
        className="animate-fadeInUp"
        style={{ animationDelay: "800ms" }}
      >
        <Card className="overflow-hidden border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-500 hover:shadow-xl hover:border-primary/20">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-500 shadow-lg shadow-violet-500/25">
                <UsersIcon className="h-5 w-5 text-white" />
              </div>
              <CardTitle className="text-lg">{t("dashboard.recentUsers")}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {(stats?.recentUsers ?? []).length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted/50 mb-4">
                  <UsersIcon className="h-8 w-8 text-muted-foreground/40" />
                </div>
                <p className="text-sm text-muted-foreground">{t("dashboard.noDataYet")}</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("dashboard.name")}</TableHead>
                    <TableHead>{t("dashboard.email")}</TableHead>
                    <TableHead>{t("dashboard.role")}</TableHead>
                    <TableHead>{t("dashboard.joinedOn")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(stats?.recentUsers ?? []).map((u) => (
                    <TableRow
                      key={u.id}
                      className="hover:bg-muted/50 transition-colors"
                    >
                      <TableCell className="font-medium">{u.name ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground">{u.email ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeVariant(u.appRole)}>
                          {u.appRole ?? "—"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {u.createdAt ? formatDate(u.createdAt) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      </div>
  );
}
