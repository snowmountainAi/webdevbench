// src/pages/app/BatchManagement.tsx
//
// Batch management page with card grid and full CRUD.

import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import type { AppRole } from "@/auth";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
  Layers,
  Plus,
  Search,
  Pencil,
  Trash2,
  Users as UsersIcon,
  BookOpen,
  GraduationCap,
} from "lucide-react";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Batch {
  id: string;
  name: string;
  branchId: string | null;
  branchName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  teacherId: string | null;
  teacherName: string | null;
  examType: string;
  studentCount: number;
  isActive: boolean;
  createdAt: string | null;
}

interface BranchRecord {
  id: string;
  name: string;
}

interface SubjectRecord {
  id: string;
  name: string;
  examType: string;
}

interface TeacherRecord {
  id: string;
  fullName: string | null;
  email: string;
}

const SUBJECT_COLORS: Record<string, string> = {
  physics: "bg-blue-500/15 text-blue-600 border-blue-500/30",
  chemistry: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  mathematics: "bg-purple-500/15 text-purple-600 border-purple-500/30",
  biology: "bg-green-500/15 text-green-600 border-green-500/30",
  default: "bg-slate-500/15 text-slate-600 border-slate-500/30",
};

function getSubjectColor(name: string): string {
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(SUBJECT_COLORS)) {
    if (lower.includes(key)) return val;
  }
  return SUBJECT_COLORS.default;
}

