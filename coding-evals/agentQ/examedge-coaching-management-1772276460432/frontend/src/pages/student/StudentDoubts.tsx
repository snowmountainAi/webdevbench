import { useEffect, useState, useCallback } from "react";
import {
  MessageCircleQuestion,
  Plus,
  MessageSquare,
  CheckCircle2,
  Clock,
  Send,
  X,
  Search,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/api";
import { ShowError } from "@/components/ShowError";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface Doubt {
  id: number;
  title: string;
  body: string;
  studentName: string;
  subject: string;
  replyCount: number;
  isResolved: boolean;
  createdAt: string;
}

interface DoubtDetail {
  id: number;
  title: string;
  body: string;
  studentName: string;
  subject: string;
  batchName: string;
  isResolved: boolean;
  resolvedByName: string | null;
  resolvedAt: string | null;
  createdAt: string;
  replies: Reply[];
}

interface Reply {
  id: number;
  userName: string;
  userRole: string;
  body: string;
  createdAt: string;
}

interface DoubtsResponse {
  data: Doubt[];
  total: number;
  page: number;
  limit: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffDay > 7) {
    const d = date.getDate().toString().padStart(2, "0");
    const m = (date.getMonth() + 1).toString().padStart(2, "0");
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  }
  if (diffDay > 0) return `${diffDay} day${diffDay > 1 ? "s" : ""} ago`;
  if (diffHr > 0) return `${diffHr} hour${diffHr > 1 ? "s" : ""} ago`;
  if (diffMin > 0) return `${diffMin} minute${diffMin > 1 ? "s" : ""} ago`;
  return "Just now";
}

function formatDateTime(dateStr: string): string {
  const date = new Date(dateStr);
  const d = date.getDate().toString().padStart(2, "0");
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const y = date.getFullYear();
  const hr = date.getHours().toString().padStart(2, "0");
  const min = date.getMinutes().toString().padStart(2, "0");
  return `${d}/${m}/${y} ${hr}:${min}`;
}

const SUBJECT_COLORS: Record<string, string> = {
  physics: "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400 border-blue-200 dark:border-blue-800",
  chemistry: "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-400 border-green-200 dark:border-green-800",
  maths: "bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-400 border-purple-200 dark:border-purple-800",
  mathematics: "bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-400 border-purple-200 dark:border-purple-800",
  biology: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800",
  english: "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400 border-amber-200 dark:border-amber-800",
  hindi: "bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400 border-orange-200 dark:border-orange-800",
  science: "bg-teal-100 text-teal-700 dark:bg-teal-950/50 dark:text-teal-400 border-teal-200 dark:border-teal-800",
  history: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 border-rose-200 dark:border-rose-800",
  geography: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-400 border-cyan-200 dark:border-cyan-800",
};

