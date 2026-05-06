
import { useEffect, useState, useCallback } from "react";
import { useNavigate, Link } from "react-router";
import {
  Briefcase,
  FileText,
  Activity,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  TrendingUp,
  Clock,
  Coins,
  Zap,
  Target,
  Users as UsersIcon,
  BarChart3,
  Eye,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { useAuth } from "@/auth";
import { useTranslation } from "@/lib/i18n";
import { api } from "@/api";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ROUTES, ROLES } from "@/constants";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface DashboardData {
  activeCases: number;
  totalDocuments: number;
  totalAnalyses: number;
  recentActivity: ActivityItem[];
  riskDistribution: { low: number; medium: number; high: number };
  creditBalance: number;
  creditBurnRate: number;
  upcomingDeadlines: DeadlineItem[];
  analysisByType: Record<string, number>;
  monthlyCredits: MonthlyCredit[];
}

interface ActivityItem {
  action: string;
  details: string;
  userName?: string;
  timestamp: string;
  type?: string;
}

interface DeadlineItem {
  caseId: string;
  caseName: string;
  deadline: string;
}

interface MonthlyCredit {
  date: string;
  credits: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED STAT CARD
// ═══════════════════════════════════════════════════════════════════════════════

function AnimatedStatCard({
  icon: Icon,
  label,
  targetValue,
  suffix,
  accentColor,
  onClick,
  subtext,
  creditWarning,
}: {
  icon: React.ElementType;
  label: string;
  targetValue: number;
  suffix?: string;
  accentColor: string;
  onClick?: () => void;
  subtext?: string;
  creditWarning?: boolean;
}) {
  const animatedValue = useAnimatedCounter(targetValue, 1200);

  const colorMap: Record<string, { bg: string; text: string; glow: string; border: string }> = {
    blue: {
      bg: "bg-blue-500/10",
      text: "text-blue-400",
      glow: "hover:shadow-[0_0_30px_-5px_rgba(59,130,246,0.2)]",
      border: "border-blue-500/20 hover:border-blue-500/40",
    },
    cyan: {
      bg: "bg-cyan-500/10",
      text: "text-cyan-400",
      glow: "hover:shadow-[0_0_30px_-5px_rgba(6,182,212,0.2)]",
      border: "border-cyan-500/20 hover:border-cyan-500/40",
    },
    purple: {
      bg: "bg-purple-500/10",
      text: "text-purple-400",
      glow: "hover:shadow-[0_0_30px_-5px_rgba(168,85,247,0.2)]",
      border: "border-purple-500/20 hover:border-purple-500/40",
    },
    green: {
      bg: "bg-emerald-500/10",
      text: "text-emerald-400",
      glow: "hover:shadow-[0_0_30px_-5px_rgba(16,185,129,0.2)]",
      border: "border-emerald-500/20 hover:border-emerald-500/40",
    },
    amber: {
      bg: "bg-amber-500/10",
      text: "text-amber-400",
      glow: "hover:shadow-[0_0_30px_-5px_rgba(245,158,11,0.2)]",
      border: "border-amber-500/20 hover:border-amber-500/40",
    },
    red: {
      bg: "bg-red-500/10",
      text: "text-red-400",
      glow: "hover:shadow-[0_0_30px_-5px_rgba(239,68,68,0.2)]",
      border: "border-red-500/20 hover:border-red-500/40",
    },
  };

  const colors = colorMap[accentColor] ?? colorMap.blue;

  // For credits: dynamic color based on value
  const creditColor = creditWarning
    ? targetValue < 100
      ? "red"
      : targetValue < 500
        ? "amber"
        : "green"
    : null;
  const effectiveColors = creditColor ? (colorMap[creditColor] ?? colors) : colors;

  return (
    <div
      onClick={onClick}
      className={cn(
        "group relative overflow-hidden rounded-2xl border bg-white/5 backdrop-blur-xl p-6 transition-all duration-500 hover:bg-white/10 hover:border-white/20",
        effectiveColors.border,
        effectiveColors.glow,
        onClick && "cursor-pointer"
      )}
    >
      {/* Decorative gradient orb */}
      <div className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full bg-gradient-to-br from-white/[0.03] to-transparent" />

      <div className="relative flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-400 mb-1.5">{label}</p>
          <p className={cn(
            "text-4xl font-bold tracking-tight tabular-nums transition-colors",
            creditWarning ? effectiveColors.text : "text-slate-100"
          )}>
            {Math.round(animatedValue).toLocaleString()}
            {suffix && <span className="text-lg text-slate-500 ml-1">{suffix}</span>}
          </p>
          {subtext && (
            <p className="text-xs text-slate-500 mt-1.5">{subtext}</p>
          )}
        </div>
        <div className={cn(
          "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110",
          effectiveColors.bg
        )}>
          <Icon className={cn("h-6 w-6", effectiveColors.text)} />
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// RISK DISTRIBUTION DONUT CHART
// ═══════════════════════════════════════════════════════════════════════════════

function RiskDistributionChart({ data }: { data: { low: number; medium: number; high: number } }) {
  const total = (data?.low ?? 0) + (data?.medium ?? 0) + (data?.high ?? 0);
  const chartData = [
    { name: "Low Risk", value: data?.low ?? 0, color: "#10b981" },
    { name: "Medium Risk", value: data?.medium ?? 0, color: "#f59e0b" },
    { name: "High Risk", value: data?.high ?? 0, color: "#ef4444" },
  ].filter((d) => d.value > 0);

  if (total === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-8">
        <Target className="h-10 w-10 text-slate-600 mb-3" />
        <p className="text-sm text-slate-500">No risk data yet</p>
        <p className="text-xs text-slate-600 mt-1">Complete analyses to see risk distribution</p>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-6">
      <div className="relative w-48 h-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={80}
              paddingAngle={3}
              dataKey="value"
              stroke="none"
            >
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <RechartsTooltip
              contentStyle={{
                backgroundColor: "rgba(15, 23, 42, 0.9)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: "12px",
                fontSize: "12px",
                color: "#e2e8f0",
              }}
              formatter={(value: number, name: string) => [`${value} cases`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-slate-100">{total}</span>
          <span className="text-[10px] text-slate-500">Total</span>
        </div>
      </div>
      {/* Legend */}
      <div className="space-y-3 flex-1">
        {[
          { label: "Low Risk", value: data?.low ?? 0, color: "#10b981", dotClass: "bg-emerald-500" },
          { label: "Medium Risk", value: data?.medium ?? 0, color: "#f59e0b", dotClass: "bg-amber-500" },
          { label: "High Risk", value: data?.high ?? 0, color: "#ef4444", dotClass: "bg-red-500" },
        ].map((item) => (
          <div key={item.label} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={cn("h-2.5 w-2.5 rounded-full", item.dotClass)} />
              <span className="text-sm text-slate-400">{item.label}</span>
            </div>
            <span className="text-sm font-semibold text-slate-200">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CREDIT CONSUMPTION CHART
// ═══════════════════════════════════════════════════════════════════════════════

function CreditConsumptionChart({ data }: { data: MonthlyCredit[] }) {
  const safeData = (data ?? []).map((d) => ({
    date: d.date ?? "",
    credits: Number(d.credits ?? 0),
  }));

  if (safeData.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-8">
        <BarChart3 className="h-10 w-10 text-slate-600 mb-3" />
        <p className="text-sm text-slate-500">No credit usage data yet</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={safeData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
        <defs>
          <linearGradient id="creditGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="date"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 10 }}
          tickFormatter={(v) => {
            try {
              return new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
            } catch {
              return v;
            }
          }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 10 }}
          width={40}
        />
        <RechartsTooltip
          contentStyle={{
            backgroundColor: "rgba(15, 23, 42, 0.9)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "12px",
            fontSize: "12px",
            color: "#e2e8f0",
          }}
          formatter={(value: number) => [`${value} credits`, "Usage"]}
        />
        <Area
          type="monotone"
          dataKey="credits"
          stroke="#06b6d4"
          strokeWidth={2}
          fill="url(#creditGradient)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANALYSES BREAKDOWN
// ═══════════════════════════════════════════════════════════════════════════════

function AnalysesBreakdown({ analysisByType, total }: { analysisByType: Record<string, number>; total: number }) {
  const typePills = [
    { key: "entity_extraction", label: "Entity", color: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
    { key: "contradiction_detection", label: "Contradiction", color: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
    { key: "risk_scoring", label: "Risk", color: "bg-red-500/15 text-red-400 border-red-500/30" },
    { key: "report_generation", label: "Report", color: "bg-purple-500/15 text-purple-400 border-purple-500/30" },
  ];

  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {typePills.map((t) => {
        const count = Number(analysisByType?.[t.key] ?? 0);
        if (count === 0 && total === 0) return null;
        return (
          <span key={t.key} className={cn("inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border", t.color)}>
            {t.label}: {count}
          </span>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// UPCOMING DEADLINES
// ═══════════════════════════════════════════════════════════════════════════════

function UpcomingDeadlines({ deadlines }: { deadlines: DeadlineItem[] }) {
  const navigate = useNavigate();

  if (!deadlines || deadlines.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10">
        <Clock className="h-8 w-8 text-slate-600 mb-3" />
        <p className="text-sm text-slate-500">No upcoming deadlines</p>
        <p className="text-xs text-slate-600 mt-1">Deadlines from active cases will appear here</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {deadlines.map((d, i) => {
        let countdown = "";
        try {
          countdown = formatDistanceToNow(new Date(d.deadline), { addSuffix: false });
        } catch {
          countdown = "—";
        }

        const isUrgent = (() => {
          try {
            const diff = new Date(d.deadline).getTime() - Date.now();
            return diff < 3 * 24 * 60 * 60 * 1000; // Less than 3 days
          } catch {
            return false;
          }
        })();

        return (
          <div
            key={`${d.caseId}-${i}`}
            onClick={() => navigate(ROUTES.CASE_DETAIL.replace(":id", d.caseId))}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 cursor-pointer transition-colors hover:bg-white/[0.03]"
          >
            <div className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              isUrgent ? "bg-red-500/10" : "bg-amber-500/10"
            )}>
              <Clock className={cn("h-4 w-4", isUrgent ? "text-red-400" : "text-amber-400")} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-slate-200 truncate">{d.caseName ?? "Untitled Case"}</p>
              <p className="text-xs text-slate-500">
                {(() => {
                  try { return new Date(d.deadline).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }
                  catch { return d.deadline; }
                })()}
              </p>
            </div>
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] shrink-0",
                isUrgent
                  ? "border-red-500/30 text-red-400 bg-red-500/10"
                  : "border-amber-500/30 text-amber-400 bg-amber-500/10"
              )}
            >
              {countdown}
            </Badge>
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// RECENT ACTIVITY FEED
// ═══════════════════════════════════════════════════════════════════════════════

function ActivityFeed({ activities }: { activities: ActivityItem[] }) {
  if (!activities || activities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10">
        <Activity className="h-8 w-8 text-slate-600 mb-3" />
        <p className="text-sm text-slate-500">No recent activity</p>
        <p className="text-xs text-slate-600 mt-1">Activity will appear as your team works</p>
      </div>
    );
  }

  const getActivityIcon = (type?: string) => {
    switch (type) {
      case "analysis": return <Zap className="h-3.5 w-3.5 text-cyan-400" />;
      case "document": return <FileText className="h-3.5 w-3.5 text-purple-400" />;
      case "case": return <Briefcase className="h-3.5 w-3.5 text-blue-400" />;
      default: return <Activity className="h-3.5 w-3.5 text-blue-400" />;
    }
  };

  return (
    <div className="space-y-1 max-h-[320px] overflow-y-auto pr-1">
      {activities.map((item, idx) => {
        let timeAgo = "";
        try {
          timeAgo = formatDistanceToNow(new Date(item.timestamp), { addSuffix: true });
        } catch {
          timeAgo = item.timestamp ?? "";
        }

        return (
          <div
            key={`${item.timestamp}-${idx}`}
            className={cn(
              "flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.03]",
              idx % 2 === 0 ? "bg-transparent" : "bg-white/[0.01]"
            )}
          >
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/5">
              {getActivityIcon(item.type)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-200 leading-snug">{item.action ?? ""}</p>
              <div className="flex items-center gap-2 mt-0.5">
                {item.userName && (
                  <span className="text-[11px] text-blue-400/70">{item.userName}</span>
                )}
                <span className="text-[11px] text-slate-600">{timeAgo}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SKELETON
// ═══════════════════════════════════════════════════════════════════════════════

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-9 w-72 bg-slate-800" />
        <Skeleton className="h-4 w-48 bg-slate-800/60" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-2xl border border-white/[0.06] bg-white/5 backdrop-blur-xl p-6 space-y-3">
            <Skeleton className="h-4 w-24 bg-slate-800" />
            <Skeleton className="h-10 w-20 bg-slate-800" />
            <Skeleton className="h-12 w-12 rounded-xl bg-slate-800 ml-auto" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-white/[0.06] bg-white/5 p-6 h-64">
          <Skeleton className="h-6 w-40 bg-slate-800 mb-4" />
          <Skeleton className="h-40 w-full bg-slate-800/30 rounded-xl" />
        </div>
        <div className="rounded-2xl border border-white/[0.06] bg-white/5 p-6 h-64">
          <Skeleton className="h-6 w-40 bg-slate-800 mb-4" />
          <Skeleton className="h-40 w-full bg-slate-800/30 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// GLASSOMORPHIC CARD WRAPPER
// ═══════════════════════════════════════════════════════════════════════════════

function GlassCard({
  children,
  className,
  title,
  icon: Icon,
  headerRight,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  icon?: React.ElementType;
  headerRight?: React.ReactNode;
}) {
  return (
    <div className={cn(
      "relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 transition-all duration-500 hover:bg-white/[0.07] hover:border-white/15",
      className
    )}>
      {title && (
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
            {Icon && <Icon className="h-4 w-4 text-blue-400" />}
            {title}
          </h3>
          {headerRight}
        </div>
      )}
      {children}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN DASHBOARD
// ═══════════════════════════════════════════════════════════════════════════════

export function Dashboard() {
  const navigate = useNavigate();
  const { workspace, workspaceUser } = useAuth();
  const { t } = useTranslation();
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const userRole = workspace?.role ?? "";
  const isAdmin = userRole === ROLES.FIRM_ADMIN;
  const userName = workspaceUser?.name ?? workspaceUser?.email?.split("@")[0] ?? "there";

  const fetchDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const resp = await api<Record<string, any>>("/data/dashboard/workspace");
      // Map snake_case backend response to camelCase frontend DashboardData
      const mapped: DashboardData = {
        activeCases: resp?.active_cases_count ?? 0,
        totalDocuments: resp?.total_documents_count ?? 0,
        totalAnalyses: resp?.analyses_run_count ?? 0,
        riskDistribution: resp?.risk_score_distribution ?? { low: 0, medium: 0, high: 0 },
        upcomingDeadlines: (resp?.upcoming_deadlines ?? []).map((d: any) => ({
          caseId: d.case_id ?? d.caseId ?? "",
          caseName: d.case_name ?? d.caseName ?? "",
          deadline: d.deadline ?? "",
        })),
        recentActivity: (resp?.recent_activity ?? []).map((a: any) => ({
          action: a.action ?? "",
          details: a.entityType ? `${a.entityType}${a.entityId ? `: ${a.entityId}` : ""}` : "",
          userName: a.userName ?? a.userEmail ?? undefined,
          timestamp: a.createdAt ?? "",
          type: a.entityType ?? undefined,
        })),
        creditBalance: 0,
        creditBurnRate: 0,
        monthlyCredits: (resp?.credit_consumption_over_time ?? []).map((c: any) => ({
          date: c.date ?? "",
          credits: Number(c.credits_used ?? c.credits ?? 0),
        })),
        analysisByType: {},
      };
      // Fetch credit balance separately for admin users
      try {
        const creditResp = await api<{ balance: number }>("/data/credits/balance");
        mapped.creditBalance = creditResp?.balance ?? 0;
        // Estimate burn rate from monthly credits
        if (mapped.monthlyCredits.length > 0) {
          const totalUsed = mapped.monthlyCredits.reduce((s, c) => s + c.credits, 0);
          mapped.creditBurnRate = Math.round(totalUsed / Math.max(mapped.monthlyCredits.length, 1));
        }
      } catch {
        // Non-admin users may not have access to credit balance
      }
      setData(mapped);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load dashboard";
      setError(message);
      setData({
        activeCases: 0,
        totalDocuments: 0,
        totalAnalyses: 0,
        recentActivity: [],
        riskDistribution: { low: 0, medium: 0, high: 0 },
        creditBalance: 0,
        creditBurnRate: 0,
        upcomingDeadlines: [],
        analysisByType: {},
        monthlyCredits: [],
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  if (isLoading) return <DashboardSkeleton />;

  const safeData = data ?? {
    activeCases: 0,
    totalDocuments: 0,
    totalAnalyses: 0,
    recentActivity: [],
    riskDistribution: { low: 0, medium: 0, high: 0 },
    creditBalance: 0,
    creditBurnRate: 0,
    upcomingDeadlines: [],
    analysisByType: {},
    monthlyCredits: [],
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* ═══════════════ HEADER ═══════════════ */}
      <div>
        <h1 className="text-2xl lg:text-3xl font-bold text-slate-100">
          {t("dashboard.welcome")},{" "}
          <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
            {userName}
          </span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {workspace?.name ?? "Your workspace"} • {t("dashboard.title")}
        </p>
      </div>

      {/* ═══════════════ ERROR BANNER ═══════════════ */}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          <p className="flex-1 text-sm text-amber-300/80">{error}</p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void fetchDashboard()}
            className="text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* ═══════════════ STAT CARDS — BENTO GRID ═══════════════ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AnimatedStatCard
          icon={Briefcase}
          label="Active Cases"
          targetValue={safeData.activeCases}
          accentColor="blue"
          onClick={() => navigate(ROUTES.CASES)}
        />
        <AnimatedStatCard
          icon={FileText}
          label="Documents Processed"
          targetValue={safeData.totalDocuments}
          accentColor="purple"
        />
        <div className="relative overflow-hidden rounded-2xl border border-cyan-500/20 bg-white/5 backdrop-blur-xl p-6 transition-all duration-500 hover:bg-white/10 hover:border-cyan-500/40 hover:shadow-[0_0_30px_-5px_rgba(6,182,212,0.2)]">
          <div className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full bg-gradient-to-br from-white/[0.03] to-transparent" />
          <div className="relative flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-400 mb-1.5">Analyses Run</p>
              <p className="text-4xl font-bold tracking-tight text-slate-100 tabular-nums">
                {Math.round(useAnimatedCounter(safeData.totalAnalyses, 1200)).toLocaleString()}
              </p>
              <AnalysesBreakdown analysisByType={safeData.analysisByType} total={safeData.totalAnalyses} />
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 transition-transform duration-300 group-hover:scale-110">
              <Zap className="h-6 w-6 text-cyan-400" />
            </div>
          </div>
        </div>

        {isAdmin ? (
          <AnimatedStatCard
            icon={Coins}
            label="Credits Remaining"
            targetValue={safeData.creditBalance}
            accentColor="green"
            creditWarning
            subtext={`Burn rate: ~${safeData.creditBurnRate ?? 0} credits/day`}
            onClick={() => navigate(ROUTES.CREDITS)}
          />
        ) : (
          <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-white/5 backdrop-blur-xl p-6 transition-all duration-500 hover:bg-white/10">
            <div className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full bg-gradient-to-br from-white/[0.03] to-transparent" />
            <div className="relative">
              <p className="text-sm font-semibold text-slate-300 mb-3">Quick Actions</p>
              <div className="space-y-2">
                {[
                  { label: "New Case", path: ROUTES.CASES, icon: Briefcase },
                  { label: "View Reports", path: ROUTES.REPORTS, icon: TrendingUp },
                ].map((a) => (
                  <Link
                    key={a.path + a.label}
                    to={a.path}
                    className="flex items-center gap-2 text-sm text-slate-400 hover:text-blue-400 transition-colors"
                  >
                    <a.icon className="h-3.5 w-3.5" />
                    {a.label}
                    <ArrowRight className="h-3 w-3 ml-auto" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════ MIDDLE ROW — Charts ═══════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GlassCard
          title="Risk Score Distribution"
          icon={Target}
          className="lg:col-span-1"
        >
          <RiskDistributionChart data={safeData.riskDistribution} />
        </GlassCard>

        {isAdmin ? (
          <GlassCard
            title="Credit Consumption"
            icon={TrendingUp}
            className="lg:col-span-1"
            headerRight={
              <Link to={ROUTES.CREDITS} className="text-xs text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1">
                View All <ArrowRight className="h-3 w-3" />
              </Link>
            }
          >
            <CreditConsumptionChart data={safeData.monthlyCredits} />
          </GlassCard>
        ) : (
          <GlassCard
            title="Recent Activity"
            icon={Activity}
            className="lg:col-span-1"
          >
            <ActivityFeed activities={safeData.recentActivity.slice(0, 6)} />
          </GlassCard>
        )}
      </div>

      {/* ═══════════════ BOTTOM ROW — Deadlines + Activity ═══════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GlassCard
          title="Upcoming Deadlines"
          icon={Clock}
          className="lg:col-span-1"
        >
          <UpcomingDeadlines deadlines={safeData.upcomingDeadlines} />
        </GlassCard>

        {isAdmin ? (
          <GlassCard
            title="Recent Activity"
            icon={Activity}
            className="lg:col-span-1"
            headerRight={
              <Badge variant="outline" className="border-slate-700 text-slate-500 text-[10px]">
                {safeData.recentActivity?.length ?? 0} events
              </Badge>
            }
          >
            <ActivityFeed activities={safeData.recentActivity} />
          </GlassCard>
        ) : (
          <GlassCard
            title="Credit Consumption"
            icon={TrendingUp}
            className="lg:col-span-1"
          >
            <CreditConsumptionChart data={safeData.monthlyCredits} />
          </GlassCard>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
