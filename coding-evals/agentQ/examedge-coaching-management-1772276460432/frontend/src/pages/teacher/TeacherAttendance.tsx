import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "@/i18n";
import { api } from "@/api";
import { toast } from "sonner";
import {
  Users as UsersIcon,
  Calendar as CalendarIcon,
  Check,
  X,
  Save,
  Loader2,
  ClipboardCheck,
  Sparkles,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Batch {
  id: number;
  name: string;
  description?: string | null;
  isActive?: boolean;
}

interface StudentRecord {
  student_id: number;
  student_name: string;
  status: "present" | "absent" | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "teacher-attendance-animations";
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
    @keyframes scaleIn {
      from { opacity: 0; transform: scale(0.9); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes slideInStatus {
      from { opacity: 0; transform: scale(0.7) rotate(-10deg); }
      to { opacity: 1; transform: scale(1) rotate(0deg); }
    }
    @keyframes shimmerGlow {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    @keyframes ripple {
      0% { transform: scale(0); opacity: 0.6; }
      100% { transform: scale(2.5); opacity: 0; }
    }
    .anim-fadeInUp { animation: fadeInUp 0.5s ease forwards; opacity: 0; }
    .anim-scaleIn { animation: scaleIn 0.4s ease forwards; opacity: 0; }
    .anim-slideInStatus { animation: slideInStatus 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
  `;
  document.head.appendChild(style);
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatDateDDMMYYYY(date: Date): string {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

function toYYYYMMDD(date: Date): string {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STUDENT CARD
// ═══════════════════════════════════════════════════════════════════════════════

function StudentCard({
  record,
  index,
  onToggle,
}: {
  record: StudentRecord;
  index: number;
  onToggle: (studentId: number) => void;
}) {
  const { t } = useTranslation();
  const isPresent = record.status === "present";
  const isAbsent = record.status === "absent";
  const isMarked = record.status !== null;

  const borderColor = isPresent
    ? "border-l-emerald-500"
    : isAbsent
      ? "border-l-red-500"
      : "border-l-border";

  const bgTint = isPresent
    ? "bg-emerald-500/5 hover:bg-emerald-500/10"
    : isAbsent
      ? "bg-red-500/5 hover:bg-red-500/10"
      : "bg-card hover:bg-muted/50";

  return (
    <div
      className="anim-fadeInUp"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <button
        type="button"
        onClick={() => onToggle(record.student_id)}
        className={`w-full text-left border-l-4 ${borderColor} ${bgTint} relative overflow-hidden rounded-2xl border border-border/50 p-4 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 cursor-pointer group`}
      >
        <div className="flex items-center justify-between gap-3">
          {/* Avatar + Name */}
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold transition-all duration-300 ${
                isPresent
                  ? "bg-emerald-500/15 text-emerald-600"
                  : isAbsent
                    ? "bg-red-500/15 text-red-600"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {(record.student_name ?? "?").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">
                {record.student_name ?? "Unknown"}
              </p>
              <p className="text-xs text-muted-foreground">
                ID: {record.student_id}
              </p>
            </div>
          </div>

          {/* Status Indicator */}
          <div className="flex items-center gap-2 shrink-0">
            {isPresent && (
              <div className="anim-slideInStatus flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1.5">
                <Check className="h-4 w-4 text-emerald-600" />
                <span className="text-xs font-semibold text-emerald-600">
                  {t("attendance.present")}
                </span>
              </div>
            )}
            {isAbsent && (
              <div className="anim-slideInStatus flex items-center gap-1.5 rounded-full bg-red-500/15 px-3 py-1.5">
                <X className="h-4 w-4 text-red-600" />
                <span className="text-xs font-semibold text-red-600">
                  {t("attendance.absent")}
                </span>
              </div>
            )}
            {!isMarked && (
              <div className="rounded-full bg-muted px-3 py-1.5 opacity-50 group-hover:opacity-80 transition-opacity">
                <span className="text-xs font-medium text-muted-foreground">
                  Tap to mark
                </span>
              </div>
            )}
          </div>
        </div>
      </button>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function TeacherAttendance() {
  const { t } = useTranslation();

  // State
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(true);
  const [selectedBatchId, setSelectedBatchId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const [records, setRecords] = useState<StudentRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Ensure animations
  useEffect(() => {
    ensureAnimationStyles();
  }, []);

  // Fetch batches
  useEffect(() => {
    let cancelled = false;
    async function fetchBatches() {
      setBatchesLoading(true);
      try {
        const data = await api<Batch[]>("/teacher/attendance/batches");
        if (!cancelled) {
          setBatches(data ?? []);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Failed to fetch batches";
          toast.error(msg);
          setBatches([]);
        }
      } finally {
        if (!cancelled) setBatchesLoading(false);
      }
    }
    void fetchBatches();
    return () => { cancelled = true; };
  }, []);

  // Fetch attendance when batch + date selected
  useEffect(() => {
    if (!selectedBatchId) {
      setRecords([]);
      return;
    }
    let cancelled = false;
    async function fetchAttendance() {
      setRecordsLoading(true);
      try {
        const dateStr = toYYYYMMDD(selectedDate);
        const data = await api<StudentRecord[]>(
          `/teacher/attendance/${selectedBatchId}?date=${dateStr}`
        );
        if (!cancelled) {
          setRecords(data ?? []);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Failed to fetch attendance";
          toast.error(msg);
          setRecords([]);
        }
      } finally {
        if (!cancelled) setRecordsLoading(false);
      }
    }
    void fetchAttendance();
    return () => { cancelled = true; };
  }, [selectedBatchId, selectedDate]);

  // Toggle student status: null -> present -> absent -> present
  const handleToggle = useCallback((studentId: number) => {
    setRecords((prev) =>
      prev.map((r) => {
        if (r.student_id !== studentId) return r;
        const next: "present" | "absent" =
          r.status === null ? "present" : r.status === "present" ? "absent" : "present";
        return { ...r, status: next };
      })
    );
  }, []);

  // Mark all present
  const handleMarkAllPresent = useCallback(() => {
    setRecords((prev) => prev.map((r) => ({ ...r, status: "present" as const })));
  }, []);

  // Mark all absent
  const handleMarkAllAbsent = useCallback(() => {
    setRecords((prev) => prev.map((r) => ({ ...r, status: "absent" as const })));
  }, []);

  // Save
  const handleSave = useCallback(async () => {
    if (!selectedBatchId) return;
    const markedRecords = records.filter((r) => r.status !== null);
    if (markedRecords.length === 0) return;

    setSaving(true);
    try {
      await api("/teacher/attendance/mark", undefined, {
        method: "POST",
        body: JSON.stringify({
          batch_id: Number(selectedBatchId),
          date: toYYYYMMDD(selectedDate),
          records: markedRecords.map((r) => ({
            student_id: r.student_id,
            status: r.status,
          })),
        }),
      });
      toast.success(t("attendance.savedSuccess"));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("attendance.savedError");
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }, [selectedBatchId, selectedDate, records, t]);

  // Computed
  const markedCount = records.filter((r) => r.status !== null).length;
  const totalCount = records.length;
  const progressPct = totalCount > 0 ? Math.round((markedCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* ═══════ HEADER ═══════ */}
      <div className="anim-fadeInUp" style={{ animationDelay: "0ms" }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/25">
            <ClipboardCheck className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {t("attendance.markAttendance")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {formatDateDDMMYYYY(selectedDate)}
            </p>
          </div>
        </div>
      </div>

      {/* ═══════ FILTERS ROW ═══════ */}
      <div className="anim-fadeInUp" style={{ animationDelay: "80ms" }}>
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="pt-5 pb-5">
            <div className="flex flex-col sm:flex-row gap-4">
              {/* Batch Selector */}
              <div className="flex-1 min-w-0">
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                  {t("attendance.selectBatch")}
                </label>
                {batchesLoading ? (
                  <Skeleton className="h-9 w-full rounded-md" />
                ) : batches.length === 0 ? (
                  <div className="text-sm text-muted-foreground italic py-2">
                    {t("attendance.noBatchesAssigned")}
                  </div>
                ) : (
                  <Select
                    value={selectedBatchId}
                    onValueChange={(v) => setSelectedBatchId(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t("attendance.selectBatch")} />
                    </SelectTrigger>
                    <SelectContent>
                      {batches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Date Picker */}
              <div className="sm:w-52">
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                  {t("attendance.selectDate")}
                </label>
                <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                      {formatDateDDMMYYYY(selectedDate)}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={(d) => {
                        if (d) {
                          setSelectedDate(d);
                          setDatePickerOpen(false);
                        }
                      }}
                      disabled={(date) => date > new Date()}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══════ QUICK ACTIONS + PROGRESS ═══════ */}
      {selectedBatchId && records.length > 0 && !recordsLoading && (
        <div className="anim-fadeInUp space-y-4" style={{ animationDelay: "120ms" }}>
          {/* Quick Actions */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={handleMarkAllPresent}
                className="border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10 hover:border-emerald-500/50 transition-all duration-300"
              >
                <Check className="mr-1.5 h-4 w-4" />
                {t("attendance.markAllPresent")}
              </Button>
              <Button
                variant="outline"
                onClick={handleMarkAllAbsent}
                className="border-red-500/30 text-red-600 hover:bg-red-500/10 hover:border-red-500/50 transition-all duration-300"
              >
                <X className="mr-1.5 h-4 w-4" />
                {t("attendance.markAllAbsent")}
              </Button>
            </div>

            {/* Progress */}
            <div className="flex items-center gap-3 w-full sm:w-auto sm:min-w-[220px]">
              <div className="flex-1">
                <Progress
                  value={progressPct}
                  className="h-2.5"
                />
              </div>
              <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                {t("attendance.studentsMarked", {
                  count: markedCount,
                  total: totalCount,
                })}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ═══════ STUDENT CARDS ═══════ */}
      {recordsLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : !selectedBatchId ? (
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="py-16">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50">
                <UsersIcon className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <p className="text-sm text-muted-foreground">
                {t("attendance.selectBatch")}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : records.length === 0 ? (
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="py-16">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50">
                <UsersIcon className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <p className="text-sm text-muted-foreground">
                {t("attendance.noStudentsInBatch")}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map((record, i) => (
            <StudentCard
              key={record.student_id}
              record={record}
              index={i}
              onToggle={handleToggle}
            />
          ))}
        </div>
      )}

      {/* ═══════ SAVE BUTTON ═══════ */}
      {selectedBatchId && records.length > 0 && !recordsLoading && (
        <div className="anim-fadeInUp flex justify-center" style={{ animationDelay: "200ms" }}>
          <Button
            size="lg"
            disabled={markedCount === 0 || saving}
            onClick={() => void handleSave()}
            className="px-10 py-6 text-base font-semibold rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-xl shadow-indigo-500/25 transition-all duration-300 hover:shadow-2xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-xl"
          >
            {saving ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                {t("attendance.saving")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-5 w-5" />
                {t("attendance.saveAttendance")}
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
