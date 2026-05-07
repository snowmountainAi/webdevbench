// src/pages/app/SubjectManagement.tsx
//
// Admin subject management page with full CRUD operations.

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BookOpen, Plus, Search, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Subject {
  id: string;
  name: string;
  examType: string;
  isActive?: boolean;
  createdAt: string | null;
}

const EXAM_BADGES: Record<string, string> = {
  JEE: "bg-orange-500/15 text-orange-600 border-orange-500/30",
  NEET: "bg-teal-500/15 text-teal-600 border-teal-500/30",
};

const STATUS_BADGE: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  inactive: "bg-gray-500/15 text-gray-500 border-gray-500/30",
};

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

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function SubjectManagement() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [editSubject, setEditSubject] = useState<Subject | null>(null);
  const [deleteSubject, setDeleteSubject] = useState<Subject | null>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formExamType, setFormExamType] = useState("JEE");
  const [formSaving, setFormSaving] = useState(false);

  // ── Fetch subjects ──────────────────────────────────────────
  const fetchSubjects = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api<{ data: Subject[] }>("/api/subjects");
      setSubjects(res?.data ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load subjects");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSubjects();
  }, [fetchSubjects]);

  // ── Filtered subjects ──────────────────────────────────────
  const filtered = subjects.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  // ── Create subject ──────────────────────────────────────────
  const handleCreate = async () => {
    if (!formName.trim()) {
      toast.error("Subject name is required");
      return;
    }
    try {
      setFormSaving(true);
      await api("/api/subjects", undefined, {
        method: "POST",
        body: JSON.stringify({ name: formName.trim(), exam_type: formExamType }),
      });
      toast.success("Subject created successfully");
      setCreateOpen(false);
      resetForm();
      void fetchSubjects();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create subject");
    } finally {
      setFormSaving(false);
    }
  };

  // ── Edit subject ──────────────────────────────────────────
  const handleEdit = async () => {
    if (!editSubject) return;
    if (!formName.trim()) {
      toast.error("Subject name is required");
      return;
    }
    try {
      setFormSaving(true);
      await api(`/api/subjects/${editSubject.id}`, undefined, {
        method: "PUT",
        body: JSON.stringify({ name: formName.trim(), exam_type: formExamType }),
      });
      toast.success("Subject updated successfully");
      setEditSubject(null);
      resetForm();
      void fetchSubjects();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update subject");
    } finally {
      setFormSaving(false);
    }
  };

  // ── Delete subject ──────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteSubject) return;
    try {
      setFormSaving(true);
      await api(`/api/subjects/${deleteSubject.id}`, undefined, { method: "DELETE" });
      toast.success("Subject deleted");
      setDeleteSubject(null);
      void fetchSubjects();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete subject");
    } finally {
      setFormSaving(false);
    }
  };

  const resetForm = () => {
    setFormName("");
    setFormExamType("JEE");
  };

  const openEdit = (s: Subject) => {
    setFormName(s.name);
    setFormExamType(s.examType);
    setEditSubject(s);
  };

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
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Subject Management</h1>
          </div>
          <p className="text-muted-foreground text-sm ml-12">Manage academic subjects</p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setCreateOpen(true);
          }}
          className="rounded-xl shadow-md shadow-primary/20"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          Add Subject
        </Button>
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subjects..."
            className="pl-9 rounded-xl"
          />
        </div>
      </motion.div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-sm overflow-hidden"
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Name</TableHead>
              <TableHead>Exam Type</TableHead>
              <TableHead className="hidden md:table-cell">Status</TableHead>
              <TableHead className="hidden lg:table-cell">Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={`skel-${i}`}>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell className="hidden lg:table-cell"><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-20 ml-auto" /></TableCell>
                  </TableRow>
                ))
              : filtered.length === 0
                ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                      {search ? "No subjects match your search" : "No subjects found. Add your first subject!"}
                    </TableCell>
                  </TableRow>
                )
                : filtered.map((s) => {
                  const statusLabel = s.isActive === false ? "inactive" : "active";
                  return (
                  <TableRow key={s.id} className="group">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Badge variant="outline" className={cn("text-xs font-medium", getSubjectColor(s.name))}>
                          {s.name}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("text-[10px] uppercase font-semibold", EXAM_BADGES[s.examType] ?? EXAM_BADGES.JEE)}>
                        {s.examType}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="outline" className={cn("text-[10px] capitalize", STATUS_BADGE[statusLabel])}>
                        {statusLabel}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                      {s.createdAt
                        ? new Date(s.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(s)} title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={() => setDeleteSubject(s)} title="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  );
                })}
          </TableBody>
        </Table>
      </motion.div>

      {/* ═══ Create Subject Dialog ═══ */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Subject</DialogTitle>
            <DialogDescription>Create a new academic subject for your coaching institute.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="cs-name">Subject Name *</Label>
              <Input id="cs-name" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Physics, Chemistry..." />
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
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleCreate()} disabled={formSaving}>
              {formSaving ? "Creating..." : "Create Subject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Edit Subject Dialog ═══ */}
      <Dialog open={!!editSubject} onOpenChange={(o) => { if (!o) { setEditSubject(null); resetForm(); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Subject</DialogTitle>
            <DialogDescription>Update details for {editSubject?.name ?? "this subject"}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="es-name">Subject Name *</Label>
              <Input id="es-name" value={formName} onChange={(e) => setFormName(e.target.value)} />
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
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditSubject(null); resetForm(); }}>Cancel</Button>
            <Button onClick={() => void handleEdit()} disabled={formSaving}>
              {formSaving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Confirmation ═══ */}
      <Dialog open={!!deleteSubject} onOpenChange={(o) => { if (!o) setDeleteSubject(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Subject</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <span className="font-semibold">{deleteSubject?.name}</span>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteSubject(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={formSaving}>
              {formSaving ? "Deleting..." : "Delete Subject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SubjectManagement;
