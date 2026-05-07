// src/pages/app/AttendanceAdmin.tsx
//
// Admin attendance management page with summary cards, filters, table, and edit dialog.

import { useEffect, useState, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  ClipboardCheck,
  CalendarIcon,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Users,
  UserCheck,
  UserX,
  Clock,
  AlertCircle,
  BarChart3,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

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
  classScheduleId: string;
  studentId: string;
  teacherId: string;
  date: string;
  status: string;
  markedAt: string;
  isLocked: boolean;
  studentName?: string;
  subjectName?: string;
  dayOfWeek?: string;
  startTime?: string;
  endTime?: string;
  teacherName?: string;
}

interface BranchRecord {
  id: string;
  name: string;
}

interface BatchRecord {
  id: string;
  name: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatDateDD(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function formatTime12(time: string | undefined): string {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);
  const hr = h ?? 0;
  const mn = m ?? 0;
  const ampm = hr >= 12 ? "PM" : "AM";
  const h12 = hr === 0 ? 12 : hr > 12 ? hr - 12 : hr;
  return `${h12}:${String(mn).padStart(2, "0")} ${ampm}`;
}

function getInitials(name: string | undefined | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED COUNTER HOOK
// ═══════════════════════════════════════════════════════════════════════════════

function useAnimatedCounter(target: number, duration = 1000): number {
  const [value, setValue] = useState(0);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    if (target === 0) { setValue(0); return; }
    const startTime = Date.now();
    const startVal = 0;

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(startVal + (target - startVal) * eased));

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
// SUMMARY CARD
// ═══════════════════════════════════════════════════════════════════════════════

function SummaryCard({
  label,
  value,
  suffix,
  icon: Icon,
  gradient,
  iconBg,
  glowClass,
  delay,
}: {
  label: string;
  value: number;
  suffix?: string;
  icon: React.ElementType;
  gradient: string;
  iconBg: string;
  glowClass?: string;
  delay: number;
}) {
  const animatedVal = useAnimatedCounter(value);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br p-5 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5",
        gradient,
        glowClass,
      )}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="text-3xl font-bold text-foreground mt-1">
            {animatedVal}{suffix ?? ""}
          </p>
        </div>
        <div className={cn("h-11 w-11 rounded-xl flex items-center justify-center", iconBg)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function AttendanceAdmin() {
  const user = useCurrentUser();

  // Summary
  const [summary, setSummary] = useState<AttendanceSummary>({ totalClasses: 0, presentCount: 0, absentCount: 0, lateCount: 0, attendancePercentage: 0 });
  const [summaryLoading, setSummaryLoading] = useState(true);

  // Filters
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [branchId, setBranchId] = useState("all");
  const [branches, setBranches] = useState<BranchRecord[]>([]);

  // Table
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [page, setPage] = useState(1);
  const [tableLoading, setTableLoading] = useState(true);
  const [tableError, setTableError] = useState<string | null>(null);
  const limit = 20;

  // Edit dialog
  const [editRecord, setEditRecord] = useState<AttendanceRecord | null>(null);
  const [editStatus, setEditStatus] = useState("present");
  const [editNotes, setEditNotes] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  // ── Fetch branches ──────────────────────────────────────
  useEffect(() => {
    api<{ data: BranchRecord[] }>("/api/branches")
      .then((res) => setBranches(res?.data ?? []))
      .catch(() => {});
  }, []);

  // ── Fetch summary ───────────────────────────────────────
  const fetchSummary = useCallback(async () => {
    try {
      setSummaryLoading(true);
      const params = new URLSearchParams();
      const dateStr = toISODate(selectedDate);
      params.set("date_from", dateStr);
      params.set("date_to", dateStr);
      if (branchId !== "all") params.set("branch_id", branchId);

      const res = await api<AttendanceSummary>(`/api/attendance/summary?${params.toString()}`);
      setSummary(res ?? { totalClasses: 0, presentCount: 0, absentCount: 0, lateCount: 0, attendancePercentage: 0 });
    } catch {
      // Silent fail for summary
    } finally {
      setSummaryLoading(false);
    }
  }, [selectedDate, branchId]);

  useEffect(() => { void fetchSummary(); }, [fetchSummary]);

  // ── Fetch attendance records ────────────────────────────
  const fetchRecords = useCallback(async () => {
    try {
      setTableLoading(true);
      setTableError(null);
      const params = new URLSearchParams();
      const dateStr = toISODate(selectedDate);
      params.set("date_from", dateStr);
      params.set("date_to", dateStr);
      if (branchId !== "all") params.set("branch_id", branchId);
      params.set("page", String(page));
      params.set("limit", String(limit));

      const res = await api<{ data: AttendanceRecord[]; total: number }>(`/api/attendance?${params.toString()}`);
      setRecords(res?.data ?? []);
      setTotalRecords(res?.total ?? 0);
    } catch (err) {
      setTableError(err instanceof Error ? err.message : "Failed to load records");
      setRecords([]);
    } finally {
      setTableLoading(false);
    }
  }, [selectedDate, branchId, page]);

  useEffect(() => { void fetchRecords(); }, [fetchRecords]);

  // Reset page when filters change
  useEffect(() => { setPage(1); }, [selectedDate, branchId]);

  // ── Edit attendance ─────────────────────────────────────
  const openEditDialog = (record: AttendanceRecord) => {
    setEditRecord(record);
    setEditStatus(record.status);
    setEditNotes("");
  };

  const handleEditSave = async () => {
    if (!editRecord) return;
    try {
      setEditSaving(true);
      await api(`/api/attendance/${editRecord.id}`, undefined, {
        method: "PUT",
        body: JSON.stringify({ status: editStatus }),
      });
      toast.success("Attendance record updated");
      setEditRecord(null);
      void fetchRecords();
      void fetchSummary();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update record");
    } finally {
      setEditSaving(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalRecords / limit));

  // ── Compute percentages ─────────────────────────────────
  const total = summary.presentCount + summary.absentCount + summary.lateCount;
  const presentPct = total > 0 ? Math.round((summary.presentCount / total) * 100) : 0;
  const absentPct = total > 0 ? Math.round((summary.absentCount / total) * 100) : 0;
  const latePct = total > 0 ? Math.round((summary.lateCount / total) * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* ═══ HEADER ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Attendance Management</h1>
          </div>
          <p className="text-muted-foreground text-sm ml-12">View and manage attendance records</p>
        </div>
      </motion.div>

      {/* ═══ SUMMARY CARDS ═══ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))
        ) : (
          <>
            <SummaryCard
              label="Present %"
              value={presentPct}
              suffix="%"
              icon={UserCheck}
              gradient="from-emerald-500/10 to-emerald-600/5"
              iconBg="bg-emerald-500/15 text-emerald-600"
              delay={0}
            />
            <SummaryCard
              label="Absent %"
              value={absentPct}
              suffix="%"
              icon={UserX}
              gradient="from-red-500/10 to-red-600/5"
              iconBg="bg-red-500/15 text-red-600"
              delay={0.08}
            />
            <SummaryCard
              label="Late %"
              value={latePct}
              suffix="%"
              icon={Clock}
              gradient="from-amber-500/10 to-amber-600/5"
              iconBg="bg-amber-500/15 text-amber-600"
              delay={0.16}
            />
            <SummaryCard
              label="Total Records"
              value={total}
              icon={Users}
              gradient="from-blue-500/10 to-blue-600/5"
              iconBg="bg-blue-500/15 text-blue-600"
              delay={0.24}
            />
          </>
        )}
      </div>

      {/* ═══ FILTERS BAR ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="flex flex-wrap gap-3 items-center"
      >
        {/* Date picker */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="rounded-xl min-w-[180px] justify-start text-left font-normal"
            >
              <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
              {format(selectedDate, "dd/MM/yyyy")}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(d) => d && setSelectedDate(d)}
              initialFocus
            />
          </PopoverContent>
        </Popover>

        {/* Branch filter */}
        {branches.length > 0 && (
          <Select value={branchId} onValueChange={setBranchId}>
            <SelectTrigger className="w-[180px] rounded-xl">
              <SelectValue placeholder="All Branches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Branches</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </motion.div>

      {/* ═══ ATTENDANCE TABLE ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.15 }}
        className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm overflow-hidden"
      >
        {tableError && (
          <Alert variant="destructive" className="m-4 rounded-xl">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{tableError}</AlertDescription>
          </Alert>
        )}

        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30 hover:bg-muted/30">
              <TableHead className="font-semibold">Student</TableHead>
              <TableHead className="font-semibold">Subject</TableHead>
              <TableHead className="font-semibold">Date</TableHead>
              <TableHead className="font-semibold">Status</TableHead>
              <TableHead className="font-semibold">Time</TableHead>
              <TableHead className="font-semibold text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><div className="flex items-center gap-2"><Skeleton className="h-8 w-8 rounded-full" /><Skeleton className="h-4 w-28" /></div></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-16 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12">
                  <ClipboardCheck className="h-10 w-10 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-muted-foreground">No attendance records found</p>
                </TableCell>
              </TableRow>
            ) : (
              records.map((record) => (
                <TableRow key={record.id} className="hover:bg-muted/20 transition-colors">
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                        {getInitials(record.studentName)}
                      </div>
                      <span className="font-medium text-sm">{record.studentName ?? "Unknown"}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{record.subjectName ?? "—"}</TableCell>
                  <TableCell className="text-sm">{formatDateDD(record.date)}</TableCell>
                  <TableCell>
                    <Badge
                      className={cn(
                        "rounded-full text-xs capitalize",
                        record.status === "present" && "bg-emerald-500/15 text-emerald-600 border-emerald-400/30",
                        record.status === "absent" && "bg-red-500/15 text-red-600 border-red-400/30",
                        record.status === "late" && "bg-amber-500/15 text-amber-600 border-amber-400/30",
                      )}
                      style={
                        record.status === "present"
                          ? { boxShadow: "0 0 8px 0 rgba(16,185,129,0.2)" }
                          : record.status === "absent"
                            ? { boxShadow: "0 0 8px 0 rgba(239,68,68,0.2)" }
                            : { boxShadow: "0 0 8px 0 rgba(245,158,11,0.2)" }
                      }
                    >
                      {record.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {record.startTime ? formatTime12(record.startTime) : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg hover:bg-primary/10"
                      onClick={() => openEditDialog(record)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        {!tableLoading && totalRecords > limit && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border/30">
            <p className="text-sm text-muted-foreground">
              Page {page} of {totalPages} ({totalRecords} records)
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </motion.div>

      {/* ═══ EDIT DIALOG ═══ */}
      <Dialog open={!!editRecord} onOpenChange={(o) => { if (!o) setEditRecord(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Attendance</DialogTitle>
            <DialogDescription>
              Update attendance record for {editRecord?.studentName ?? "student"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/30">
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold">
                {getInitials(editRecord?.studentName)}
              </div>
              <div>
                <p className="font-medium text-sm">{editRecord?.studentName ?? "Unknown"}</p>
                <p className="text-xs text-muted-foreground">{editRecord?.subjectName ?? ""} • {formatDateDD(editRecord?.date ?? "")}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={editStatus} onValueChange={setEditStatus}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="present">Present</SelectItem>
                  <SelectItem value="absent">Absent</SelectItem>
                  <SelectItem value="late">Late</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Notes (optional)</Label>
              <Textarea
                placeholder="Add a note..."
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="rounded-xl"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRecord(null)} disabled={editSaving}>
              Cancel
            </Button>
            <Button onClick={() => void handleEditSave()} disabled={editSaving}>
              {editSaving ? "Saving..." : "Save Changes"}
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

export default AttendanceAdmin;
