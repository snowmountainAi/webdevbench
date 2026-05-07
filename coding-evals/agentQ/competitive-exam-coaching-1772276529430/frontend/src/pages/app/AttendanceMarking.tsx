// src/pages/app/AttendanceMarking.tsx
//
// Teacher attendance marking page with inline expansion and real-time counters.

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ClipboardCheck,
  Check,
  X,
  Clock,
  Lock,
  Users,
  BookOpen,
  MapPin,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface PendingClass {
  classScheduleId: string;
  batchName: string;
  subjectName: string;
  teacherName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  roomName?: string;
}

interface StudentRecord {
  studentId: string;
  studentName: string;
  status: "present" | "absent" | "late";
}

interface ByDateClass {
  classScheduleId: string;
  subjectName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  records: { studentId: string; studentName: string; status: string }[];
}

type AttendanceStatus = "present" | "absent" | "late";

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatTime12(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const hr = h ?? 0;
  const mn = m ?? 0;
  const ampm = hr >= 12 ? "PM" : "AM";
  const h12 = hr === 0 ? 12 : hr > 12 ? hr - 12 : hr;
  return `${h12}:${String(mn).padStart(2, "0")} ${ampm}`;
}

function getTodayFormatted(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function getTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATUS TOGGLE BUTTON
// ═══════════════════════════════════════════════════════════════════════════════

function StatusToggle({
  status,
  currentStatus,
  onClick,
}: {
  status: AttendanceStatus;
  currentStatus: AttendanceStatus;
  onClick: () => void;
}) {
  const isActive = status === currentStatus;
  const config: Record<AttendanceStatus, { label: string; icon: React.ReactNode; activeClass: string; inactiveClass: string }> = {
    present: {
      label: "Present",
      icon: <Check className="h-4 w-4" />,
      activeClass: "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 border-emerald-500",
      inactiveClass: "border-emerald-300/50 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10",
    },
    absent: {
      label: "Absent",
      icon: <X className="h-4 w-4" />,
      activeClass: "bg-red-500 text-white shadow-lg shadow-red-500/30 border-red-500",
      inactiveClass: "border-red-300/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10",
    },
    late: {
      label: "Late",
      icon: <Clock className="h-4 w-4" />,
      activeClass: "bg-amber-500 text-white shadow-lg shadow-amber-500/30 border-amber-500",
      inactiveClass: "border-amber-300/50 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10",
    },
  };

  const c = config[status];

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all duration-200 min-h-[44px] min-w-[44px] active:scale-95",
        isActive ? c.activeClass : c.inactiveClass,
      )}
    >
      {c.icon}
      <span className="hidden sm:inline">{c.label}</span>
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function AttendanceMarking() {
  const user = useCurrentUser();

  const [pendingClasses, setPendingClasses] = useState<PendingClass[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Currently expanded class
  const [expandedClassId, setExpandedClassId] = useState<string | null>(null);
  const [studentRecords, setStudentRecords] = useState<StudentRecord[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Submission
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmClassName, setConfirmClassName] = useState("");

  // ── Fetch pending classes ───────────────────────────────
  const fetchPending = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [pendingRes, byDateRes] = await Promise.all([
        api<{ data: PendingClass[] }>("/api/attendance/pending").catch(() => ({ data: [] as PendingClass[] })),
        api<{ date: string; classes: ByDateClass[] }>(`/api/attendance/by-date?date=${getTodayISO()}`).catch(() => ({ date: getTodayISO(), classes: [] as ByDateClass[] })),
      ]);

      const pending = pendingRes?.data ?? [];
      setPendingClasses(pending);

      // Figure out which classes are already completed
      const allByDate = byDateRes?.classes ?? [];
      const completedSet = new Set<string>();
      for (const cls of allByDate) {
        if (cls.records && cls.records.length > 0) {
          completedSet.add(cls.classScheduleId);
        }
      }
      // Pending classes from API are those NOT yet marked, so completed = those in by-date but NOT in pending
      const pendingIds = new Set(pending.map((p) => p.classScheduleId));
      for (const cls of allByDate) {
        if (!pendingIds.has(cls.classScheduleId) && cls.records?.length > 0) {
          completedSet.add(cls.classScheduleId);
        }
      }
      setCompletedIds(completedSet);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load classes");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPending();
  }, [fetchPending]);

  // ── Expand a class card to show marking UI ─────────────
  const handleExpandClass = useCallback(
    async (cls: PendingClass) => {
      if (completedIds.has(cls.classScheduleId)) return;
      if (expandedClassId === cls.classScheduleId) {
        setExpandedClassId(null);
        setStudentRecords([]);
        return;
      }

      setExpandedClassId(cls.classScheduleId);
      setLoadingStudents(true);

      try {
        // Fetch students enrolled in the batch via the batch API or schedules
        // We'll use the attendance by-date endpoint to get student list if available
        const res = await api<{ date: string; classes: ByDateClass[] }>(
          `/api/attendance/by-date?date=${getTodayISO()}`
        ).catch(() => null);

        const classData = res?.classes?.find((c) => c.classScheduleId === cls.classScheduleId);

        if (classData && classData.records?.length > 0) {
          // Class already has records (shouldn't happen for pending, but handle)
          setStudentRecords(
            classData.records.map((r) => ({
              studentId: r.studentId,
              studentName: r.studentName ?? "Unknown Student",
              status: (r.status as AttendanceStatus) ?? "present",
            })),
          );
        } else {
          // Fetch students enrolled in this class's batch
          try {
            const studentsRes = await api<{ data: { id: string; fullName: string; email?: string }[] }>(
              `/api/attendance/class/${cls.classScheduleId}/students`
            );
            const students = studentsRes?.data ?? [];
            if (students.length > 0) {
              setStudentRecords(
                students.map((s) => ({
                  studentId: s.id,
                  studentName: s.fullName ?? "Unknown",
                  status: "present" as AttendanceStatus,
                })),
              );
            } else {
              setStudentRecords([]);
            }
          } catch {
            setStudentRecords([]);
          }
        }
      } catch {
        toast.error("Failed to load student list");
        setStudentRecords([]);
      } finally {
        setLoadingStudents(false);
      }
    },
    [expandedClassId, completedIds],
  );

  // ── Update a student's status ───────────────────────────
  const updateStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setStudentRecords((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, status } : r)),
    );
  };

  // ── Mark all present / absent ───────────────────────────
  const markAll = (status: AttendanceStatus) => {
    setStudentRecords((prev) => prev.map((r) => ({ ...r, status })));
  };

  // ── Live counters ───────────────────────────────────────
  const presentCount = studentRecords.filter((r) => r.status === "present").length;
  const absentCount = studentRecords.filter((r) => r.status === "absent").length;
  const lateCount = studentRecords.filter((r) => r.status === "late").length;

  // ── Submit attendance ───────────────────────────────────
  const handleSubmit = async () => {
    if (!expandedClassId) return;
    try {
      setSubmitting(true);
      await api("/api/attendance/mark", undefined, {
        method: "POST",
        body: JSON.stringify({
          class_schedule_id: expandedClassId,
          date: getTodayISO(),
          records: studentRecords.map((r) => ({
            student_id: r.studentId,
            status: r.status,
          })),
        }),
      });
      toast.success("Attendance submitted successfully!");
      setCompletedIds((prev) => new Set([...prev, expandedClassId]));
      setExpandedClassId(null);
      setStudentRecords([]);
      setConfirmOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit attendance");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Get the expanded class info ─────────────────────────
  const expandedClass = pendingClasses.find((c) => c.classScheduleId === expandedClassId);

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* ═══ ANIMATED HEADER ═══ */}
      <div className="relative overflow-hidden rounded-2xl p-6 lg:p-8 shadow-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500">
        {/* Shimmer overlay */}
        <div
          className="absolute inset-0 animate-shimmer-gradient opacity-30"
          style={{
            background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.15) 50%, transparent 100%)",
            backgroundSize: "200% 100%",
          }}
        />
        {/* Decorative circles */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />

        <div className="relative flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg">
            <ClipboardCheck className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-white tracking-tight">
              Mark Attendance
            </h1>
            <p className="text-indigo-100 text-sm lg:text-base mt-0.5">
              {getTodayFormatted()} • {user?.fullName ?? "Teacher"}
            </p>
          </div>
        </div>
      </div>

      {/* ═══ ERROR STATE ═══ */}
      {error && (
        <Alert variant="destructive" className="rounded-xl animate-fade-in-down">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* ═══ LOADING SKELETON ═══ */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border/50 bg-card p-5 space-y-3">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-8 w-24" />
            </div>
          ))}
        </div>
      )}

      {/* ═══ MY CLASSES TODAY ═══ */}
      {!loading && (
        <>
          <div className="flex items-center gap-2 mb-2">
            <h2 className="text-lg font-semibold text-foreground">My Classes Today</h2>
            <Badge variant="secondary" className="rounded-full">
              {pendingClasses.length} class{pendingClasses.length !== 1 ? "es" : ""}
            </Badge>
          </div>

          {pendingClasses.length === 0 && (
            <div className="text-center py-16 rounded-2xl border border-border/50 bg-card/80">
              <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto mb-3" />
              <p className="text-lg font-medium text-foreground">All caught up!</p>
              <p className="text-sm text-muted-foreground mt-1">No pending classes for today.</p>
            </div>
          )}

          <div className="space-y-4">
            {pendingClasses.map((cls, idx) => {
              const isCompleted = completedIds.has(cls.classScheduleId);
              const isExpanded = expandedClassId === cls.classScheduleId;

              return (
                <motion.div
                  key={cls.classScheduleId}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx * 0.08 }}
                  className="space-y-0"
                >
                  {/* Class Card */}
                  <button
                    onClick={() => void handleExpandClass(cls)}
                    disabled={isCompleted}
                    className={cn(
                      "w-full text-left rounded-2xl border p-5 transition-all duration-300 group relative overflow-hidden",
                      isCompleted
                        ? "opacity-60 bg-muted/40 border-border/30 cursor-not-allowed"
                        : isExpanded
                          ? "border-primary/40 bg-primary/5 shadow-lg shadow-primary/10"
                          : "border-border/50 bg-card hover:shadow-lg hover:-translate-y-0.5 hover:border-primary/30",
                    )}
                  >
                    {/* Lock icon overlay for completed */}
                    {isCompleted && (
                      <div className="absolute top-4 right-4">
                        <Lock className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <BookOpen className="h-4 w-4 text-primary" />
                          <span className="font-semibold text-foreground">{cls.subjectName ?? "Unknown Subject"}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {cls.batchName ?? "Unknown Batch"}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {formatTime12(cls.startTime)} – {formatTime12(cls.endTime)}
                          </span>
                          {cls.roomName && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {cls.roomName}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        {isCompleted ? (
                          <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30 rounded-full px-3">
                            <Check className="h-3 w-3 mr-1" />
                            Completed
                          </Badge>
                        ) : (
                          <Badge className="bg-red-500/15 text-red-600 border-red-500/30 rounded-full px-3 animate-pulse-glow">
                            Pending
                          </Badge>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* ═══ INLINE MARKING INTERFACE ═══ */}
                  <AnimatePresence>
                    {isExpanded && !isCompleted && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.35, ease: "easeInOut" }}
                        className="overflow-hidden"
                      >
                        <div className="rounded-b-2xl border border-t-0 border-primary/20 bg-card/90 backdrop-blur-sm p-5 space-y-4">
                          {loadingStudents ? (
                            <div className="space-y-3">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="flex items-center gap-3">
                                  <Skeleton className="h-10 w-10 rounded-full" />
                                  <Skeleton className="h-4 w-40" />
                                  <div className="ml-auto flex gap-2">
                                    <Skeleton className="h-10 w-20" />
                                    <Skeleton className="h-10 w-20" />
                                    <Skeleton className="h-10 w-20" />
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : studentRecords.length === 0 ? (
                            <div className="text-center py-8">
                              <Users className="h-10 w-10 text-muted-foreground/50 mx-auto mb-2" />
                              <p className="text-muted-foreground">No students found for this class.</p>
                            </div>
                          ) : (
                            <>
                              {/* Quick action buttons */}
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="rounded-xl border-emerald-400/50 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                                  onClick={() => markAll("present")}
                                >
                                  <Check className="h-3.5 w-3.5 mr-1.5" />
                                  Mark All Present
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="rounded-xl border-red-400/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
                                  onClick={() => markAll("absent")}
                                >
                                  <X className="h-3.5 w-3.5 mr-1.5" />
                                  Mark All Absent
                                </Button>
                              </div>

                              {/* Student list */}
                              <div className="space-y-2 max-h-[400px] overflow-y-auto scrollbar-thin pr-1">
                                {studentRecords.map((record, i) => (
                                  <motion.div
                                    key={record.studentId}
                                    initial={{ opacity: 0, x: -12 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: i * 0.03 }}
                                    className="flex items-center gap-3 p-2.5 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors"
                                  >
                                    {/* Avatar */}
                                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                                      {getInitials(record.studentName)}
                                    </div>
                                    {/* Name */}
                                    <span className="text-sm font-medium text-foreground flex-1 truncate">
                                      {record.studentName}
                                    </span>
                                    {/* Toggle buttons */}
                                    <div className="flex gap-1.5 shrink-0">
                                      <StatusToggle
                                        status="present"
                                        currentStatus={record.status}
                                        onClick={() => updateStudentStatus(record.studentId, "present")}
                                      />
                                      <StatusToggle
                                        status="absent"
                                        currentStatus={record.status}
                                        onClick={() => updateStudentStatus(record.studentId, "absent")}
                                      />
                                      <StatusToggle
                                        status="late"
                                        currentStatus={record.status}
                                        onClick={() => updateStudentStatus(record.studentId, "late")}
                                      />
                                    </div>
                                  </motion.div>
                                ))}
                              </div>

                              {/* Live counter + Submit */}
                              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-border/50">
                                <div className="flex gap-4 text-sm font-medium">
                                  <span className="text-emerald-600">Present: {presentCount}</span>
                                  <span className="text-red-600">Absent: {absentCount}</span>
                                  <span className="text-amber-600">Late: {lateCount}</span>
                                </div>
                                <Button
                                  className="rounded-xl shadow-md shadow-primary/20 min-w-[180px]"
                                  onClick={() => {
                                    setConfirmClassName(expandedClass?.subjectName ?? "this class");
                                    setConfirmOpen(true);
                                  }}
                                  disabled={studentRecords.length === 0}
                                >
                                  <ClipboardCheck className="h-4 w-4 mr-1.5" />
                                  Submit Attendance
                                </Button>
                              </div>
                            </>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        </>
      )}

      {/* ═══ CONFIRMATION DIALOG ═══ */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Attendance</DialogTitle>
            <DialogDescription>
              Submit attendance for <strong>{confirmClassName}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <div className="flex gap-4 text-sm font-medium">
              <span className="text-emerald-600">✓ Present: {presentCount}</span>
              <span className="text-red-600">✗ Absent: {absentCount}</span>
              <span className="text-amber-600">⏰ Late: {lateCount}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={() => void handleSubmit()} disabled={submitting}>
              {submitting ? "Submitting..." : "Confirm Submit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

export default AttendanceMarking;
