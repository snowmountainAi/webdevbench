// src/pages/app/PerformancePage.tsx
//
// Performance analytics page — stunning charts and analytics by role.

import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  BookOpen,
  FileText,
  Target,
  Award,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Users,
  Building2,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface SubjectPerformance {
  subject_id: string;
  subject_name: string;
  tests: {
    test_id: string;
    test_name: string;
    date: string | null;
    marks_obtained: number;
    max_marks: number;
    percentage: number;
  }[];
  average_percentage: number;
}

interface TrendSubject {
  subject_id: string;
  subject_name: string;
  data_points: {
    date: string | null;
    percentage: number;
    test_name: string;
  }[];
}

interface ComparisonData {
  subject_id: string;
  subject_name: string;
  student_avg: number;
  batch_avg: number;
}

interface RecentScore {
  testId: string;
  testName: string;
  subjectName: string;
  testDate: string | null;
  studentId: string;
  studentName: string;
  marksObtained: string;
  maxMarks: number;
  percentage: number;
}

interface AdminSummary {
  total_tests: number;
  total_finalized: number;
  average_score_percentage: number;
  low_performers_count: number;
  by_branch: {
    branch_id: string;
    branch_name: string;
    avg_percentage: number;
    test_count: number;
  }[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatDateDD(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return "—";
  }
}

function getScoreBadgeClasses(pct: number): string {
  if (pct >= 75) return "bg-emerald-500/15 text-emerald-600 border-emerald-500/30";
  if (pct >= 40) return "bg-amber-500/15 text-amber-600 border-amber-500/30";
  return "bg-red-500/15 text-red-600 border-red-500/30";
}

const CHART_COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#3b82f6", "#ef4444"];

function useAnimatedNumber(target: number, duration = 1000): number {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (target === 0) { setCurrent(0); return; }
    const startTime = Date.now();
    const startVal = 0;
    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      setCurrent(Math.round((startVal + (target - startVal) * eased) * 10) / 10);
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target, duration]);
  return current;
}

