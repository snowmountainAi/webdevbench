// src/pages/app/Schedule.tsx
//
// Class schedule page with weekly timetable grid, role-based views, and conflict detection.

import { useEffect, useState, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { api, getStoredJwt } from "@/api";
import { useCurrentUser } from "@/auth";
import type { AppRole } from "@/auth";
import { BACKEND_SERVER_URL } from "@/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Calendar,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  Clock,
  MapPin,
  GraduationCap,
  BookOpen,
} from "lucide-react";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES & CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

interface ScheduleItem {
  id: string;
  batchId: string;
  batchName: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  roomId: string;
  roomName: string;
  branchId?: string;
  branchName?: string;
  subjectId?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

interface BatchRecord {
  id: string;
  name: string;
  teacherId: string | null;
  teacherName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  branchId: string | null;
  examType?: string;
  isActive?: boolean;
}

interface RoomRecord {
  id: string;
  name: string;
  branchId: string | null;
  capacity?: number;
}

interface BranchRecord {
  id: string;
  name: string;
}

interface Conflict {
  conflict_type: string;
  message: string;
  existing_schedule?: Record<string, unknown>;
}

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
const DAY_SHORT: Record<string, string> = { monday: "Mon", tuesday: "Tue", wednesday: "Wed", thursday: "Thu", friday: "Fri", saturday: "Sat" };
const DAY_DISPLAY: Record<string, string> = { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday" };

const HOURS_START = 7;
const HOURS_END = 20;
const TIME_SLOTS: string[] = [];
for (let h = HOURS_START; h <= HOURS_END; h++) {
  TIME_SLOTS.push(`${String(h).padStart(2, "0")}:00`);
  if (h < HOURS_END) TIME_SLOTS.push(`${String(h).padStart(2, "0")}:30`);
}

const SUBJECT_COLORS: Record<string, string> = {
  physics: "bg-blue-500/20 text-blue-700 border-blue-400/40 dark:text-blue-300",
  chemistry: "bg-emerald-500/20 text-emerald-700 border-emerald-400/40 dark:text-emerald-300",
  mathematics: "bg-purple-500/20 text-purple-700 border-purple-400/40 dark:text-purple-300",
  biology: "bg-green-500/20 text-green-700 border-green-400/40 dark:text-green-300",
  default: "bg-slate-500/20 text-slate-700 border-slate-400/40 dark:text-slate-300",
};

function getSubjectColor(name: string): string {
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(SUBJECT_COLORS)) {
    if (lower.includes(key)) return val;
  }
  return SUBJECT_COLORS.default;
}

function timeToRow(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return ((h ?? 0) - HOURS_START) * 2 + ((m ?? 0) >= 30 ? 1 : 0);
}

function formatTime12(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const hr = h ?? 0;
  const mn = m ?? 0;
  const ampm = hr >= 12 ? "PM" : "AM";
  const h12 = hr === 0 ? 12 : hr > 12 ? hr - 12 : hr;
  return `${h12}:${String(mn).padStart(2, "0")} ${ampm}`;
}

function getTodayDayName(): string {
  return ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][new Date().getDay()] ?? "monday";
}

