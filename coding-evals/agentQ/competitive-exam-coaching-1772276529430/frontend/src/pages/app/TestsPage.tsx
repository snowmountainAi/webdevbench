// src/pages/app/TestsPage.tsx
//
// Tests & Scores page — role-specific views for managing tests.

import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  FileText,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  CalendarIcon,
  ClipboardList,
  Eye,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  BarChart3,
  TrendingUp,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface TestItem {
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
  createdAt: string | null;
  updatedAt: string | null;
}

interface BatchOption {
  id: string;
  name: string;
  subjectId: string | null;
  subjectName: string | null;
}

interface SubjectOption {
  id: string;
  name: string;
}

interface RecentScore {
  testId: string;
  testName: string;
  subjectName: string;
  testDate: string | null;
  studentId: string;
  studentName: string;
  marksObtained: string;
  maxMarks: number;
  percentage: number;
}

interface ComparisonData {
  subject_name: string;
  student_avg: number;
  batch_avg: number;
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

function getScoreBadgeClasses(pct: number): string {
  if (pct >= 75) return "bg-emerald-500/15 text-emerald-600 border-emerald-500/30";
  if (pct >= 40) return "bg-amber-500/15 text-amber-600 border-amber-500/30";
  return "bg-red-500/15 text-red-600 border-red-500/30";
}

function getStatusBadgeClasses(status: string): string {
  if (status === "finalized") return "bg-emerald-500/15 text-emerald-600 border-emerald-500/30";
  return "bg-amber-500/15 text-amber-600 border-amber-500/30";
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEACHER VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function TeacherTestsView() {
  const user = useCurrentUser();
  const navigate = useNavigate();

  // Data states
  const [tests, setTests] = useState<TestItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filter states
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [filterBatch, setFilterBatch] = useState<string>("all");
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Dialog states
  const [showCreate, setShowCreate] = useState(false);
  const [editingTest, setEditingTest] = useState<TestItem | null>(null);
  const [deleteTest, setDeleteTest] = useState<TestItem | null>(null);
  const [finalizeTest, setFinalizeTest] = useState<TestItem | null>(null);

  // Form states
  const [formBatch, setFormBatch] = useState<string>("");
  const [formSubject, setFormSubject] = useState<string>("");
  const [formName, setFormName] = useState("");
  const [formMaxMarks, setFormMaxMarks] = useState("");
  const [formDate, setFormDate] = useState<Date | undefined>(undefined);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const limit = 20;

  // Fetch batches and subjects
  useEffect(() => {
    const fetchFilters = async () => {
      try {
        const [batchRes, subjectRes] = await Promise.all([
          api<{ data: BatchOption[] }>("/api/batches"),
          api<{ data: SubjectOption[] }>("/api/subjects"),
        ]);
        setBatches(batchRes?.data ?? []);
        setSubjects(subjectRes?.data ?? []);
      } catch (err) {
        console.error("Error fetching filters:", err);
      }
    };
    fetchFilters();
  }, []);

  // Fetch tests
  const fetchTests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterBatch !== "all") params.set("batch_id", filterBatch);
      if (filterSubject !== "all") params.set("subject_id", filterSubject);
      if (filterStatus !== "all") params.set("status", filterStatus);
      params.set("page", String(page));
      params.set("limit", String(limit));
      const res = await api<{ data: TestItem[]; total: number }>(`/api/tests?${params.toString()}`);
      setTests(res?.data ?? []);
      setTotal(res?.total ?? 0);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to load tests");
    } finally {
      setLoading(false);
    }
  }, [filterBatch, filterSubject, filterStatus, page]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  // Auto-populate subject from batch
  useEffect(() => {
    if (formBatch) {
      const batch = batches.find((b) => b.id === formBatch);
      if (batch?.subjectId) {
        setFormSubject(batch.subjectId);
      }
    }
  }, [formBatch, batches]);

  // Create test
  const handleCreate = async () => {
    if (!formBatch || !formSubject || !formName.trim() || !formMaxMarks || !formDate) {
      toast.error("Please fill in all fields");
      return;
    }
    setFormSubmitting(true);
    try {
      await api("/api/tests", undefined, {
        method: "POST",
        body: JSON.stringify({
          batch_id: formBatch,
          subject_id: formSubject,
          name: formName.trim(),
          max_marks: Number(formMaxMarks),
          test_date: format(formDate, "yyyy-MM-dd"),
        }),
      });
      toast.success("Test created successfully");
      setShowCreate(false);
      resetForm();
      fetchTests();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to create test");
    } finally {
      setFormSubmitting(false);
    }
  };

  // Edit test
  const handleEdit = async () => {
    if (!editingTest || !formName.trim() || !formMaxMarks || !formDate) {
      toast.error("Please fill in all fields");
      return;
    }
    setFormSubmitting(true);
    try {
      await api(`/api/tests/${editingTest.id}`, undefined, {
        method: "PUT",
        body: JSON.stringify({
          name: formName.trim(),
          max_marks: Number(formMaxMarks),
          test_date: format(formDate, "yyyy-MM-dd"),
        }),
      });
      toast.success("Test updated successfully");
      setEditingTest(null);
      resetForm();
      fetchTests();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to update test");
    } finally {
      setFormSubmitting(false);
    }
  };

  // Delete test
  const handleDelete = async () => {
    if (!deleteTest) return;
    setDeleting(true);
    try {
      await api(`/api/tests/${deleteTest.id}`, undefined, { method: "DELETE" });
      toast.success("Test deleted successfully");
      setDeleteTest(null);
      fetchTests();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to delete test");
    } finally {
      setDeleting(false);
    }
  };

  // Finalize test
  const handleFinalize = async () => {
    if (!finalizeTest) return;
    setFinalizing(true);
    try {
      await api(`/api/tests/${finalizeTest.id}/finalize`, undefined, { method: "PUT" });
      toast.success("Test finalized! Notifications sent for low scores.");
      setFinalizeTest(null);
      fetchTests();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to finalize test");
    } finally {
      setFinalizing(false);
    }
  };

  const resetForm = () => {
    setFormBatch("");
    setFormSubject("");
    setFormName("");
    setFormMaxMarks("");
    setFormDate(undefined);
  };

  const openEditDialog = (t: TestItem) => {
    setFormName(t.name);
    setFormMaxMarks(String(t.maxMarks));
    setFormDate(t.testDate ? new Date(t.testDate) : undefined);
    setEditingTest(t);
  };

  const totalPages = Math.ceil(total / limit);
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });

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
        <div className="relative flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg">
            <FileText className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">Tests & Scores</h1>
            <p className="text-purple-100 text-sm mt-0.5">
              {today} · {user?.fullName ?? "Teacher"}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Filters + Create */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.1 }}
        className="flex flex-wrap gap-3 items-end"
      >
        <div className="min-w-[160px]">
          <Label className="text-xs text-muted-foreground mb-1 block">Batch</Label>
          <Select value={filterBatch} onValueChange={(v) => { setFilterBatch(v); setPage(1); }}>
            <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="All Batches" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Batches</SelectItem>
              {batches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-[160px]">
          <Label className="text-xs text-muted-foreground mb-1 block">Subject</Label>
          <Select value={filterSubject} onValueChange={(v) => { setFilterSubject(v); setPage(1); }}>
            <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder="All Subjects" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-[140px]">
          <Label className="text-xs text-muted-foreground mb-1 block">Status</Label>
          <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
            <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="finalized">Finalized</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="ml-auto">
          <Button className="h-10 rounded-xl gap-2 shadow-lg shadow-primary/25" onClick={() => { resetForm(); setShowCreate(true); }}>
            <Plus className="h-4 w-4" /> Create Test
          </Button>
        </div>
      </motion.div>

      {/* Tests Table */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.15 }}
        className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden"
      >
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : tests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <FileText className="h-12 w-12 mb-3 opacity-40" />
            <p className="text-lg font-medium">No tests found</p>
            <p className="text-sm">Create your first test to get started</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead>Batch</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-center">Max Marks</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tests.map((t, i) => (
                <motion.tr
                  key={t.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: i * 0.03 }}
                  className="group hover:bg-muted/30 transition-colors"
                >
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell className="text-muted-foreground">{t.batchName ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{t.subjectName ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateDD(t.testDate)}</TableCell>
                  <TableCell className="text-center">{t.maxMarks}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className={cn("text-xs capitalize", getStatusBadgeClasses(t.status))}>
                      {t.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {t.status === "draft" ? (
                        <>
                          <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => openEditDialog(t)}>
                            <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 px-2 text-xs text-red-500 hover:text-red-600" onClick={() => setDeleteTest(t)}>
                            <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                          </Button>
                          <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={() => navigate(`/app/tests/${t.id}/scores`)}>
                            <ClipboardList className="h-3.5 w-3.5 mr-1" /> Enter Scores
                          </Button>
                          <Button size="sm" className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setFinalizeTest(t)}>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Finalize
                          </Button>
                        </>
                      ) : (
                        <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={() => navigate(`/app/tests/${t.id}/scores`)}>
                          <Eye className="h-3.5 w-3.5 mr-1" /> View Scores
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </motion.tr>
              ))}
            </TableBody>
          </Table>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-border/50">
            <p className="text-sm text-muted-foreground">
              Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create New Test</DialogTitle>
            <DialogDescription>Fill in the test details below.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-sm">Batch *</Label>
              <Select value={formBatch || "placeholder"} onValueChange={(v) => setFormBatch(v === "placeholder" ? "" : v)}>
                <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue placeholder="Select batch" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="placeholder" disabled>Select batch</SelectItem>
                  {batches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm">Subject *</Label>
              <Select value={formSubject || "placeholder"} onValueChange={(v) => setFormSubject(v === "placeholder" ? "" : v)}>
                <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue placeholder="Select subject" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="placeholder" disabled>Select subject</SelectItem>
                  {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm">Test Name *</Label>
              <Input className="mt-1.5 rounded-xl" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Unit Test 1 - Physics" />
            </div>
            <div>
              <Label className="text-sm">Max Marks *</Label>
              <Input className="mt-1.5 rounded-xl" type="number" min={1} value={formMaxMarks} onChange={(e) => setFormMaxMarks(e.target.value)} placeholder="e.g. 100" />
            </div>
            <div>
              <Label className="text-sm">Test Date *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full mt-1.5 rounded-xl justify-start text-left font-normal", !formDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formDate ? format(formDate, "dd/MM/yyyy") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={formDate} onSelect={setFormDate} initialFocus />
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={formSubmitting}>
              {formSubmitting ? "Creating..." : "Create Test"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editingTest} onOpenChange={() => { setEditingTest(null); resetForm(); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Test</DialogTitle>
            <DialogDescription>Update the test details.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-sm">Test Name *</Label>
              <Input className="mt-1.5 rounded-xl" value={formName} onChange={(e) => setFormName(e.target.value)} />
            </div>
            <div>
              <Label className="text-sm">Max Marks *</Label>
              <Input className="mt-1.5 rounded-xl" type="number" min={1} value={formMaxMarks} onChange={(e) => setFormMaxMarks(e.target.value)} />
            </div>
            <div>
              <Label className="text-sm">Test Date *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full mt-1.5 rounded-xl justify-start text-left font-normal", !formDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formDate ? format(formDate, "dd/MM/yyyy") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={formDate} onSelect={setFormDate} initialFocus />
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditingTest(null); resetForm(); }}>Cancel</Button>
            <Button onClick={handleEdit} disabled={formSubmitting}>
              {formSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTest} onOpenChange={() => setDeleteTest(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Test?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &quot;{deleteTest?.name}&quot; and all associated scores. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Finalize Confirmation */}
      <AlertDialog open={!!finalizeTest} onOpenChange={() => setFinalizeTest(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" /> Finalize Test?
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">Once finalized, scores cannot be edited. Students and parents will be notified of low scores below 40%.</span>
              <span className="block font-semibold text-foreground">Continue finalizing &quot;{finalizeTest?.name}&quot;?</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleFinalize} disabled={finalizing} className="bg-emerald-600 text-white hover:bg-emerald-700">
              {finalizing ? "Finalizing..." : "Yes, Finalize"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function AdminTestsView() {
  const [tests, setTests] = useState<TestItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const navigate = useNavigate();
  const limit = 20;

  const fetchTests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterStatus !== "all") params.set("status", filterStatus);
      params.set("page", String(page));
      params.set("limit", String(limit));
      const res = await api<{ data: TestItem[]; total: number }>(`/api/tests?${params.toString()}`);
      setTests(res?.data ?? []);
      setTotal(res?.total ?? 0);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to load tests");
    } finally {
      setLoading(false);
    }
  }, [filterStatus, page]);

  useEffect(() => { fetchTests(); }, [fetchTests]);

  const totalPages = Math.ceil(total / limit);
  const draftCount = tests.filter((t) => t.status === "draft").length;
  const finalizedCount = tests.filter((t) => t.status === "finalized").length;

  const summaryStats = [
    { label: "Total Tests", value: String(total), icon: FileText, gradient: "from-blue-500/10 to-blue-500/5", iconBg: "bg-blue-500/15 text-blue-600" },
    { label: "Draft", value: String(draftCount), icon: Pencil, gradient: "from-amber-500/10 to-amber-500/5", iconBg: "bg-amber-500/15 text-amber-600" },
    { label: "Finalized", value: String(finalizedCount), icon: CheckCircle2, gradient: "from-emerald-500/10 to-emerald-500/5", iconBg: "bg-emerald-500/15 text-emerald-600" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 p-6 lg:p-8 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="relative flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg">
            <BarChart3 className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">Test Management</h1>
            <p className="text-blue-100 text-sm mt-0.5">Monitor all tests across batches</p>
          </div>
        </div>
      </motion.div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {summaryStats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.06 }}
              className={cn("group relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br p-5 shadow-sm transition-all duration-300 hover:shadow-lg", stat.gradient)}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                  <p className="text-2xl font-bold text-foreground mt-1">{stat.value}</p>
                </div>
                <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center", stat.iconBg)}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex gap-3 items-end">
        <div className="min-w-[140px]">
          <Label className="text-xs text-muted-foreground mb-1 block">Status</Label>
          <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
            <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="finalized">Finalized</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
          </div>
        ) : tests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <FileText className="h-12 w-12 mb-3 opacity-40" />
            <p className="text-lg font-medium">No tests found</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead>Batch</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-center">Max Marks</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tests.map((t, i) => (
                <motion.tr
                  key={t.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: i * 0.03 }}
                  className="hover:bg-muted/30 transition-colors"
                >
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell className="text-muted-foreground">{t.batchName ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{t.subjectName ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateDD(t.testDate)}</TableCell>
                  <TableCell className="text-center">{t.maxMarks}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className={cn("text-xs capitalize", getStatusBadgeClasses(t.status))}>{t.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={() => navigate(`/app/tests/${t.id}/scores`)}>
                      <Eye className="h-3.5 w-3.5 mr-1" /> View Scores
                    </Button>
                  </TableCell>
                </motion.tr>
              ))}
            </TableBody>
          </Table>
        )}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-border/50">
            <p className="text-sm text-muted-foreground">Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STUDENT VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function StudentScoresView() {
  const user = useCurrentUser();
  const [scores, setScores] = useState<RecentScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [comparison, setComparison] = useState<ComparisonData[]>([]);
  const [filterSubject, setFilterSubject] = useState<string>("all");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [scoresRes, compRes] = await Promise.all([
          api<{ data: RecentScore[] }>("/api/tests/recent-scores"),
          user?.id ? api<{ data: ComparisonData[] }>(`/api/performance/student/${user.id}/comparison`).catch(() => ({ data: [] })) : Promise.resolve({ data: [] as ComparisonData[] }),
        ]);
        setScores(scoresRes?.data ?? []);
        setComparison(compRes?.data ?? []);
      } catch (err: any) {
        toast.error(err?.message ?? "Failed to load scores");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user?.id]);

  const subjectNames = useMemo(() => [...new Set(scores.map((s) => s.subjectName))], [scores]);
  const filteredScores = filterSubject === "all" ? scores : scores.filter((s) => s.subjectName === filterSubject);

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-500 p-6 lg:p-8 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="relative flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg">
            <BookOpen className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">My Test Scores</h1>
            <p className="text-emerald-100 text-sm mt-0.5">{user?.fullName ?? "Student"}</p>
          </div>
        </div>
      </motion.div>

      {/* Subject Filter */}
      <div className="flex items-end gap-3">
        <div className="min-w-[180px]">
          <Label className="text-xs text-muted-foreground mb-1 block">Filter by Subject</Label>
          <Select value={filterSubject} onValueChange={setFilterSubject}>
            <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjectNames.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Score Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      ) : filteredScores.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <BookOpen className="h-12 w-12 mb-3 opacity-40" />
          <p className="text-lg font-medium">No test scores yet</p>
          <p className="text-sm">Your scores will appear here after tests are finalized</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredScores.map((s, i) => {
            const pct = s.percentage;
            const comp = comparison.find((c) => c.subject_name === s.subjectName);
            return (
              <motion.div
                key={`${s.testId}-${s.studentId}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
              >
                <Card className="rounded-2xl border-border/50 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden">
                  <div className={cn("h-1.5", pct >= 75 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500")} />
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-foreground truncate">{s.testName}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">{s.subjectName} · {formatDateDD(s.testDate)}</p>
                      </div>
                      <Badge variant="outline" className={cn("text-xs font-bold shrink-0 ml-2", getScoreBadgeClasses(pct))}>
                        {pct.toFixed(1)}%
                      </Badge>
                    </div>
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-3xl font-bold text-foreground">
                          {s.marksObtained}<span className="text-lg text-muted-foreground font-normal">/{s.maxMarks}</span>
                        </p>
                      </div>
                      {comp && (
                        <div className="text-right">
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Batch Avg</p>
                          <p className="text-sm font-semibold text-muted-foreground">{comp.batch_avg.toFixed(1)}%</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PARENT VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function ParentScoresView() {
  const user = useCurrentUser();
  const [scores, setScores] = useState<RecentScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterSubject, setFilterSubject] = useState<string>("all");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await api<{ data: RecentScore[] }>("/api/tests/recent-scores");
        setScores(res?.data ?? []);
      } catch (err: any) {
        toast.error(err?.message ?? "Failed to load scores");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const subjectNames = useMemo(() => [...new Set(scores.map((s) => s.subjectName))], [scores]);
  const filteredScores = filterSubject === "all" ? scores : scores.filter((s) => s.subjectName === filterSubject);
  const hasLowScores = scores.some((s) => s.percentage < 40);

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-500 p-6 lg:p-8 text-white shadow-xl"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="relative flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg">
            <BookOpen className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">Your Child's Test Scores</h1>
            <p className="text-amber-100 text-sm mt-0.5">{user?.fullName ?? "Parent"}</p>
          </div>
        </div>
      </motion.div>

      {/* Low Score Alert */}
      {hasLowScores && !loading && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
            <p className="text-sm text-red-600 font-medium">
              Your child has scored below 40% in recent tests. Please review the scores below.
            </p>
          </div>
        </motion.div>
      )}

      {/* Subject Filter */}
      <div className="flex items-end gap-3">
        <div className="min-w-[180px]">
          <Label className="text-xs text-muted-foreground mb-1 block">Filter by Subject</Label>
          <Select value={filterSubject} onValueChange={setFilterSubject}>
            <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjectNames.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Score Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      ) : filteredScores.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <BookOpen className="h-12 w-12 mb-3 opacity-40" />
          <p className="text-lg font-medium">No test scores yet</p>
          <p className="text-sm">Your child's scores will appear here</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredScores.map((s, i) => {
            const pct = s.percentage;
            return (
              <motion.div
                key={`${s.testId}-${s.studentId}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
              >
                <Card className="rounded-2xl border-border/50 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden">
                  <div className={cn("h-1.5", pct >= 75 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500")} />
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-foreground truncate">{s.testName}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">{s.subjectName} · {formatDateDD(s.testDate)}</p>
                        <p className="text-xs text-muted-foreground">{s.studentName}</p>
                      </div>
                      <Badge variant="outline" className={cn("text-xs font-bold shrink-0 ml-2", getScoreBadgeClasses(pct))}>
                        {pct.toFixed(1)}%
                      </Badge>
                    </div>
                    <p className="text-3xl font-bold text-foreground">
                      {s.marksObtained}<span className="text-lg text-muted-foreground font-normal">/{s.maxMarks}</span>
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN EXPORT
// ═══════════════════════════════════════════════════════════════════════════════

export function TestsPage() {
  const user = useCurrentUser();
  const role = user?.role ?? "student";

  if (role === "teacher") return <TeacherTestsView />;
  if (role === "admin" || role === "superadmin") return <AdminTestsView />;
  if (role === "parent") return <ParentScoresView />;
  return <StudentScoresView />;
}

export default TestsPage;
