import { useState, useEffect, useCallback, useMemo } from "react";
import { api } from "@/api";
import { toast } from "sonner";
import {
  BookOpen,
  Clock,
  CheckCircle,
  AlertCircle,
  CalendarDays,
  Users as UsersIcon,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface ParentAssignment {
  assignmentId: number;
  title: string;
  subject: string;
  batchName: string;
  deadline: string;
  studentId: number;
  studentName: string;
  submissionStatus: "submitted" | "pending" | "overdue";
  submittedAt: string | null;
}

interface ChildInfo {
  studentId: number;
  studentName: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "parent-assignments-animations";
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
      from { opacity: 0; transform: scale(0.92); }
      to { opacity: 1; transform: scale(1); }
    }
    .anim-fadeInUp { animation: fadeInUp 0.5s ease forwards; opacity: 0; }
    .anim-scaleIn { animation: scaleIn 0.4s ease forwards; opacity: 0; }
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

function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return `${d.toLocaleDateString("en-GB")} ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

function getDeadlineInfo(deadline: string | null | undefined): {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
} {
  if (!deadline) return { label: "No deadline", color: "text-muted-foreground", bgColor: "bg-muted/50", borderColor: "border-muted" };
  const now = new Date();
  const dl = new Date(deadline);
  const diffMs = dl.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { label: `Overdue (${Math.abs(diffDays)}d ago)`, color: "text-red-600", bgColor: "bg-red-500/10", borderColor: "border-red-500/20" };
  }
  if (diffDays <= 3) {
    return { label: `${diffDays}d left`, color: "text-amber-600", bgColor: "bg-amber-500/10", borderColor: "border-amber-500/20" };
  }
  return { label: `${diffDays}d left`, color: "text-emerald-600", bgColor: "bg-emerald-500/10", borderColor: "border-emerald-500/20" };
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

function getStatusBadge(status: string) {
  switch (status) {
    case "submitted":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-600">
          <CheckCircle className="h-3 w-3" />
          Submitted
        </span>
      );
    case "overdue":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 border border-red-500/20 px-3 py-1 text-xs font-semibold text-red-600">
          <AlertCircle className="h-3 w-3" />
          Overdue
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-600">
          <Clock className="h-3 w-3" />
          Pending
        </span>
      );
  }
}

const CHILD_COLORS = [
  "from-blue-500 to-cyan-500",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-purple-500 to-pink-500",
  "from-rose-500 to-red-500",
];

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function ParentAssignments() {
  const [allAssignments, setAllAssignments] = useState<ParentAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(null);

  useEffect(() => {
    ensureAnimationStyles();
  }, []);

  // Fetch all assignments (no student_id filter - get all children at once)
  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      setLoading(true);
      try {
        const data = await api<ParentAssignment[]>("/parent/assignments");
        if (!cancelled) {
          const list = data ?? [];
          setAllAssignments(list);
          // Auto-select first child if only one
          const uniqueChildren = getUniqueChildren(list);
          if (uniqueChildren.length === 1) {
            setSelectedChildId(uniqueChildren[0].studentId);
          } else if (uniqueChildren.length > 1 && !selectedChildId) {
            setSelectedChildId(uniqueChildren[0].studentId);
          }
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Failed to fetch assignments";
          toast.error(msg);
          setAllAssignments([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchData();
    return () => { cancelled = true; };
  }, []);

  // Derive unique children
  function getUniqueChildren(list: ParentAssignment[]): ChildInfo[] {
    const map = new Map<number, string>();
    for (const a of list) {
      if (!map.has(a.studentId)) {
        map.set(a.studentId, a.studentName ?? "Unknown");
      }
    }
    return Array.from(map.entries()).map(([studentId, studentName]) => ({
      studentId,
      studentName,
    }));
  }

  const children = useMemo(() => getUniqueChildren(allAssignments), [allAssignments]);

  // Filter assignments by selected child
  const filteredAssignments = useMemo(() => {
    if (!selectedChildId) return allAssignments;
    return allAssignments.filter((a) => a.studentId === selectedChildId);
  }, [allAssignments, selectedChildId]);

  // Summary counts for selected child
  const counts = useMemo(() => ({
    total: filteredAssignments.length,
    submitted: filteredAssignments.filter((a) => a.submissionStatus === "submitted").length,
    pending: filteredAssignments.filter((a) => a.submissionStatus === "pending").length,
    overdue: filteredAssignments.filter((a) => a.submissionStatus === "overdue").length,
  }), [filteredAssignments]);

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* ═══════ HEADER ═══════ */}
      <div className="anim-fadeInUp" style={{ animationDelay: "0ms" }}>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-violet-500/25">
            <BookOpen className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              Assignments
            </h1>
            <p className="text-sm text-muted-foreground">Monitor your children's assignments</p>
          </div>
        </div>
      </div>

      {/* ═══════ CHILD SELECTOR (if multiple children) ═══════ */}
      {loading ? (
        <div className="flex gap-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-40 rounded-2xl" />
          ))}
        </div>
      ) : children.length === 0 ? (
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="py-20">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-500/10 to-purple-500/10">
                <UsersIcon className="h-10 w-10 text-muted-foreground/40" />
              </div>
              <div>
                <p className="text-lg font-semibold text-foreground">No assignments found</p>
                <p className="text-sm text-muted-foreground mt-1">No children linked or no assignments available yet.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : children.length > 1 ? (
        <div className="anim-fadeInUp" style={{ animationDelay: "60ms" }}>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">Select Child</label>
          <div className="flex flex-wrap gap-3">
            {children.map((child, i) => {
              const isSelected = child.studentId === selectedChildId;
              const initial = (child.studentName ?? "?").charAt(0).toUpperCase();
              const gradient = CHILD_COLORS[i % CHILD_COLORS.length];
              return (
                <button
                  key={child.studentId}
                  onClick={() => setSelectedChildId(child.studentId)}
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
                    <p className="text-sm font-semibold text-foreground truncate">{child.studentName}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* ═══════ SUMMARY CARDS ═══════ */}
      {!loading && children.length > 0 && (
        <div className="anim-fadeInUp grid grid-cols-2 lg:grid-cols-4 gap-4" style={{ animationDelay: "120ms" }}>
          <Card className="border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-md">
                  <BookOpen className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{counts.total}</p>
                  <p className="text-xs font-medium text-muted-foreground">Total</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-md">
                  <CheckCircle className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-emerald-600">{counts.submitted}</p>
                  <p className="text-xs font-medium text-muted-foreground">Submitted</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 shadow-md">
                  <Clock className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-amber-600">{counts.pending}</p>
                  <p className="text-xs font-medium text-muted-foreground">Pending</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-rose-500 shadow-md">
                  <AlertCircle className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-red-600">{counts.overdue}</p>
                  <p className="text-xs font-medium text-muted-foreground">Overdue</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ═══════ ASSIGNMENTS GRID ═══════ */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : filteredAssignments.length === 0 && children.length > 0 ? (
        <div className="anim-fadeInUp" style={{ animationDelay: "180ms" }}>
          <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
            <CardContent className="py-20">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-500/10 to-purple-500/10">
                  <BookOpen className="h-10 w-10 text-muted-foreground/40" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-foreground">No assignments</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {selectedChildId
                      ? "No assignments found for this child."
                      : "No assignments available yet."}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : children.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAssignments.map((a, index) => {
            const deadlineInfo = getDeadlineInfo(a.deadline);
            return (
              <div
                key={`${a.assignmentId}-${a.studentId}`}
                className="anim-fadeInUp"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <Card className="relative overflow-hidden rounded-2xl border border-border/50 bg-card transition-all duration-300 hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1 hover:border-primary/20">
                  {/* Gradient overlay */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-violet-500/5 via-transparent to-transparent rounded-bl-full" />

                  <CardContent className="relative pt-5 pb-5 space-y-3.5">
                    {/* Title */}
                    <div className="space-y-2">
                      <h3 className="text-base font-bold text-foreground line-clamp-2 leading-tight">{a.title}</h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(a.subject)}`}>
                          {a.subject}
                        </Badge>
                        {getStatusBadge(a.submissionStatus)}
                      </div>
                    </div>

                    {/* Batch + Child name (if showing all children) */}
                    <div className="text-xs text-muted-foreground">
                      <span>{a.batchName}</span>
                      {children.length > 1 && !selectedChildId && (
                        <>
                          <span className="mx-1.5">•</span>
                          <span className="font-medium text-foreground">{a.studentName}</span>
                        </>
                      )}
                    </div>

                    {/* Deadline */}
                    <div className={`flex items-center gap-2 rounded-xl px-3 py-2 ${deadlineInfo.bgColor} border ${deadlineInfo.borderColor}`}>
                      <CalendarDays className={`h-3.5 w-3.5 ${deadlineInfo.color}`} />
                      <span className={`text-xs font-semibold ${deadlineInfo.color}`}>
                        {formatDateDDMMYYYY(a.deadline)}
                      </span>
                      <span className={`text-xs font-medium ${deadlineInfo.color} ml-auto`}>
                        {deadlineInfo.label}
                      </span>
                    </div>

                    {/* Submitted date */}
                    {a.submissionStatus === "submitted" && a.submittedAt && (
                      <div className="text-xs text-emerald-600 flex items-center gap-1.5">
                        <CheckCircle className="h-3 w-3" />
                        Submitted on {formatDateTime(a.submittedAt)}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
