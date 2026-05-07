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

interface StudentTestItem {
  id: number;
  name: string;
  subject: string;
  testDate: string;
  batchName: string;
  score: number | null;
  totalMarks: number;
  percentage: number | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "student-tests-animations";
function ensureAnimationStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes stFadeInUp {
      from { opacity: 0; transform: translateY(24px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes stCountUp {
      from { opacity: 0; transform: scale(0.5); }
      to { opacity: 1; transform: scale(1); }
    }
    .st-fadeInUp { animation: stFadeInUp 0.5s ease forwards; opacity: 0; }
    .st-countUp { animation: stCountUp 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; opacity: 0; }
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

function getPercentageStyle(pct: number | null | undefined) {
  if (pct == null) return { bg: "bg-muted/50", text: "text-muted-foreground", border: "border-muted", icon: null };
  if (pct < 40) return { bg: "bg-red-500/10", text: "text-red-600", border: "border-red-500/20", icon: AlertTriangle };
  if (pct < 60) return { bg: "bg-amber-500/10", text: "text-amber-600", border: "border-amber-500/20", icon: Target };
  return { bg: "bg-emerald-500/10", text: "text-emerald-600", border: "border-emerald-500/20", icon: CheckCircle };
}

// Animated counter hook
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
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(eased * target));
      if (p < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => { if (rafRef.current !== null) cancelAnimationFrame(rafRef.current); };
  }, [target, duration]);

  return value;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAT CARD
// ═══════════════════════════════════════════════════════════════════════════════

function StatCard({ title, value, suffix, icon: Icon, gradient, delay }: {
  title: string;
  value: number;
  suffix?: string;
  icon: React.ComponentType<{ className?: string }>;
  gradient: string;
  delay: number;
}) {
  const animatedValue = useAnimatedCounter(value);
  return (
    <div className="st-fadeInUp" style={{ animationDelay: `${delay}ms` }}>
      <Card className="relative overflow-hidden border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-500 hover:shadow-xl hover:scale-[1.02]">
        <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-gradient-to-br opacity-[0.07]" />
        <CardContent className="relative pt-5 pb-5">
          <div className="flex items-center gap-3">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} shadow-lg`}>
              <Icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground st-countUp" style={{ animationDelay: `${delay + 200}ms` }}>
                {animatedValue}{suffix ?? ""}
              </p>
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

export default function StudentTests() {
  const { t } = useTranslation();
  const [tests, setTests] = useState<StudentTestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterSubject, setFilterSubject] = useState("");

  useEffect(() => { ensureAnimationStyles(); }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const data = await api<StudentTestItem[]>("/student/tests");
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
  }, []);

  // Computed stats
  const scoredTests = tests.filter((t) => t.score != null && t.percentage != null);
  const avgPercentage = scoredTests.length > 0
    ? Math.round(scoredTests.reduce((s, t) => s + (t.percentage ?? 0), 0) / scoredTests.length)
    : 0;
  const bestScore = scoredTests.length > 0
    ? Math.round(Math.max(...scoredTests.map((t) => t.percentage ?? 0)))
    : 0;
  const testsTaken = scoredTests.length;

  // Filter
  const subjects = [...new Set(tests.map((t) => t.subject))];
  const filtered = filterSubject
    ? tests.filter((t) => t.subject === filterSubject)
    : tests;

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
      <div className="st-fadeInUp" style={{ animationDelay: "0ms" }}>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-600 shadow-lg shadow-blue-500/25">
            <FileText className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              {t("tests.myTestScores")}
            </h1>
            <p className="text-sm text-muted-foreground">Track your test performance</p>
          </div>
        </div>
      </div>

      {/* ═══════ STATS ═══════ */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title={t("tests.averagePercentage")} value={avgPercentage} suffix="%" icon={TrendingUp} gradient="from-blue-500 to-cyan-500" delay={100} />
        <StatCard title={t("tests.bestScore")} value={bestScore} suffix="%" icon={Award} gradient="from-emerald-500 to-teal-500" delay={200} />
        <StatCard title={t("tests.testsTaken")} value={testsTaken} icon={FileText} gradient="from-violet-500 to-purple-500" delay={300} />
      </div>

      {/* ═══════ FILTER ═══════ */}
      <div className="st-fadeInUp" style={{ animationDelay: "350ms" }}>
        <div className="flex items-center gap-3">
          <Select value={filterSubject || "all"} onValueChange={(v) => setFilterSubject(v === "all" ? "" : v)}>
            <SelectTrigger className="w-48 rounded-xl">
              <SelectValue placeholder={t("tests.allSubjects")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("tests.allSubjects")}</SelectItem>
              {subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ═══════ TESTS GRID ═══════ */}
      {filtered.length === 0 ? (
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="py-20">
            <div className="flex flex-col items-center gap-4 text-center">
              <FileText className="h-12 w-12 text-muted-foreground/30" />
              <p className="text-lg font-semibold text-foreground">{t("tests.noTests")}</p>
              <p className="text-sm text-muted-foreground">{t("tests.noTestsDescription")}</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((test, idx) => {
            const pctStyle = getPercentageStyle(test.percentage);
            const PctIcon = pctStyle.icon;
            const isScored = test.score != null;

            return (
              <div key={test.id} className="st-fadeInUp" style={{ animationDelay: `${400 + idx * 80}ms` }}>
                <Card className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-primary/20">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-500/5 via-transparent to-transparent rounded-bl-full" />
                  <CardContent className="relative pt-5 pb-5 space-y-3">
                    {/* Title */}
                    <div className="space-y-2">
                      <h3 className="text-base font-bold text-foreground line-clamp-2">{test.name}</h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(test.subject)}`}>
                          {test.subject}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{test.batchName}</span>
                      </div>
                    </div>

                    {/* Date */}
                    <p className="text-xs text-muted-foreground">{formatDateDDMMYYYY(test.testDate)}</p>

                    {/* Score */}
                    {isScored ? (
                      <div className={`flex items-center justify-between rounded-xl px-4 py-3 border ${pctStyle.bg} ${pctStyle.border}`}>
                        <div>
                          <p className={`text-lg font-bold ${pctStyle.text}`}>{test.score}/{test.totalMarks}</p>
                          <p className="text-[11px] text-muted-foreground">{t("tests.score")}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {PctIcon && <PctIcon className={`h-5 w-5 ${pctStyle.text}`} />}
                          <span className={`text-xl font-black ${pctStyle.text}`}>{Number(test.percentage ?? 0).toFixed(1)}%</span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center rounded-xl px-4 py-3 bg-muted/50 border border-muted">
                        <span className="text-sm font-medium text-muted-foreground">{t("tests.pendingScore")}</span>
                      </div>
                    )}

                    {/* Progress bar */}
                    {isScored && (
                      <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-1000 ease-out ${
                            (test.percentage ?? 0) < 40 ? "bg-red-500" : (test.percentage ?? 0) < 60 ? "bg-amber-500" : "bg-emerald-500"
                          }`}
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