function getSubjectColor(subject: string): string {
  const key = subject.toLowerCase().trim();
  return SUBJECT_COLORS[key] ?? "bg-gray-100 text-gray-700 dark:bg-gray-800/50 dark:text-gray-400 border-gray-200 dark:border-gray-700";
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w.charAt(0))
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getRoleBadge(role: string) {
  if (role === "teacher") {
    return (
      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-0 text-[10px] px-1.5 py-0">
        Teacher
      </Badge>
    );
  }
  return (
    <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400 border-0 text-[10px] px-1.5 py-0">
      Student
    </Badge>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CSS Animations (injected via style tag)
// ═══════════════════════════════════════════════════════════════════════════════

const animationStyles = `
  @keyframes fadeInUp {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes slideInRight {
    from { opacity: 0; transform: translateX(30px); }
    to { opacity: 1; transform: translateX(0); }
  }
  @keyframes scaleIn {
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
  }
  .animate-fadeInUp {
    animation: fadeInUp 0.4s ease-out both;
  }
  .animate-fadeIn {
    animation: fadeIn 0.3s ease-out both;
  }
  .animate-slideInRight {
    animation: slideInRight 0.35s ease-out both;
  }
  .animate-scaleIn {
    animation: scaleIn 0.25s ease-out both;
  }
`;

// ═══════════════════════════════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════════════════════════════

export default function StudentDoubts() {
  // State
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [apiError, setApiError] = useState<unknown>(null);

  // Create doubt modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ subject: "", title: "", body: "" });
  const [createLoading, setCreateLoading] = useState(false);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});

  // Detail sheet
  const [selectedDoubt, setSelectedDoubt] = useState<DoubtDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  // Reply
  const [replyText, setReplyText] = useState("");
  const [replyLoading, setReplyLoading] = useState(false);

  // ─── Fetch doubts ─────────────────────────────────────────────────
  const fetchDoubts = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const params = new URLSearchParams();
      if (selectedSubject && selectedSubject !== "all") {
        params.set("subject", selectedSubject);
      }
      const queryStr = params.toString();
      const res = await api<DoubtsResponse>(`/student/doubts${queryStr ? `?${queryStr}` : ""}`);
      const data = res?.data ?? [];
      setDoubts(data);

      // Extract unique subjects for filter pills
      const allSubjects = data.map((d) => d.subject).filter(Boolean);
      setSubjects((prev) => {
        const merged = new Set([...prev, ...allSubjects]);
        return Array.from(merged).sort();
      });
    } catch (err) {
      setApiError(err);
    } finally {
      setLoading(false);
    }
  }, [selectedSubject]);

  useEffect(() => {
    void fetchDoubts();
  }, [fetchDoubts]);

  // Also fetch all subjects on mount (without filter) to build the full list
  useEffect(() => {
    async function fetchAllSubjects() {
      try {
        const res = await api<DoubtsResponse>("/student/doubts?limit=100");
        const allSubjects = (res?.data ?? []).map((d) => d.subject).filter(Boolean);
        setSubjects((prev) => {
          const merged = new Set([...prev, ...allSubjects]);
          return Array.from(merged).sort();
        });
      } catch {
        // silently fail
      }
    }
    void fetchAllSubjects();
  }, []);

  // ─── Fetch doubt detail ───────────────────────────────────────────
  const openDoubtDetail = useCallback(async (doubtId: number) => {
    setDetailLoading(true);
    setDetailOpen(true);
    setSelectedDoubt(null);
    try {
      const detail = await api<DoubtDetail>(`/student/doubts/${doubtId}`);
      setSelectedDoubt(detail);
    } catch (err) {
      setApiError(err);
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // ─── Create doubt ─────────────────────────────────────────────────
  const handleCreateDoubt = useCallback(async () => {
    const errors: Record<string, string> = {};
    if (!createForm.subject.trim()) errors.subject = "Subject is required";
    if (!createForm.title.trim() || createForm.title.trim().length < 5) errors.title = "Title must be at least 5 characters";
    if (!createForm.body.trim() || createForm.body.trim().length < 10) errors.body = "Description must be at least 10 characters";
    if (Object.keys(errors).length > 0) {
      setCreateErrors(errors);
      return;
    }
    setCreateErrors({});
    setCreateLoading(true);
    try {
      await api("/student/doubts", undefined, {
        method: "POST",
        body: JSON.stringify({
          subject: createForm.subject.trim(),
          title: createForm.title.trim(),
          body: createForm.body.trim(),
        }),
      });
      toast.success("Doubt posted successfully!");
      setShowCreateModal(false);
      setCreateForm({ subject: "", title: "", body: "" });
      void fetchDoubts();
    } catch (err) {
      setApiError(err);
    } finally {
      setCreateLoading(false);
    }
  }, [createForm, fetchDoubts]);

  // ─── Post reply ───────────────────────────────────────────────────
  const handlePostReply = useCallback(async () => {
    if (!replyText.trim() || !selectedDoubt) return;
    setReplyLoading(true);
    try {
      await api(`/student/doubts/${selectedDoubt.id}/replies`, undefined, {
        method: "POST",
        body: JSON.stringify({ body: replyText.trim() }),
      });
      toast.success("Reply posted!");
      setReplyText("");
      // Refresh detail
      const detail = await api<DoubtDetail>(`/student/doubts/${selectedDoubt.id}`);
      setSelectedDoubt(detail);
      // Also refresh the list to update reply count
      void fetchDoubts();
    } catch (err) {
      setApiError(err);
    } finally {
      setReplyLoading(false);
    }
  }, [replyText, selectedDoubt, fetchDoubts]);

  // ─── Filtered doubts ──────────────────────────────────────────────
  const filteredDoubts = doubts.filter((d) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (d.title ?? "").toLowerCase().includes(q) ||
      (d.body ?? "").toLowerCase().includes(q) ||
      (d.studentName ?? "").toLowerCase().includes(q)
    );
  });

  // ═══════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════

  return (
    <>
      <style>{animationStyles}</style>
      <ShowError error={apiError} onClose={() => setApiError(null)} context="Student Doubt Forum" />

      <div className="space-y-6">
        {/* ══════════ HEADER ══════════ */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500/10 via-indigo-500/5 to-purple-500/10 border border-border/50 p-6 sm:p-8">
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-blue-500/10 to-transparent rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-40 h-40 bg-gradient-to-tr from-purple-500/10 to-transparent rounded-full translate-y-1/2 -translate-x-1/2" />
          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold">
                <span className="bg-gradient-to-r from-blue-500 to-indigo-600 bg-clip-text text-transparent">
                  Doubt Forum
                </span>
              </h1>
              <p className="text-muted-foreground mt-1 text-sm sm:text-base">
                Ask questions, get answers from teachers and peers
              </p>
            </div>
            <Button
              onClick={() => setShowCreateModal(true)}
              className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:-translate-y-0.5 transition-all duration-300 rounded-xl px-5 py-2.5 font-medium"
            >
              <Plus className="w-4 h-4 mr-2" />
              Ask a Doubt
            </Button>
          </div>
        </div>

        {/* ══════════ SEARCH + FILTER ══════════ */}
        <div className="space-y-3">
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search doubts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 rounded-xl border-border/50 h-10"
            />
          </div>

          {/* Subject filter pills */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
            <button
              onClick={() => setSelectedSubject("all")}
              className={`
                flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 border
                ${selectedSubject === "all"
                  ? "bg-primary text-primary-foreground border-primary shadow-md"
                  : "bg-muted/50 text-muted-foreground border-border/50 hover:bg-muted hover:text-foreground"
                }
              `}
            >
              All Subjects
            </button>
            {subjects.map((subj) => (
              <button
                key={subj}
                onClick={() => setSelectedSubject(subj)}
                className={`
                  flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 border
                  ${selectedSubject === subj
                    ? "bg-primary text-primary-foreground border-primary shadow-md"
                    : "bg-muted/50 text-muted-foreground border-border/50 hover:bg-muted hover:text-foreground"
                  }
                `}
              >
                {subj}
              </button>
            ))}
          </div>
        </div>

        {/* ══════════ DOUBTS LIST ══════════ */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-2xl border border-border/50 p-6 space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <div className="flex gap-3">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredDoubts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 space-y-4 animate-fadeIn">
            <div className="w-20 h-20 rounded-2xl bg-muted/50 flex items-center justify-center">
              <MessageCircleQuestion className="w-10 h-10 text-muted-foreground" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-semibold text-lg text-foreground">No doubts yet</h3>
              <p className="text-muted-foreground text-sm">Be the first to ask a question!</p>
            </div>
            <Button
              onClick={() => setShowCreateModal(true)}
              variant="outline"
              className="rounded-xl mt-2"
            >
              <Plus className="w-4 h-4 mr-2" />
              Ask a Doubt
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDoubts.map((doubt, index) => (
              <button
                key={doubt.id}
                onClick={() => openDoubtDetail(doubt.id)}
                className={`
                  w-full text-left group relative overflow-hidden rounded-2xl border p-5 sm:p-6
                  transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5
                  animate-fadeInUp bg-card
                  ${doubt.isResolved
                    ? "border-emerald-500/30 hover:border-emerald-500/50"
                    : "border-border/50 hover:border-primary/30 border-l-4 border-l-amber-500/60"
                  }
                `}
                style={{ animationDelay: `${index * 0.05}s` }}
              >
                {/* Hover glow */}
                <div className="absolute inset-0 bg-gradient-to-r from-primary/3 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                <div className="relative space-y-3">
                  {/* Title */}
                  <div className="flex items-start gap-2">
                    <h3 className="font-semibold text-foreground text-base leading-tight line-clamp-2 flex-1">
                      {doubt.title ?? "Untitled"}
                    </h3>
                    {doubt.isResolved && (
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-0 flex-shrink-0 text-[10px] px-1.5 py-0 gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Resolved
                      </Badge>
                    )}
                  </div>

                  {/* Body preview */}
                  <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                    {doubt.body ?? ""}
                  </p>

                  {/* Bottom row */}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {/* Student avatar + name */}
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-[8px] font-bold text-white">
                        {getInitials(doubt.studentName ?? "?")}
                      </div>
                      <span className="font-medium text-foreground/80">{doubt.studentName ?? "Unknown"}</span>
                    </div>

                    {/* Subject badge */}
                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 border ${getSubjectColor(doubt.subject ?? "")}`}>
                      {doubt.subject ?? "General"}
                    </Badge>

                    {/* Reply count */}
                    <div className="flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{doubt.replyCount ?? 0}</span>
                    </div>

                    {/* Time ago */}
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{timeAgo(doubt.createdAt ?? new Date().toISOString())}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        </div>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* CREATE DOUBT MODAL                                               */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Ask a Doubt</DialogTitle>
            <DialogDescription>
              Describe your question in detail so teachers and peers can help you.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            {/* Subject */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">Subject</label>
              {subjects.length > 0 ? (
                <Select
                  value={createForm.subject || undefined}
                  onValueChange={(v) => setCreateForm((f) => ({ ...f, subject: v }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder="Select a subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  placeholder="e.g., Physics, Chemistry, Maths"
                  value={createForm.subject}
                  onChange={(e) => setCreateForm((f) => ({ ...f, subject: e.target.value }))}
                  className="rounded-xl"
                />
              )}
              {createErrors.subject && (
                <p className="text-xs text-destructive">{createErrors.subject}</p>
              )}
            </div>

            {/* Title */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">Title</label>
              <Input
                placeholder="What's your question about?"
                value={createForm.title}
                onChange={(e) => setCreateForm((f) => ({ ...f, title: e.target.value }))}
                className="rounded-xl"
                maxLength={255}
              />
              {createErrors.title && (
                <p className="text-xs text-destructive">{createErrors.title}</p>
              )}
            </div>

            {/* Body */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">Description</label>
              <Textarea
                placeholder="Describe your doubt in detail..."
                value={createForm.body}
                onChange={(e) => setCreateForm((f) => ({ ...f, body: e.target.value }))}
                className="rounded-xl min-h-[150px] resize-y"
              />
              {createErrors.body && (
                <p className="text-xs text-destructive">{createErrors.body}</p>
              )}
            </div>

            <Button
              onClick={handleCreateDoubt}
              disabled={createLoading}
              className="w-full rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/20 hover:shadow-xl transition-all duration-300 h-11 font-medium"
            >
              {createLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Posting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Post Doubt
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* DOUBT DETAIL SHEET                                               */}
      {/* ══════════════════════════════════════════════════════════════════ */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto p-0">
          <SheetHeader className="sticky top-0 z-10 bg-background/95 backdrop-blur-xl border-b border-border/50 p-4 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <SheetTitle className="text-lg font-bold leading-tight text-left flex-1">
                {detailLoading ? "Loading..." : (selectedDoubt?.title ?? "Doubt Detail")}
              </SheetTitle>
            </div>
          </SheetHeader>

          {detailLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-4 w-1/2" />
              <div className="space-y-3 mt-6">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            </div>
          ) : selectedDoubt ? (
            <div className="flex flex-col h-[calc(100vh-80px)]">
              {/* Doubt content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                {/* Meta info */}
                <div className="space-y-4 animate-fadeIn">
                  {/* Status + Subject */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className={`border ${getSubjectColor(selectedDoubt.subject ?? "")}`}>
                      {selectedDoubt.subject ?? "General"}
                    </Badge>
                    {selectedDoubt.isResolved ? (
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-0 gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Resolved
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-amber-600 border-amber-300 dark:text-amber-400 dark:border-amber-700">
                        Open
                      </Badge>
                    )}
                  </div>

                  {/* Author */}
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-xs font-bold text-white">
                      {getInitials(selectedDoubt.studentName ?? "?")}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-foreground">{selectedDoubt.studentName ?? "Unknown"}</span>
                        {getRoleBadge("student")}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(selectedDoubt.createdAt ?? new Date().toISOString())}
                      </span>
                    </div>
                  </div>

                  {/* Full body */}
                  <div className="bg-muted/30 rounded-xl p-4 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                    {selectedDoubt.body ?? ""}
                  </div>

                  {/* Resolved info */}
                  {selectedDoubt.isResolved && selectedDoubt.resolvedByName && (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50 animate-scaleIn">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-sm text-emerald-700 dark:text-emerald-400">
                        Resolved by <strong>{selectedDoubt.resolvedByName}</strong>
                        {selectedDoubt.resolvedAt && (
                          <> on {formatDateTime(selectedDoubt.resolvedAt)}</>
                        )}
                      </span>
                    </div>
                  )}
                </div>

                {/* Replies section */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    Replies ({selectedDoubt.replies?.length ?? 0})
                  </h3>

                  {(selectedDoubt.replies?.length ?? 0) === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-6">
                      No replies yet. Be the first to respond!
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedDoubt.replies.map((reply, idx) => (
                        <div
                          key={reply.id}
                          className={`
                            rounded-xl p-4 animate-fadeInUp
                            ${reply.userRole === "teacher"
                              ? "bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-200/50 dark:border-emerald-800/30 border-l-4 border-l-emerald-500"
                              : "bg-muted/30 border border-border/30"
                            }
                          `}
                          style={{ animationDelay: `${idx * 0.05}s` }}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white ${
                                reply.userRole === "teacher"
                                  ? "bg-gradient-to-br from-emerald-500 to-teal-600"
                                  : "bg-gradient-to-br from-blue-500 to-indigo-600"
                              }`}
                            >
                              {getInitials(reply.userName ?? "?")}
                            </div>
                            <span className="font-medium text-sm text-foreground">{reply.userName ?? "Unknown"}</span>
                            {getRoleBadge(reply.userRole ?? "student")}
                            <span className="text-xs text-muted-foreground ml-auto">
                              {timeAgo(reply.createdAt ?? new Date().toISOString())}
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap pl-8">
                            {reply.body ?? ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Reply input - sticky at bottom */}
              <div className="sticky bottom-0 border-t border-border/50 bg-background/95 backdrop-blur-xl p-4">
                <div className="flex gap-2">
                  <Textarea
                    placeholder="Type your reply..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="rounded-xl min-h-[44px] max-h-[120px] resize-none flex-1"
                    rows={1}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handlePostReply();
                      }
                    }}
                  />
                  <Button
                    onClick={handlePostReply}
                    disabled={replyLoading || !replyText.trim()}
                    size="icon"
                    className="rounded-xl h-11 w-11 bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-md hover:shadow-lg transition-all duration-200"
                  >
                    {replyLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