// Custom tooltip for charts
function CustomChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border/50 bg-card/95 backdrop-blur-md p-3 shadow-xl">
      <p className="text-xs text-muted-foreground mb-1.5">{label}</p>
      {payload.map((entry: any, i: number) => (
        <div key={i} className="flex items-center gap-2 text-sm">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-muted-foreground">{entry.name}:</span>
          <span className="font-semibold text-foreground">{Number(entry.value).toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STUDENT / PARENT PERFORMANCE VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function StudentPerformanceView({ isParent = false }: { isParent?: boolean }) {
  const user = useCurrentUser();
  const [performance, setPerformance] = useState<SubjectPerformance[]>([]);
  const [trends, setTrends] = useState<TrendSubject[]>([]);
  const [comparison, setComparison] = useState<ComparisonData[]>([]);
  const [recentScores, setRecentScores] = useState<RecentScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentId, setStudentId] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // First, get recent scores to determine the studentId (for parents)
        const scoresRes = await api<{ data: RecentScore[] }>("/api/tests/recent-scores");
        const scores = scoresRes?.data ?? [];
        setRecentScores(scores);

        // Determine studentId
        let sId: string | null = null;
        if (isParent) {
          sId = scores[0]?.studentId ?? null;
        } else {
          sId = user?.id ?? null;
        }
        setStudentId(sId);

        if (sId) {
          const [perfRes, trendsRes, compRes] = await Promise.all([
            api<{ data: SubjectPerformance[] }>(`/api/performance/student/${sId}`).catch(() => ({ data: [] as SubjectPerformance[] })),
            api<{ data: TrendSubject[] }>(`/api/performance/student/${sId}/trends`).catch(() => ({ data: [] as TrendSubject[] })),
            api<{ data: ComparisonData[] }>(`/api/performance/student/${sId}/comparison`).catch(() => ({ data: [] as ComparisonData[] })),
          ]);
          setPerformance(perfRes?.data ?? []);
          setTrends(trendsRes?.data ?? []);
          setComparison(compRes?.data ?? []);
        }
      } catch (err: any) {
        console.error("Failed to load performance:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user?.id, isParent]);

  // Calculate overview stats
  const overallAvg = useMemo(() => {
    if (performance.length === 0) return 0;
    const sum = performance.reduce((acc, s) => acc + s.average_percentage, 0);
    return Math.round((sum / performance.length) * 10) / 10;
  }, [performance]);

  const bestSubject = useMemo(() => {
    if (performance.length === 0) return "—";
    const sorted = [...performance].sort((a, b) => b.average_percentage - a.average_percentage);
    return sorted[0]?.subject_name ?? "—";
  }, [performance]);

  const totalTests = useMemo(() => {
    return performance.reduce((acc, s) => acc + s.tests.length, 0);
  }, [performance]);

  const improvementTrend = useMemo(() => {
    const allTests = performance.flatMap((s) => s.tests).sort((a, b) => {
      const da = a.date ? new Date(a.date).getTime() : 0;
      const db = b.date ? new Date(b.date).getTime() : 0;
      return da - db;
    });
    if (allTests.length < 4) return 0;
    const recent = allTests.slice(-3);
    const prev = allTests.slice(-6, -3);
    if (prev.length === 0) return 0;
    const recentAvg = recent.reduce((a, t) => a + t.percentage, 0) / recent.length;
    const prevAvg = prev.reduce((a, t) => a + t.percentage, 0) / prev.length;
    return Math.round((recentAvg - prevAvg) * 10) / 10;
  }, [performance]);

  const animatedOverall = useAnimatedNumber(overallAvg);
  const animatedTests = useAnimatedNumber(totalTests);

  // Chart data: merge all trend subjects into a unified timeline
  const chartData = useMemo(() => {
    if (trends.length === 0) return [];
    const dateMap = new Map<string, Record<string, number>>();
    for (const subj of trends) {
      for (const dp of subj.data_points) {
        const dateKey = dp.date ?? "unknown";
        const label = formatDateDD(dp.date);
        if (!dateMap.has(dateKey)) {
          dateMap.set(dateKey, { _date: dateKey as any, _label: label as any });
        }
        const entry = dateMap.get(dateKey)!;
        entry[subj.subject_name] = dp.percentage;
      }
    }
    return Array.from(dateMap.values()).sort((a, b) => {
      const da = String(a._date);
      const db = String(b._date);
      return da.localeCompare(db);
    });
  }, [trends]);

  const childName = recentScores[0]?.studentName ?? "Your Child";

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-6 lg:p-8 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 w-72 h-72 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />
        <div className="absolute top-1/2 right-1/4 w-24 h-24 bg-white/5 rounded-full" />
        <div className="relative">
          <h1 className="text-2xl lg:text-3xl font-bold">
            {isParent ? `Performance Dashboard — ${childName}` : "Performance Dashboard"}
          </h1>
          <p className="text-indigo-100 text-sm mt-1">
            {isParent ? "Track your child's academic progress" : "Track your academic progress across subjects"}
          </p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            <div className="rounded-xl bg-white/10 backdrop-blur-sm p-4">
              <p className="text-xs text-indigo-200 uppercase tracking-wide">Overall Average</p>
              <p className="text-3xl font-bold mt-1">{animatedOverall}%</p>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur-sm p-4">
              <p className="text-xs text-indigo-200 uppercase tracking-wide">Best Subject</p>
              <p className="text-lg font-bold mt-1 truncate">{bestSubject}</p>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur-sm p-4">
              <p className="text-xs text-indigo-200 uppercase tracking-wide">Tests Taken</p>
              <p className="text-3xl font-bold mt-1">{animatedTests}</p>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur-sm p-4">
              <p className="text-xs text-indigo-200 uppercase tracking-wide">Trend</p>
              <div className="flex items-center gap-1.5 mt-1">
                {improvementTrend >= 0 ? (
                  <ArrowUpRight className="h-5 w-5 text-emerald-300" />
                ) : (
                  <ArrowDownRight className="h-5 w-5 text-red-300" />
                )}
                <p className="text-2xl font-bold">{improvementTrend > 0 ? "+" : ""}{improvementTrend}%</p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Score Trends Chart */}
      {chartData.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <Card className="rounded-2xl border-border/50 shadow-sm overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" /> Score Trends
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <ResponsiveContainer width="100%" height={320}>
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    {trends.map((subj, i) => (
                      <linearGradient key={subj.subject_id} id={`grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0.25} />
                        <stop offset="95%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis
                    dataKey="_label"
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <RechartsTooltip content={<CustomChartTooltip />} />
                  <Legend
                    wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                    iconType="circle"
                    iconSize={8}
                  />
                  {trends.map((subj, i) => (
                    <Area
                      key={subj.subject_id}
                      type="monotone"
                      dataKey={subj.subject_name}
                      stroke={CHART_COLORS[i % CHART_COLORS.length]}
                      fill={`url(#grad-${i})`}
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: CHART_COLORS[i % CHART_COLORS.length], strokeWidth: 0 }}
                      activeDot={{ r: 6, strokeWidth: 2, stroke: "#fff" }}
                      animationDuration={1500}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Subject Performance Cards (Bento Grid) */}
      {performance.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" /> Subject Performance
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {performance.map((subj, i) => {
              const comp = comparison.find((c) => c.subject_id === subj.subject_id);
              const lastTest = subj.tests[subj.tests.length - 1];
              const prevTests = subj.tests.slice(0, -1);
              const prevAvg = prevTests.length > 0
                ? prevTests.reduce((a, t) => a + t.percentage, 0) / prevTests.length
                : subj.average_percentage;
              const isImproving = lastTest ? lastTest.percentage > prevAvg : false;
              const colorIdx = i % CHART_COLORS.length;
              const pct = subj.average_percentage;

              return (
                <motion.div
                  key={subj.subject_id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.15 + i * 0.06 }}
                >
                  <Card className="rounded-2xl border-border/50 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden backdrop-blur-sm">
                    {/* Color strip */}
                    <div className="h-1.5" style={{ background: `linear-gradient(to right, ${CHART_COLORS[colorIdx]}, ${CHART_COLORS[(colorIdx + 1) % CHART_COLORS.length]})` }} />
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className="h-3 w-3 rounded-full" style={{ backgroundColor: CHART_COLORS[colorIdx] }} />
                          <h3 className="font-semibold text-foreground">{subj.subject_name}</h3>
                        </div>
                        {isImproving ? (
                          <TrendingUp className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <TrendingDown className="h-4 w-4 text-red-500" />
                        )}
                      </div>
                      <p className={cn("text-3xl font-bold", pct >= 75 ? "text-emerald-600" : pct >= 40 ? "text-amber-600" : "text-red-600")}>
                        {pct.toFixed(1)}%
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">{subj.tests.length} tests taken</p>

                      {/* Comparison bars */}
                      {comp && (
                        <div className="mt-4 space-y-2">
                          <div>
                            <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                              <span>You</span>
                              <span>{comp.student_avg.toFixed(1)}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-muted overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.min(comp.student_avg, 100)}%` }}
                                transition={{ duration: 1, delay: 0.3 }}
                                className="h-full rounded-full"
                                style={{ backgroundColor: CHART_COLORS[colorIdx] }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                              <span>Batch Avg</span>
                              <span>{comp.batch_avg.toFixed(1)}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-muted overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.min(comp.batch_avg, 100)}%` }}
                                transition={{ duration: 1, delay: 0.4 }}
                                className="h-full rounded-full bg-muted-foreground/30"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Tests Table */}
      {recentScores.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.3 }}
        >
          <Card className="rounded-2xl border-border/50 shadow-sm overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" /> Recent Tests
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Test Name</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-center">Score</TableHead>
                    <TableHead className="text-center">Percentage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentScores.slice(0, 10).map((s, i) => (
                    <TableRow key={`${s.testId}-${s.studentId}-${i}`} className="hover:bg-muted/30 transition-colors">
                      <TableCell className="font-medium">{s.testName}</TableCell>
                      <TableCell className="text-muted-foreground">{s.subjectName}</TableCell>
                      <TableCell className="text-muted-foreground">{formatDateDD(s.testDate)}</TableCell>
                      <TableCell className="text-center font-semibold">{s.marksObtained}/{s.maxMarks}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={cn("text-xs font-bold", getScoreBadgeClasses(s.percentage))}>
                          {s.percentage.toFixed(1)}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Empty state */}
      {performance.length === 0 && recentScores.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <BarChart3 className="h-14 w-14 mb-4 opacity-40" />
          <p className="text-lg font-medium">No performance data yet</p>
          <p className="text-sm">Scores will appear here after tests are finalized</p>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN / SUPERADMIN PERFORMANCE VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function AdminPerformanceView() {
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await api<{ data: AdminSummary }>("/api/performance/summary");
        setSummary(res?.data ?? null);
      } catch (err: any) {
        console.error("Failed to load summary:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const animatedTotal = useAnimatedNumber(summary?.total_tests ?? 0);
  const animatedFinalized = useAnimatedNumber(summary?.total_finalized ?? 0);
  const animatedAvg = useAnimatedNumber(summary?.average_score_percentage ?? 0);
  const animatedLow = useAnimatedNumber(summary?.low_performers_count ?? 0);

  const branchChartData = useMemo(() => {
    return (summary?.by_branch ?? []).map((b) => ({
      name: b.branch_name,
      avg: b.avg_percentage,
      tests: b.test_count,
    }));
  }, [summary]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  const stats = [
    { label: "Total Tests", value: animatedTotal, icon: FileText, gradient: "from-blue-500/10 to-blue-500/5", iconBg: "bg-blue-500/15 text-blue-600" },
    { label: "Finalized", value: animatedFinalized, icon: Target, gradient: "from-emerald-500/10 to-emerald-500/5", iconBg: "bg-emerald-500/15 text-emerald-600" },
    { label: "Avg Score %", value: `${animatedAvg}%`, icon: Award, gradient: "from-purple-500/10 to-purple-500/5", iconBg: "bg-purple-500/15 text-purple-600" },
    { label: "Low Performers", value: animatedLow, icon: AlertTriangle, gradient: "from-red-500/10 to-red-500/5", iconBg: "bg-red-500/15 text-red-600" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 p-6 lg:p-8 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="relative flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg">
            <BarChart3 className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">Performance Analytics</h1>
            <p className="text-blue-100 text-sm mt-0.5">Consolidated performance across all branches</p>
          </div>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.06 }}
              className={cn("group relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br p-5 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5", stat.gradient)}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                  <p className="text-2xl font-bold text-foreground mt-1">{stat.value}</p>
                </div>
                <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110", stat.iconBg)}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Branch Bar Chart */}
      {branchChartData.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
        >
          <Card className="rounded-2xl border-border/50 shadow-sm overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" /> Branch Performance
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={branchChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <RechartsTooltip content={<CustomChartTooltip />} />
                  <Bar
                    dataKey="avg"
                    name="Average %"
                    fill="#6366f1"
                    radius={[8, 8, 0, 0]}
                    animationDuration={1500}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Empty */}
      {!summary && !loading && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <BarChart3 className="h-14 w-14 mb-4 opacity-40" />
          <p className="text-lg font-medium">No performance data available</p>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEACHER PERFORMANCE VIEW (same as admin but scoped)
// ═══════════════════════════════════════════════════════════════════════════════

function TeacherPerformanceView() {
  const [recentScores, setRecentScores] = useState<RecentScore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await api<{ data: RecentScore[] }>("/api/tests/recent-scores");
        setRecentScores(res?.data ?? []);
      } catch (err: any) {
        console.error("Failed to load scores:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Aggregate stats from recent scores
  const avgPct = useMemo(() => {
    if (recentScores.length === 0) return 0;
    const sum = recentScores.reduce((a, s) => a + s.percentage, 0);
    return Math.round((sum / recentScores.length) * 10) / 10;
  }, [recentScores]);

  const lowCount = useMemo(() => recentScores.filter((s) => s.percentage < 40).length, [recentScores]);

  const animatedAvg = useAnimatedNumber(avgPct);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-500 p-6 lg:p-8 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="relative flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg">
            <TrendingUp className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">Performance Overview</h1>
            <p className="text-indigo-100 text-sm mt-0.5">Your students&apos; recent performance</p>
          </div>
        </div>
      </motion.div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
          className="rounded-2xl border border-border/50 bg-gradient-to-br from-blue-500/10 to-blue-500/5 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Total Scores</p>
              <p className="text-2xl font-bold text-foreground mt-1">{recentScores.length}</p>
            </div>
            <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-blue-500/15 text-blue-600"><Users className="h-5 w-5" /></div>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.06 }}
          className="rounded-2xl border border-border/50 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Avg Score</p>
              <p className="text-2xl font-bold text-foreground mt-1">{animatedAvg}%</p>
            </div>
            <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-emerald-500/15 text-emerald-600"><Award className="h-5 w-5" /></div>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.12 }}
          className="rounded-2xl border border-border/50 bg-gradient-to-br from-red-500/10 to-red-500/5 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Below 40%</p>
              <p className="text-2xl font-bold text-foreground mt-1">{lowCount}</p>
            </div>
            <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-red-500/15 text-red-600"><AlertTriangle className="h-5 w-5" /></div>
          </div>
        </motion.div>
      </div>

      {/* Recent Scores Table */}
      {recentScores.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.2 }}>
          <Card className="rounded-2xl border-border/50 shadow-sm overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" /> Recent Student Scores
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Student</TableHead>
                    <TableHead>Test</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-center">Score</TableHead>
                    <TableHead className="text-center">%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentScores.map((s, i) => (
                    <TableRow key={`${s.testId}-${s.studentId}-${i}`} className="hover:bg-muted/30">
                      <TableCell className="font-medium">{s.studentName}</TableCell>
                      <TableCell className="text-muted-foreground">{s.testName}</TableCell>
                      <TableCell className="text-muted-foreground">{s.subjectName}</TableCell>
                      <TableCell className="text-muted-foreground">{formatDateDD(s.testDate)}</TableCell>
                      <TableCell className="text-center">{s.marksObtained}/{s.maxMarks}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={cn("text-xs font-bold", getScoreBadgeClasses(s.percentage))}>
                          {s.percentage.toFixed(1)}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {recentScores.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <BarChart3 className="h-14 w-14 mb-4 opacity-40" />
          <p className="text-lg font-medium">No scores data yet</p>
          <p className="text-sm">Create and finalize tests to see performance data</p>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN EXPORT
// ═══════════════════════════════════════════════════════════════════════════════

export function PerformancePage() {
  const user = useCurrentUser();
  const role = user?.role ?? "student";

  if (role === "admin" || role === "superadmin") return <AdminPerformanceView />;
  if (role === "teacher") return <TeacherPerformanceView />;
  if (role === "parent") return <StudentPerformanceView isParent />;
  return <StudentPerformanceView />;
}

export default PerformancePage;
