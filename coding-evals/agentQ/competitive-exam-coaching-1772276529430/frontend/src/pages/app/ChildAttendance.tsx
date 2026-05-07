// src/pages/app/ChildAttendance.tsx
//
// Parent view of child's attendance - ring, streak alert, calendar heatmap, stats.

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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Users,
  UserCheck,
  UserX,
  Clock,
  TrendingUp,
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
  subjectName?: string;
}

interface StreakResponse {
  studentId: string;
  currentAbsenceStreak: number;
}

interface ChildUser {
  id: string;
  fullName: string;
  email?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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

function useAnimatedCounter(target: number, duration = 1200): number {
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

// ═══════════════════════════════════════════════════════════════════════════════
// ATTENDANCE RING (reused)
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
        <circle cx="100" cy="100" r={radius} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-muted/30" />
        <circle cx="100" cy="100" r={radius} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} style={{ transition: "stroke-dashoffset 1.5s ease-in-out" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-foreground">{animatedPct}%</span>
        <span className="text-xs text-muted-foreground mt-0.5">Attendance</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MINI CALENDAR HEATMAP
// ═══════════════════════════════════════════════════════════════════════════════

function MiniCalendarHeatmap({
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

  const statusMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of records) {
      const key = r.date?.split("T")[0] ?? r.date;
      if (!map[key]) map[key] = r.status;
    }
    return map;
  }, [records]);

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
  const firstDayOfWeek = days[0]?.dayOfWeek ?? 0;
  const offset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;

  const isFutureDate = (d: Date) => d > today;

  return (
    <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={onPrev}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h3 className="font-semibold text-foreground">{monthNames[month]} {year}</h3>
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={onNext}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1">
        {dayHeaders.map((d) => (
          <div key={d} className="text-center text-[10px] font-medium text-muted-foreground py-1">{d}</div>
        ))}
      </div>

      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: offset }).map((_, i) => (
            <div key={`empty-${i}`} className="h-9" />
          ))}
          {days.map(({ date }) => {
            const dateStr = toISODate(date);
            const status = statusMap[dateStr];
            const subject = subjectMap[dateStr];
            const isFuture = isFutureDate(date);
            const isToday = dateStr === todayStr;

            let bgClass = "bg-muted/20";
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
                  isFuture && "text-muted-foreground/30",
                  status && "text-white",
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

      <div className="flex items-center justify-center gap-4 mt-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><div className="h-3 w-3 rounded bg-emerald-500/60" /> Present</span>
        <span className="flex items-center gap-1.5"><div className="h-3 w-3 rounded bg-red-500/60" /> Absent</span>
        <span className="flex items-center gap-1.5"><div className="h-3 w-3 rounded bg-amber-500/60" /> Late</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function ChildAttendance() {
  const user = useCurrentUser();
  const parentId = user?.id ?? "";

  const [children, setChildren] = useState<ChildUser[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [streak, setStreak] = useState(0);
  const [monthRecords, setMonthRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  // ── Fetch children ──────────────────────────────────────
  useEffect(() => {
    if (!parentId) return;
    api<{ data: ChildUser[] }>(`/api/parent-student/${parentId}`)
      .then((res) => {
        const linkedChildren = res?.data ?? [];
        setChildren(linkedChildren);
        if (linkedChildren.length > 0 && !selectedChildId) {
          setSelectedChildId(linkedChildren[0]?.id ?? null);
        }
      })
      .catch(() => {
        setChildren([]);
      });
  }, [parentId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Fetch child data ────────────────────────────────────
  const fetchChildData = useCallback(async () => {
    if (!selectedChildId) return;
    try {
      setLoading(true);
      setError(null);

      const [summaryRes, streakRes] = await Promise.all([
        api<AttendanceSummary>(`/api/attendance/summary?student_id=${selectedChildId}`).catch(() => null),
        api<StreakResponse>(`/api/attendance/student/${selectedChildId}/streak`).catch(() => null),
      ]);

      setSummary(summaryRes ?? { totalClasses: 0, presentCount: 0, absentCount: 0, lateCount: 0, attendancePercentage: 0 });
      setStreak(streakRes?.currentAbsenceStreak ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => { void fetchChildData(); }, [fetchChildData]);

  // ── Fetch month records ─────────────────────────────────
  const fetchMonthRecords = useCallback(async () => {
    if (!selectedChildId) return;
    try {
      const firstDay = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-01`;
      const lastDay = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${new Date(calYear, calMonth + 1, 0).getDate()}`;
      const res = await api<{ data: AttendanceRecord[] }>(
        `/api/attendance/student/${selectedChildId}?date_from=${firstDay}&date_to=${lastDay}`
      ).catch(() => ({ data: [] }));
      setMonthRecords(res?.data ?? []);
    } catch {
      setMonthRecords([]);
    }
  }, [selectedChildId, calYear, calMonth]);

  useEffect(() => { void fetchMonthRecords(); }, [fetchMonthRecords]);

  const prevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); }
    else setCalMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); }
    else setCalMonth((m) => m + 1);
  };

  const pct = summary?.attendancePercentage ?? 0;
  const ringColor = pct > 75 ? "#10b981" : pct >= 50 ? "#f59e0b" : "#ef4444";
  const animatedPct = useAnimatedCounter(pct);
  const animatedTotal = useAnimatedCounter(summary?.totalClasses ?? 0);
  const animatedPresent = useAnimatedCounter(summary?.presentCount ?? 0);
  const animatedAbsent = useAnimatedCounter(summary?.absentCount ?? 0);
  const animatedLate = useAnimatedCounter(summary?.lateCount ?? 0);

  const selectedChild = children.find((c) => c.id === selectedChildId);

  if (loading && !summary) {
    return (
      <div className="space-y-6 animate-fade-in-up">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* ═══ CHILD SELECTOR ═══ */}
      {children.length > 1 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex items-center gap-3"
        >
          <Users className="h-5 w-5 text-primary" />
          <Select
            value={selectedChildId ?? "none"}
            onValueChange={(v) => v !== "none" && setSelectedChildId(v)}
          >
            <SelectTrigger className="w-[260px] rounded-xl">
              <SelectValue placeholder="Select child" />
            </SelectTrigger>
            <SelectContent>
              {children.map((child) => (
                <SelectItem key={child.id} value={child.id}>{child.fullName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </motion.div>
      )}

      {/* ═══ ERROR ═══ */}
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* ═══ ABSENCE STREAK ALERT (VERY PROMINENT) ═══ */}
      {streak >= 3 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.05 }}
        >
          <Alert className="rounded-xl border-2 border-red-500/60 bg-gradient-to-r from-red-500/15 to-red-600/10 animate-border-pulse shadow-lg shadow-red-500/10">
            <AlertTriangle className="h-6 w-6 text-red-500 animate-pulse" />
            <AlertDescription className="text-red-600 dark:text-red-400 font-semibold text-base">
              ⚠️ Your child has been absent for <strong>{streak}</strong> consecutive classes. Please contact the school immediately.
            </AlertDescription>
          </Alert>
        </motion.div>
      )}

      {/* ═══ HERO RING ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-500 p-6 lg:p-8 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />

        <div className="relative flex flex-col md:flex-row items-center gap-6">
          <AttendanceRing percentage={pct} color={ringColor} />
          <div className="text-center md:text-left">
            <h1 className="text-2xl lg:text-3xl font-bold mb-1">
              {selectedChild?.fullName ?? "Child"}'s Attendance
            </h1>
            <p className="text-orange-100 text-sm mb-3">Overall attendance overview</p>
            <div className="flex flex-wrap gap-4 text-sm text-orange-100">
              <span>Total: <strong className="text-white">{summary?.totalClasses ?? 0}</strong></span>
              <span>Present: <strong className="text-emerald-200">{summary?.presentCount ?? 0}</strong></span>
              <span>Absent: <strong className="text-red-200">{summary?.absentCount ?? 0}</strong></span>
              <span>Late: <strong className="text-amber-200">{summary?.lateCount ?? 0}</strong></span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ═══ STATS CARDS ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="rounded-2xl border border-border/50 bg-gradient-to-br from-blue-500/10 to-blue-600/5 p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Attendance</p>
              <p className="text-3xl font-bold text-foreground mt-1">{animatedPct}%</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-500/15 text-blue-600 flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
          className="rounded-2xl border border-border/50 bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Present</p>
              <p className="text-3xl font-bold text-foreground mt-1">{animatedPresent}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <UserCheck className="h-5 w-5" />
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="rounded-2xl border border-border/50 bg-gradient-to-br from-red-500/10 to-red-600/5 p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Absent</p>
              <p className="text-3xl font-bold text-foreground mt-1">{animatedAbsent}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-red-500/15 text-red-600 flex items-center justify-center">
              <UserX className="h-5 w-5" />
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="rounded-2xl border border-border/50 bg-gradient-to-br from-amber-500/10 to-amber-600/5 p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Late</p>
              <p className="text-3xl font-bold text-foreground mt-1">{animatedLate}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* ═══ CALENDAR HEATMAP ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <MiniCalendarHeatmap
          records={monthRecords}
          year={calYear}
          month={calMonth}
          onPrev={prevMonth}
          onNext={nextMonth}
        />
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

export default ChildAttendance;
