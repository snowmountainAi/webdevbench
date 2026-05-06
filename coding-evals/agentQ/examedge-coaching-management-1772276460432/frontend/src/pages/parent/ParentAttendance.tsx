import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useTranslation } from "@/i18n";
import { api } from "@/api";
import { toast } from "sonner";
import {
  CalendarDays,
  CheckCircle,
  XCircle,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Users as UsersIcon,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Child {
  student_id: number;
  student_name: string;
  branch_name: string | null;
}

interface AttendanceRecord {
  date: string;
  status: "present" | "absent";
  batch_name?: string;
}

interface AttendanceSummary {
  total_days: number;
  present: number;
  absent: number;
  percentage: number;
}

interface AttendanceResponse {
  records: AttendanceRecord[];
  summary: AttendanceSummary;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "parent-attendance-animations";
function ensureAnimationStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(24px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes fadeInScale {
      from { opacity: 0; transform: scale(0.92); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes pulseWarning {
      0%, 100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.15); }
      50% { box-shadow: 0 0 20px 4px rgba(239,68,68,0.1); }
    }
    .anim-fadeInUp { animation: fadeInUp 0.5s ease forwards; opacity: 0; }
    .anim-fadeInScale { animation: fadeInScale 0.4s ease forwards; opacity: 0; }
    .anim-pulseWarning { animation: pulseWarning 2s ease-in-out infinite; }
  `;
  document.head.appendChild(style);
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED COUNTER
// ═══════════════════════════════════════════════════════════════════════════════

function AnimatedCounter({ target, suffix = "", duration = 1500 }: { target: number; suffix?: string; duration?: number }) {
  const [val, setVal] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (target === 0) { setVal(0); return; }
    startRef.current = null;
    const animate = (ts: number) => {
      if (!startRef.current) startRef.current = ts;
      const elapsed = ts - startRef.current;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(eased * target * 10) / 10);
      if (progress < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target, duration]);

  const display = Number.isInteger(target) ? Math.round(val) : val.toFixed(1);
  return <span>{display}{suffix}</span>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CIRCULAR PROGRESS
// ═══════════════════════════════════════════════════════════════════════════════

function CircularProgress({ percentage, size = 80 }: { percentage: number; size?: number }) {
  const [animPct, setAnimPct] = useState(0);
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    const timer = setTimeout(() => setAnimPct(percentage), 100);
    return () => clearTimeout(timer);
  }, [percentage]);

  const offset = circumference - (animPct / 100) * circumference;
  const color = percentage >= 85 ? "#10b981" : percentage >= 75 ? "#f59e0b" : "#ef4444";

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius} stroke="currentColor" strokeWidth={strokeWidth} fill="none" className="text-muted/30" />
      <circle cx={size / 2} cy={size / 2} r={radius} stroke={color} strokeWidth={strokeWidth} fill="none" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(0.4, 0, 0.2, 1)" }} />
    </svg>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CALENDAR GRID
// ═══════════════════════════════════════════════════════════════════════════════

function AttendanceCalendar({ records, month, year }: { records: AttendanceRecord[]; month: number; year: number }) {
  const { t } = useTranslation();
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const statusMap = new Map<number, string>();
  for (const r of records) {
    const d = new Date(r.date + "T00:00:00");
    if (d.getMonth() + 1 === month && d.getFullYear() === year) {
      statusMap.set(d.getDate(), r.status);
    }
  }

  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const daysInMonth = lastDay.getDate();
  const startDow = firstDay.getDay();
  const today = new Date();
  const isCurrentMonth = today.getMonth() + 1 === month && today.getFullYear() === year;
  const todayDate = today.getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="anim-fadeInScale" style={{ animationDelay: "300ms" }}>
      <Card className="border-border/50 bg-card/80 backdrop-blur-xl overflow-hidden">
        <CardContent className="pt-5 pb-4">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {dayNames.map((d) => (
              <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (day === null) return <div key={`empty-${i}`} className="aspect-square" />;
              const status = statusMap.get(day);
              const isToday = isCurrentMonth && day === todayDate;
              return (
                <div key={day} className={`aspect-square flex flex-col items-center justify-center rounded-xl text-sm transition-all duration-200 relative ${isToday ? "ring-2 ring-primary/50 bg-primary/5" : ""} ${status === "present" ? "bg-emerald-500/10" : status === "absent" ? "bg-red-500/10" : "hover:bg-muted/30"}`}>
                  <span className={`font-medium text-xs ${status === "present" ? "text-emerald-600" : status === "absent" ? "text-red-600" : "text-foreground/70"}`}>{day}</span>
                  {status && <div className={`w-1.5 h-1.5 rounded-full mt-0.5 ${status === "present" ? "bg-emerald-500" : "bg-red-500"}`} />}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function ParentAttendance() {
  const { t } = useTranslation();
  const nowMonth = useMemo(() => new Date().getMonth() + 1, []);
  const nowYear = useMemo(() => new Date().getFullYear(), []);

  const [children, setChildren] = useState<Child[]>([]);
  const [childrenLoading, setChildrenLoading] = useState(true);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(null);

  const [month, setMonth] = useState(nowMonth);
  const [year, setYear] = useState(nowYear);
  const [data, setData] = useState<AttendanceResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    ensureAnimationStyles();
  }, []);

  // Fetch children
  useEffect(() => {
    let cancelled = false;
    async function fetchChildren() {
      setChildrenLoading(true);
      try {
        const result = await api<Child[]>("/parent/attendance/children");
        if (!cancelled) {
          const list = result ?? [];
          setChildren(list);
          if (list.length === 1) {
            setSelectedChildId(list[0].student_id);
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Failed to load children";
          toast.error(msg);
          setChildren([]);
        }
      } finally {
        if (!cancelled) setChildrenLoading(false);
      }
    }
    void fetchChildren();
    return () => { cancelled = true; };
  }, []);

  // Fetch attendance
  useEffect(() => {
    if (!selectedChildId) {
      setData(null);
      return;
    }
    let cancelled = false;
    async function fetchData() {
      setLoading(true);
      try {
        const result = await api<AttendanceResponse>(
          `/parent/attendance/${selectedChildId}?month=${month}&year=${year}`
        );
        if (!cancelled) setData(result ?? null);
      } catch (err: unknown) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Failed to load attendance";
          toast.error(msg);
          setData(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchData();
    return () => { cancelled = true; };
  }, [selectedChildId, month, year]);

  const goToPrevMonth = useCallback(() => {
    setMonth((m) => {
      if (m === 1) { setYear((y) => y - 1); return 12; }
      return m - 1;
    });
  }, []);

  const goToNextMonth = useCallback(() => {
    const isCurrentOrFuture = year > nowYear || (year === nowYear && month >= nowMonth);
    if (isCurrentOrFuture) return;
    setMonth((m) => {
      if (m === 12) { setYear((y) => y + 1); return 1; }
      return m + 1;
    });
  }, [year, month, nowYear, nowMonth]);

  const monthName = new Date(year, month - 1).toLocaleString("default", { month: "long" });
  const summary = data?.summary ?? { total_days: 0, present: 0, absent: 0, percentage: 0 };
  const records = data?.records ?? [];
  const selectedChild = children.find((c) => c.student_id === selectedChildId);
  const pctWarning = summary.percentage > 0 && summary.percentage < 75;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* ═══════ HEADER ═══════ */}
      <div className="anim-fadeInUp" style={{ animationDelay: "0ms" }}>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-violet-500/25">
            <UsersIcon className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t("attendance.childAttendance")}</h1>
            <p className="text-sm text-muted-foreground">{t("attendance.attendanceReport")}</p>
          </div>
        </div>
      </div>

      {/* ═══════ CHILD SELECTOR ═══════ */}
      {childrenLoading ? (
        <div className="flex gap-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-40 rounded-2xl" />
          ))}
        </div>
      ) : children.length === 0 ? (
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="py-16">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50">
                <UsersIcon className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <p className="text-sm text-muted-foreground">{t("attendance.noChildrenLinked")}</p>
            </div>
          </CardContent>
        </Card>
      ) : children.length > 1 ? (
        <div className="anim-fadeInUp" style={{ animationDelay: "60ms" }}>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">{t("attendance.selectChild")}</label>
          <div className="flex flex-wrap gap-3">
            {children.map((child, i) => {
              const isSelected = child.student_id === selectedChildId;
              const initial = (child.student_name ?? "?").charAt(0).toUpperCase();
              const colors = ["from-blue-500 to-cyan-500", "from-emerald-500 to-teal-500", "from-amber-500 to-orange-500", "from-purple-500 to-pink-500"];
              const gradient = colors[i % colors.length];
              return (
                <button
                  key={child.student_id}
                  onClick={() => setSelectedChildId(child.student_id)}
                  className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition-all duration-300 cursor-pointer ${
                    isSelected
                      ? "border-primary/50 bg-primary/5 shadow-lg scale-[1.02]"
                      : "border-border/50 bg-card/80 hover:border-primary/30 hover:shadow-md hover:-translate-y-0.5"
                  }`}
                >
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-white text-sm font-bold shadow-md`}>
                    {initial}
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{child.student_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{child.branch_name ?? "—"}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* ═══════ LOW ATTENDANCE ALERT ═══════ */}
      {pctWarning && selectedChild && (
        <div className="anim-fadeInUp anim-pulseWarning rounded-2xl" style={{ animationDelay: "80ms" }}>
          <Alert variant="destructive" className="rounded-2xl border-red-500/30 bg-red-500/5">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle className="font-semibold">Low Attendance Warning</AlertTitle>
            <AlertDescription>
              {t("attendance.lowAttendanceWarning", {
                childName: selectedChild.student_name,
                percentage: String(summary.percentage),
              })}
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* ═══════ MONTH NAVIGATION ═══════ */}
      {selectedChildId && (
        <div className="anim-fadeInUp" style={{ animationDelay: "100ms" }}>
          <div className="flex items-center justify-center gap-4">
            <Button variant="outline" size="icon" onClick={goToPrevMonth} className="rounded-xl transition-all duration-300 hover:-translate-x-0.5">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="text-center min-w-[160px]">
              <h2 className="text-lg font-bold text-foreground">{monthName} {year}</h2>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={goToNextMonth}
              disabled={year > nowYear || (year === nowYear && month >= nowMonth)}
              className="rounded-xl transition-all duration-300 hover:translate-x-0.5"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ═══════ SUMMARY CARDS ═══════ */}
      {selectedChildId && (
        loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="anim-fadeInUp" style={{ animationDelay: "140ms" }}>
              <Card className="border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-md">
                      <CalendarDays className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-foreground"><AnimatedCounter target={summary.total_days} /></p>
                      <p className="text-xs font-medium text-muted-foreground">{t("attendance.totalDays")}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="anim-fadeInUp" style={{ animationDelay: "180ms" }}>
              <Card className="border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-md">
                      <CheckCircle className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-emerald-600"><AnimatedCounter target={summary.present} /></p>
                      <p className="text-xs font-medium text-muted-foreground">{t("attendance.presentDays")}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="anim-fadeInUp" style={{ animationDelay: "220ms" }}>
              <Card className="border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-rose-500 shadow-md">
                      <XCircle className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-red-600"><AnimatedCounter target={summary.absent} /></p>
                      <p className="text-xs font-medium text-muted-foreground">{t("attendance.absentDays")}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="anim-fadeInUp" style={{ animationDelay: "260ms" }}>
              <Card className={`border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 ${pctWarning ? "anim-pulseWarning" : ""}`}>
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="relative flex items-center justify-center">
                      <CircularProgress percentage={summary.percentage} size={48} />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <TrendingUp className={`h-4 w-4 ${summary.percentage >= 85 ? "text-emerald-500" : summary.percentage >= 75 ? "text-amber-500" : "text-red-500"}`} />
                      </div>
                    </div>
                    <div>
                      <p className={`text-2xl font-bold ${summary.percentage >= 85 ? "text-emerald-600" : summary.percentage >= 75 ? "text-amber-600" : "text-red-600"}`}>
                        <AnimatedCounter target={summary.percentage} suffix="%" />
                      </p>
                      <p className="text-xs font-medium text-muted-foreground">{t("attendance.attendancePercentage")}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )
      )}

      {/* ═══════ CALENDAR ═══════ */}
      {selectedChildId && (
        loading ? (
          <Skeleton className="h-72 rounded-2xl" />
        ) : records.length === 0 ? (
          <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
            <CardContent className="py-16">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50">
                  <CalendarDays className="h-8 w-8 text-muted-foreground/40" />
                </div>
                <p className="text-sm text-muted-foreground">{t("attendance.noDataForMonth")}</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <AttendanceCalendar records={records} month={month} year={year} />
        )
      )}

      {/* Legend */}
      {selectedChildId && !loading && records.length > 0 && (
        <div className="anim-fadeInUp flex items-center justify-center gap-6" style={{ animationDelay: "350ms" }}>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500" />
            <span className="text-xs text-muted-foreground">{t("attendance.present")}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <span className="text-xs text-muted-foreground">{t("attendance.absent")}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full ring-2 ring-primary/50 bg-primary/10" />
            <span className="text-xs text-muted-foreground">{t("attendance.today")}</span>
          </div>
        </div>
      )}
    </div>
  );
}
