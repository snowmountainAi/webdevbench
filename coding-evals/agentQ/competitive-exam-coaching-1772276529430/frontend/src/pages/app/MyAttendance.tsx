// src/pages/app/MyAttendance.tsx
//
// Student attendance dashboard with animated ring, calendar heatmap, subject breakdown, and timeline.

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { motion } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  TrendingUp,
  Calendar,
  BookOpen,
  AlertCircle,
} from "lucide-react";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface AttendanceSummary {
  totalClasses: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  attendancePercentage: number;
}

interface AttendanceRecord {
  id: string;
  date: string;
  status: string;
  classScheduleId: string;
  isLocked?: boolean;
  subjectName?: string;
  dayOfWeek?: string;
  startTime?: string;
  endTime?: string;
}

interface StreakResponse {
  studentId: string;
  currentAbsenceStreak: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatDateDD(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return dateStr;
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function useAnimatedCounter(target: number, duration = 1500): number {
  const [value, setValue] = useState(0);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    if (target === 0) { setValue(0); return; }
    const startTime = Date.now();
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };
    frameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameRef.current);
  }, [target, duration]);

  return value;
}

function getMonthDays(year: number, month: number): { date: Date; dayOfWeek: number }[] {
  const days: { date: Date; dayOfWeek: number }[] = [];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    days.push({ date, dayOfWeek: date.getDay() });
  }
  return days;
}

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ATTENDANCE RING
// ═══════════════════════════════════════════════════════════════════════════════

