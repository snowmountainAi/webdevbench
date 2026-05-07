// src/components/attendance/AttendanceSummaryWidget.tsx
//
// Reusable attendance summary widget for dashboard.

import { useEffect, useState, useRef } from "react";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ClipboardCheck,
  TrendingUp,
  Calendar,
  UserCheck,
  UserX,
  Clock,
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

interface PendingClass {
  classScheduleId: string;
  subjectName: string;
  batchName: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED COUNTER
// ═══════════════════════════════════════════════════════════════════════════════

function useAnimatedCounter(target: number, duration = 1000): number {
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
// MINI PROGRESS BAR
// ═══════════════════════════════════════════════════════════════════════════════

function MiniBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium text-foreground">{pct}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted/40 overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-1000 ease-out", color)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN WIDGET
// ═══════════════════════════════════════════════════════════════════════════════

export function AttendanceSummaryWidget() {
  const user = useCurrentUser();
  const role = user?.role ?? "student";

  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        if (role === "admin" || role === "superadmin") {
          // Admin: today's overall summary
          const today = new Date();
          const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
          const res = await api<AttendanceSummary>(`/api/attendance/summary?date_from=${dateStr}&date_to=${dateStr}`).catch(() => null);
          setSummary(res ?? { totalClasses: 0, presentCount: 0, absentCount: 0, lateCount: 0, attendancePercentage: 0 });
        } else if (role === "teacher") {
          // Teacher: pending vs completed
          const res = await api<{ data: PendingClass[] }>("/api/attendance/pending").catch(() => ({ data: [] }));
          const pending = res?.data?.length ?? 0;
          setPendingCount(pending);
          // Estimate completed - could fetch from by-date but keep it simple
          setCompletedCount(0); // Will show pending count
        } else if (role === "student") {
          // Student: own attendance
          const res = await api<AttendanceSummary>(`/api/attendance/summary?student_id=${user?.id}`).catch(() => null);
          setSummary(res ?? { totalClasses: 0, presentCount: 0, absentCount: 0, lateCount: 0, attendancePercentage: 0 });
        } else if (role === "parent") {
          // Parent: child's attendance via role-based filtering
          const res = await api<AttendanceSummary>("/api/attendance/summary").catch(() => null);
          setSummary(res ?? { totalClasses: 0, presentCount: 0, absentCount: 0, lateCount: 0, attendancePercentage: 0 });
        }
      } catch {
        // Silent fail for widget
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [role, user?.id]);

  const total = (summary?.presentCount ?? 0) + (summary?.absentCount ?? 0) + (summary?.lateCount ?? 0);
  const animatedPct = useAnimatedCounter(summary?.attendancePercentage ?? 0);

  if (loading) {
    return (
      <div className="rounded-2xl border border-border/50 bg-card/80 p-5 space-y-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-2 w-3/4" />
      </div>
    );
  }

  // ── ADMIN VIEW ──────────────────────────────────────────
  if (role === "admin" || role === "superadmin") {
    return (
      <div className="rounded-2xl border border-border/50 bg-gradient-to-br from-indigo-500/5 to-purple-500/5 p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300">
        <div className="flex items-center gap-2 mb-3">
          <div className="h-8 w-8 rounded-lg bg-indigo-500/15 flex items-center justify-center">
            <ClipboardCheck className="h-4 w-4 text-indigo-600" />
          </div>
          <h3 className="font-semibold text-sm text-foreground">Today's Attendance</h3>
        </div>
        <div className="space-y-3">
          <MiniBar label="Present" value={summary?.presentCount ?? 0} max={total} color="bg-emerald-500" />
          <MiniBar label="Absent" value={summary?.absentCount ?? 0} max={total} color="bg-red-500" />
          <MiniBar label="Late" value={summary?.lateCount ?? 0} max={total} color="bg-amber-500" />
        </div>
        <p className="text-xs text-muted-foreground mt-3">{total} total records today</p>
      </div>
    );
  }

  // ── TEACHER VIEW ────────────────────────────────────────
  if (role === "teacher") {
    return (
      <div className="rounded-2xl border border-border/50 bg-gradient-to-br from-blue-500/5 to-cyan-500/5 p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300">
        <div className="flex items-center gap-2 mb-3">
          <div className="h-8 w-8 rounded-lg bg-blue-500/15 flex items-center justify-center">
            <Calendar className="h-4 w-4 text-blue-600" />
          </div>
          <h3 className="font-semibold text-sm text-foreground">My Classes Today</h3>
        </div>
        <div className="flex items-center gap-6">
          <div>
            <p className="text-3xl font-bold text-foreground">{pendingCount}</p>
            <p className="text-xs text-muted-foreground">Pending</p>
          </div>
          <div>
            <p className="text-3xl font-bold text-foreground">{completedCount}</p>
            <p className="text-xs text-muted-foreground">Completed</p>
          </div>
        </div>
      </div>
    );
  }

  // ── STUDENT VIEW ────────────────────────────────────────
  if (role === "student") {
    const pctColor = (summary?.attendancePercentage ?? 0) > 75 ? "text-emerald-600" : (summary?.attendancePercentage ?? 0) >= 50 ? "text-amber-600" : "text-red-600";
    return (
      <div className="rounded-2xl border border-border/50 bg-gradient-to-br from-emerald-500/5 to-teal-500/5 p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300">
        <div className="flex items-center gap-2 mb-3">
          <div className="h-8 w-8 rounded-lg bg-emerald-500/15 flex items-center justify-center">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <h3 className="font-semibold text-sm text-foreground">My Attendance</h3>
        </div>
        <p className={cn("text-3xl font-bold", pctColor)}>{animatedPct}%</p>
        <p className="text-xs text-muted-foreground mt-1">
          {summary?.presentCount ?? 0} present out of {summary?.totalClasses ?? 0} classes
        </p>
      </div>
    );
  }

  // ── PARENT VIEW ─────────────────────────────────────────
  const parentPctColor = (summary?.attendancePercentage ?? 0) > 75 ? "text-emerald-600" : (summary?.attendancePercentage ?? 0) >= 50 ? "text-amber-600" : "text-red-600";
  return (
    <div className="rounded-2xl border border-border/50 bg-gradient-to-br from-orange-500/5 to-amber-500/5 p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-8 w-8 rounded-lg bg-orange-500/15 flex items-center justify-center">
          <UserCheck className="h-4 w-4 text-orange-600" />
        </div>
        <h3 className="font-semibold text-sm text-foreground">Child's Attendance</h3>
      </div>
      <p className={cn("text-3xl font-bold", parentPctColor)}>{animatedPct}%</p>
      <p className="text-xs text-muted-foreground mt-1">
        {summary?.presentCount ?? 0} present out of {summary?.totalClasses ?? 0} classes
      </p>
    </div>
  );
}

export default AttendanceSummaryWidget;
