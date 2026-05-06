// src/components/schedule/TodaySchedule.tsx
//
// Compact "Today's Schedule" widget for dashboard with vertical timeline.

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/api";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, CalendarOff, Clock, MapPin, BookOpen, GraduationCap } from "lucide-react";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface ScheduleItem {
  id: string;
  batchName: string;
  subjectName: string;
  teacherName: string;
  roomName: string;
  startTime: string;
  endTime: string;
  isActive?: boolean;
  dayOfWeek?: number;
  batchId?: string;
  roomId?: string;
  teacherId?: string;
}

const SUBJECT_DOT_COLORS: Record<string, string> = {
  physics: "bg-blue-500",
  chemistry: "bg-emerald-500",
  mathematics: "bg-purple-500",
  biology: "bg-green-500",
  default: "bg-slate-400",
};

function getSubjectDot(name: string): string {
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(SUBJECT_DOT_COLORS)) {
    if (lower.includes(key)) return val;
  }
  return SUBJECT_DOT_COLORS.default;
}

function formatTime12(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const hr = h ?? 0;
  const mn = m ?? 0;
  const ampm = hr >= 12 ? "PM" : "AM";
  const h12 = hr === 0 ? 12 : hr > 12 ? hr - 12 : hr;
  return `${h12}:${String(mn).padStart(2, "0")} ${ampm}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function TodaySchedule() {
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchToday = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api<{ data: ScheduleItem[] }>("/api/schedules/today");
      const items = res?.data ?? [];
      // Sort by startTime
      items.sort((a, b) => a.startTime.localeCompare(b.startTime));
      setSchedules(items);
    } catch {
      // Silently fail - widget is not critical
      setSchedules([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchToday();
  }, [fetchToday]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.3 }}
      className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-3">
        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <Calendar className="h-4 w-4 text-primary" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">Today's Schedule</h2>
      </div>

      <div className="px-5 pb-5">
        {loading ? (
          <div className="space-y-4 pt-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="h-10 w-16 shrink-0" />
                <Skeleton className="h-16 flex-1 rounded-xl" />
              </div>
            ))}
          </div>
        ) : schedules.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="h-14 w-14 rounded-2xl bg-muted/50 flex items-center justify-center mb-3">
              <CalendarOff className="h-7 w-7 text-muted-foreground/50" />
            </div>
            <p className="text-sm font-medium text-muted-foreground">No classes scheduled for today</p>
            <p className="text-xs text-muted-foreground/70 mt-1">Enjoy your free time!</p>
          </div>
        ) : (
          <div className="relative pt-2">
            {/* Vertical timeline line */}
            <div className="absolute left-[46px] top-4 bottom-4 w-px bg-border/50" />

            <div className="space-y-3">
              {schedules.map((s, i) => (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: i * 0.08 }}
                  className="flex gap-4 relative"
                >
                  {/* Time label */}
                  <div className="w-[60px] shrink-0 text-right pt-1.5">
                    <p className="text-xs font-semibold text-foreground leading-tight">{formatTime12(s.startTime)}</p>
                  </div>

                  {/* Timeline dot */}
                  <div className="relative z-10 mt-2">
                    <div className={cn("h-2.5 w-2.5 rounded-full ring-2 ring-background shadow-sm", getSubjectDot(s.subjectName ?? ""))} />
                  </div>

                  {/* Schedule card */}
                  <div className="flex-1 rounded-xl border border-border/40 bg-background/60 p-3 transition-all duration-200 hover:shadow-md hover:border-primary/20">
                    <p className="font-semibold text-sm text-foreground">{s.subjectName}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        {s.batchName}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {s.roomName}
                      </span>
                      <span className="flex items-center gap-1">
                        <GraduationCap className="h-3 w-3" />
                        {s.teacherName}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTime12(s.startTime)} – {formatTime12(s.endTime)}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default TodaySchedule;
