import { useState, useEffect, useCallback } from "react";
import {
  Megaphone,
  Trash2,
  Plus,
  Users as UsersIcon,
  Building2,
  Layers,
  Globe,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { api } from "@/api";
import { useTranslation } from "@/i18n";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface Announcement {
  id: number;
  title: string;
  body: string;
  targetType: string;
  targetId: number | null;
  targetName: string | null;
  createdBy: string;
  createdAt: string;
  notificationCount: number;
}

interface Branch {
  id: number;
  name: string;
  isActive?: boolean;
}

interface Batch {
  id: number;
  name: string;
  branchId?: number;
  branchName?: string;
}

interface ReachEstimate {
  students: number;
  parents: number;
  total: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

function getTargetBadge(targetType: string, targetName: string | null) {
  switch (targetType) {
    case "all":
      return {
        icon: Globe,
        label: targetName ?? "All Branches",
        color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
        accent: "from-blue-500",
      };
    case "branch":
      return {
        icon: Building2,
        label: targetName ?? "Branch",
        color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
        accent: "from-emerald-500",
      };
    case "batch":
      return {
        icon: Layers,
        label: targetName ?? "Batch",
        color: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
        accent: "from-purple-500",
      };
    default:
      return {
        icon: Globe,
        label: "Unknown",
        color: "bg-muted text-muted-foreground",
        accent: "from-muted",
      };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export default function AdminAnnouncements() {
  const { t } = useTranslation();

  // List state
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTarget, setFilterTarget] = useState("all_targets");

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [formBody, setFormBody] = useState("");
  const [formTargetType, setFormTargetType] = useState("all");
  const [formBranchId, setFormBranchId] = useState<string>("");
  const [formBatchId, setFormBatchId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  // Data for selects
  const [branchesList, setBranchesList] = useState<Branch[]>([]);
  const [batchesList, setBatchesList] = useState<Batch[]>([]);
  const [reachEstimate, setReachEstimate] = useState<ReachEstimate | null>(null);
  const [reachLoading, setReachLoading] = useState(false);

  // ─── Fetch announcements ──────────────────────────────────────────
  const fetchAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const queryParam =
        filterTarget !== "all_targets" ? `?target_type=${filterTarget}` : "";
      const res = await api<{ data: Announcement[] }>(
        `/admin/announcements${queryParam}`
      );
      setAnnouncements(res?.data ?? []);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to fetch announcements";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [filterTarget]);

  useEffect(() => {
    void fetchAnnouncements();
  }, [fetchAnnouncements]);

  // ─── Fetch branches ───────────────────────────────────────────────
  useEffect(() => {
    async function loadBranches() {
      try {
        const data = await api<Branch[]>("/admin/branches");
        setBranchesList((data ?? []).filter((b) => b.isActive !== false));
      } catch {
        // silently fail
      }
    }
    void loadBranches();
  }, []);

  // ─── Fetch batches when branch changes ────────────────────────────
  useEffect(() => {
    if (formTargetType !== "batch" || !formBranchId) {
      setBatchesList([]);
      return;
    }
    async function loadBatches() {
      try {
        const res = await api<{ data: Batch[] }>(
          `/admin/batches?branch_id=${formBranchId}`
        );
        setBatchesList(res?.data ?? []);
      } catch {
        setBatchesList([]);
      }
    }
    void loadBatches();
  }, [formTargetType, formBranchId]);

  // ─── Fetch reach estimate ─────────────────────────────────────────
  useEffect(() => {
    if (!dialogOpen) return;

    let targetId: string | null = null;
    if (formTargetType === "branch" && formBranchId) {
      targetId = formBranchId;
    } else if (formTargetType === "batch" && formBatchId) {
      targetId = formBatchId;
    } else if (formTargetType !== "all") {
      setReachEstimate(null);
      return;
    }

    setReachLoading(true);
    const params = new URLSearchParams({ target_type: formTargetType });
    if (targetId) params.set("target_id", targetId);

    api<ReachEstimate>(`/admin/announcements/reach-estimate?${params.toString()}`)
      .then((data) => {
        setReachEstimate(data ?? null);
      })
      .catch(() => {
        setReachEstimate(null);
      })
      .finally(() => {
        setReachLoading(false);
      });
  }, [dialogOpen, formTargetType, formBranchId, formBatchId]);

  // ─── Create announcement ──────────────────────────────────────────
  const handleCreate = async () => {
    if (!formTitle.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!formBody.trim()) {
      toast.error("Message body is required");
      return;
    }
    if (formTargetType === "branch" && !formBranchId) {
      toast.error("Please select a branch");
      return;
    }
    if (formTargetType === "batch" && !formBatchId) {
      toast.error("Please select a batch");
      return;
    }

    setSubmitting(true);
    try {
      let targetId: number | null = null;
      if (formTargetType === "branch") targetId = Number(formBranchId);
      if (formTargetType === "batch") targetId = Number(formBatchId);

      await api("/admin/announcements", undefined, {
        method: "POST",
        body: JSON.stringify({
          title: formTitle.trim(),
          body: formBody.trim(),
          target_type: formTargetType,
          target_id: targetId,
        }),
      });
      toast.success(t("announcements.created"));
      setDialogOpen(false);
      resetForm();
      void fetchAnnouncements();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create announcement";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Delete announcement ──────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api(`/admin/announcements/${deleteId}`, undefined, {
        method: "DELETE",
      });
      toast.success(t("announcements.deleted"));
      setDeleteId(null);
      void fetchAnnouncements();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete announcement";
      toast.error(message);
    }
  };

  const resetForm = () => {
    setFormTitle("");
    setFormBody("");
    setFormTargetType("all");
    setFormBranchId("");
    setFormBatchId("");
    setReachEstimate(null);
  };

  const openDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  // ═══════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════

  return (
    <div className="space-y-6">
      {/* ── CSS Animations ─────────────────────────────────────────── */}
      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .anim-card {
          animation: fadeSlideIn 0.4s ease-out both;
        }
      `}</style>

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">
            <span className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
              {t("announcements.title")}
            </span>
          </h1>
          <p className="text-muted-foreground mt-1">
            Create and manage announcements for students and parents
          </p>
        </div>
        <Button
          onClick={openDialog}
          className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all duration-300"
        >
          <Megaphone className="w-4 h-4 mr-2" />
          {t("announcements.newAnnouncement")}
        </Button>
      </div>

      {/* ── Filter Tabs ────────────────────────────────────────────── */}
      <Tabs value={filterTarget} onValueChange={setFilterTarget}>
        <TabsList className="bg-muted/50 backdrop-blur-sm">
          <TabsTrigger value="all_targets">{t("announcements.filterAll")}</TabsTrigger>
          <TabsTrigger value="branch">{t("announcements.filterBranch")}</TabsTrigger>
          <TabsTrigger value="batch">{t("announcements.filterBatch")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* ── Loading Skeletons ──────────────────────────────────────── */}
      {loading && (
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-border/50 p-6">
              <div className="flex gap-4">
                <Skeleton className="h-4 w-4 rounded" />
                <div className="flex-1 space-y-3">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Empty State ────────────────────────────────────────────── */}
      {!loading && announcements.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center anim-card">
          <div className="relative mb-6">
            <div className="absolute inset-0 blur-3xl bg-gradient-to-r from-indigo-500/20 to-purple-500/20 rounded-full" />
            <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 flex items-center justify-center">
              <Megaphone className="w-10 h-10 text-indigo-400" />
            </div>
          </div>
          <h3 className="text-xl font-semibold text-foreground mb-2">
            {t("announcements.noAnnouncements")}
          </h3>
          <p className="text-muted-foreground max-w-sm mb-6">
            {t("announcements.createFirst")}
          </p>
          <Button
            onClick={openDialog}
            className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white"
          >
            <Plus className="w-4 h-4 mr-2" />
            {t("announcements.newAnnouncement")}
          </Button>
        </div>
      )}

      {/* ── Announcement Cards ─────────────────────────────────────── */}
      {!loading && announcements.length > 0 && (
        <div className="grid gap-4">
          {announcements.map((ann, idx) => {
            const badge = getTargetBadge(ann.targetType, ann.targetName);
            const BadgeIcon = badge.icon;
            return (
              <div
                key={ann.id}
                className="anim-card group relative overflow-hidden rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm shadow-sm transition-all duration-300 hover:shadow-lg hover:scale-[1.005] hover:border-primary/20"
                style={{ animationDelay: `${idx * 80}ms` }}
              >
                {/* Left accent strip */}
                <div
                  className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${badge.accent} to-transparent`}
                />

                <div className="p-6 pl-5 ml-1">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      {/* Title */}
                      <h3 className="text-lg font-semibold text-foreground mb-1 truncate">
                        {ann.title}
                      </h3>
                      {/* Body preview */}
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                        {ann.body}
                      </p>
                      {/* Meta row */}
                      <div className="flex flex-wrap items-center gap-3">
                        {/* Target badge */}
                        <Badge variant="outline" className={`${badge.color} text-xs`}>
                          <BadgeIcon className="w-3 h-3 mr-1" />
                          {badge.label}
                        </Badge>
                        {/* Reach */}
                        <Badge variant="outline" className="text-xs bg-muted/50">
                          <UsersIcon className="w-3 h-3 mr-1" />
                          ~{ann.notificationCount} {t("announcements.users")}
                        </Badge>
                        {/* Creator */}
                        <span className="text-xs text-muted-foreground">
                          {t("announcements.createdBy")} {ann.createdBy}
                        </span>
                        {/* Date */}
                        <span className="text-xs text-muted-foreground">
                          {formatDate(ann.createdAt)}
                        </span>
                      </div>
                    </div>
                    {/* Delete button */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors shrink-0"
                      onClick={() => setDeleteId(ann.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Create Dialog ──────────────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
                <Megaphone className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle>{t("announcements.newAnnouncement")}</DialogTitle>
                <DialogDescription>
                  Send a notification to students and parents
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-5 mt-2">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="ann-title">{t("announcements.titleLabel")}</Label>
              <Input
                id="ann-title"
                placeholder="e.g. Holiday on Monday"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value.slice(0, 200))}
                maxLength={200}
                className="rounded-xl"
              />
              <p className="text-xs text-muted-foreground text-right">
                {t("announcements.charactersRemaining", { count: 200 - formTitle.length })}
              </p>
            </div>

            {/* Body */}
            <div className="space-y-2">
              <Label htmlFor="ann-body">{t("announcements.bodyLabel")}</Label>
              <Textarea
                id="ann-body"
                placeholder="Write your announcement message here..."
                value={formBody}
                onChange={(e) => setFormBody(e.target.value.slice(0, 2000))}
                maxLength={2000}
                rows={4}
                className="rounded-xl resize-none"
              />
              <p className="text-xs text-muted-foreground text-right">
                {t("announcements.charactersRemaining", { count: 2000 - formBody.length })}
              </p>
            </div>

            {/* Target type */}
            <div className="space-y-3">
              <Label>{t("announcements.targetLabel")}</Label>
              <RadioGroup
                value={formTargetType}
                onValueChange={(v) => {
                  setFormTargetType(v);
                  setFormBranchId("");
                  setFormBatchId("");
                }}
                className="grid grid-cols-3 gap-3"
              >
                {[
                  { value: "all", label: t("announcements.targetAll"), icon: Globe },
                  { value: "branch", label: t("announcements.targetBranch"), icon: Building2 },
                  { value: "batch", label: t("announcements.targetBatch"), icon: Layers },
                ].map((opt) => {
                  const OptIcon = opt.icon;
                  return (
                    <label
                      key={opt.value}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all duration-200 ${
                        formTargetType === opt.value
                          ? "border-primary bg-primary/5 shadow-sm"
                          : "border-border/50 hover:border-primary/30"
                      }`}
                    >
                      <RadioGroupItem value={opt.value} className="sr-only" />
                      <OptIcon className={`w-5 h-5 ${formTargetType === opt.value ? "text-primary" : "text-muted-foreground"}`} />
                      <span className="text-xs font-medium text-center">{opt.label}</span>
                    </label>
                  );
                })}
              </RadioGroup>
            </div>

            {/* Branch select */}
            {(formTargetType === "branch" || formTargetType === "batch") && (
              <div className="space-y-2">
                <Label>{t("announcements.selectBranch")}</Label>
                <Select
                  value={formBranchId || "placeholder_branch"}
                  onValueChange={(v) => {
                    setFormBranchId(v === "placeholder_branch" ? "" : v);
                    setFormBatchId("");
                  }}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder={t("announcements.selectBranch")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="placeholder_branch" disabled>
                      {t("announcements.selectBranch")}
                    </SelectItem>
                    {branchesList.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Batch select */}
            {formTargetType === "batch" && (
              <div className="space-y-2">
                <Label>{t("announcements.selectBatch")}</Label>
                {!formBranchId ? (
                  <p className="text-sm text-muted-foreground italic">
                    {t("announcements.selectBranchFirst")}
                  </p>
                ) : (
                  <Select
                    value={formBatchId || "placeholder_batch"}
                    onValueChange={(v) =>
                      setFormBatchId(v === "placeholder_batch" ? "" : v)
                    }
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue placeholder={t("announcements.selectBatch")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="placeholder_batch" disabled>
                        {t("announcements.selectBatch")}
                      </SelectItem>
                      {batchesList.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* Reach estimate */}
            {reachEstimate && (
              <div className="rounded-xl bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 p-4 flex items-center gap-3 anim-card">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shrink-0">
                  <UsersIcon className="w-5 h-5 text-white" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  {t("announcements.reachPreview", {
                    students: reachEstimate.students,
                    parents: reachEstimate.parents,
                  })}
                </p>
              </div>
            )}
            {reachLoading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                Calculating reach...
              </div>
            )}

            {/* Submit button */}
            <Button
              onClick={() => void handleCreate()}
              disabled={submitting}
              className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl transition-all duration-300 rounded-xl h-11"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("announcements.sending")}
                </>
              ) : (
                <>
                  <Megaphone className="w-4 h-4 mr-2" />
                  Send Announcement
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirmation ────────────────────────────────────── */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("common.confirm")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("announcements.deleteConfirm")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDelete()}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
