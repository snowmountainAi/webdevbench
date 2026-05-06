import { useState, useEffect, useCallback, useRef } from "react";
import { api, getPresignedUrlForUpload, getPresignedUrlForDownload } from "@/api";
import { useAuth } from "@/auth";
import { toast } from "sonner";
import {
  BookOpen,
  Clock,
  CheckCircle,
  AlertCircle,
  Upload,
  Loader2,
  Download as DownloadIcon,
  Paperclip,
  FileText,
  CalendarDays,
  Filter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface StudentAssignment {
  id: number;
  title: string;
  description: string | null;
  subject: string;
  teacherName: string;
  batchName: string;
  deadline: string;
  fileName: string | null;
  fileKey: string | null;
  submissionStatus: "submitted" | "pending" | "overdue";
  submittedAt: string | null;
}

interface AssignmentDetailResponse {
  id: number;
  title: string;
  description: string | null;
  subject: string;
  batchId: number;
  batchName: string;
  teacherName: string;
  deadline: string;
  fileKey: string | null;
  fileName: string | null;
  isActive: boolean;
  createdAt: string;
  submission: {
    submissionId: number;
    fileKey: string;
    fileName: string;
    submittedAt: string;
  } | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const STYLE_ID = "student-assignments-animations";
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
    @keyframes pulseBorder {
      0%, 100% { opacity: 0.3; }
      50% { opacity: 0.7; }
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

// ═══════════════════════════════════════════════════════════════════════════════
// FILE UPLOAD ZONE
// ═══════════════════════════════════════════════════════════════════════════════

function SubmitUploadZone({
  onFileSelected,
  uploading,
  uploadProgress,
  selectedFileName,
}: {
  onFileSelected: (file: File) => void;
  uploading: boolean;
  uploadProgress: number;
  selectedFileName: string | null;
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

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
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
        accept=".pdf"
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
      ) : selectedFileName ? (
        <div className="space-y-2">
          <FileText className="h-8 w-8 text-primary mx-auto" />
          <p className="text-sm font-semibold text-foreground">{selectedFileName}</p>
          <p className="text-xs text-muted-foreground">Click or drag to replace</p>
        </div>
      ) : (
        <div className="space-y-2">
          <Upload className="h-8 w-8 text-muted-foreground mx-auto" />
          <p className="text-sm font-medium text-foreground">Drop your PDF here or click to browse</p>
          <p className="text-xs text-muted-foreground">PDF only • Max 5MB</p>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function StudentAssignments() {
  const { authState } = useAuth();
  const jwt = authState.jwt ?? "";

  // State
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [filterSubject, setFilterSubject] = useState("");

  // Detail dialog
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState<AssignmentDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Submission
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState<{ key: string; name: string } | null>(null);

  useEffect(() => {
    ensureAnimationStyles();
  }, []);

  // Fetch assignments
  const fetchAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterSubject) params.set("subject", filterSubject);
      // Don't pass status to API - we filter client-side via tabs for better UX
      const qs = params.toString();
      const data = await api<StudentAssignment[]>(`/student/assignments${qs ? `?${qs}` : ""}`);
      setAssignments(data ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch assignments";
      toast.error(msg);
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  }, [filterSubject]);

  useEffect(() => {
    void fetchAssignments();
  }, [fetchAssignments]);

  // Filter by tab
  const filteredAssignments = assignments.filter((a) => {
    if (activeTab === "all") return true;
    return a.submissionStatus === activeTab;
  });

  // Unique subjects
  const subjects = [...new Set(assignments.map((a) => a.subject))];

  // Tab counts
  const counts = {
    all: assignments.length,
    pending: assignments.filter((a) => a.submissionStatus === "pending").length,
    submitted: assignments.filter((a) => a.submissionStatus === "submitted").length,
    overdue: assignments.filter((a) => a.submissionStatus === "overdue").length,
  };

  // Open detail
  const handleOpenDetail = useCallback(async (id: number) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    setSelectedFile(null);
    try {
      const data = await api<AssignmentDetailResponse>(`/student/assignments/${id}`);
      setDetailData(data ?? null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch details";
      toast.error(msg);
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Handle file selection for submission
  const handleFileSelected = useCallback(
    async (file: File) => {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("File size must be under 5MB");
        return;
      }
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        toast.error("Only PDF files are accepted");
        return;
      }
      setUploading(true);
      setUploadProgress(10);
      try {
        const { url, key } = await getPresignedUrlForUpload({
          fileName: file.name,
          contentType: file.type || "application/pdf",
          jwt,
        });
        setUploadProgress(40);
        await fetch(url, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type || "application/pdf" },
        });
        setUploadProgress(100);
        setSelectedFile({ key, name: file.name });
        toast.success("File uploaded successfully");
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

  // Submit assignment
  const handleSubmit = useCallback(async () => {
    if (!detailData || !selectedFile) return;
    setSubmitting(true);
    try {
      await api(`/student/assignments/${detailData.id}/submit`, undefined, {
        method: "POST",
        body: JSON.stringify({
          file_key: selectedFile.key,
          file_name: selectedFile.name,
        }),
      });
      toast.success("Assignment submitted successfully!");
      setDetailOpen(false);
      void fetchAssignments();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to submit";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }, [detailData, selectedFile, fetchAssignments]);

  // Download file
  const handleDownload = useCallback(
    async (fileKey: string | null | undefined) => {
      if (!fileKey) { toast.error("No file available"); return; }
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

  // Determine detail submission state
  const isSubmitted = !!detailData?.submission;
  const isDeadlinePassed = detailData?.deadline ? new Date() > new Date(detailData.deadline) : false;
  const canSubmit = !isSubmitted && !isDeadlinePassed;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* ═══════ HEADER ═══════ */}
      <div className="anim-fadeInUp" style={{ animationDelay: "0ms" }}>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-lg shadow-blue-500/25">
            <BookOpen className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              My Assignments
            </h1>
            <p className="text-sm text-muted-foreground">View and submit your assignments</p>
          </div>
        </div>
      </div>

      {/* ═══════ FILTER + TABS ═══════ */}
      <div className="anim-fadeInUp space-y-4" style={{ animationDelay: "80ms" }}>
        {/* Subject Filter */}
        <div className="flex items-center gap-3">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={filterSubject || "all"} onValueChange={(v) => setFilterSubject(v === "all" ? "" : v)}>
            <SelectTrigger className="w-48 rounded-xl">
              <SelectValue placeholder="All subjects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All subjects</SelectItem>
              {subjects.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Status Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-4 rounded-xl bg-muted/50 p-1">
            <TabsTrigger value="all" className="rounded-lg text-xs sm:text-sm">
              All <span className="ml-1 text-muted-foreground">({counts.all})</span>
            </TabsTrigger>
            <TabsTrigger value="pending" className="rounded-lg text-xs sm:text-sm">
              Pending <span className="ml-1 text-muted-foreground">({counts.pending})</span>
            </TabsTrigger>
            <TabsTrigger value="submitted" className="rounded-lg text-xs sm:text-sm">
              Submitted <span className="ml-1 text-muted-foreground">({counts.submitted})</span>
            </TabsTrigger>
            <TabsTrigger value="overdue" className="rounded-lg text-xs sm:text-sm">
              Overdue <span className="ml-1 text-muted-foreground">({counts.overdue})</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* ═══════ ASSIGNMENTS GRID ═══════ */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : filteredAssignments.length === 0 ? (
        <div className="anim-fadeInUp" style={{ animationDelay: "160ms" }}>
          <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
            <CardContent className="py-20">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-500/10 to-cyan-500/10">
                  <BookOpen className="h-10 w-10 text-muted-foreground/40" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-foreground">
                    {activeTab === "all" ? "No assignments yet" : `No ${activeTab} assignments`}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {activeTab === "all"
                      ? "Your assignments will appear here when teachers create them."
                      : `You have no assignments with "${activeTab}" status.`}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAssignments.map((a, index) => {
            const deadlineInfo = getDeadlineInfo(a.deadline);
            return (
              <div
                key={a.id}
                className="anim-fadeInUp"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <Card
                  className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card cursor-pointer transition-all duration-300 hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1 hover:border-primary/20"
                  onClick={() => void handleOpenDetail(a.id)}
                >
                  {/* Gradient overlay */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-500/5 via-transparent to-transparent rounded-bl-full" />

                  <CardContent className="relative pt-5 pb-5 space-y-3.5">
                    {/* Title + Status */}
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-foreground line-clamp-2 leading-tight">{a.title}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(a.subject)}`}>
                          {a.subject}
                        </Badge>
                        {getStatusBadge(a.submissionStatus)}
                      </div>
                    </div>

                    {/* Teacher + Batch */}
                    <div className="text-xs text-muted-foreground">
                      <span>{a.teacherName ?? "Teacher"}</span>
                      <span className="mx-1.5">•</span>
                      <span>{a.batchName ?? "Batch"}</span>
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
      )}

      {/* ═══════ DETAIL DIALOG ═══════ */}
      <Dialog open={detailOpen} onOpenChange={(open) => { setDetailOpen(open); if (!open) { setSelectedFile(null); } }}>
        <DialogContent className="max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
          {detailLoading ? (
            <div className="space-y-4 py-8">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          ) : detailData ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-bold">{detailData.title}</DialogTitle>
                <DialogDescription>
                  <span className="flex flex-wrap items-center gap-2 mt-1">
                    <Badge variant="outline" className={`rounded-full text-xs font-semibold ${getSubjectBadgeClass(detailData.subject)}`}>
                      {detailData.subject}
                    </Badge>
                    <span className="text-xs">{detailData.teacherName ?? "Teacher"}</span>
                    <span className="text-xs">•</span>
                    <span className="text-xs">{detailData.batchName}</span>
                  </span>
                </DialogDescription>
              </DialogHeader>

              {/* Deadline info */}
              {(() => {
                const dlInfo = getDeadlineInfo(detailData.deadline);
                return (
                  <div className={`flex items-center gap-2 rounded-xl px-4 py-3 ${dlInfo.bgColor} border ${dlInfo.borderColor}`}>
                    <CalendarDays className={`h-4 w-4 ${dlInfo.color}`} />
                    <span className={`text-sm font-semibold ${dlInfo.color}`}>
                      Due: {formatDateDDMMYYYY(detailData.deadline)}
                    </span>
                    <span className={`text-sm font-medium ${dlInfo.color} ml-auto`}>
                      {dlInfo.label}
                    </span>
                  </div>
                );
              })()}

              {/* Description */}
              {detailData.description && (
                <div className="rounded-xl bg-muted/50 border border-border/50 p-4">
                  <p className="text-sm text-foreground whitespace-pre-wrap">{detailData.description}</p>
                </div>
              )}

              {/* Download assignment file */}
              {detailData.fileKey && (
                <Button
                  variant="outline"
                  onClick={() => void handleDownload(detailData.fileKey)}
                  className="rounded-xl w-full justify-start"
                >
                  <DownloadIcon className="mr-2 h-4 w-4" />
                  {detailData.fileName ?? "Download Assignment File"}
                </Button>
              )}

              {/* ═══════ SUBMISSION SECTION ═══════ */}
              {isSubmitted && detailData.submission ? (
                <div className="rounded-2xl bg-emerald-500/5 border border-emerald-500/20 p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-emerald-600" />
                    <span className="text-sm font-bold text-emerald-600">Assignment Submitted</span>
                  </div>
                  <div className="space-y-1.5 text-sm text-muted-foreground">
                    <p>File: <span className="font-medium text-foreground">{detailData.submission.fileName}</span></p>
                    <p>Submitted: <span className="font-medium text-foreground">{formatDateTime(detailData.submission.submittedAt)}</span></p>
                  </div>
                </div>
              ) : isDeadlinePassed ? (
                <div className="rounded-2xl bg-red-500/5 border border-red-500/20 p-5 space-y-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-5 w-5 text-red-600" />
                    <span className="text-sm font-bold text-red-600">Submission Closed</span>
                  </div>
                  <p className="text-sm text-muted-foreground">The deadline for this assignment has passed.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-foreground">Submit Your Work</h4>
                  <SubmitUploadZone
                    onFileSelected={handleFileSelected}
                    uploading={uploading}
                    uploadProgress={uploadProgress}
                    selectedFileName={selectedFile?.name ?? null}
                  />
                  <Button
                    onClick={() => void handleSubmit()}
                    disabled={!selectedFile || submitting || uploading}
                    className="w-full rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl py-5 font-semibold"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Upload className="mr-2 h-4 w-4" />
                        Submit Assignment
                      </>
                    )}
                  </Button>
                </div>
              )}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
