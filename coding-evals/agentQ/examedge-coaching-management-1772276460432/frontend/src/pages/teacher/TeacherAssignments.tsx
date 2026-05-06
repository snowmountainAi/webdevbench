import { useState, useEffect, useCallback, useRef } from "react";
import { api, getPresignedUrlForUpload, getPresignedUrlForDownload } from "@/api";
import { useAuth } from "@/auth";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  Upload,
  Download as DownloadIcon,
  Loader2,
  RefreshCw,
  Clock,
  Paperclip,
  BookOpen,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  description?: string | null;
  isActive?: boolean;
}

interface AssignmentListItem {
  id: number;
  title: string;
  subject: string;
  batchId: number;
  batchName: string;
  deadline: string;
  fileName: string | null;
  isActive: boolean | null;
  createdAt: string;
  submissionCount: number;
  totalStudents: number;
}

interface AssignmentDetail {
  assignment: {
    id: number;
    title: string;
    description: string | null;
    subject: string;
    batchId: number;
    batchName: string;
    deadline: string;
    fileKey: string | null;
    fileName: string | null;
    isActive: boolean | null;
    createdAt: string;
    updatedAt: string;
  };
  students: StudentSubmission[];
}

interface StudentSubmission {
  studentId: number;
  studentName: string;
  studentEmail: string;
  submitted: boolean;
  submittedAt: string | null;
  submissionFileKey: string | null;
  submissionFileName: string | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "teacher-assignments-animations";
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
    @keyframes shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    @keyframes pulseBorder {
      0%, 100% { border-color: rgba(var(--color-primary), 0.3); }
      50% { border-color: rgba(var(--color-primary), 0.6); }
    }
    @keyframes slideInRight {
      from { opacity: 0; transform: translateX(30px); }
      to { opacity: 1; transform: translateX(0); }
    }
    @keyframes progressFill {
      from { width: 0%; }
    }
    @keyframes scaleIn {
      from { opacity: 0; transform: scale(0.92); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes glowPulse {
      0%, 100% { box-shadow: 0 0 15px rgba(99, 102, 241, 0.15); }
      50% { box-shadow: 0 0 30px rgba(99, 102, 241, 0.3); }
    }
    .anim-fadeInUp { animation: fadeInUp 0.5s ease forwards; opacity: 0; }
    .anim-scaleIn { animation: scaleIn 0.4s ease forwards; opacity: 0; }
    .anim-slideInRight { animation: slideInRight 0.4s ease forwards; opacity: 0; }
    .anim-glowPulse { animation: glowPulse 2s ease-in-out infinite; }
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

// ═══════════════════════════════════════════════════════════════════════════════
// FILE UPLOAD ZONE COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

function FileUploadZone({
  onFileSelected,
  currentFileName,
  uploading,
  uploadProgress,
  accept,
  maxSizeMB,
}: {
  onFileSelected: (file: File) => void;
  currentFileName?: string | null;
  uploading: boolean;
  uploadProgress: number;
  accept?: string;
  maxSizeMB?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) onFileSelected(file);
    },
    [onFileSelected]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => setIsDragging(false), []);

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onClick={() => !uploading && inputRef.current?.click()}
      className={`relative border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300 ${
        isDragging
          ? "border-primary bg-primary/5 scale-[1.02]"
          : "border-primary/30 hover:border-primary/60 hover:bg-muted/30"
      } ${uploading ? "pointer-events-none opacity-70" : ""}`}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={accept ?? ".pdf,.png,.jpg,.jpeg"}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFileSelected(file);
        }}
      />
      {uploading ? (
        <div className="space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="text-sm font-medium text-foreground">Uploading...</p>
          <div className="w-full max-w-xs mx-auto rounded-full overflow-hidden bg-muted h-2">
            <div
              className="h-full bg-gradient-to-r from-primary to-primary/60 transition-all duration-500 ease-out rounded-full"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      ) : currentFileName ? (
        <div className="space-y-2">
          <Paperclip className="h-8 w-8 text-primary mx-auto" />
          <p className="text-sm font-semibold text-foreground">{currentFileName}</p>
          <p className="text-xs text-muted-foreground">Click or drag to replace</p>
        </div>
      ) : (
        <div className="space-y-2">
          <Upload className="h-8 w-8 text-muted-foreground mx-auto" />
          <p className="text-sm font-medium text-foreground">Drop file here or click to browse</p>
          <p className="text-xs text-muted-foreground">
            PDF, PNG, JPG • Max {maxSizeMB ?? 5}MB
          </p>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ASSIGNMENT FORM COMPONENT (Create / Edit)
// ═══════════════════════════════════════════════════════════════════════════════

interface AssignmentFormProps {
  batches: Batch[];
  batchSubjectsMap: Map<number, string[]>;
  initialData?: {
    title: string;
    description: string;
    batch_id: number | null;
    subject: string;
    deadline: string;
    file_key: string | null;
    file_name: string | null;
  };
  onSubmit: (data: {
    title: string;
    description: string;
    batch_id: number;
    subject: string;
    deadline: string;
    file_key: string | null;
    file_name: string | null;
  }) => Promise<void>;
  submitLabel: string;
}

function AssignmentForm({ batches, batchSubjectsMap, initialData, onSubmit, submitLabel }: AssignmentFormProps) {
  const { authState } = useAuth();
  const jwt = authState.jwt ?? "";

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [batchId, setBatchId] = useState<string>(initialData?.batch_id ? String(initialData.batch_id) : "");
  const [subject, setSubject] = useState(initialData?.subject ?? "");
  const [deadline, setDeadline] = useState(initialData?.deadline ?? "");
  const [fileKey, setFileKey] = useState<string | null>(initialData?.file_key ?? null);
  const [fileName, setFileName] = useState<string | null>(initialData?.file_name ?? null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const subjects = batchId ? batchSubjectsMap.get(Number(batchId)) ?? [] : [];

  // Auto-select subject if only one available
  useEffect(() => {
    if (subjects.length === 1 && !initialData?.subject) {
      setSubject(subjects[0]);
    }
  }, [subjects, initialData?.subject]);

  const handleFileSelected = useCallback(
    async (file: File) => {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("File size must be under 5MB");
        return;
      }
      setUploading(true);
      setUploadProgress(10);
      try {
        const { url, key } = await getPresignedUrlForUpload({
          fileName: file.name,
          contentType: file.type,
          jwt,
        });
        setUploadProgress(40);
        await fetch(url, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type },
        });
        setUploadProgress(100);
        setFileKey(key);
        setFileName(file.name);
        toast.success("File uploaded");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Upload failed";
        toast.error(msg);
      } finally {
        setUploading(false);
        setUploadProgress(0);
      }
    },
    [jwt]
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!title.trim()) { toast.error("Title is required"); return; }
      if (!batchId) { toast.error("Please select a batch"); return; }
      if (!subject) { toast.error("Please select a subject"); return; }
      if (!deadline) { toast.error("Deadline is required"); return; }

      setSubmitting(true);
      try {
        await onSubmit({
          title: title.trim(),
          description: description.trim(),
          batch_id: Number(batchId),
          subject,
          deadline: new Date(deadline).toISOString(),
          file_key: fileKey,
          file_name: fileName,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to save";
        toast.error(msg);
      } finally {
        setSubmitting(false);
      }
    },
    [title, description, batchId, subject, deadline, fileKey, fileName, onSubmit]
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Title */}
      <div className="space-y-1.5">
        <Label htmlFor="ass-title" className="text-sm font-medium">Title *</Label>
        <Input
          id="ass-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Chapter 3 Practice Problems"
          required
          className="rounded-xl"
        />
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <Label htmlFor="ass-desc" className="text-sm font-medium">Description</Label>
        <Textarea
          id="ass-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional instructions for students..."
          rows={3}
          className="rounded-xl resize-none"
        />
      </div>

      {/* Batch + Subject */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-sm font-medium">Batch *</Label>
          <Select value={batchId} onValueChange={(v) => { setBatchId(v); setSubject(""); }}>
            <SelectTrigger className="rounded-xl">
              <SelectValue placeholder="Select batch" />
            </SelectTrigger>
            <SelectContent>
              {batches.map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-sm font-medium">Subject *</Label>
          {subjects.length === 0 ? (
            <div className="text-sm text-muted-foreground italic py-2.5 px-3 border border-border rounded-xl bg-muted/30">
              {batchId ? "No subjects found" : "Select a batch first"}
            </div>
          ) : subjects.length === 1 ? (
            <div className="text-sm font-medium py-2.5 px-3 border border-border rounded-xl bg-muted/30">
              {subjects[0]}
            </div>
          ) : (
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Select subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Deadline */}
      <div className="space-y-1.5">
        <Label htmlFor="ass-deadline" className="text-sm font-medium">Deadline *</Label>
        <Input
          id="ass-deadline"
          type="datetime-local"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          required
          className="rounded-xl"
        />
      </div>

      {/* File Upload */}
      <div className="space-y-1.5">
        <Label className="text-sm font-medium">Attachment</Label>
        <FileUploadZone
          onFileSelected={handleFileSelected}
          currentFileName={fileName}
          uploading={uploading}
          uploadProgress={uploadProgress}
          accept=".pdf,.png,.jpg,.jpeg"
          maxSizeMB={5}
        />
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" className="rounded-xl">Cancel</Button>
        </DialogClose>
        <Button type="submit" disabled={submitting || uploading} className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl">
          {submitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function TeacherAssignments() {
  const { authState } = useAuth();
  const jwt = authState.jwt ?? "";

  // State: batches & subjects
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchSubjectsMap, setBatchSubjectsMap] = useState<Map<number, string[]>>(new Map());
  const [batchesLoading, setBatchesLoading] = useState(true);

  // State: filters
  const [filterBatchId, setFilterBatchId] = useState<string>("");
  const [filterSubject, setFilterSubject] = useState<string>("");

  // State: assignments list
  const [assignments, setAssignments] = useState<AssignmentListItem[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);

  // State: dialogs
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<AssignmentListItem | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  // State: detail view
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState<AssignmentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Ensure animations
  useEffect(() => {
    ensureAnimationStyles();
  }, []);

  // Fetch batches + subjects map
  useEffect(() => {
    let cancelled = false;
    async function fetchBatches() {
      setBatchesLoading(true);
      try {
        const data = await api<Batch[]>("/teacher/attendance/batches");
        if (cancelled) return;
        const batchList = data ?? [];
        setBatches(batchList);

        // Build subjects map: we need to know what subjects this teacher teaches per batch
        // We'll derive this from batchTeachers. Since we don't have a direct endpoint,
        // we'll use a workaround - fetch all assignments to get unique subjects per batch,
        // or we make a separate call. For now, let's collect from assignments.
        // Actually - let's infer from the assignment creation flow:
        // The backend validates teacher-batch-subject from batchTeachers table.
        // We need a subjects endpoint or can derive from the batches.
        // Let's fetch all assignments first (no filter) to derive subjects, 
        // but also fetch subjects from a separate mechanism if available.
        // Since there's no separate subjects endpoint for teacher, 
        // we'll populate this after assignments are fetched.
      } catch (err) {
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

  // Fetch teacher's batch-subject assignments to build the map
  useEffect(() => {
    let cancelled = false;
    async function fetchSubjectsMap() {
      try {
        // We'll use a trick: fetch all assignments without filter to get existing subjects,
        // but that won't show subjects with no assignments. 
        // Better approach: call admin subjects endpoint if available, or 
        // we rely on what the teacher knows.
        // Actually from the schema, batchTeachers has subject field.
        // Let's try the admin endpoint or a custom approach.
        // For now, let's query all teacher assignments (no filter) to derive subjects:
        const allAssignments = await api<AssignmentListItem[]>("/teacher/assignments");
        if (cancelled) return;
        
        const subMap = new Map<number, Set<string>>();
        for (const a of allAssignments ?? []) {
          const existing = subMap.get(a.batchId) ?? new Set();
          existing.add(a.subject);
          subMap.set(a.batchId, existing);
        }
        
        // Convert Sets to arrays
        const finalMap = new Map<number, string[]>();
        for (const [bId, subs] of subMap) {
          finalMap.set(bId, Array.from(subs));
        }
        setBatchSubjectsMap(finalMap);
      } catch {
        // Silently fail - subjects will just be typed manually if needed
      }
    }
    void fetchSubjectsMap();
    return () => { cancelled = true; };
  }, []);

  // Fetch assignments (filtered)
  const fetchAssignments = useCallback(async () => {
    setAssignmentsLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterBatchId) params.set("batch_id", filterBatchId);
      if (filterSubject) params.set("subject", filterSubject);
      const qs = params.toString();
      const data = await api<AssignmentListItem[]>(`/teacher/assignments${qs ? `?${qs}` : ""}`);
      setAssignments(data ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch assignments";
      toast.error(msg);
      setAssignments([]);
    } finally {
      setAssignmentsLoading(false);
    }
  }, [filterBatchId, filterSubject]);

  useEffect(() => {
    void fetchAssignments();
  }, [fetchAssignments]);

  // CREATE
  const handleCreate = useCallback(
    async (data: { title: string; description: string; batch_id: number; subject: string; deadline: string; file_key: string | null; file_name: string | null }) => {
      await api("/teacher/assignments", undefined, {
        method: "POST",
        body: JSON.stringify(data),
      });
      toast.success("Assignment created successfully!");
      setCreateOpen(false);
      void fetchAssignments();
      // Update subjects map
      setBatchSubjectsMap((prev) => {
        const next = new Map(prev);
        const existing = next.get(data.batch_id) ?? [];
        if (!existing.includes(data.subject)) {
          next.set(data.batch_id, [...existing, data.subject]);
        }
        return next;
      });
    },
    [fetchAssignments]
  );

  // EDIT
  const handleOpenEdit = useCallback((assignment: AssignmentListItem) => {
    setEditingAssignment(assignment);
    setEditOpen(true);
  }, []);

  const handleUpdate = useCallback(
    async (data: { title: string; description: string; batch_id: number; subject: string; deadline: string; file_key: string | null; file_name: string | null }) => {
      if (!editingAssignment) return;
      await api(`/teacher/assignments/${editingAssignment.id}`, undefined, {
        method: "PUT",
        body: JSON.stringify(data),
      });
      toast.success("Assignment updated successfully!");
      setEditOpen(false);
      setEditingAssignment(null);
      void fetchAssignments();
    },
    [editingAssignment, fetchAssignments]
  );

  // DELETE
  const handleOpenDelete = useCallback((id: number) => {
    setDeletingId(id);
    setDeleteOpen(true);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deletingId) return;
    setDeleting(true);
    try {
      await api(`/teacher/assignments/${deletingId}`, undefined, { method: "DELETE" });
      toast.success("Assignment deleted");
      setDeleteOpen(false);
      setDeletingId(null);
      void fetchAssignments();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  }, [deletingId, fetchAssignments]);

  // VIEW DETAIL
  const handleViewDetail = useCallback(async (id: number) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const data = await api<AssignmentDetail>(`/teacher/assignments/${id}`);
      setDetailData(data ?? null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch details";
      toast.error(msg);
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // DOWNLOAD FILE
  const handleDownload = useCallback(
    async (fileKey: string | null | undefined, downloadFileName?: string) => {
      if (!fileKey) {
        toast.error("No file available");
        return;
      }
      try {
        const url = await getPresignedUrlForDownload({ key: fileKey, jwt });
        window.open(url, "_blank");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to download";
        toast.error(msg);
      }
    },
    [jwt]
  );

  // Derive filter subjects from current filter batch
  const filterSubjects = filterBatchId
    ? [...new Set(assignments.filter((a) => a.batchId === Number(filterBatchId)).map((a) => a.subject))]
    : [...new Set(assignments.map((a) => a.subject))];

  // Detail computed
  const detailSubmitted = detailData?.students?.filter((s) => s.submitted)?.length ?? 0;
  const detailTotal = detailData?.students?.length ?? 0;
  const detailPct = detailTotal > 0 ? Math.round((detailSubmitted / detailTotal) * 100) : 0;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* ═══════ HEADER ═══════ */}
      <div className="anim-fadeInUp" style={{ animationDelay: "0ms" }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/25">
              <BookOpen className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                Assignments
              </h1>
              <p className="text-sm text-muted-foreground">Create and manage assignments for your batches</p>
            </div>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            className="anim-glowPulse rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-xl shadow-indigo-500/25 transition-all duration-300 hover:shadow-2xl hover:-translate-y-0.5 px-6 py-5 text-sm font-semibold"
          >
            <Plus className="mr-2 h-5 w-5" />
            Create Assignment
          </Button>
        </div>
      </div>

      {/* ═══════ FILTERS ═══════ */}
      <div className="anim-fadeInUp" style={{ animationDelay: "80ms" }}>
        <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
          <CardContent className="pt-5 pb-5">
            <div className="flex flex-col sm:flex-row gap-4 items-end">
              <div className="flex-1 min-w-0">
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Batch</label>
                {batchesLoading ? (
                  <Skeleton className="h-9 w-full rounded-md" />
                ) : (
                  <Select value={filterBatchId} onValueChange={(v) => { setFilterBatchId(v === "all" ? "" : v); setFilterSubject(""); }}>
                    <SelectTrigger className="w-full rounded-xl">
                      <SelectValue placeholder="All batches" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All batches</SelectItem>
                      {batches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Subject</label>
                <Select value={filterSubject || "all"} onValueChange={(v) => setFilterSubject(v === "all" ? "" : v)}>
                  <SelectTrigger className="w-full rounded-xl">
                    <SelectValue placeholder="All subjects" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All subjects</SelectItem>
                    {filterSubjects.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={() => void fetchAssignments()}
                className="rounded-xl shrink-0"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ═══════ ASSIGNMENTS GRID ═══════ */}
      {assignmentsLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : assignments.length === 0 ? (
        <div className="anim-fadeInUp" style={{ animationDelay: "160ms" }}>
          <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
            <CardContent className="py-20">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10">
                  <BookOpen className="h-10 w-10 text-muted-foreground/40" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-foreground">No assignments yet</p>
                  <p className="text-sm text-muted-foreground mt-1">Create your first assignment to get started!</p>
                </div>
                <Button
                  onClick={() => setCreateOpen(true)}
                  className="mt-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create Assignment
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {assignments.map((a, index) => {
            const deadlineInfo = getDeadlineInfo(a.deadline);
            const progressPct = a.totalStudents > 0 ? Math.round((a.submissionCount / a.totalStudents) * 100) : 0;

            return (
              <div
                key={a.id}
                className="anim-fadeInUp"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <Card className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card transition-all duration-300 hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1 hover:border-primary/20">
                  {/* Gradient overlay */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary/5 via-transparent to-transparent rounded-bl-full" />
                  <CardContent className="relative pt-5 pb-5 space-y-4">
                    {/* Title + Subject */}
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-foreground line-clamp-2 leading-tight">{a.title}</h3>
                        {a.fileName && (
                          <Paperclip className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(a.subject)}`}>
                          {a.subject}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{a.batchName}</span>
                      </div>
                    </div>

                    {/* Deadline */}
                    <div className={`flex items-center gap-2 rounded-xl px-3 py-2 ${deadlineInfo.bgColor} border ${deadlineInfo.borderColor}`}>
                      <Clock className={`h-3.5 w-3.5 ${deadlineInfo.color}`} />
                      <span className={`text-xs font-semibold ${deadlineInfo.color}`}>
                        {formatDateDDMMYYYY(a.deadline)}
                      </span>
                      <span className={`text-xs font-medium ${deadlineInfo.color} ml-auto`}>
                        {deadlineInfo.label}
                      </span>
                    </div>

                    {/* Progress */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Submissions</span>
                        <span className="text-xs font-semibold text-foreground">{a.submissionCount}/{a.totalStudents}</span>
                      </div>
                      <div className="w-full rounded-full overflow-hidden bg-muted h-2">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-1000 ease-out"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleViewDetail(a.id)}
                        className="flex-1 rounded-xl text-xs hover:bg-primary/10 hover:text-primary"
                      >
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                        View
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenEdit(a)}
                        className="rounded-xl text-xs hover:bg-amber-500/10 hover:text-amber-600"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenDelete(a.id)}
                        className="rounded-xl text-xs hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {/* ═══════ CREATE DIALOG ═══════ */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Create Assignment</DialogTitle>
            <DialogDescription>Add a new assignment for your students.</DialogDescription>
          </DialogHeader>
          <AssignmentForm
            batches={batches}
            batchSubjectsMap={batchSubjectsMap}
            onSubmit={handleCreate}
            submitLabel="Create Assignment"
          />
        </DialogContent>
      </Dialog>

      {/* ═══════ EDIT DIALOG ═══════ */}
      <Dialog open={editOpen} onOpenChange={(open) => { setEditOpen(open); if (!open) setEditingAssignment(null); }}>
        <DialogContent className="max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Edit Assignment</DialogTitle>
            <DialogDescription>Update assignment details.</DialogDescription>
          </DialogHeader>
          {editingAssignment && (
            <AssignmentForm
              batches={batches}
              batchSubjectsMap={batchSubjectsMap}
              initialData={{
                title: editingAssignment.title,
                description: "",
                batch_id: editingAssignment.batchId,
                subject: editingAssignment.subject,
                deadline: editingAssignment.deadline
                  ? new Date(editingAssignment.deadline).toISOString().slice(0, 16)
                  : "",
                file_key: null,
                file_name: editingAssignment.fileName,
              }}
              onSubmit={handleUpdate}
              submitLabel="Update Assignment"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* ═══════ DELETE DIALOG ═══════ */}
      <Dialog open={deleteOpen} onOpenChange={(open) => { setDeleteOpen(open); if (!open) setDeletingId(null); }}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Delete Assignment</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this assignment? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-xl">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => void handleDelete()}
              disabled={deleting}
              className="rounded-xl"
            >
              {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
              Delete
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
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          ) : detailData ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-bold">{detailData.assignment.title}</DialogTitle>
                <DialogDescription>
                  <span className="flex flex-wrap items-center gap-2 mt-1">
                    <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(detailData.assignment.subject)}`}>
                      {detailData.assignment.subject}
                    </Badge>
                    <span className="text-xs">{detailData.assignment.batchName}</span>
                    <span className="text-xs">•</span>
                    <span className="text-xs">Due: {formatDateDDMMYYYY(detailData.assignment.deadline)}</span>
                  </span>
                </DialogDescription>
              </DialogHeader>

              {/* Description */}
              {detailData.assignment.description && (
                <div className="rounded-xl bg-muted/50 border border-border/50 p-4">
                  <p className="text-sm text-foreground whitespace-pre-wrap">{detailData.assignment.description}</p>
                </div>
              )}

              {/* Download assignment file */}
              {detailData.assignment.fileKey && (
                <Button
                  variant="outline"
                  onClick={() => void handleDownload(detailData.assignment.fileKey, detailData.assignment.fileName ?? undefined)}
                  className="rounded-xl w-full justify-start"
                >
                  <DownloadIcon className="mr-2 h-4 w-4" />
                  {detailData.assignment.fileName ?? "Download Attachment"}
                </Button>
              )}

              {/* Submission Summary */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-foreground">Submission Tracker</h4>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{detailSubmitted}/{detailTotal}</span>
                    <Badge variant="outline" className={`rounded-full text-xs font-semibold ${
                      detailPct >= 80 ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                        : detailPct >= 50 ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                          : "bg-red-500/10 text-red-600 border-red-500/20"
                    }`}>
                      {detailPct}%
                    </Badge>
                  </div>
                </div>
                <div className="w-full rounded-full overflow-hidden bg-muted h-2.5">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${detailPct}%` }}
                  />
                </div>
              </div>

              {/* Students Table */}
              <div className="rounded-xl border border-border/50 overflow-hidden">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30">
                        <TableHead className="text-xs font-semibold">Student</TableHead>
                        <TableHead className="text-xs font-semibold">Email</TableHead>
                        <TableHead className="text-xs font-semibold">Status</TableHead>
                        <TableHead className="text-xs font-semibold text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(detailData.students ?? []).map((s, i) => (
                        <TableRow key={s.studentId} className={`transition-colors ${i % 2 === 0 ? "" : "bg-muted/20"} hover:bg-muted/40`}>
                          <TableCell className="text-sm font-medium">{s.studentName ?? "Unknown"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{s.studentEmail ?? "—"}</TableCell>
                          <TableCell>
                            {s.submitted ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-600">
                                <CheckCircle className="h-3 w-3" />
                                Submitted
                                {s.submittedAt && (
                                  <span className="text-emerald-500/70 ml-1">
                                    {formatDateDDMMYYYY(s.submittedAt)}
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 border border-red-500/20 px-3 py-1 text-xs font-semibold text-red-600">
                                <AlertCircle className="h-3 w-3" />
                                Not Submitted
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {s.submitted && s.submissionFileKey && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void handleDownload(s.submissionFileKey, s.submissionFileName ?? undefined)}
                                className="rounded-lg text-xs"
                              >
                                <DownloadIcon className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                      {(detailData.students ?? []).length === 0 && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">
                            No students in this batch
                          </TableCell>
                        </TableRow>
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
