// src/pages/app/ScoreEntryPage.tsx
//
// Score entry / viewing page for a specific test.

import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { motion } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  ArrowLeft,
  FileText,
  Save,
  CheckCircle2,
  AlertTriangle,
  Users,
  Calendar,
  BookOpen,
  Layers,
  Lock,
} from "lucide-react";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface TestDetail {
  id: string;
  name: string;
  batchId: string;
  batchName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  teacherId: string | null;
  maxMarks: number;
  testDate: string | null;
  status: "draft" | "finalized";
  scores: ScoreRecord[];
}

interface ScoreRecord {
  id?: string;
  studentId: string;
  studentName: string;
  marksObtained: string | number;
  percentage?: number;
}

interface BatchStudent {
  id: string;
  fullName: string;
  email?: string;
}

interface BatchDetail {
  id: string;
  name: string;
  students?: BatchStudent[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatDateDD(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return "—";
  }
}

function getScoreColor(pct: number): string {
  if (pct >= 75) return "text-emerald-600";
  if (pct >= 40) return "text-amber-600";
  return "text-red-600";
}

function getScoreBadgeClasses(pct: number): string {
  if (pct >= 75) return "bg-emerald-500/15 text-emerald-600 border-emerald-500/30";
  if (pct >= 40) return "bg-amber-500/15 text-amber-600 border-amber-500/30";
  return "bg-red-500/15 text-red-600 border-red-500/30";
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function ScoreEntryPage() {
  const { testId } = useParams<{ testId: string }>();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const role = user?.role ?? "student";

  const [test, setTest] = useState<TestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [batchStudents, setBatchStudents] = useState<BatchStudent[]>([]);

  // Score input map: studentId -> marks string
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [showFinalizeDialog, setShowFinalizeDialog] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const canEdit = (role === "teacher" || role === "admin" || role === "superadmin") && test?.status === "draft";

  // Fetch test + batch students
  const fetchData = useCallback(async () => {
    if (!testId) return;
    setLoading(true);
    try {
      const testRes = await api<TestDetail>(`/api/tests/${testId}`);
      setTest(testRes);

      // Pre-populate existing scores
      const inputs: Record<string, string> = {};
      for (const s of testRes?.scores ?? []) {
        inputs[s.studentId] = String(s.marksObtained);
      }

      // If teacher/admin and draft, also fetch batch students to show all enrolled
      if ((role === "teacher" || role === "admin" || role === "superadmin") && testRes?.batchId) {
        try {
          const batchRes = await api<BatchDetail>(`/api/batches/${testRes.batchId}`);
          const students = batchRes?.students ?? [];
          setBatchStudents(students);
          // Add blank entries for students without scores
          for (const st of students) {
            if (!(st.id in inputs)) {
              inputs[st.id] = "";
            }
          }
        } catch {
          // Batch fetch might fail; use scores array as fallback
        }
      }

      setScoreInputs(inputs);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to load test details");
    } finally {
      setLoading(false);
    }
  }, [testId, role]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Build combined student list: batch students + any scored students not in batch list
  const allStudents: { id: string; name: string }[] = (() => {
    if (!test) return [];
    const map = new Map<string, string>();
    // From batch students
    for (const s of batchStudents) {
      map.set(s.id, s.fullName ?? s.email ?? "Unknown");
    }
    // From existing scores
    for (const s of test.scores ?? []) {
      if (!map.has(s.studentId)) {
        map.set(s.studentId, s.studentName ?? "Unknown");
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  })();

  // Handle input change with validation
  const handleScoreChange = (studentId: string, value: string) => {
    setScoreInputs((prev) => ({ ...prev, [studentId]: value }));
    // Validate
    if (value === "") {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
      return;
    }
    const num = Number(value);
    const max = test?.maxMarks ?? 0;
    if (isNaN(num) || num < 0) {
      setValidationErrors((prev) => ({ ...prev, [studentId]: "Must be ≥ 0" }));
    } else if (num > max) {
      setValidationErrors((prev) => ({ ...prev, [studentId]: `Max is ${max}` }));
    } else {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
    }
  };

  // Save scores
  const handleSave = async () => {
    if (!test || Object.keys(validationErrors).length > 0) {
      toast.error("Please fix validation errors before saving");
      return;
    }
    const scores = Object.entries(scoreInputs)
      .filter(([, val]) => val !== "" && val !== undefined)
      .map(([studentId, marks]) => ({
        student_id: studentId,
        marks_obtained: Number(marks),
      }));
    if (scores.length === 0) {
      toast.error("No scores to save. Enter at least one score.");
      return;
    }
    setSaving(true);
    try {
      await api(`/api/tests/${test.id}/scores`, undefined, {
        method: "POST",
        body: JSON.stringify({ scores }),
      });
      toast.success(`Saved scores for ${scores.length} student(s)`);
      fetchData();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to save scores");
    } finally {
      setSaving(false);
    }
  };

  // Finalize
  const handleFinalize = async () => {
    if (!test) return;
    setFinalizing(true);
    try {
      await api(`/api/tests/${test.id}/finalize`, undefined, { method: "PUT" });
      toast.success("Test finalized! Notifications sent for low scores.");
      setShowFinalizeDialog(false);
      fetchData();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to finalize test");
    } finally {
      setFinalizing(false);
    }
  };

  // Score stats
  const scoredCount = Object.values(scoreInputs).filter((v) => v !== "").length;
  const totalStudents = allStudents.length;
  const maxMarks = test?.maxMarks ?? 0;

  const belowFortyCount = Object.values(scoreInputs).filter((v) => {
    if (v === "") return false;
    const num = Number(v);
    return maxMarks > 0 && (num / maxMarks) * 100 < 40;
  }).length;

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-8 w-48 rounded-lg" />
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
        </div>
      </div>
    );
  }

  if (!test) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <FileText className="h-12 w-12 text-muted-foreground/40 mb-3" />
        <p className="text-lg font-medium text-muted-foreground">Test not found</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(ROUTES.TESTS)}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Tests
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500 p-6 lg:p-8 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />
        <div className="relative">
          <Button
            variant="ghost"
            size="sm"
            className="text-white/80 hover:text-white hover:bg-white/10 mb-3 -ml-2"
            onClick={() => navigate(ROUTES.TESTS)}
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to Tests
          </Button>
          <h1 className="text-2xl lg:text-3xl font-bold">{test.name}</h1>
          <div className="flex flex-wrap gap-4 mt-3 text-sm text-purple-100">
            <span className="flex items-center gap-1.5"><Layers className="h-4 w-4" /> {test.batchName ?? "—"}</span>
            <span className="flex items-center gap-1.5"><BookOpen className="h-4 w-4" /> {test.subjectName ?? "—"}</span>
            <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" /> {formatDateDD(test.testDate)}</span>
            <span className="flex items-center gap-1.5"><FileText className="h-4 w-4" /> Max: {test.maxMarks}</span>
            <Badge variant="outline" className={cn(
              "border-white/30 text-white text-xs",
              test.status === "finalized" ? "bg-emerald-500/20" : "bg-amber-500/20"
            )}>
              {test.status === "finalized" ? <Lock className="h-3 w-3 mr-1" /> : null}
              {test.status === "finalized" ? "Finalized" : "Draft"}
            </Badge>
          </div>
        </div>
      </motion.div>

      {/* Counter Bar */}
      {canEdit && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="flex flex-wrap items-center gap-4"
        >
          <div className="flex items-center gap-2 rounded-xl border border-border/50 bg-card px-4 py-2.5 shadow-sm">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">
              <span className="text-primary">{scoredCount}</span>
              <span className="text-muted-foreground"> of {totalStudents} scored</span>
            </span>
          </div>
          {belowFortyCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5">
              <AlertTriangle className="h-4 w-4 text-red-500" />
              <span className="text-sm font-medium text-red-600">{belowFortyCount} below 40%</span>
            </div>
          )}
          <div className="ml-auto flex gap-2">
            <Button
              variant="outline"
              className="rounded-xl gap-2"
              onClick={handleSave}
              disabled={saving || Object.keys(validationErrors).length > 0}
            >
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Scores"}
            </Button>
            <Button
              className="rounded-xl gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => setShowFinalizeDialog(true)}
            >
              <CheckCircle2 className="h-4 w-4" /> Finalize Test
            </Button>
          </div>
        </motion.div>
      )}

