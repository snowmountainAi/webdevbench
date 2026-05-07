import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { api } from "@/api";
import { useTranslation } from "@/i18n";
import { ROUTES } from "@/constants";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Save,
  ClipboardList,
  Calendar,
  Award,
  Users,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface TestInfo {
  id: number;
  name: string;
  subject: string;
  batchId: number;
  batchName: string;
  totalMarks: number;
  testDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ScoreEntry {
  studentId: number;
  studentName: string;
  score: number;
  totalMarks: number;
  percentage: number;
}

interface TestDetail {
  test: TestInfo;
  scores: ScoreEntry[];
}

interface BatchStudent {
  id: number;
  name: string;
  email?: string;
}

interface StudentScoreRow {
  studentId: number;
  studentName: string;
  score: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "teacher-score-entry-animations";
function ensureAnimationStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes seSlideIn {
      from { opacity: 0; transform: translateY(16px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .se-slideIn { animation: seSlideIn 0.4s ease forwards; opacity: 0; }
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

function getPercentageClasses(pct: number): string {
  if (pct < 40) return "bg-red-500/10 text-red-600 border-red-500/20";
  if (pct < 60) return "bg-amber-500/10 text-amber-600 border-amber-500/20";
  return "bg-emerald-500/10 text-emerald-600 border-emerald-500/20";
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

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function TeacherScoreEntry() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: testId } = useParams<{ id: string }>();

  const [testInfo, setTestInfo] = useState<TestInfo | null>(null);
  const [studentRows, setStudentRows] = useState<StudentScoreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    ensureAnimationStyles();
  }, []);

  // Fetch test + scores + batch students
  useEffect(() => {
    if (!testId) return;
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      try {
        // 1. Fetch test detail
        const detail = await api<TestDetail>(`/teacher/tests/${testId}`);
        if (cancelled) return;

        const test = detail?.test;
        if (!test) throw new Error("Test not found");
        setTestInfo(test);

        const existingScores = detail?.scores ?? [];
        const scoreMap = new Map<number, number>();
        for (const s of existingScores) {
          scoreMap.set(s.studentId, s.score);
        }

        // 2. Try to fetch batch students
        let allStudents: BatchStudent[] = [];
        try {
          const batchData = await api<{ students?: BatchStudent[]; batch?: { students?: BatchStudent[] } }>(
            `/teacher/attendance/batches/${test.batchId}`
          );
          if (!cancelled) {
            // Handle various response shapes
            allStudents = batchData?.students ?? batchData?.batch?.students ?? [];
          }
        } catch {
          // If batch students endpoint doesn't work, fall back to scored students
          allStudents = existingScores.map((s) => ({ id: s.studentId, name: s.studentName }));
        }

        if (cancelled) return;

        // 3. Merge into rows
        if (allStudents.length > 0) {
          const rows: StudentScoreRow[] = allStudents.map((student) => ({
            studentId: student.id,
            studentName: student.name ?? "Unknown",
            score: scoreMap.has(student.id) ? String(scoreMap.get(student.id)) : "",
          }));
          setStudentRows(rows);
        } else {
          // Fallback: use existing scores as the list
          const rows: StudentScoreRow[] = existingScores.map((s) => ({
            studentId: s.studentId,
            studentName: s.studentName ?? "Unknown",
            score: String(s.score),
          }));
          setStudentRows(rows);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load test";
        toast.error(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadData();
    return () => { cancelled = true; };
  }, [testId]);

  // Update score for a student
  const handleScoreChange = useCallback((studentId: number, value: string) => {
    setStudentRows((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, score: value } : r))
    );
  }, []);

  // Save scores
  const handleSave = useCallback(async () => {
    if (!testId) return;
    const scoresToSave = studentRows
      .filter((r) => r.score !== "" && r.score !== undefined)
      .map((r) => ({
        student_id: r.studentId,
        score: Number(r.score),
      }));

    if (scoresToSave.length === 0) {
      toast.error("No scores to save");
      return;
    }

    setSaving(true);
    try {
      await api(`/teacher/tests/${testId}/scores`, undefined, {
        method: "POST",
        body: JSON.stringify({ scores: scoresToSave }),
      });
      toast.success(t("tests.scoresSaved"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("tests.scoresFailed");
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }, [testId, studentRows, t]);

  const totalMarks = testInfo?.totalMarks ?? 100;
  const scoredCount = studentRows.filter((r) => r.score !== "" && r.score !== undefined).length;
  const totalStudents = studentRows.length;

  if (loading) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-12 rounded-xl" />
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-14 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* ═══════ HEADER ═══════ */}
      <div className="se-slideIn" style={{ animationDelay: "0ms" }}>
        <Card className="relative overflow-hidden border-border/50 bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-pink-500/10 backdrop-blur-xl">
          <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-indigo-500/10 blur-3xl" />
          <CardContent className="relative pt-6 pb-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => void navigate(ROUTES.TEACHER_TESTS)}
                  className="rounded-xl shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/25 shrink-0">
                  <ClipboardList className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                    {t("tests.scoreEntry")}
                  </h1>
                  <p className="text-sm font-semibold text-foreground">{testInfo?.name ?? ""}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant="outline" className={`rounded-full text-xs font-semibold ${SUBJECT_COLORS[testInfo?.subject ?? ""] ?? "bg-primary/10 text-primary border-primary/20"}`}>
                  {testInfo?.subject ?? ""}
                </Badge>
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{formatDateDDMMYYYY(testInfo?.testDate)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Award className="h-3.5 w-3.5" />
                  <span>{totalMarks} marks</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══════ STATUS BAR ═══════ */}
      <div className="se-slideIn" style={{ animationDelay: "100ms" }}>
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-indigo-500" />
                <span className="text-sm font-semibold">
                  {scoredCount} / {totalStudents} {t("tests.studentsScored")}
                </span>
              </div>
              <div className="w-32 h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${totalStudents > 0 ? (scoredCount / totalStudents) * 100 : 0}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══════ STUDENTS TABLE ═══════ */}
      {studentRows.length === 0 ? (
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="py-16">
            <div className="flex flex-col items-center gap-4 text-center">
              <Users className="h-12 w-12 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">No students found in this batch.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {/* Header row */}
          <div className="se-slideIn grid grid-cols-12 gap-3 px-4 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider" style={{ animationDelay: "150ms" }}>
            <div className="col-span-1">#</div>
            <div className="col-span-4">{t("tests.studentNameCol")}</div>
            <div className="col-span-3 text-center">{t("tests.scoreCol")} / {totalMarks}</div>
            <div className="col-span-2 text-center">{t("tests.percentageCol")}</div>
            <div className="col-span-2 text-center">{t("tests.statusCol")}</div>
          </div>

          {studentRows.map((row, idx) => {
            const scoreNum = row.score !== "" ? Number(row.score) : null;
            const pct = scoreNum != null && totalMarks > 0 ? (scoreNum / totalMarks) * 100 : null;
            const pctClass = pct != null ? getPercentageClasses(pct) : "";

            return (
              <div
                key={row.studentId}
                className="se-slideIn"
                style={{ animationDelay: `${200 + idx * 40}ms` }}
              >
                <Card className={`border-border/40 transition-all duration-300 hover:shadow-md hover:border-primary/20 ${idx % 2 === 0 ? "bg-card/80" : "bg-muted/20"}`}>
                  <CardContent className="py-3 px-4">
                    <div className="grid grid-cols-12 gap-3 items-center">
                      {/* # */}
                      <div className="col-span-1 text-sm font-bold text-muted-foreground">{idx + 1}</div>

                      {/* Name */}
                      <div className="col-span-4 text-sm font-semibold text-foreground truncate">{row.studentName}</div>

                      {/* Score input */}
                      <div className="col-span-3 flex justify-center">
                        <Input
                          type="number"
                          min={0}
                          max={totalMarks}
                          value={row.score}
                          onChange={(e) => handleScoreChange(row.studentId, e.target.value)}
                          placeholder="—"
                          className="w-24 text-center rounded-xl font-semibold"
                        />
                      </div>

                      {/* Percentage */}
                      <div className="col-span-2 flex justify-center">
                        {pct != null ? (
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold border ${pctClass}`}>
                            {pct.toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </div>

                      {/* Status */}
                      <div className="col-span-2 flex justify-center">
                        {scoreNum != null ? (
                          <CheckCircle className={`h-5 w-5 ${pct != null && pct < 40 ? "text-red-500" : pct != null && pct < 60 ? "text-amber-500" : "text-emerald-500"}`} />
                        ) : (
                          <span className="text-xs text-muted-foreground">{t("tests.pendingScore")}</span>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {/* ═══════ SAVE BUTTON ═══════ */}
      {studentRows.length > 0 && (
        <div className="se-slideIn sticky bottom-4 z-10 flex justify-center" style={{ animationDelay: "300ms" }}>
          <Button
            onClick={() => void handleSave()}
            disabled={saving}
            className="rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-2xl shadow-indigo-500/30 px-10 py-6 text-base font-bold transition-all duration-300 hover:shadow-3xl hover:-translate-y-1"
          >
            {saving ? (
              <><Loader2 className="mr-2 h-5 w-5 animate-spin" />{t("tests.savingScores")}</>
            ) : (
              <><Save className="mr-2 h-5 w-5" />{t("tests.saveScores")}</>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
