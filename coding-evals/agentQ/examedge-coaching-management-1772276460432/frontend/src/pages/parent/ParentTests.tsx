import { useState, useEffect, useRef } from "react";
import { api } from "@/api";
import { useTranslation } from "@/i18n";
import { toast } from "sonner";
import {
  FileText,
  TrendingUp,
  Award,
  AlertTriangle,
  CheckCircle,
  Target,
  Users,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface ParentTestItem {
  testId: number;
  testName: string;
  subject: string;
  testDate: string;
  batchName: string;
  studentId: number;
  studentName: string;
  score: number | null;
  totalMarks: number;
  percentage: number | null;
  isBelow40: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "parent-tests-animations";
function ensureAnimationStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes ptFadeInUp {
      from { opacity: 0; transform: translateY(24px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes ptRedGlow {
      0%, 100% { box-shadow: 0 0 8px rgba(239,68,68,0.1); }
      50% { box-shadow: 0 0 20px rgba(239,68,68,0.25); }
    }
    .pt-fadeInUp { animation: ptFadeInUp 0.5s ease forwards; opacity: 0; }
    .pt-redGlow { animation: ptRedGlow 2s ease-in-out infinite; }
  `;
  document.head.appendChild(style);
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatDateDDMMYYYY(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-GB");
}

const SUBJECT_COLORS: Record<string, string> = {
  Mathematics: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  Physics: "bg-violet-500/10 text-violet-600 border-violet-500/20",
  Chemistry: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  Biology: "bg-green-500/10 text-green-600 border-green-500/20",
  English: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  Hindi: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  History: "bg-rose-500/10 text-rose-600 border-rose-500/20",
  Geography: "bg-teal-500/10 text-teal-600 border-teal-500/20",
  Computer: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
};

function getSubjectBadgeClass(subject: string): string {
  return SUBJECT_COLORS[subject] ?? "bg-primary/10 text-primary border-primary/20";
}

// Animated counter
function useAnimatedCounter(target: number, duration = 1500): number {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  useEffect(() => {
    if (target === 0) { setValue(0); return; }
    startRef.current = null;
    const animate = (ts: number) => {
      if (startRef.current === null) startRef.current = ts;
      const p = Math.min((ts - startRef.current) / duration, 1);
      setValue(Math.round((1 - Math.pow(1 - p, 3)) * target));
      if (p < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => { if (rafRef.current !== null) cancelAnimationFrame(rafRef.current); };
  }, [target, duration]);
  return value;
}

function StatCard({ title, value, suffix, icon: Icon, gradient, delay }: {
  title: string; value: number; suffix?: string;
  icon: React.ComponentType<{ className?: string }>; gradient: string; delay: number;
}) {
  const animatedValue = useAnimatedCounter(value);
  return (
    <div className="pt-fadeInUp" style={{ animationDelay: `${delay}ms` }}>
      <Card className="relative overflow-hidden border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-500 hover:shadow-xl hover:scale-[1.02]">
        <CardContent className="relative pt-5 pb-5">
          <div className="flex items-center gap-3">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} shadow-lg`}>
              <Icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{animatedValue}{suffix ?? ""}</p>
              <p className="text-xs font-medium text-muted-foreground">{title}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function ParentTests() {
  const { t } = useTranslation();
  const [tests, setTests] = useState<ParentTestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChild, setSelectedChild] = useState("");

  useEffect(() => { ensureAnimationStyles(); }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedChild) params.set("student_id", selectedChild);
        const qs = params.toString();
        const data = await api<ParentTestItem[]>(`/parent/tests${qs ? `?${qs}` : ""}`);
        if (!cancelled) setTests(data ?? []);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load tests";
        toast.error(msg);
        if (!cancelled) setTests([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [selectedChild]);

  // Derive children list
  const childrenMap = new Map<number, string>();
  for (const t of tests) {
    if (t.studentId && t.studentName) {
      childrenMap.set(t.studentId, t.studentName);
    }
  }
  const children = Array.from(childrenMap.entries()).map(([id, name]) => ({ id, name }));

  // Filtered tests (filter by child if selected and no query param was used)
  const displayed = tests;

  // Stats for displayed tests
  const scored = displayed.filter((t) => t.score != null && t.percentage != null);
  const avgPct = scored.length > 0 ? Math.round(scored.reduce((s, t) => s + (t.percentage ?? 0), 0) / scored.length) : 0;
  const bestPct = scored.length > 0 ? Math.round(Math.max(...scored.map((t) => t.percentage ?? 0))) : 0;
  const testsTakenCount = scored.length;

  if (loading) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <Skeleton className="h-16 rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-52 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* ═══════ HEADER ═══════ */}
      <div className="pt-fadeInUp" style={{ animationDelay: "0ms" }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 shadow-lg shadow-purple-500/25">
              <FileText className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                {t("tests.childTestScores")}
              </h1>
              <p className="text-sm text-muted-foreground">Monitor your child's test performance</p>
            </div>
          </div>

          {/* Child Selector */}
          {children.length > 1 && (
            <Select value={selectedChild || "all"} onValueChange={(v) => setSelectedChild(v === "all" ? "" : v)}>
              <SelectTrigger className="w-56 rounded-xl">
                <Users className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder={t("tests.selectChild")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("tests.allChildren")}</SelectItem>
                {children.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* ═══════ STATS ═══════ */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title={t("tests.averagePercentage")} value={avgPct} suffix="%" icon={TrendingUp} gradient="from-purple-500 to-pink-500" delay={100} />
        <StatCard title={t("tests.bestScore")} value={bestPct} suffix="%" icon={Award} gradient="from-emerald-500 to-teal-500" delay={200} />
        <StatCard title={t("tests.testsTaken")} value={testsTakenCount} icon={FileText} gradient="from-violet-500 to-indigo-500" delay={300} />
      </div>

      {/* ═══════ TESTS GRID ═══════ */}
      {displayed.length === 0 ? (
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="py-20">
            <div className="flex flex-col items-center gap-4 text-center">
              <FileText className="h-12 w-12 text-muted-foreground/30" />
              <p className="text-lg font-semibold">{t("tests.noTests")}</p>
              <p className="text-sm text-muted-foreground">{t("tests.noTestsDescription")}</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayed.map((test, idx) => {
            const isScored = test.score != null;
            const isBad = test.isBelow40 === true;

            const cardBorder = isBad
              ? "border-red-500/30 pt-redGlow"
              : "border-border/50";
            const cardBg = isBad ? "bg-red-500/5" : "bg-card";

            const pctColor = !isScored
              ? "text-muted-foreground"
              : isBad
                ? "text-red-600"
                : (test.percentage ?? 0) < 60
                  ? "text-amber-600"
                  : "text-emerald-600";
            const pctBg = !isScored
              ? "bg-muted/50"
              : isBad
                ? "bg-red-500/10 border-red-500/20"
                : (test.percentage ?? 0) < 60
                  ? "bg-amber-500/10 border-amber-500/20"
                  : "bg-emerald-500/10 border-emerald-500/20";

            return (
              <div key={`${test.testId}-${test.studentId}`} className="pt-fadeInUp" style={{ animationDelay: `${400 + idx * 80}ms` }}>
                <Card className={`group relative overflow-hidden rounded-2xl border ${cardBorder} ${cardBg} transition-all duration-300 hover:shadow-xl hover:-translate-y-1`}>
                  {isBad && <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 to-red-600" />}
                  <CardContent className="relative pt-5 pb-5 space-y-3">
                    {/* Title + Student */}
                    <div className="space-y-2">
                      <h3 className="text-base font-bold text-foreground line-clamp-2">{test.testName}</h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(test.subject)}`}>
                          {test.subject}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{test.batchName}</span>
                      </div>
                      {children.length > 1 && (
                        <p className="text-xs font-medium text-primary">{test.studentName}</p>
                      )}
                    </div>

                    {/* Date */}
                    <p className="text-xs text-muted-foreground">{formatDateDDMMYYYY(test.testDate)}</p>

                    {/* Score Display */}
                    {isScored ? (
                      <div className={`flex items-center justify-between rounded-xl px-4 py-3 border ${pctBg}`}>
                        <div>
                          <p className={`text-lg font-bold ${pctColor}`}>{test.score}/{test.totalMarks}</p>
                          <p className="text-[11px] text-muted-foreground">{t("tests.score")}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {isBad ? (
                            <AlertTriangle className="h-5 w-5 text-red-500" />
                          ) : (test.percentage ?? 0) >= 60 ? (
                            <CheckCircle className="h-5 w-5 text-emerald-500" />
                          ) : (
                            <Target className="h-5 w-5 text-amber-500" />
                          )}
                          <span className={`text-xl font-black ${pctColor}`}>
                            {Number(test.percentage ?? 0).toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center rounded-xl px-4 py-3 bg-muted/50 border border-muted">
                        <span className="text-sm font-medium text-muted-foreground">{t("tests.pendingScore")}</span>
                      </div>
                    )}

                    {/* Below 40% Warning */}
                    {isBad && (
                      <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20 text-xs font-bold rounded-full">
                        <AlertTriangle className="h-3 w-3 mr-1" />
                        {t("tests.below40Warning")}
                      </Badge>
                    )}

                    {/* Progress */}
                    {isScored && (
                      <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-1000 ${isBad ? "bg-red-500" : (test.percentage ?? 0) < 60 ? "bg-amber-500" : "bg-emerald-500"}`}
                          style={{ width: `${Math.min(test.percentage ?? 0, 100)}%` }}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
