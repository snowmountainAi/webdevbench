import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  Plus,
  Layers,
  Edit3,
  Eye,
  ArrowLeft,
  UserPlus,
  Trash2,
  Loader2,
} from "lucide-react";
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/i18n";
import { useBatchStore } from "@/stores/batchStore";
import type { BatchRecord } from "@/stores/batchStore";
import { api } from "@/api";
import { useError } from "@/contexts/ErrorContext";

// ═══════════════════════════════════════════════════════════════════════════════
// Batch Form
// ═══════════════════════════════════════════════════════════════════════════════

interface BatchFormProps {
  batch?: BatchRecord | null;
  branches: { id: number; name: string }[];
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
  isEdit?: boolean;
}

function BatchForm({ batch, branches, onSubmit, onCancel, isEdit }: BatchFormProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(batch?.name ?? "");
  const [branchId, setBranchId] = useState(batch?.branchId ? String(batch.branchId) : "");
  const [description, setDescription] = useState(batch?.description ?? "");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || (!isEdit && !branchId)) return;
    setSubmitting(true);
    const data: Record<string, unknown> = {
      name: name.trim(),
      description: description.trim() || undefined,
    };
    if (!isEdit) data.branch_id = Number(branchId);
    void onSubmit(data).finally(() => setSubmitting(false));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>{t("batches.batchName")}</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("batches.batchName")} required />
      </div>
      {!isEdit && (
        <div className="space-y-2">
          <Label>{t("users.userBranch")}</Label>
          <Select value={branchId || "pick_branch"} onValueChange={(v) => setBranchId(v === "pick_branch" ? "" : v)}>
            <SelectTrigger><SelectValue placeholder={t("users.selectBranch")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pick_branch" disabled>{t("users.selectBranch")}</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-2">
        <Label>{t("batches.batchDescription")}</Label>
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("common.description")} />
      </div>
      <DialogFooter className="pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>{t("common.cancel")}</Button>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {isEdit ? t("common.save") : t("common.create")}
        </Button>
      </DialogFooter>
    </form>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Assign Student Dialog
// ═══════════════════════════════════════════════════════════════════════════════

function AssignStudentDialog({ batchId, branchId, open, onOpenChange }: { batchId: number; branchId: number | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useTranslation();
  const { showError } = useError();
  const assignStudent = useBatchStore((s) => s.assignStudent);
  const [students, setStudents] = useState<{ id: number; name: string; email: string }[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const params = new URLSearchParams({ role: "student", limit: "200" });
    if (branchId) params.set("branch_id", String(branchId));
    api<{ data: { id: number; name: string; email: string }[] }>(`/admin/users?${params}`)
      .then((res) => setStudents(res?.data ?? []))
      .catch(() => setStudents([]))
      .finally(() => setLoading(false));
  }, [open, branchId]);

  const handleAssign = async () => {
    if (!selectedId) return;
    setSubmitting(true);
    try {
      await assignStudent(batchId, Number(selectedId));
      toast.success(t("batches.studentAssigned"));
      onOpenChange(false);
      setSelectedId("");
    } catch (err) {
      showError(err, `POST /admin/batches/${batchId}/students`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("batches.assignStudent")}</DialogTitle>
          <DialogDescription>{t("batches.selectStudent")}</DialogDescription>
        </DialogHeader>
        {loading ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <Select value={selectedId || "pick_student"} onValueChange={(v) => setSelectedId(v === "pick_student" ? "" : v)}>
            <SelectTrigger><SelectValue placeholder={t("batches.selectStudent")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pick_student" disabled>{t("batches.selectStudent")}</SelectItem>
              {students.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>{s.name} ({s.email})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => void handleAssign()} disabled={!selectedId || submitting}>
            {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {t("batches.assignStudent")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Assign Teacher Dialog
// ═══════════════════════════════════════════════════════════════════════════════

function AssignTeacherDialog({ batchId, open, onOpenChange }: { batchId: number; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useTranslation();
  const { showError } = useError();
  const assignTeacher = useBatchStore((s) => s.assignTeacher);
  const [teachers, setTeachers] = useState<{ id: number; name: string; email: string }[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api<{ data: { id: number; name: string; email: string }[] }>(`/admin/users?role=teacher&limit=200`)
      .then((res) => setTeachers(res?.data ?? []))
      .catch(() => setTeachers([]))
      .finally(() => setLoading(false));
  }, [open]);

  const handleAssign = async () => {
    if (!selectedId || !subject.trim()) return;
    setSubmitting(true);
    try {
      await assignTeacher(batchId, Number(selectedId), subject.trim());
      toast.success(t("batches.teacherAssigned"));
      onOpenChange(false);
      setSelectedId("");
      setSubject("");
    } catch (err) {
      showError(err, `POST /admin/batches/${batchId}/teachers`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("batches.assignTeacher")}</DialogTitle>
          <DialogDescription>{t("batches.selectTeacher")}</DialogDescription>
        </DialogHeader>
        {loading ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <div className="space-y-4">
            <Select value={selectedId || "pick_teacher"} onValueChange={(v) => setSelectedId(v === "pick_teacher" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder={t("batches.selectTeacher")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pick_teacher" disabled>{t("batches.selectTeacher")}</SelectItem>
                {teachers.map((tc) => (
                  <SelectItem key={tc.id} value={String(tc.id)}>{tc.name} ({tc.email})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="space-y-2">
              <Label>{t("batches.subject")}</Label>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t("batches.subject")} required />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => void handleAssign()} disabled={!selectedId || !subject.trim() || submitting}>
            {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {t("batches.assignTeacher")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main Page
// ═══════════════════════════════════════════════════════════════════════════════

export default function BatchManagement() {
  const { t } = useTranslation();
  const { showError } = useError();
  const {
    batches, loading, branches, selectedBatch,
    fetchBatches, createBatch, updateBatch, fetchBatchDetails,
    removeStudent, removeTeacher, fetchBranches,
    filterBranchId, setFilterBranchId, setSelectedBatch,
  } = useBatchStore();

  const [showCreate, setShowCreate] = useState(false);
  const [editBatch, setEditBatch] = useState<BatchRecord | null>(null);
  const [showAssignStudent, setShowAssignStudent] = useState(false);
  const [showAssignTeacher, setShowAssignTeacher] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<{ type: "student" | "teacher"; id: number } | null>(null);

  useEffect(() => { void fetchBatches(); void fetchBranches(); }, [fetchBatches, fetchBranches]);
  useEffect(() => { void fetchBatches(); }, [filterBranchId, fetchBatches]);

  const handleCreate = useCallback(async (data: Record<string, unknown>) => {
    try {
      await createBatch(data as Parameters<typeof createBatch>[0]);
      toast.success(t("batches.batchCreated"));
      setShowCreate(false);
    } catch (err) {
      showError(err, "POST /admin/batches");
    }
  }, [createBatch, t, showError]);

  const handleEdit = useCallback(async (data: Record<string, unknown>) => {
    if (!editBatch) return;
    try {
      await updateBatch(editBatch.id, data as Parameters<typeof updateBatch>[1]);
      toast.success(t("batches.batchUpdated"));
      setEditBatch(null);
    } catch (err) {
      showError(err, `PUT /admin/batches/${editBatch.id}`);
    }
  }, [editBatch, updateBatch, t, showError]);

  const handleRemoveConfirm = useCallback(async () => {
    if (!confirmRemove || !selectedBatch) return;
    try {
      if (confirmRemove.type === "student") {
        await removeStudent(selectedBatch.id, confirmRemove.id);
        toast.success(t("batches.studentRemoved"));
      } else {
        await removeTeacher(selectedBatch.id, confirmRemove.id);
        toast.success(t("batches.teacherRemoved"));
      }
      setConfirmRemove(null);
    } catch (err) {
      showError(err, `DELETE /admin/batches/${selectedBatch.id}/${confirmRemove.type}s/${confirmRemove.id}`);
    }
  }, [confirmRemove, selectedBatch, removeStudent, removeTeacher, t, showError]);

  // ── Detail View ──────────────────────────────────────────────
  if (selectedBatch) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setSelectedBatch(null)} className="h-9 w-9">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{selectedBatch.name}</h1>
            <p className="text-sm text-muted-foreground">
              {selectedBatch.branchName ?? "—"} • {selectedBatch.description ?? ""}
            </p>
          </div>
        </div>

        {/* Students Section */}
        <div className="rounded-2xl border border-border/50 bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t("batches.studentsInBatch")} ({selectedBatch.students?.length ?? 0})</h2>
            <Button size="sm" onClick={() => setShowAssignStudent(true)} className="gap-1.5">
              <UserPlus className="w-4 h-4" />
              {t("batches.assignStudent")}
            </Button>
          </div>
          {(selectedBatch.students?.length ?? 0) === 0 ? (
            <p className="text-muted-foreground text-sm">{t("common.noData")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("common.email")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedBatch.students.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="text-muted-foreground">{s.email}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => setConfirmRemove({ type: "student", id: s.id })} className="text-destructive hover:text-destructive h-8 gap-1.5">
                        <Trash2 className="w-3.5 h-3.5" />{t("batches.removeStudent")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Teachers Section */}
        <div className="rounded-2xl border border-border/50 bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t("batches.teachersInBatch")} ({selectedBatch.teachers?.length ?? 0})</h2>
            <Button size="sm" onClick={() => setShowAssignTeacher(true)} className="gap-1.5">
              <UserPlus className="w-4 h-4" />
              {t("batches.assignTeacher")}
            </Button>
          </div>
          {(selectedBatch.teachers?.length ?? 0) === 0 ? (
            <p className="text-muted-foreground text-sm">{t("common.noData")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("common.email")}</TableHead>
                  <TableHead>{t("batches.subject")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedBatch.teachers.map((tc) => (
                  <TableRow key={`${tc.id}-${tc.subject}`}>
                    <TableCell className="font-medium">{tc.name}</TableCell>
                    <TableCell className="text-muted-foreground">{tc.email}</TableCell>
                    <TableCell><Badge variant="outline">{tc.subject}</Badge></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => setConfirmRemove({ type: "teacher", id: tc.id })} className="text-destructive hover:text-destructive h-8 gap-1.5">
                        <Trash2 className="w-3.5 h-3.5" />{t("batches.removeTeacher")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Assign Dialogs */}
        <AssignStudentDialog batchId={selectedBatch.id} branchId={selectedBatch.branchId} open={showAssignStudent} onOpenChange={setShowAssignStudent} />
        <AssignTeacherDialog batchId={selectedBatch.id} open={showAssignTeacher} onOpenChange={setShowAssignTeacher} />

        {/* Confirm Remove */}
        <Dialog open={!!confirmRemove} onOpenChange={(o) => { if (!o) setConfirmRemove(null); }}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="text-destructive">{confirmRemove?.type === "student" ? t("batches.removeStudent") : t("batches.removeTeacher")}</DialogTitle>
              <DialogDescription>{confirmRemove?.type === "student" ? t("batches.confirmRemoveStudent") : t("batches.confirmRemoveTeacher")}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmRemove(null)}>{t("common.cancel")}</Button>
              <Button variant="destructive" onClick={() => void handleRemoveConfirm()}>{t("common.confirm")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── List View ──────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Layers className="w-7 h-7 text-primary" />
            <span className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
              {t("nav.batchManagement")}
            </span>
          </h1>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white shadow-lg shadow-indigo-500/25">
          <Plus className="w-4 h-4" />
          {t("batches.createBatch")}
        </Button>
      </div>

      {/* Filter */}
      <div className="flex gap-3">
        <Select value={filterBranchId || "all_branches"} onValueChange={(v) => setFilterBranchId(v === "all_branches" ? "" : v)}>
          <SelectTrigger className="w-[200px]"><SelectValue placeholder={t("users.selectBranch")} /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all_branches">{t("common.all")} {t("nav.branches")}</SelectItem>
            {branches.map((b) => (
              <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border/50 overflow-hidden bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="font-semibold">{t("batches.batchName")}</TableHead>
              <TableHead className="font-semibold">{t("nav.branches")}</TableHead>
              <TableHead className="font-semibold">{t("nav.students")}</TableHead>
              <TableHead className="font-semibold">{t("nav.teachers")}</TableHead>
              <TableHead className="font-semibold text-right">{t("common.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : batches.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">{t("common.noData")}</TableCell>
              </TableRow>
            ) : (
              batches.map((batch) => (
                <TableRow key={batch.id} className="group hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium">{batch.name}</TableCell>
                  <TableCell className="text-muted-foreground">{batch.branchName ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-xs">{batch.studentCount ?? 0}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="text-xs">{batch.teacherCount ?? 0}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="sm" onClick={() => void fetchBatchDetails(batch.id)} className="h-8 gap-1.5">
                        <Eye className="w-3.5 h-3.5" />{t("common.view")}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditBatch(batch)} className="h-8 gap-1.5">
                        <Edit3 className="w-3.5 h-3.5" />{t("common.edit")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("batches.createBatch")}</DialogTitle>
            <DialogDescription>Create a new batch for a branch.</DialogDescription>
          </DialogHeader>
          <BatchForm branches={branches} onSubmit={handleCreate} onCancel={() => setShowCreate(false)} />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editBatch} onOpenChange={(o) => { if (!o) setEditBatch(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("batches.editBatch")}</DialogTitle>
            <DialogDescription>Update batch information.</DialogDescription>
          </DialogHeader>
          {editBatch && (
            <BatchForm batch={editBatch} branches={branches} onSubmit={handleEdit} onCancel={() => setEditBatch(null)} isEdit />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}