function getTodayShort(): string {
  const today = getTodayDayName();
  return DAY_SHORT[today] ?? "Mon";
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCHEDULE BLOCK COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

interface ScheduleBlockProps {
  schedule: ScheduleItem;
  onClick?: () => void;
  compact?: boolean;
}

function ScheduleBlock({ schedule, onClick, compact }: ScheduleBlockProps) {
  const colorClass = getSubjectColor(schedule.subjectName ?? "");
  const subjectAbbr = (schedule.subjectName ?? "?").substring(0, 3).toUpperCase();

  const block = (
    <button
      onClick={onClick}
      className={cn(
        "w-full text-left rounded-lg border p-1.5 transition-all duration-200 hover:shadow-md hover:scale-[1.02] cursor-pointer overflow-hidden",
        colorClass,
      )}
    >
      <p className="font-bold text-[10px] leading-tight truncate">{compact ? subjectAbbr : schedule.subjectName}</p>
      <p className="text-[9px] opacity-80 truncate">{schedule.batchName}</p>
      {!compact && <p className="text-[9px] opacity-70 truncate">{schedule.roomName}</p>}
    </button>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>{block}</TooltipTrigger>
        <TooltipContent side="right" className="max-w-[220px]">
          <div className="space-y-1">
            <p className="font-semibold text-sm">{schedule.subjectName}</p>
            <p className="text-xs text-muted-foreground">Batch: {schedule.batchName}</p>
            <p className="text-xs text-muted-foreground">Teacher: {schedule.teacherName}</p>
            <p className="text-xs text-muted-foreground">Room: {schedule.roomName}</p>
            <p className="text-xs text-muted-foreground">
              {formatTime12(schedule.startTime)} – {formatTime12(schedule.endTime)}
            </p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MOBILE DAY VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function MobileDayView({
  schedules,
  onClickSchedule,
}: {
  schedules: ScheduleItem[];
  onClickSchedule?: (s: ScheduleItem) => void;
}) {
  const defaultTab = getTodayDayName();

  return (
    <Tabs defaultValue={defaultTab} className="w-full">
      <TabsList className="w-full justify-start overflow-x-auto">
        {DAYS.map((d) => (
          <TabsTrigger key={d} value={d} className="text-xs px-3">
            {DAY_SHORT[d] ?? d}
          </TabsTrigger>
        ))}
      </TabsList>
      {DAYS.map((day) => {
        const daySchedules = schedules
          .filter((s) => s.dayOfWeek === day)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        return (
          <TabsContent key={day} value={day} className="mt-3 space-y-2">
            {daySchedules.length === 0 ? (
              <div className="text-center py-8 text-sm text-muted-foreground">No classes on {DAY_DISPLAY[day] ?? day}</div>
            ) : (
              daySchedules.map((s, i) => (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={cn(
                    "rounded-xl border p-4 cursor-pointer transition-all hover:shadow-md",
                    getSubjectColor(s.subjectName ?? ""),
                  )}
                  onClick={() => onClickSchedule?.(s)}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="h-3.5 w-3.5 opacity-70" />
                    <span className="text-xs font-medium">{formatTime12(s.startTime)} – {formatTime12(s.endTime)}</span>
                  </div>
                  <p className="font-semibold text-sm">{s.subjectName}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-xs opacity-80">
                    <span className="flex items-center gap-1"><BookOpen className="h-3 w-3" />{s.batchName}</span>
                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{s.roomName}</span>
                    <span className="flex items-center gap-1"><GraduationCap className="h-3 w-3" />{s.teacherName}</span>
                  </div>
                </motion.div>
              ))
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function Schedule() {
  const user = useCurrentUser();
  const role = user?.role ?? "student";
  const isAdmin = role === "superadmin" || role === "admin";

  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  // Filters
  const [branchFilter, setBranchFilter] = useState("all");
  const [teacherFilter, setTeacherFilter] = useState("all");
  const [roomFilter, setRoomFilter] = useState("all");

  // Dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [editSchedule, setEditSchedule] = useState<ScheduleItem | null>(null);
  const [deleteSchedule, setDeleteSchedule] = useState<ScheduleItem | null>(null);

  // Form state
  const [formBatch, setFormBatch] = useState("none");
  const [formRoom, setFormRoom] = useState("none");
  const [formDay, setFormDay] = useState("monday");
  const [formStartTime, setFormStartTime] = useState("09:00");
  const [formEndTime, setFormEndTime] = useState("10:00");
  const [formSaving, setFormSaving] = useState(false);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);

  // ── Responsive check ────────────────────────────────────
  useEffect(() => {
    const mql = window.matchMedia("(max-width: 768px)");
    const handler = (e: MediaQueryListEvent | MediaQueryList) => setIsMobile(e.matches);
    handler(mql);
    mql.addEventListener("change", handler as (e: MediaQueryListEvent) => void);
    return () => mql.removeEventListener("change", handler as (e: MediaQueryListEvent) => void);
  }, []);

  // ── Fetch data ──────────────────────────────────────────
  const fetchSchedules = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (branchFilter !== "all") params.set("branch_id", branchFilter);
      if (teacherFilter !== "all") params.set("teacher_id", teacherFilter);
      if (roomFilter !== "all") params.set("room_id", roomFilter);
      const res = await api<{ data: ScheduleItem[] }>(`/api/schedules?${params.toString()}`);
      setSchedules(res?.data ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load schedules");
    } finally {
      setLoading(false);
    }
  }, [branchFilter, teacherFilter, roomFilter]);

  const fetchMeta = useCallback(async () => {
    try {
      const [batchRes, roomRes, branchRes] = await Promise.all([
        api<{ data: BatchRecord[] }>("/api/batches"),
        api<{ data: RoomRecord[] }>("/api/rooms"),
        api<{ data: BranchRecord[] }>("/api/branches"),
      ]);
      setBatches(batchRes?.data ?? []);
      setRooms(roomRes?.data ?? []);
      setBranches(branchRes?.data ?? []);
    } catch { /* silent */ }
  }, []);

  useEffect(() => { void fetchSchedules(); }, [fetchSchedules]);
  useEffect(() => { void fetchMeta(); }, [fetchMeta]);

  // ── Filter schedules by role ────────────────────────────
  const filteredSchedules = useMemo(() => {
    if (role === "teacher") {
      return schedules.filter((s) => s.teacherId === user?.id);
    }
    // Students see all schedules (API filters for them, or we show all)
    return schedules;
  }, [schedules, role, user?.id]);

  // ── Selected batch info ─────────────────────────────────
  const selectedBatch = batches.find((b) => b.id === formBatch);

  // ── Available end times (after start time) ──────────────
  const availableEndTimes = TIME_SLOTS.filter((t) => t > formStartTime);

  // ── Clear conflicts when form changes ───────────────────
  useEffect(() => {
    setConflicts([]);
  }, [formBatch, formRoom, formDay, formStartTime, formEndTime]);

  // ── Build schedule body with derived fields from batch ──
  function buildScheduleBody() {
    const body: Record<string, unknown> = {
      batch_id: formBatch,
      room_id: formRoom,
      day_of_week: formDay,
      start_time: formStartTime,
      end_time: formEndTime,
    };
    // Derive teacher_id, branch_id, subject_id from selected batch
    if (selectedBatch) {
      body.teacher_id = selectedBatch.teacherId ?? undefined;
      body.branch_id = selectedBatch.branchId ?? undefined;
      body.subject_id = selectedBatch.subjectId ?? undefined;
    }
    return body;
  }

  // ── Create schedule (raw fetch for 409 handling) ────────
  const handleCreate = async () => {
    if (formBatch === "none") { toast.error("Select a batch"); return; }
    if (formRoom === "none") { toast.error("Select a room"); return; }
    try {
      setFormSaving(true);
      setConflicts([]);
      const jwt = getStoredJwt();
      const response = await fetch(`${BACKEND_SERVER_URL}/api/schedules`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(jwt ? { "Authorization": `Bearer ${jwt}` } : {}),
        },
        body: JSON.stringify(buildScheduleBody()),
      });
      if (response.status === 409) {
        const errorData = (await response.json()) as { conflicts?: Conflict[]; error?: string };
        setConflicts(errorData?.conflicts ?? [{ conflict_type: "unknown", message: errorData?.error ?? "Schedule conflict detected" }]);
        return;
      }
      if (!response.ok) {
        const errorData = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errorData?.error ?? `Failed to create schedule: ${response.status}`);
      }
      toast.success("Schedule created successfully");
      setCreateOpen(false);
      resetForm();
      void fetchSchedules();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create schedule");
    } finally {
      setFormSaving(false);
    }
  };

  // ── Edit schedule (raw fetch for 409 handling) ──────────
  const handleEdit = async () => {
    if (!editSchedule) return;
    if (formBatch === "none") { toast.error("Select a batch"); return; }
    if (formRoom === "none") { toast.error("Select a room"); return; }
    try {
      setFormSaving(true);
      setConflicts([]);
      const jwt = getStoredJwt();
      const response = await fetch(`${BACKEND_SERVER_URL}/api/schedules/${editSchedule.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(jwt ? { "Authorization": `Bearer ${jwt}` } : {}),
        },
        body: JSON.stringify(buildScheduleBody()),
      });
      if (response.status === 409) {
        const errorData = (await response.json()) as { conflicts?: Conflict[]; error?: string };
        setConflicts(errorData?.conflicts ?? [{ conflict_type: "unknown", message: errorData?.error ?? "Schedule conflict detected" }]);
        return;
      }
      if (!response.ok) {
        const errorData = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errorData?.error ?? `Failed to update schedule: ${response.status}`);
      }
      toast.success("Schedule updated successfully");
      setEditSchedule(null);
      resetForm();
      void fetchSchedules();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update schedule");
    } finally {
      setFormSaving(false);
    }
  };

  // ── Delete schedule ─────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteSchedule) return;
    try {
      setFormSaving(true);
      await api(`/api/schedules/${deleteSchedule.id}`, undefined, { method: "DELETE" });
      toast.success("Schedule deleted");
      setDeleteSchedule(null);
      setEditSchedule(null);
      void fetchSchedules();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete schedule");
    } finally {
      setFormSaving(false);
    }
  };

  const resetForm = () => {
    setFormBatch("none");
    setFormRoom("none");
    setFormDay("monday");
    setFormStartTime("09:00");
    setFormEndTime("10:00");
    setConflicts([]);
  };

  const openEditDialog = (s: ScheduleItem) => {
    if (!isAdmin) return;
    setFormBatch(s.batchId);
    setFormRoom(s.roomId);
    setFormDay(s.dayOfWeek);
    setFormStartTime(s.startTime);
    setFormEndTime(s.endTime);
    setConflicts([]);
    setEditSchedule(s);
  };

  // ── Build grid data ─────────────────────────────────────
  const hourLabels: string[] = [];
  for (let h = HOURS_START; h < HOURS_END; h++) {
    hourLabels.push(`${String(h).padStart(2, "0")}:00`);
  }

  const gridData = useMemo(() => {
    const map: Record<string, ScheduleItem[]> = {};
    for (const s of filteredSchedules) {
      const dayIdx = DAYS.indexOf(s.dayOfWeek as typeof DAYS[number]);
      if (dayIdx < 0) continue;
      const startRow = timeToRow(s.startTime);
      const key = `${dayIdx}-${startRow}`;
      if (!map[key]) map[key] = [];
      map[key].push(s);
    }
    return map;
  }, [filteredSchedules]);

  const todayDayName = getTodayDayName();

  // ── Schedule Form Fields ────────────────────────────────
  const ScheduleFormFields = () => (
    <div className="space-y-4 py-2">
      <div className="space-y-1.5">
        <Label>Batch *</Label>
        <Select value={formBatch} onValueChange={setFormBatch}>
          <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Select batch</SelectItem>
            {batches.map((b) => (
              <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedBatch && (
          <div className="flex gap-2 text-xs text-muted-foreground mt-1">
            {selectedBatch.subjectName && <span>Subject: {selectedBatch.subjectName}</span>}
            {selectedBatch.teacherName && <span>• Teacher: {selectedBatch.teacherName}</span>}
          </div>
        )}
      </div>
      <div className="space-y-1.5">
        <Label>Room *</Label>
        <Select value={formRoom} onValueChange={setFormRoom}>
          <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Select room</SelectItem>
            {rooms.map((r) => (
              <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Day *</Label>
        <Select value={formDay} onValueChange={setFormDay}>
          <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
          <SelectContent>
            {DAYS.map((d) => (
              <SelectItem key={d} value={d}>{DAY_DISPLAY[d] ?? d}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Start Time *</Label>
          <Select value={formStartTime} onValueChange={setFormStartTime}>
            <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TIME_SLOTS.slice(0, -1).map((t) => (
                <SelectItem key={t} value={t}>{formatTime12(t)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>End Time *</Label>
          <Select value={formEndTime} onValueChange={setFormEndTime}>
            <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              {availableEndTimes.map((t) => (
                <SelectItem key={t} value={t}>{formatTime12(t)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Conflict alerts */}
      {conflicts.length > 0 && (
        <div className="space-y-2">
          {conflicts.map((c, i) => (
            <Alert key={i} variant="destructive" className="border-red-500/50 bg-red-500/10">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-sm">
                {c.conflict_type === "room" ? "🏫 Room Conflict: " : c.conflict_type === "teacher" ? "👤 Teacher Conflict: " : "⚠️ "}
                {c.message}
              </AlertDescription>
            </Alert>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <Calendar className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Class Schedule</h1>
          </div>
          <p className="text-muted-foreground text-sm ml-12">
            {isAdmin ? "Manage weekly timetable" : "Your weekly timetable"}
          </p>
        </div>
        {isAdmin && (
          <Button
            onClick={() => { resetForm(); setCreateOpen(true); }}
            className="rounded-xl shadow-md shadow-primary/20"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Schedule
          </Button>
        )}
      </motion.div>

      {/* Filters (admin only) */}
      {isAdmin && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="flex flex-wrap gap-3"
        >
          {branches.length > 0 && (
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger className="w-[150px] rounded-xl"><SelectValue placeholder="All Branches" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Branches</SelectItem>
                {branches.map((b) => (<SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>))}
              </SelectContent>
            </Select>
          )}
          <Select value={roomFilter} onValueChange={setRoomFilter}>
            <SelectTrigger className="w-[150px] rounded-xl"><SelectValue placeholder="All Rooms" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Rooms</SelectItem>
              {rooms.map((r) => (<SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>))}
            </SelectContent>
          </Select>
        </motion.div>
      )}

      {/* Timetable */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        {loading ? (
          <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm p-6">
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          </div>
        ) : isMobile ? (
          /* Mobile: Day tabs */
          <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm p-4">
            <MobileDayView
              schedules={filteredSchedules}
              onClickSchedule={isAdmin ? openEditDialog : undefined}
            />
          </div>
        ) : (
          /* Desktop: Weekly grid */
          <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse">
                <thead>
                  <tr>
                    <th className="w-[72px] p-2 text-xs text-muted-foreground font-medium border-b border-border/30 bg-muted/30 sticky left-0 z-10">
                      Time
                    </th>
                    {DAYS.map((day) => (
                      <th
                        key={day}
                        className={cn(
                          "p-2 text-xs font-semibold border-b border-border/30 text-center",
                          day === todayDayName && "bg-primary/5 text-primary"
                        )}
                      >
                        <span className="hidden lg:inline">{DAY_DISPLAY[day] ?? day}</span>
                        <span className="lg:hidden">{DAY_SHORT[day] ?? day}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {hourLabels.map((hour, hourIdx) => (
                    <tr key={hour}>
                      <td className="p-1.5 text-[10px] text-muted-foreground font-medium border-r border-border/20 bg-muted/20 sticky left-0 z-10 text-center align-top">
                        {formatTime12(hour)}
                      </td>
                      {DAYS.map((day, dayIdx) => {
                        const row = hourIdx * 2;
                        const key1 = `${dayIdx}-${row}`;
                        const key2 = `${dayIdx}-${row + 1}`;
                        const items = [...(gridData[key1] ?? []), ...(gridData[key2] ?? [])];
                        // Deduplicate
                        const seen = new Set<string>();
                        const unique = items.filter((s) => {
                          if (seen.has(s.id)) return false;
                          seen.add(s.id);
                          return true;
                        });
                        return (
                          <td
                            key={`${day}-${hour}`}
                            className={cn(
                              "p-0.5 border-r border-b border-border/10 align-top h-[52px] relative",
                              day === todayDayName && "bg-primary/[0.02]",
                              day === todayDayName && hourIdx === 0 && "border-l-2 border-l-primary/30"
                            )}
                          >
                            <div className="space-y-0.5">
                              {unique.map((s) => (
                                <ScheduleBlock
                                  key={s.id}
                                  schedule={s}
                                  onClick={isAdmin ? () => openEditDialog(s) : undefined}
                                  compact
                                />
                              ))}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </motion.div>

      {/* ═══ Create Schedule Dialog ═══ */}
      <Dialog open={createOpen} onOpenChange={(o) => { if (!o) resetForm(); setCreateOpen(o); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Schedule</DialogTitle>
            <DialogDescription>Create a new class schedule slot.</DialogDescription>
          </DialogHeader>
          <ScheduleFormFields />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleCreate()} disabled={formSaving}>
              {formSaving ? "Creating..." : "Create Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Edit Schedule Dialog ═══ */}
      <Dialog open={!!editSchedule} onOpenChange={(o) => { if (!o) { setEditSchedule(null); resetForm(); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Schedule</DialogTitle>
            <DialogDescription>Update this schedule slot or delete it.</DialogDescription>
          </DialogHeader>
          <ScheduleFormFields />
          <DialogFooter className="flex justify-between sm:justify-between">
            <Button
              variant="destructive"
              size="sm"
              onClick={() => { setDeleteSchedule(editSchedule); }}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setEditSchedule(null); resetForm(); }}>Cancel</Button>
              <Button onClick={() => void handleEdit()} disabled={formSaving}>
                {formSaving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Confirmation ═══ */}
      <Dialog open={!!deleteSchedule} onOpenChange={(o) => { if (!o) setDeleteSchedule(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Schedule</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this schedule slot? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteSchedule(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={formSaving}>
              {formSaving ? "Deleting..." : "Delete Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default Schedule;