function AttendanceRing({ percentage, color }: { percentage: number; color: string }) {
  const radius = 80;
  const stroke = 10;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;
  const animatedPct = useAnimatedCounter(percentage);

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="200" height="200" className="-rotate-90">
        {/* Background ring */}
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted/30"
        />
        {/* Progress ring */}
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 1.5s ease-in-out",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-foreground">{animatedPct}%</span>
        <span className="text-xs text-muted-foreground mt-0.5">Attendance</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CALENDAR HEATMAP
// ═══════════════════════════════════════════════════════════════════════════════

function CalendarHeatmap({
  records,
  year,
  month,
  onPrev,
  onNext,
}: {
  records: AttendanceRecord[];
  year: number;
  month: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  const days = useMemo(() => getMonthDays(year, month), [year, month]);
  const today = new Date();
  const todayStr = toISODate(today);

  // Build a map: dateStr → status (use the first record's status per day)
  const statusMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of records) {
      const key = r.date?.split("T")[0] ?? r.date;
      if (!map[key]) map[key] = r.status;
    }
    return map;
  }, [records]);

  // Subject map for tooltips
  const subjectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of records) {
      const key = r.date?.split("T")[0] ?? r.date;
      if (!map[key] && r.subjectName) map[key] = r.subjectName;
    }
    return map;
  }, [records]);

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const dayHeaders = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Calculate offset for first day (Monday = 0)
  const firstDayOfWeek = days[0]?.dayOfWeek ?? 0;
  const offset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1; // Convert Sun=0 to Mon-start

  const isFutureDate = (d: Date) => d > today;
  const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();

  return (
    <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-5">
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-4">
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={onPrev}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h3 className="font-semibold text-foreground">
          {monthNames[month]} {year}
        </h3>
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={onNext}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {dayHeaders.map((d) => (
          <div key={d} className="text-center text-[10px] font-medium text-muted-foreground py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-7 gap-1">
          {/* Empty cells for offset */}
          {Array.from({ length: offset }).map((_, i) => (
            <div key={`empty-${i}`} className="h-9" />
          ))}

          {days.map(({ date }) => {
            const dateStr = toISODate(date);
            const status = statusMap[dateStr];
            const subject = subjectMap[dateStr];
            const isFuture = isFutureDate(date);
            const isToday = dateStr === todayStr;

            let bgClass = "bg-muted/20"; // No class / weekend
            if (status === "present") bgClass = "bg-emerald-500/60";
            else if (status === "absent") bgClass = "bg-red-500/60";
            else if (status === "late") bgClass = "bg-amber-500/60";
            if (isFuture) bgClass = "bg-transparent";

            const cell = (
              <div
                key={dateStr}
                className={cn(
                  "h-9 rounded-lg flex items-center justify-center text-xs font-medium transition-all duration-200",
                  bgClass,
                  isToday && "ring-2 ring-primary ring-offset-1 ring-offset-background",
                  !isFuture && status && "hover:scale-110 cursor-default",
                  isFuture && "text-muted-foreground/30",
                  status === "present" && "text-white",
                  status === "absent" && "text-white",
                  status === "late" && "text-white",
                  !status && !isFuture && "text-muted-foreground",
                )}
              >
                {date.getDate()}
              </div>
            );

            if (status && !isFuture) {
              return (
                <Tooltip key={dateStr}>
                  <TooltipTrigger asChild>{cell}</TooltipTrigger>
                  <TooltipContent>
                    <p className="capitalize font-medium">{status}</p>
                    {subject && <p className="text-xs text-muted-foreground">{subject}</p>}
                  </TooltipContent>
                </Tooltip>
              );
            }

            return cell;
          })}
        </div>
      </TooltipProvider>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><div className="h-3 w-3 rounded bg-emerald-500/60" /> Present</span>
        <span className="flex items-center gap-1.5"><div className="h-3 w-3 rounded bg-red-500/60" /> Absent</span>
        <span className="flex items-center gap-1.5"><div className="h-3 w-3 rounded bg-amber-500/60" /> Late</span>
        <span className="flex items-center gap-1.5"><div className="h-3 w-3 rounded bg-muted/30" /> No Class</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function MyAttendance() {
  const user = useCurrentUser();
  const studentId = user?.id ?? "";

  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [streak, setStreak] = useState<number>(0);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [monthRecords, setMonthRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Calendar month
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  // ── Fetch summary + streak + recent ─────────────────────
  const fetchData = useCallback(async () => {
    if (!studentId) return;
    try {
      setLoading(true);
      setError(null);

      const [summaryRes, streakRes, recentRes] = await Promise.all([
        api<AttendanceSummary>(`/api/attendance/summary?student_id=${studentId}`).catch(() => null),
        api<StreakResponse>(`/api/attendance/student/${studentId}/streak`).catch(() => null),
        api<{ data: AttendanceRecord[] }>(`/api/attendance/student/${studentId}?date_from=2020-01-01&date_to=2099-12-31`).catch(() => ({ data: [] })),
      ]);

      setSummary(summaryRes ?? { totalClasses: 0, presentCount: 0, absentCount: 0, lateCount: 0, attendancePercentage: 0 });
      setStreak(streakRes?.currentAbsenceStreak ?? 0);
      setRecords(recentRes?.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load attendance data");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  // ── Fetch month records for heatmap ─────────────────────
  const fetchMonthRecords = useCallback(async () => {
    if (!studentId) return;
    try {
      const firstDay = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-01`;
      const lastDay = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${new Date(calYear, calMonth + 1, 0).getDate()}`;
      const res = await api<{ data: AttendanceRecord[] }>(
        `/api/attendance/student/${studentId}?date_from=${firstDay}&date_to=${lastDay}`
      ).catch(() => ({ data: [] }));
      setMonthRecords(res?.data ?? []);
    } catch {
      setMonthRecords([]);
    }
  }, [studentId, calYear, calMonth]);

  useEffect(() => { void fetchMonthRecords(); }, [fetchMonthRecords]);

  // ── Calendar navigation ─────────────────────────────────
  const prevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); }
    else setCalMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); }
    else setCalMonth((m) => m + 1);
  };

  // ── Subject breakdown ───────────────────────────────────
  const subjectBreakdown = useMemo(() => {
    const map: Record<string, { total: number; present: number; subject: string }> = {};
    for (const r of records) {
      const subj = r.subjectName ?? "Unknown";
      if (!map[subj]) map[subj] = { total: 0, present: 0, subject: subj };
      map[subj].total++;
      if (r.status === "present" || r.status === "late") map[subj].present++;
    }
    return Object.values(map);
  }, [records]);

  // ── Recent 10 for timeline ──────────────────────────────
  const recentTimeline = useMemo(() => {
    return [...records]
      .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
      .slice(0, 10);
  }, [records]);

  // Ring color
  const pct = summary?.attendancePercentage ?? 0;
  const ringColor = pct > 75 ? "#10b981" : pct >= 50 ? "#f59e0b" : "#ef4444";

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in-up">
        <Skeleton className="h-64 rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* ═══ ERROR ═══ */}
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* ═══ HERO SECTION WITH RING ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-6 lg:p-8 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />

        <div className="relative flex flex-col md:flex-row items-center gap-6">
          <AttendanceRing percentage={pct} color={ringColor} />
          <div className="text-center md:text-left">
            <h1 className="text-2xl lg:text-3xl font-bold mb-2">My Attendance</h1>
            <div className="flex flex-wrap gap-4 text-sm text-indigo-100">
              <span>Total: <strong className="text-white">{summary?.totalClasses ?? 0}</strong></span>
              <span>Present: <strong className="text-emerald-300">{summary?.presentCount ?? 0}</strong></span>
              <span>Absent: <strong className="text-red-300">{summary?.absentCount ?? 0}</strong></span>
              <span>Late: <strong className="text-amber-300">{summary?.lateCount ?? 0}</strong></span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ═══ ABSENCE STREAK ALERT ═══ */}
      {streak >= 3 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <Alert className="rounded-xl border-2 border-red-500/50 bg-red-500/10 animate-border-pulse">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            <AlertDescription className="text-red-600 dark:text-red-400 font-medium">
              ⚠️ You have been absent for <strong>{streak}</strong> consecutive classes. Please contact your teacher.
            </AlertDescription>
          </Alert>
        </motion.div>
      )}

      {/* ═══ GRID: Calendar + Subject Breakdown ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Calendar Heatmap */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.15 }}
        >
          <CalendarHeatmap
            records={monthRecords}
            year={calYear}
            month={calMonth}
            onPrev={prevMonth}
            onNext={nextMonth}
          />
        </motion.div>

        {/* Subject Breakdown */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.2 }}
          className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-5 space-y-4"
        >
          <div className="flex items-center gap-2 mb-2">
            <BookOpen className="h-4.5 w-4.5 text-primary" />
            <h3 className="font-semibold text-foreground">Subject-wise Breakdown</h3>
          </div>

          {subjectBreakdown.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No data available</p>
          ) : (
            <div className="space-y-4">
              {subjectBreakdown.map((item, idx) => {
                const subjPct = item.total > 0 ? Math.round((item.present / item.total) * 100) : 0;
                const barColor = subjPct > 75 ? "bg-emerald-500" : subjPct >= 50 ? "bg-amber-500" : "bg-red-500";

                return (
                  <motion.div
                    key={item.subject}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + idx * 0.06 }}
                    className="space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-foreground">{item.subject}</span>
                      <span className="text-muted-foreground">{item.present}/{item.total} ({subjPct}%)</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-muted/40 overflow-hidden">
                      <div
                        className={cn("h-full rounded-full transition-all duration-1000 ease-out", barColor)}
                        style={{ width: `${subjPct}%` }}
                      />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>
      </div>

      {/* ═══ RECENT ATTENDANCE TIMELINE ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.25 }}
        className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-5"
      >
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="h-4.5 w-4.5 text-primary" />
          <h3 className="font-semibold text-foreground">Recent Attendance</h3>
        </div>

        {recentTimeline.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">No recent records</p>
        ) : (
          <div className="relative pl-6">
            {/* Vertical line */}
            <div className="absolute left-2.5 top-1 bottom-1 w-[2px] bg-border/50 rounded-full" />

            <div className="space-y-4">
              {recentTimeline.map((record, idx) => (
                <motion.div
                  key={record.id ?? `${record.date}-${idx}`}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + idx * 0.05 }}
                  className="relative flex items-start gap-3"
                >
                  {/* Dot */}
                  <div
                    className={cn(
                      "absolute -left-6 top-1.5 h-3 w-3 rounded-full border-2 border-background",
                      record.status === "present" && "bg-emerald-500",
                      record.status === "absent" && "bg-red-500",
                      record.status === "late" && "bg-amber-500",
                      !["present", "absent", "late"].includes(record.status) && "bg-muted-foreground",
                    )}
                  />
                  <div className="flex-1 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-foreground">{record.subjectName ?? "Class"}</p>
                      <p className="text-xs text-muted-foreground">{formatDateDD(record.date)}</p>
                    </div>
                    <Badge
                      className={cn(
                        "rounded-full text-xs capitalize",
                        record.status === "present" && "bg-emerald-500/15 text-emerald-600 border-emerald-400/30",
                        record.status === "absent" && "bg-red-500/15 text-red-600 border-red-400/30",
                        record.status === "late" && "bg-amber-500/15 text-amber-600 border-amber-400/30",
                      )}
                    >
                      {record.status}
                    </Badge>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      {/* Footer */}
      <p className="text-center text-xs text-muted-foreground pt-4">
        Powered by{" "}
        <span className="font-semibold bg-gradient-to-r from-indigo-500 to-purple-500 bg-clip-text text-transparent">
          SmartCoach Academy
        </span>
      </p>
    </div>
  );
}

export default MyAttendance;
