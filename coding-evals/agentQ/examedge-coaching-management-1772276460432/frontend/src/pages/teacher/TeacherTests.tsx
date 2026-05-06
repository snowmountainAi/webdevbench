import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { api } from "@/api";
import { useTranslation } from "@/i18n";
import { ROUTES } from "@/constants";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  RefreshCw,
  Loader2,
  ClipboardList,
  Calendar,
  Award,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Batch {
  id: number;
  name: string;
}

interface TestListItem {
  id: number;
  name: string;
  subject: string;
  batchId: number;
  batchName: string;
  totalMarks: number;
  testDate: string;
  isActive: boolean;
  createdAt: string;
}

interface ScoreEntry {
  studentId: number;
  studentName: string;
  score: number;
  totalMarks: number;
  percentage: number;
}

interface TestDetail {
  test: {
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
  };
  scores: ScoreEntry[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "teacher-tests-animations";
function ensureAnimationStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes ttFadeInUp {
      from { opacity: 0; transform: translateY(24px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes ttScaleIn {
      from { opacity: 0; transform: scale(0.92); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes ttGlowPulse {
      0%, 100% { box-shadow: 0 0 15px rgba(99, 102, 241, 0.15); }
      50% { box-shadow: 0 0 30px rgba(99, 102, 241, 0.3); }
    }
    .tt-fadeInUp { animation: ttFadeInUp 0.5s ease forwards; opacity: 0; }
    .tt-scaleIn { animation: ttScaleIn 0.4s ease forwards; opacity: 0; }
    .tt-glowPulse { animation: ttGlowPulse 2s ease-in-out infinite; }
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

function getPercentageStyle(pct: number | null | undefined): { bg: string; text: string; border: string } {
  if (pct == null) return { bg: "bg-muted/50", text: "text-muted-foreground", border: "border-muted" };
  if (pct < 40) return { bg: "bg-red-500/10", text: "text-red-600", border: "border-red-500/20" };
  if (pct < 60) return { bg: "bg-amber-500/10", text: "text-amber-600", border: "border-amber-500/20" };
  return { bg: "bg-emerald-500/10", text: "text-emerald-600", border: "border-emerald-500/20" };
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function TeacherTests() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  // State: batches
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(true);

  // State: filters
  const [filterBatchId, setFilterBatchId] = useState<string>("");
  const [filterSubject, setFilterSubject] = useState<string>("");

  // State: tests
  const [tests, setTests] = useState<TestListItem[]>([]);
  const [testsLoading, setTestsLoading] = useState(false);

  // State: dialogs
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<TestListItem | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  // State: detail view
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState<TestDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Form state
  const [formName, setFormName] = useState("");
  const [formBatchId, setFormBatchId] = useState("");
  const [formSubject, setFormSubject] = useState("");
  const [formTotalMarks, setFormTotalMarks] = useState("");
  const [formTestDate, setFormTestDate] = useState("");
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Ensure animations
  useEffect(() => {
    ensureAnimationStyles();
  }, []);

  // Fetch batches
  useEffect(() => {
    let cancelled = false;
    async function loadBatches() {
      setBatchesLoading(true);
      try {
        const data = await api<Batch[]>("/teacher/attendance/batches");
        if (!cancelled) setBatches(data ?? []);
      } catch {
        if (!cancelled) setBatches([]);
      } finally {
        if (!cancelled) setBatchesLoading(false);
      }
    }
    void loadBatches();
    return () => { cancelled = true; };
  }, []);

  // Fetch tests
  const fetchTests = useCallback(async () => {
    setTestsLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterBatchId) params.set("batch_id", filterBatchId);
      if (filterSubject) params.set("subject", filterSubject);
      const qs = params.toString();
      const data = await api<TestListItem[]>(`/teacher/tests${qs ? `?${qs}` : ""}`);
      setTests(data ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch tests";
      toast.error(msg);
      setTests([]);
    } finally {
      setTestsLoading(false);
    }
  }, [filterBatchId, filterSubject]);

  useEffect(() => {
    void fetchTests();
  }, [fetchTests]);

  // Derive subjects for filter
  const filterSubjects = [...new Set(tests.map((t) => t.subject))];

  // Reset form
  const resetForm = () => {
    setFormName("");
    setFormBatchId("");
    setFormSubject("");
    setFormTotalMarks("");
    setFormTestDate("");
  };

  // CREATE
  const handleCreate = useCallback(async () => {
    if (!formName.trim()) { toast.error(t("tests.testName") + " required"); return; }
    if (!formBatchId) { toast.error(t("tests.batch") + " required"); return; }
    if (!formSubject.trim()) { toast.error(t("tests.subject") + " required"); return; }
    if (!formTotalMarks) { toast.error(t("tests.totalMarks") + " required"); return; }
    if (!formTestDate) { toast.error(t("tests.testDate") + " required"); return; }

    setFormSubmitting(true);
    try {
      await api("/teacher/tests", undefined, {
        method: "POST",
        body: JSON.stringify({
          name: formName.trim(),
          batch_id: Number(formBatchId),
          subject: formSubject.trim(),
          total_marks: Number(formTotalMarks),
          test_date: formTestDate,
        }),
      });
      toast.success(t("tests.testCreated"));
      setCreateOpen(false);
      resetForm();
      void fetchTests();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create";
      toast.error(msg);
    } finally {
      setFormSubmitting(false);
    }
  }, [formName, formBatchId, formSubject, formTotalMarks, formTestDate, fetchTests, t]);

  // EDIT open
  const handleOpenEdit = useCallback((test: TestListItem) => {
    setEditingTest(test);
    setFormName(test.name);
    setFormTotalMarks(String(test.totalMarks));
    setFormTestDate(test.testDate ? test.testDate.substring(0, 10) : "");
    setEditOpen(true);
  }, []);

  // UPDATE
  const handleUpdate = useCallback(async () => {
    if (!editingTest) return;
    if (!formName.trim()) { toast.error(t("tests.testName") + " required"); return; }
    if (!formTotalMarks) { toast.error(t("tests.totalMarks") + " required"); return; }
    if (!formTestDate) { toast.error(t("tests.testDate") + " required"); return; }

    setFormSubmitting(true);
    try {
      await api(`/teacher/tests/${editingTest.id}`, undefined, {
        method: "PUT",
        body: JSON.stringify({
          name: formName.trim(),
          total_marks: Number(formTotalMarks),
          test_date: formTestDate,
        }),
      });
      toast.success(t("tests.testUpdated"));
      setEditOpen(false);
      setEditingTest(null);
      resetForm();
      void fetchTests();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update";
      toast.error(msg);
    } finally {
      setFormSubmitting(false);
    }
  }, [editingTest, formName, formTotalMarks, formTestDate, fetchTests, t]);

  // DELETE
  const handleOpenDelete = useCallback((id: number) => {
    setDeletingId(id);
    setDeleteOpen(true);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deletingId) return;
    setDeleting(true);
    try {
      await api(`/teacher/tests/${deletingId}`, undefined, { method: "DELETE" });
      toast.success(t("tests.testDeleted"));
      setDeleteOpen(false);
      setDeletingId(null);
      void fetchTests();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }, [deletingId, fetchTests, t]);

  // VIEW DETAIL
  const handleViewDetail = useCallback(async (id: number) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const data = await api<TestDetail>(`/teacher/tests/${id}`);
      setDetailData(data ?? null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch details";
      toast.error(msg);
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Navigate to score entry
  const handleEnterScores = useCallback((testId: number) => {
    void navigate(ROUTES.TEACHER_TESTS + "/" + testId + "/scores");
  }, [navigate]);

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* ═══════ HEADER ═══════ */}
      <div className="tt-fadeInUp" style={{ animationDelay: "0ms" }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/25">
              <ClipboardList className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                {t("tests.title")}
              </h1>
              <p className="text-sm text-muted-foreground">Create and manage tests for your batches</p>
            </div>
          </div>
          <Button
            onClick={() => { resetForm(); setCreateOpen(true); }}
            className="tt-glowPulse rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-xl shadow-indigo-500/25 transition-all duration-300 hover:shadow-2xl hover:-translate-y-0.5 px-6 py-5 text-sm font-semibold"
          >
            <Plus className="mr-2 h-5 w-5" />
            {t("tests.createTest")}
          </Button>
        </div>
      </div>

      {/* ═══════ FILTERS ═══════ */}
      <div className="tt-fadeInUp" style={{ animationDelay: "80ms" }}>
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="pt-5 pb-5">
            <div className="flex flex-col sm:flex-row gap-4 items-end">
              <div className="flex-1 min-w-0">
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{t("tests.batch")}</label>
                {batchesLoading ? (
                  <Skeleton className="h-9 w-full rounded-md" />
                ) : (
                  <Select value={filterBatchId || "all"} onValueChange={(v) => { setFilterBatchId(v === "all" ? "" : v); setFilterSubject(""); }}>
                    <SelectTrigger className="w-full rounded-xl">
                      <SelectValue placeholder={t("tests.allBatches")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("tests.allBatches")}</SelectItem>
                      {batches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{t("tests.subject")}</label>
                <Select value={filterSubject || "all"} onValueChange={(v) => setFilterSubject(v === "all" ? "" : v)}>
                  <SelectTrigger className="w-full rounded-xl">
                    <SelectValue placeholder={t("tests.allSubjects")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("tests.allSubjects")}</SelectItem>
                    {filterSubjects.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" size="icon" onClick={() => void fetchTests()} className="rounded-xl shrink-0">
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══════ TESTS GRID ═══════ */}
      {testsLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : tests.length === 0 ? (
        <div className="tt-fadeInUp" style={{ animationDelay: "160ms" }}>
          <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
            <CardContent className="py-20">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10">
                  <ClipboardList className="h-10 w-10 text-muted-foreground/40" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-foreground">{t("tests.noTests")}</p>
                  <p className="text-sm text-muted-foreground mt-1">{t("tests.createFirstTest")}</p>
                </div>
                <Button
                  onClick={() => { resetForm(); setCreateOpen(true); }}
                  className="mt-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {t("tests.createTest")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {tests.map((test, index) => (
            <div key={test.id} className="tt-fadeInUp" style={{ animationDelay: `${index * 80}ms` }}>
              <Card className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card transition-all duration-300 hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1 hover:border-primary/20">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary/5 via-transparent to-transparent rounded-bl-full" />
                <CardContent className="relative pt-5 pb-5 space-y-4">
                  {/* Title + Subject */}
                  <div className="space-y-2">
                    <h3 className="text-base font-bold text-foreground line-clamp-2 leading-tight">{test.name}</h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(test.subject)}`}>
                        {test.subject}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{test.batchName}</span>
                    </div>
                  </div>

                  {/* Date + Marks */}
                  <div className="flex items-center justify-between rounded-xl bg-muted/30 px-3 py-2.5 border border-border/30">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs font-medium text-foreground">{formatDateDDMMYYYY(test.testDate)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Award className="h-3.5 w-3.5 text-indigo-500" />
                      <span className="text-xs font-semibold text-foreground">{test.totalMarks} {t("tests.totalMarks").toLowerCase()}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 pt-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEnterScores(test.id)}
                      className="flex-1 rounded-xl text-xs hover:bg-indigo-500/10 hover:text-indigo-600 font-semibold"
                    >
                      <Users className="mr-1.5 h-3.5 w-3.5" />
                      {t("tests.enterScores")}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => void handleViewDetail(test.id)} className="rounded-xl text-xs hover:bg-primary/10 hover:text-primary">
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(test)} className="rounded-xl text-xs hover:bg-amber-500/10 hover:text-amber-600">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleOpenDelete(test.id)} className="rounded-xl text-xs hover:bg-red-500/10 hover:text-red-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      )}

      {/* ═══════ CREATE DIALOG ═══════ */}
      <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">{t("tests.createTest")}</DialogTitle>
            <DialogDescription>Add a new test for your batch.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">{t("tests.testName")} *</Label>
              <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Chapter 5 Quiz" className="rounded-xl" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">{t("tests.batch")} *</Label>
                <Select value={formBatchId} onValueChange={setFormBatchId}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select batch" /></SelectTrigger>
                  <SelectContent>
                    {batches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">{t("tests.subject")} *</Label>
                <Input value={formSubject} onChange={(e) => setFormSubject(e.target.value)} placeholder="e.g. Mathematics" className="rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">{t("tests.totalMarks")} *</Label>
                <Input type="number" min={1} value={formTotalMarks} onChange={(e) => setFormTotalMarks(e.target.value)} placeholder="100" className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">{t("tests.testDate")} *</Label>
                <Input type="date" value={formTestDate} onChange={(e) => setFormTestDate(e.target.value)} className="rounded-xl" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl">{t("common.cancel")}</Button>
            </DialogClose>
            <Button
              onClick={() => void handleCreate()}
              disabled={formSubmitting}
              className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25"
            >
              {formSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t("common.loading")}</> : t("tests.createTest")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════ EDIT DIALOG ═══════ */}
      <Dialog open={editOpen} onOpenChange={(open) => { setEditOpen(open); if (!open) { setEditingTest(null); resetForm(); } }}>
        <DialogContent className="max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">{t("tests.editTest")}</DialogTitle>
            <DialogDescription>Update test details.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">{t("tests.testName")} *</Label>
              <Input value={formName} onChange={(e) => setFormName(e.target.value)} className="rounded-xl" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">{t("tests.totalMarks")} *</Label>
                <Input type="number" min={1} value={formTotalMarks} onChange={(e) => setFormTotalMarks(e.target.value)} className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">{t("tests.testDate")} *</Label>
                <Input type="date" value={formTestDate} onChange={(e) => setFormTestDate(e.target.value)} className="rounded-xl" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl">{t("common.cancel")}</Button>
            </DialogClose>
            <Button
              onClick={() => void handleUpdate()}
              disabled={formSubmitting}
              className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25"
            >
              {formSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t("common.loading")}</> : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════ DELETE DIALOG ═══════ */}
      <Dialog open={deleteOpen} onOpenChange={(open) => { setDeleteOpen(open); if (!open) setDeletingId(null); }}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">{t("tests.deleteTest")}</DialogTitle>
            <DialogDescription>{t("tests.confirmDelete")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl">{t("common.cancel")}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={deleting} className="rounded-xl">
              {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
              {t("common.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════ DETAIL DIALOG ═══════ */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl rounded-2xl max-h-[90vh] overflow-y-auto">
          {detailLoading ? (
            <div className="space-y-4 py-8">
              <Skeleton className="h-8 w-3/4 mx-auto" />
              <Skeleton className="h-4 w-1/2 mx-auto" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          ) : detailData ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-bold">{detailData.test.name}</DialogTitle>
                <DialogDescription>
                  <span className="flex flex-wrap items-center gap-2 mt-1">
                    <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(detailData.test.subject)}`}>
                      {detailData.test.subject}
                    </Badge>
                    <span className="text-xs">{detailData.test.batchName}</span>
                    <span className="text-xs">•</span>
                    <span className="text-xs">{formatDateDDMMYYYY(detailData.test.testDate)}</span>
                    <span className="text-xs">•</span>
                    <span className="text-xs font-semibold">{detailData.test.totalMarks} marks</span>
                  </span>
                </DialogDescription>
              </DialogHeader>

              {/* Scores Table */}
              <div className="rounded-xl border border-border/50 overflow-hidden">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30">
                        <TableHead className="text-xs font-semibold">{t("tests.studentNameCol")}</TableHead>
                        <TableHead className="text-xs font-semibold text-center">{t("tests.scoreCol")}</TableHead>
                        <TableHead className="text-xs font-semibold text-center">{t("tests.totalMarks")}</TableHead>
                        <TableHead className="text-xs font-semibold text-center">{t("tests.percentageCol")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(detailData.scores ?? []).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">
                            {t("tests.noScoresYet")}
                          </TableCell>
                        </TableRow>
                      ) : (
                        (detailData.scores ?? []).map((s, i) => {
                          const pctStyle = getPercentageStyle(s.percentage);
                          return (
                            <TableRow key={s.studentId} className={`transition-colors ${i % 2 === 0 ? "" : "bg-muted/20"} hover:bg-muted/40`}>
                              <TableCell className="text-sm font-medium">{s.studentName ?? "Unknown"}</TableCell>
                              <TableCell className="text-sm text-center font-semibold">{s.score}</TableCell>
                              <TableCell className="text-sm text-center text-muted-foreground">{s.totalMarks}</TableCell>
                              <TableCell className="text-center">
                                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${pctStyle.bg} ${pctStyle.text} border ${pctStyle.border}`}>
                                  {Number(s.percentage ?? 0).toFixed(1)}%
                                </span>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