      {/* Score Table */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.15 }}
        className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden"
      >
        {allStudents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Users className="h-12 w-12 mb-3 opacity-40" />
            <p className="text-lg font-medium">No students found</p>
            <p className="text-sm">Enroll students in this batch to enter scores</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-12 text-center">#</TableHead>
                <TableHead>Student Name</TableHead>
                <TableHead className="w-36 text-center">Marks</TableHead>
                <TableHead className="w-28 text-center">Percentage</TableHead>
                <TableHead className="w-24 text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allStudents.map((student, i) => {
                const val = scoreInputs[student.id] ?? "";
                const num = val !== "" ? Number(val) : NaN;
                const pct = !isNaN(num) && maxMarks > 0 ? (num / maxMarks) * 100 : NaN;
                const error = validationErrors[student.id];
                return (
                  <motion.tr
                    key={student.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.15, delay: i * 0.02 }}
                    className="group hover:bg-muted/30 transition-colors"
                  >
                    <TableCell className="text-center text-muted-foreground text-sm">{i + 1}</TableCell>
                    <TableCell className="font-medium">{student.name}</TableCell>
                    <TableCell className="text-center">
                      {canEdit ? (
                        <div className="relative">
                          <Input
                            type="number"
                            min={0}
                            max={maxMarks}
                            step="0.5"
                            value={val}
                            onChange={(e) => handleScoreChange(student.id, e.target.value)}
                            className={cn(
                              "h-10 rounded-xl text-center w-24 mx-auto",
                              error && "border-red-500 focus-visible:ring-red-500"
                            )}
                            placeholder="—"
                          />
                          {error && (
                            <p className="text-[10px] text-red-500 mt-0.5 absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap">{error}</p>
                          )}
                        </div>
                      ) : (
                        <span className="font-semibold">{val || "—"}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      {!isNaN(pct) ? (
                        <span className={cn("font-semibold", getScoreColor(pct))}>{pct.toFixed(1)}%</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      {!isNaN(pct) ? (
                        <Badge variant="outline" className={cn("text-[10px]", getScoreBadgeClasses(pct))}>
                          {pct >= 75 ? "Excellent" : pct >= 40 ? "Pass" : "Low"}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Not scored</span>
                      )}
                    </TableCell>
                  </motion.tr>
                );
              })}
            </TableBody>
          </Table>
        )}
      </motion.div>

      {/* Finalize Confirmation Dialog */}
      <Dialog open={showFinalizeDialog} onOpenChange={setShowFinalizeDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" /> Finalize Test?
            </DialogTitle>
            <DialogDescription className="space-y-3 pt-2">
              <span className="block text-sm">
                Once finalized, scores cannot be edited. Students and parents will be notified of scores below 40%. <strong className="text-foreground">This action cannot be undone.</strong>
              </span>
              <div className="rounded-xl bg-muted/50 p-3 space-y-1.5">
                <p className="text-sm"><span className="text-muted-foreground">Students scored:</span> <span className="font-semibold text-foreground">{scoredCount} of {totalStudents}</span></p>
                <p className="text-sm"><span className="text-muted-foreground">Below 40%:</span> <span className={cn("font-semibold", belowFortyCount > 0 ? "text-red-600" : "text-foreground")}>{belowFortyCount}</span></p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowFinalizeDialog(false)}>Cancel</Button>
            <Button
              onClick={handleFinalize}
              disabled={finalizing}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {finalizing ? "Finalizing..." : "Yes, Finalize"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ScoreEntryPage;