const EXAM_BADGES: Record<string, string> = {
  JEE: "bg-orange-500/15 text-orange-600 border-orange-500/30",
  NEET: "bg-teal-500/15 text-teal-600 border-teal-500/30",
};

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function BatchManagement() {
  const user = useCurrentUser();
  const navigate = useNavigate();
  const role = user?.role ?? "student";
  const isAdmin = role === "superadmin" || role === "admin";

  const [batches, setBatches] = useState<Batch[]>([]);
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [examFilter, setExamFilter] = useState("all");

  // Dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [editBatch, setEditBatch] = useState<Batch | null>(null);
  const [deleteBatch, setDeleteBatch] = useState<Batch | null>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formBranch, setFormBranch] = useState("none");
  const [formSubject, setFormSubject] = useState("none");
  const [formTeacher, setFormTeacher] = useState("none");
  const [formExamType, setFormExamType] = useState("JEE");
  const [formSaving, setFormSaving] = useState(false);

  // ── Fetch batches ──────────────────────────────────────────
  const fetchBatches = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api<{ data: Batch[] }>("/api/batches");
      setBatches(res?.data ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load batches");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBranches = useCallback(async () => {
    try {
      const res = await api<{ data: BranchRecord[] }>("/api/branches");
      setBranches(res?.data ?? []);
    } catch { /* silent */ }
  }, []);

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await api<{ data: SubjectRecord[] }>("/api/subjects");
      setSubjects(res?.data ?? []);
    } catch { /* silent */ }
  }, []);

  const fetchTeachers = useCallback(async (branchId?: string) => {
    try {
      const params = new URLSearchParams({ role: "teacher" });
      if (branchId && branchId !== "none") params.set("branch_id", branchId);
      const res = await api<{ data: TeacherRecord[] }>(`/api/users?${params.toString()}`);
      setTeachers(res?.data ?? []);
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    void fetchBatches();
    void fetchBranches();
    void fetchSubjects();
    void fetchTeachers();
  }, [fetchBatches, fetchBranches, fetchSubjects, fetchTeachers]);

  // Re-fetch teachers when form branch changes
  useEffect(() => {
    if (createOpen || editBatch) {
      void fetchTeachers(formBranch === "none" ? undefined : formBranch);
    }
  }, [formBranch, createOpen, editBatch, fetchTeachers]);

  // ── Filtered batches ──────────────────────────────────────
  const filtered = batches.filter((b) => {
    const matchSearch = b.name.toLowerCase().includes(search.toLowerCase());
    const matchBranch = branchFilter === "all" || b.branchId === branchFilter;
    const matchExam = examFilter === "all" || b.examType === examFilter;
    // Teachers only see their own batches
    const matchTeacher = !isAdmin && role === "teacher" ? b.teacherId === user?.id : true;
    return matchSearch && matchBranch && matchExam && matchTeacher;
  });

  // ── CRUD handlers ──────────────────────────────────────────
  const handleCreate = async () => {
    if (!formName.trim()) { toast.error("Batch name is required"); return; }
    if (formBranch === "none") { toast.error("Branch is required"); return; }
    if (formSubject === "none") { toast.error("Subject is required"); return; }
    if (formTeacher === "none") { toast.error("Teacher is required"); return; }
    try {
      setFormSaving(true);
      await api("/api/batches", undefined, {
        method: "POST",
        body: JSON.stringify({
          name: formName.trim(),
          branch_id: formBranch,
          subject_id: formSubject,
          teacher_id: formTeacher,
          exam_type: formExamType,
        }),
      });
      toast.success("Batch created successfully");
      setCreateOpen(false);
      resetForm();
      void fetchBatches();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create batch");
    } finally {
      setFormSaving(false);
    }
  };

  const handleEdit = async () => {
    if (!editBatch) return;
    if (!formName.trim()) { toast.error("Batch name is required"); return; }
    if (formBranch === "none") { toast.error("Branch is required"); return; }
    if (formSubject === "none") { toast.error("Subject is required"); return; }
    if (formTeacher === "none") { toast.error("Teacher is required"); return; }
    try {
      setFormSaving(true);
      await api(`/api/batches/${editBatch.id}`, undefined, {
        method: "PUT",
        body: JSON.stringify({
          name: formName.trim(),
          branch_id: formBranch,
          subject_id: formSubject,
          teacher_id: formTeacher,
          exam_type: formExamType,
        }),
      });
      toast.success("Batch updated successfully");
      setEditBatch(null);
      resetForm();
      void fetchBatches();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update batch");
    } finally {
      setFormSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteBatch) return;
    try {
      setFormSaving(true);
      await api(`/api/batches/${deleteBatch.id}`, undefined, { method: "DELETE" });
      toast.success("Batch deleted");
      setDeleteBatch(null);
      void fetchBatches();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete batch");
    } finally {
      setFormSaving(false);
    }
  };

  const resetForm = () => {
    setFormName("");
    setFormBranch("none");
    setFormSubject("none");
    setFormTeacher("none");
    setFormExamType("JEE");
  };

  const openEdit = (b: Batch) => {
    setFormName(b.name);
    setFormBranch(b.branchId ?? "none");
    setFormSubject(b.subjectId ?? "none");
    setFormTeacher(b.teacherId ?? "none");
    setFormExamType(b.examType ?? "JEE");
    setEditBatch(b);
  };

  // ── Batch Form (shared between create/edit) ──────────────
  const BatchFormFields = () => (
    <div className="space-y-4 py-2">
      <div className="space-y-1.5">
        <Label>Batch Name *</Label>
        <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. JEE 2026 Physics Batch A" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Branch *</Label>
          <Select value={formBranch} onValueChange={setFormBranch}>
            <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select branch" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Select branch</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Exam Type *</Label>
          <Select value={formExamType} onValueChange={setFormExamType}>
            <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="JEE">JEE</SelectItem>
              <SelectItem value="NEET">NEET</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Subject *</Label>
          <Select value={formSubject} onValueChange={setFormSubject}>
            <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select subject" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Select subject</SelectItem>
              {subjects.map((s) => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Teacher *</Label>
          <Select value={formTeacher} onValueChange={setFormTeacher}>
            <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select teacher" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Select teacher</SelectItem>
              {teachers.map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.fullName ?? t.email}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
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
              <Layers className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Batch Management</h1>
          </div>
          <p className="text-muted-foreground text-sm ml-12">
            {isAdmin ? "Manage all batches" : "Your assigned batches"}
          </p>
        </div>
        {isAdmin && (
          <Button
            onClick={() => { resetForm(); setCreateOpen(true); }}
            className="rounded-xl shadow-md shadow-primary/20"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Create Batch
          </Button>
        )}
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search batches..." className="pl-9 rounded-xl" />
        </div>
        {branches.length > 0 && (
          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger className="w-[160px] rounded-xl"><SelectValue placeholder="All Branches" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Branches</SelectItem>
              {branches.map((b) => (<SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>))}
            </SelectContent>
          </Select>
        )}
        <Select value={examFilter} onValueChange={setExamFilter}>
          <SelectTrigger className="w-[130px] rounded-xl"><SelectValue placeholder="All Exams" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Exams</SelectItem>
            <SelectItem value="JEE">JEE</SelectItem>
            <SelectItem value="NEET">NEET</SelectItem>
          </SelectContent>
        </Select>
      </motion.div>

      {/* Card Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-5 space-y-3">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <div className="flex gap-2">
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-5 w-16" />
              </div>
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-20 text-center"
        >
          <div className="h-16 w-16 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
            <Layers className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-1">No batches found</h3>
          <p className="text-muted-foreground text-sm">
            {search || branchFilter !== "all" || examFilter !== "all"
              ? "Try adjusting your filters"
              : "Create your first batch to get started"}
          </p>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((batch, i) => (
            <motion.div
              key={batch.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.04 }}
              className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 hover:border-primary/30 cursor-pointer"
              onClick={() => void navigate(`/app/batches/${batch.id}`)}
            >
              {/* Decorative top accent */}
              <div className={cn(
                "h-1 w-full",
                batch.examType === "JEE" ? "bg-gradient-to-r from-orange-400 to-amber-500" :
                batch.examType === "NEET" ? "bg-gradient-to-r from-teal-400 to-cyan-500" :
                "bg-gradient-to-r from-indigo-400 to-purple-500"
              )} />

              <div className="p-5 space-y-3">
                {/* Batch name + admin actions */}
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-foreground text-sm leading-tight line-clamp-2">{batch.name}</h3>
                  {isAdmin && (
                    <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={(e) => { e.stopPropagation(); openEdit(batch); }}
                        title="Edit"
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:bg-destructive/10"
                        onClick={(e) => { e.stopPropagation(); setDeleteBatch(batch); }}
                        title="Delete"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>

                {/* Branch */}
                <p className="text-xs text-muted-foreground">{batch.branchName ?? "No branch"}</p>

                {/* Badges row */}
                <div className="flex flex-wrap gap-1.5">
                  {batch.subjectName && (
                    <Badge variant="outline" className={cn("text-[10px]", getSubjectColor(batch.subjectName))}>
                      <BookOpen className="h-2.5 w-2.5 mr-1" />
                      {batch.subjectName}
                    </Badge>
                  )}
                  <Badge variant="outline" className={cn("text-[10px] uppercase font-semibold", EXAM_BADGES[batch.examType] ?? EXAM_BADGES.JEE)}>
                    {batch.examType}
                  </Badge>
                </div>

                {/* Teacher + Student count */}
                <div className="flex items-center justify-between pt-1 border-t border-border/30">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <GraduationCap className="h-3 w-3" />
                    <span className="truncate max-w-[100px]">{batch.teacherName ?? "No teacher"}</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <UsersIcon className="h-3 w-3" />
                    <span>{batch.studentCount ?? 0}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* ═══ Create Batch Dialog ═══ */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Batch</DialogTitle>
            <DialogDescription>Set up a new batch for your coaching institute.</DialogDescription>
          </DialogHeader>
          <BatchFormFields />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleCreate()} disabled={formSaving}>
              {formSaving ? "Creating..." : "Create Batch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Edit Batch Dialog ═══ */}
      <Dialog open={!!editBatch} onOpenChange={(o) => { if (!o) { setEditBatch(null); resetForm(); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Batch</DialogTitle>
            <DialogDescription>Update details for {editBatch?.name ?? "this batch"}.</DialogDescription>
          </DialogHeader>
          <BatchFormFields />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditBatch(null); resetForm(); }}>Cancel</Button>
            <Button onClick={() => void handleEdit()} disabled={formSaving}>
              {formSaving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Confirmation ═══ */}
      <Dialog open={!!deleteBatch} onOpenChange={(o) => { if (!o) setDeleteBatch(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Batch</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <span className="font-semibold">{deleteBatch?.name}</span>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteBatch(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={formSaving}>
              {formSaving ? "Deleting..." : "Delete Batch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default BatchManagement;
