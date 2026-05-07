// src/pages/app/BatchDetail.tsx
//
// Batch detail page with enrolled students and add/remove functionality.

import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { motion } from "framer-motion";
import { api } from "@/api";
import { useCurrentUser } from "@/auth";
import type { AppRole } from "@/auth";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  Users as UsersIcon,
  BookOpen,
  GraduationCap,
  Building2,
  Plus,
  Trash2,
  Search,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface BatchDetailData {
  id: string;
  name: string;
  branchId: string | null;
  subjectId: string | null;
  teacherId: string | null;
  examType: string;
  isActive: boolean;
  createdAt: string | null;
  studentCount: number;
  subject?: { id: string; name: string; examType: string };
  teacher?: { id: string; fullName: string; email: string };
  branch?: { id: string; name: string };
}

interface Student {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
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

function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  return name.split(" ").map((n) => n[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function BatchDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = useCurrentUser();
  const role = user?.role ?? "student";
  const isAdmin = role === "superadmin" || role === "admin";

  const [batch, setBatch] = useState<BatchDetailData | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentsLoading, setStudentsLoading] = useState(true);

  // Add students dialog
  const [addOpen, setAddOpen] = useState(false);
  const [availableStudents, setAvailableStudents] = useState<Student[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [addSearch, setAddSearch] = useState("");
  const [addLoading, setAddLoading] = useState(false);
  const [addSaving, setAddSaving] = useState(false);

  // Remove student dialog
  const [removeStudent, setRemoveStudent] = useState<Student | null>(null);
  const [removeSaving, setRemoveSaving] = useState(false);

  // ── Fetch batch detail ──────────────────────────────────
  const fetchBatch = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const res = await api<BatchDetailData>(`/api/batches/${id}`);
      setBatch(res ?? null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load batch");
    } finally {
      setLoading(false);
    }
  }, [id]);

  // ── Fetch enrolled students ─────────────────────────────
  const fetchStudents = useCallback(async () => {
    if (!id) return;
    try {
      setStudentsLoading(true);
      const res = await api<{ data: Student[] }>(`/api/batches/${id}/students`);
      setStudents(res?.data ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load students");
    } finally {
      setStudentsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchBatch();
    void fetchStudents();
  }, [fetchBatch, fetchStudents]);

  // ── Fetch available students for add dialog ─────────────
  const fetchAvailableStudents = useCallback(async () => {
    if (!batch) return;
    try {
      setAddLoading(true);
      const params = new URLSearchParams({ role: "student" });
      if (batch.branchId) params.set("branch_id", batch.branchId);
      const res = await api<{ data: Student[] }>(`/api/users?${params.toString()}`);
      const enrolledIds = new Set(students.map((s) => s.id));
      setAvailableStudents((res?.data ?? []).filter((s) => !enrolledIds.has(s.id)));
    } catch {
      toast.error("Failed to load available students");
    } finally {
      setAddLoading(false);
    }
  }, [batch, students]);

  const handleOpenAdd = () => {
    setSelectedStudents(new Set());
    setAddSearch("");
    setAddOpen(true);
    void fetchAvailableStudents();
  };

  // ── Add students ────────────────────────────────────────
  const handleAddStudents = async () => {
    if (selectedStudents.size === 0) { toast.error("Select at least one student"); return; }
    try {
      setAddSaving(true);
      await api(`/api/batches/${id}/students`, undefined, {
        method: "POST",
        body: JSON.stringify({ student_ids: Array.from(selectedStudents) }),
      });
      toast.success(`${selectedStudents.size} student(s) added`);
      setAddOpen(false);
      setSelectedStudents(new Set());
      void fetchStudents();
      void fetchBatch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add students");
    } finally {
      setAddSaving(false);
    }
  };

  // ── Remove student ──────────────────────────────────────
  const handleRemoveStudent = async () => {
    if (!removeStudent || !id) return;
    try {
      setRemoveSaving(true);
      await api(`/api/batches/${id}/students/${removeStudent.id}`, undefined, { method: "DELETE" });
      toast.success("Student removed from batch");
      setRemoveStudent(null);
      void fetchStudents();
      void fetchBatch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove student");
    } finally {
      setRemoveSaving(false);
    }
  };

  const toggleStudent = (studentId: string) => {
    setSelectedStudents((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const filteredAvailable = availableStudents.filter((s) => {
    const q = addSearch.toLowerCase();
    return (s.fullName?.toLowerCase().includes(q) ?? false) || s.email.toLowerCase().includes(q);
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" className="gap-2" onClick={() => void navigate(ROUTES.BATCHES)}>
          <ArrowLeft className="h-4 w-4" /> Back to Batches
        </Button>
        <div className="text-center py-20">
          <p className="text-muted-foreground">Batch not found.</p>
        </div>
      </div>
    );
  }

  const subjectName = batch.subject?.name ?? null;
  const teacherName = batch.teacher?.fullName ?? null;
  const branchName = batch.branch?.name ?? null;
  const statusLabel = batch.isActive === false ? "Inactive" : "Active";

  return (
    <div className="space-y-6">
      {/* Back button */}
      <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
        <Button variant="ghost" className="gap-2 -ml-2" onClick={() => void navigate(ROUTES.BATCHES)}>
          <ArrowLeft className="h-4 w-4" /> Back to Batches
        </Button>
      </motion.div>

      {/* Batch info header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm p-6"
      >
        <div className="absolute top-0 right-0 w-40 h-40 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-foreground mb-3">{batch.name}</h1>
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Building2 className="h-4 w-4" />
              <span>{branchName ?? "No branch"}</span>
            </div>
            {subjectName && (
              <Badge variant="outline" className={cn("text-xs", getSubjectColor(subjectName))}>
                <BookOpen className="h-3 w-3 mr-1" />
                {subjectName}
              </Badge>
            )}
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <GraduationCap className="h-4 w-4" />
              <span>{teacherName ?? "No teacher"}</span>
            </div>
            <Badge variant="outline" className={cn("text-xs uppercase font-semibold", EXAM_BADGES[batch.examType] ?? EXAM_BADGES.JEE)}>
              {batch.examType}
            </Badge>
          </div>
        </div>
      </motion.div>

      {/* Stats row */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
        className="grid grid-cols-2 sm:grid-cols-3 gap-4"
      >
        <div className="rounded-2xl border border-border/50 bg-gradient-to-br from-blue-500/10 to-blue-500/5 p-4">
          <p className="text-sm text-muted-foreground">Total Students</p>
          <p className="text-2xl font-bold text-foreground mt-1">{students.length}</p>
        </div>
        <div className="rounded-2xl border border-border/50 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 p-4">
          <p className="text-sm text-muted-foreground">Batch Status</p>
          <p className="text-2xl font-bold text-foreground mt-1 capitalize">{statusLabel}</p>
        </div>
      </motion.div>

      {/* Enrolled Students */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <UsersIcon className="h-5 w-5 text-primary" />
            Enrolled Students
          </h2>
          {isAdmin && (
            <Button onClick={handleOpenAdd} className="rounded-xl shadow-md shadow-primary/20" size="sm">
              <UserPlus className="h-4 w-4 mr-1.5" />
              Add Students
            </Button>
          )}
        </div>

        <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead className="hidden sm:table-cell">Email</TableHead>
                <TableHead className="hidden md:table-cell">Phone</TableHead>
                {isAdmin && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {studentsLoading
                ? Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={`skel-${i}`}>
                      <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                      <TableCell className="hidden sm:table-cell"><Skeleton className="h-5 w-40" /></TableCell>
                      <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-28" /></TableCell>
                      {isAdmin && <TableCell><Skeleton className="h-5 w-16 ml-auto" /></TableCell>}
                    </TableRow>
                  ))
                : students.length === 0
                  ? (
                    <TableRow>
                      <TableCell colSpan={isAdmin ? 4 : 3} className="h-32 text-center text-muted-foreground">
                        No students enrolled yet
                      </TableCell>
                    </TableRow>
                  )
                  : students.map((s) => (
                    <TableRow key={s.id} className="group">
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center text-xs font-semibold text-muted-foreground shrink-0">
                            {getInitials(s.fullName)}
                          </div>
                          <span className="font-medium text-sm truncate max-w-[140px]">{s.fullName ?? "—"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">{s.email}</TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">{s.phone ?? "—"}</TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10"
                            onClick={() => setRemoveStudent(s)}
                            title="Remove"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      </motion.div>

      {/* ═══ Add Students Dialog ═══ */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Students to Batch</DialogTitle>
            <DialogDescription>Select students to enroll in {batch.name}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={addSearch}
                onChange={(e) => setAddSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="pl-9 rounded-xl"
              />
            </div>
            <ScrollArea className="h-[280px] rounded-xl border border-border/50 p-1">
              {addLoading ? (
                <div className="space-y-2 p-2">
                  {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : filteredAvailable.length === 0 ? (
                <div className="flex items-center justify-center h-full text-sm text-muted-foreground py-10">
                  {addSearch ? "No matching students found" : "No available students"}
                </div>
              ) : (
                <div className="space-y-0.5 p-1">
                  {filteredAvailable.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => toggleStudent(s.id)}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors",
                        selectedStudents.has(s.id)
                          ? "bg-primary/10 border border-primary/20"
                          : "hover:bg-muted/60"
                      )}
                    >
                      <Checkbox checked={selectedStudents.has(s.id)} className="pointer-events-none" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{s.fullName ?? s.email}</p>
                        <p className="text-xs text-muted-foreground truncate">{s.email}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
            {selectedStudents.size > 0 && (
              <p className="text-sm text-primary font-medium">{selectedStudents.size} student(s) selected</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleAddStudents()} disabled={addSaving || selectedStudents.size === 0}>
              {addSaving ? "Adding..." : `Add ${selectedStudents.size} Student(s)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Remove Student Confirmation ═══ */}
      <Dialog open={!!removeStudent} onOpenChange={(o) => { if (!o) setRemoveStudent(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Student</DialogTitle>
            <DialogDescription>
              Remove <span className="font-semibold">{removeStudent?.fullName ?? removeStudent?.email}</span> from this batch?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveStudent(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleRemoveStudent()} disabled={removeSaving}>
              {removeSaving ? "Removing..." : "Remove Student"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default BatchDetail;
