import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCurrentUser } from "@/auth";
import { api, getStoredJwt } from "@/api";
import { getPresignedUrlForUpload } from "@/qbapi";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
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
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import {
  BookOpen,
  Plus,
  Search,
  Trash2,
  DownloadCloud,
  FileText,
  Video,
  ImageIcon,
  File as FileIcon,
  Upload,
  Loader2,
  AlertTriangle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  X,
  FolderOpen,
} from "lucide-react";

// ═══════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════

interface Material {
  id: string;
  batchId: string;
  batchName?: string | null;
  subjectId?: string | null;
  subjectName?: string | null;
  teacherId?: string | null;
  teacherName?: string | null;
  title: string;
  description?: string | null;
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize?: number | null;
  topic: string;
  createdAt: string;
}

interface Batch {
  id: string;
  name: string;
  subjectId?: string | null;
  subject?: { id: string; name: string } | null;
  branchId?: string | null;
  branch?: { id: string; name: string } | null;
  teacherId?: string | null;
}

interface Subject {
  id: string;
  name: string;
}

interface MaterialsApiResponse {
  data: Material[];
  total: number;
  page: number;
  limit: number;
}

// ═══════════════════════════════════════════════════════════════════
// CONSTANTS & UTILITIES
// ═══════════════════════════════════════════════════════════════════

const PAGE_LIMIT = 20;

const ACCEPTED_FILE_TYPES = ".pdf,.mp4,.webm,.jpg,.jpeg,.png,.gif";
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const size = bytes / Math.pow(1024, i);
  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return "—";
  }
}

function getFileTypeInfo(fileType: string): {
  icon: typeof FileText;
  color: string;
  bgColor: string;
  label: string;
} {
  const lower = (fileType ?? "").toLowerCase();
  if (lower.includes("pdf")) {
    return {
      icon: FileText,
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-100 dark:bg-blue-900/40",
      label: "PDF",
    };
  }
  if (lower.includes("video") || lower.includes("mp4") || lower.includes("webm")) {
    return {
      icon: Video,
      color: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-100 dark:bg-purple-900/40",
      label: "Video",
    };
  }
  if (lower.includes("image") || lower.includes("png") || lower.includes("jpg") || lower.includes("jpeg") || lower.includes("gif")) {
    return {
      icon: ImageIcon,
      color: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-100 dark:bg-emerald-900/40",
      label: "Image",
    };
  }
  return {
    icon: FileIcon,
    color: "text-gray-600 dark:text-gray-400",
    bgColor: "bg-gray-100 dark:bg-gray-800",
    label: "File",
  };
}

// ═══════════════════════════════════════════════════════════════════
// ANIMATION VARIANTS
// ═══════════════════════════════════════════════════════════════════

const pageVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.97 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { delay: i * 0.06, duration: 0.4, ease: "easeOut" },
  }),
};

const rowVariants = {
  hidden: { opacity: 0, x: -10 },
  visible: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: { delay: i * 0.04, duration: 0.3 },
  }),
};

const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.3 } },
  exit: { opacity: 0, transition: { duration: 0.2 } },
};

// ═══════════════════════════════════════════════════════════════════
// SAFE API WRAPPER
// ═══════════════════════════════════════════════════════════════════

async function safeApi<T>(
  path: string,
  opts?: RequestInit
): Promise<{ data?: T; error?: string }> {
  try {
    const result = await api<T>(path, undefined, opts ?? {});
    return { data: result };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { error: `${opts?.method ?? "GET"} ${path}\nError: ${message}` };
  }
}

// ═══════════════════════════════════════════════════════════════════
// ERROR MODAL
// ═══════════════════════════════════════════════════════════════════

function ErrorModal({
  open,
  onClose,
  error,
}: {
  open: boolean;
  onClose: () => void;
  error: string;
}) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(error);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            API Error
          </DialogTitle>
          <DialogDescription>
            To fix this error, please copy and paste this error in the coding agent chat.
          </DialogDescription>
        </DialogHeader>
        <Textarea readOnly value={error} className="min-h-[200px] font-mono text-xs" />
        <DialogFooter>
          <Button variant="outline" onClick={() => void handleCopy()}>
            {copied ? (
              <>
                <Check className="h-4 w-4 mr-2" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 mr-2" /> Copy Error
              </>
            )}
          </Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════
// EMPTY STATE
// ═══════════════════════════════════════════════════════════════════

function EmptyState({
  message,
  description,
  showUpload,
  onUploadClick,
}: {
  message: string;
  description?: string;
  showUpload?: boolean;
  onUploadClick?: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col items-center justify-center py-20 text-center"
    >
      <div className="relative mb-6">
        <div className="rounded-full bg-muted p-7">
          <BookOpen className="h-12 w-12 text-muted-foreground/60" />
        </div>
        <div className="absolute -bottom-1 -right-1 rounded-full bg-primary/10 p-2">
          <FolderOpen className="h-5 w-5 text-primary/60" />
        </div>
      </div>
      <h3 className="text-xl font-semibold text-foreground">{message}</h3>
      {description && (
        <p className="text-sm text-muted-foreground mt-2 max-w-sm">{description}</p>
      )}
      {showUpload && onUploadClick && (
        <Button onClick={onUploadClick} className="mt-6 gap-2">
          <Upload className="h-4 w-4" /> Upload Your First Material
        </Button>
      )}
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// SKELETON LOADING
// ═══════════════════════════════════════════════════════════════════

function MaterialCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border/50 bg-card p-5 space-y-4 animate-pulse">
      <div className="flex items-start gap-3">
        <Skeleton className="h-12 w-12 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="flex justify-between items-center">
        <Skeleton className="h-3 w-24" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-8 w-8 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="p-6 space-y-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full rounded-lg" />
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// MATERIAL CARD (used in teacher & student views)
// ═══════════════════════════════════════════════════════════════════

function MaterialCard({
  material,
  index,
  showTeacher,
  showDelete,
  onDownload,
  onDelete,
}: {
  material: Material;
  index: number;
  showTeacher?: boolean;
  showDelete?: boolean;
  onDownload: (m: Material) => void | Promise<void>;
  onDelete?: (m: Material) => void;
}) {
  const ftInfo = getFileTypeInfo(material.fileType);
  const Icon = ftInfo.icon;

  return (
    <motion.div
      custom={index}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card p-5 shadow-sm transition-all duration-300 hover:shadow-xl hover:shadow-primary/5 hover:border-primary/20 hover:-translate-y-0.5"
    >
      {/* Subtle gradient overlay on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

      <div className="relative space-y-3">
        {/* Top row: icon + title */}
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex items-center justify-center h-12 w-12 rounded-xl shrink-0 transition-transform duration-300 group-hover:scale-110",
              ftInfo.bgColor
            )}
          >
            <Icon className={cn("h-6 w-6", ftInfo.color)} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-foreground truncate text-[0.95rem] leading-snug">
              {material.title}
            </h3>
            {material.description && (
              <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                {material.description}
              </p>
            )}
          </div>
        </div>

        {/* Topic badge + batch */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="secondary"
            className="text-xs font-medium bg-primary/10 text-primary hover:bg-primary/15 border-0 px-2.5 py-0.5"
          >
            {material.topic}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {material.batchName ?? "—"}
          </span>
        </div>

        {/* Teacher name (student view) */}
        {showTeacher && material.teacherName && (
          <p className="text-xs text-muted-foreground">
            By <span className="font-medium text-foreground/80">{material.teacherName}</span>
          </p>
        )}

        {/* Bottom row: meta + actions */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>{formatDate(material.createdAt)}</span>
            <span className="w-px h-3 bg-border" />
            <span>{formatFileSize(material.fileSize)}</span>
          </div>
          <div className="flex items-center gap-1">
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-primary hover:text-primary hover:bg-primary/10 rounded-lg transition-all duration-200"
                    onClick={() => void onDownload(material)}
                  >
                    <DownloadCloud className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Download</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            {showDelete && onDelete && (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-destructive/70 hover:text-destructive hover:bg-destructive/10 rounded-lg transition-all duration-200"
                      onClick={() => onDelete(material)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Delete</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// UPLOAD DIALOG (teacher only)
// ═══════════════════════════════════════════════════════════════════

function UploadMaterialDialog({
  open,
  onClose,
  batches,
  topics,
  onSuccess,
  setApiError,
}: {
  open: boolean;
  onClose: () => void;
  batches: Batch[];
  topics: string[];
  onSuccess: () => void;
  setApiError: (e: string | null) => void;
}) {
  const [batchId, setBatchId] = useState("none");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [topic, setTopic] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showTopicSuggestions, setShowTopicSuggestions] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const topicInputRef = useRef<HTMLInputElement>(null);

  const filteredTopics = useMemo(() => {
    if (!topic.trim()) return topics;
    return topics.filter((t) =>
      t.toLowerCase().includes(topic.toLowerCase())
    );
  }, [topic, topics]);

  const resetForm = () => {
    setBatchId("none");
    setTitle("");
    setDescription("");
    setTopic("");
    setFile(null);
    setUploadProgress(0);
    setUploading(false);
    setIsDragOver(false);
    setShowTopicSuggestions(false);
  };

  const handleClose = () => {
    if (uploading) return;
    resetForm();
    onClose();
  };

  const handleFileSelect = (selectedFile: File | null | undefined) => {
    if (!selectedFile) return;
    if (selectedFile.size > MAX_FILE_SIZE) {
      toast.error("File size must be less than 100MB");
      return;
    }
    setFile(selectedFile);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const droppedFile = e.dataTransfer?.files?.[0];
    handleFileSelect(droppedFile);
  };

  const handleSubmit = async () => {
    if (batchId === "none") {
      toast.error("Please select a batch");
      return;
    }
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!topic.trim()) {
      toast.error("Topic is required");
      return;
    }
    if (!file) {
      toast.error("Please select a file to upload");
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      const jwt = getStoredJwt();
      if (!jwt) {
        toast.error("Authentication required. Please sign in again.");
        setUploading(false);
        return;
      }

      // Step 1: Get presigned URL
      const uploadResult = await getPresignedUrlForUpload({
        jwt,
        fileName: file.name,
        contentType: file.type,
      });
      const presignedUrl = String(uploadResult?.url ?? "");
      const fileKey = String(uploadResult?.key ?? "");

      // Step 2: Upload file with progress tracking
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.addEventListener("progress", (e) => {
          if (e.lengthComputable) {
            setUploadProgress(Math.round((e.loaded / e.total) * 100));
          }
        });
        xhr.addEventListener("load", () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        });
        xhr.addEventListener("error", () => reject(new Error("Upload failed")));
        xhr.addEventListener("abort", () => reject(new Error("Upload aborted")));
        xhr.open("PUT", presignedUrl);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.send(file);
      });

      // Step 3: Create material record
      const { error } = await safeApi<unknown>("/api/materials", {
        method: "POST",
        body: JSON.stringify({
          batch_id: batchId,
          title: title.trim(),
          description: description.trim() || undefined,
          file_key: fileKey,
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
          topic: topic.trim(),
        }),
      });

      if (error) {
        setApiError(error);
      } else {
        toast.success("Material uploaded successfully!");
        onSuccess();
        handleClose();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setApiError(`POST /api/materials (upload)\nError: ${message}`);
    } finally {
      setUploading(false);
    }
  };

  const ftInfo = file ? getFileTypeInfo(file.type) : null;
  const FileTypeIcon = ftInfo?.icon ?? FileIcon;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="rounded-lg bg-primary/10 p-2">
              <Upload className="h-5 w-5 text-primary" />
            </div>
            Upload Study Material
          </DialogTitle>
          <DialogDescription>
            Upload a file for your students. Supported: PDF, Video, Images (max 100MB).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Batch selector */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">
              Batch <span className="text-destructive">*</span>
            </Label>
            <Select value={batchId} onValueChange={setBatchId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a batch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select a batch</SelectItem>
                {batches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              placeholder="e.g. Chapter 5 - Organic Chemistry Notes"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 100))}
              maxLength={100}
            />
            <p className="text-xs text-muted-foreground text-right">
              {title.length}/100
            </p>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Description</Label>
            <Textarea
              placeholder="Brief description of the material..."
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 500))}
              rows={2}
              maxLength={500}
            />
            <p className="text-xs text-muted-foreground text-right">
              {description.length}/500
            </p>
          </div>

          {/* Topic with suggestions */}
          <div className="space-y-1.5 relative">
            <Label className="text-sm font-medium">
              Topic <span className="text-destructive">*</span>
            </Label>
            <Input
              ref={topicInputRef}
              placeholder="e.g. Organic Chemistry, Thermodynamics..."
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setShowTopicSuggestions(true);
              }}
              onFocus={() => setShowTopicSuggestions(true)}
              onBlur={() => {
                // Delay to allow click on suggestion
                setTimeout(() => setShowTopicSuggestions(false), 200);
              }}
            />
            <AnimatePresence>
              {showTopicSuggestions && filteredTopics.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-40 overflow-y-auto"
                >
                  {filteredTopics.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors first:rounded-t-lg last:rounded-b-lg"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setTopic(t);
                        setShowTopicSuggestions(false);
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* File dropzone */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">
              File <span className="text-destructive">*</span>
            </Label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 cursor-pointer transition-all duration-300",
                isDragOver
                  ? "border-primary bg-primary/5 scale-[1.01]"
                  : "border-border hover:border-primary/40 hover:bg-muted/30"
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_FILE_TYPES}
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />

              {file ? (
                <div className="flex items-center gap-3 w-full">
                  <div
                    className={cn(
                      "flex items-center justify-center h-12 w-12 rounded-xl shrink-0",
                      ftInfo?.bgColor
                    )}
                  >
                    <FileTypeIcon className={cn("h-6 w-6", ftInfo?.color)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(file.size)} · {ftInfo?.label}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <>
                  <div className="rounded-full bg-muted p-3">
                    <Upload className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-foreground">
                      Click or drag to upload
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      PDF, MP4, WebM, JPG, PNG, GIF · Max 100MB
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Upload progress */}
          {uploading && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="space-y-2"
            >
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Uploading...</span>
                <span className="font-medium text-primary">{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} className="h-2" />
            </motion.div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={uploading}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={uploading}>
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Upload Material
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════
// TEACHER VIEW
// ═══════════════════════════════════════════════════════════════════

function TeacherView() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalMaterials, setTotalMaterials] = useState(0);
  const [page, setPage] = useState(1);

  // Filters
  const [batchFilter, setBatchFilter] = useState("all");
  const [topicFilter, setTopicFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Dialogs
  const [showUpload, setShowUpload] = useState(false);
  const [deletingMaterial, setDeletingMaterial] = useState<Material | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset page on filter change
  useEffect(() => {
    setPage(1);
  }, [batchFilter, topicFilter, debouncedSearch]);

  // Fetch batches
  useEffect(() => {
    void (async () => {
      const { data } = await safeApi<{ data: Batch[] }>("/api/batches");
      setBatches(data?.data ?? []);
    })();
  }, []);

  // Fetch topics
  const fetchTopics = useCallback(async () => {
    const selectedBatch = batches.find((b) => b.id === batchFilter);
    const subjectId = selectedBatch?.subjectId ?? selectedBatch?.subject?.id;
    const params = new URLSearchParams();
    if (subjectId) params.set("subject_id", subjectId);
    const { data } = await safeApi<{ data: string[] }>(`/api/materials/topics?${params}`);
    setTopics(data?.data ?? []);
  }, [batchFilter, batches]);

  useEffect(() => {
    void fetchTopics();
  }, [fetchTopics]);

  // Fetch materials
  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (batchFilter !== "all") params.set("batch_id", batchFilter);
    if (topicFilter !== "all") params.set("topic", topicFilter);
    if (debouncedSearch) params.set("search", debouncedSearch);
    params.set("page", String(page));
    params.set("limit", String(PAGE_LIMIT));

    const { data, error } = await safeApi<MaterialsApiResponse>(
      `/api/materials?${params}`
    );
    if (error) {
      setMaterials([]);
      setTotalMaterials(0);
    } else if (data) {
      setMaterials(data.data ?? []);
      setTotalMaterials(Number(data.total) || 0);
    }
    setLoading(false);
  }, [batchFilter, topicFilter, debouncedSearch, page]);

  useEffect(() => {
    void fetchMaterials();
  }, [fetchMaterials]);

  const totalPages = Math.max(1, Math.ceil(totalMaterials / PAGE_LIMIT));

  const handleDownload = async (m: Material) => {
    try {
      const { data, error } = await safeApi<{ url: string }>(
        `/api/materials/${m.id}/download`
      );
      if (error) {
        setApiError(error);
        return;
      }
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (err: unknown) {
      toast.error("Failed to download file");
    }
  };

  const handleDelete = async () => {
    if (!deletingMaterial) return;
    setDeleting(true);
    const { error } = await safeApi(`/api/materials/${deletingMaterial.id}`, {
      method: "DELETE",
    });
    if (error) {
      setApiError(error);
    } else {
      toast.success("Material deleted successfully");
      void fetchMaterials();
      void fetchTopics();
    }
    setDeleting(false);
    setDeletingMaterial(null);
  };

  const handleUploadSuccess = () => {
    void fetchMaterials();
    void fetchTopics();
  };

  return (
    <div className="space-y-6">
      {/* Filter bar */}
      <Card className="border-border/50 shadow-sm">
        <CardContent className="pt-5 pb-5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-auto min-w-[170px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Batch</Label>
              <Select value={batchFilter} onValueChange={setBatchFilter}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="All Batches" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Batches</SelectItem>
                  {batches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-full sm:w-auto min-w-[160px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Topic</Label>
              <Select value={topicFilter} onValueChange={setTopicFilter}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="All Topics" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Topics</SelectItem>
                  {topics.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-full sm:w-auto flex-1 min-w-[200px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search materials..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-10 rounded-xl"
                />
              </div>
            </div>
            <Button
              onClick={() => setShowUpload(true)}
              className="ml-auto h-10 gap-2 bg-gradient-to-r from-primary to-primary/80 shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 rounded-xl"
            >
              <Plus className="h-4 w-4" />
              Upload Material
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Materials Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <MaterialCardSkeleton key={i} />
          ))}
        </div>
      ) : materials.length === 0 ? (
        <EmptyState
          message="No materials found"
          description={
            debouncedSearch || batchFilter !== "all" || topicFilter !== "all"
              ? "Try adjusting your filters or search query."
              : "Upload your first study material for your students."
          }
          showUpload={!debouncedSearch && batchFilter === "all" && topicFilter === "all"}
          onUploadClick={() => setShowUpload(true)}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {materials.map((m, i) => (
              <MaterialCard
                key={m.id}
                material={m}
                index={i}
                showDelete
                onDownload={handleDownload}
                onDelete={(mat) => setDeletingMaterial(mat)}
              />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-muted-foreground">
                Showing {(page - 1) * PAGE_LIMIT + 1}–
                {Math.min(page * PAGE_LIMIT, totalMaterials)} of {totalMaterials}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Upload Dialog */}
      <UploadMaterialDialog
        open={showUpload}
        onClose={() => setShowUpload(false)}
        batches={batches}
        topics={topics}
        onSuccess={handleUploadSuccess}
        setApiError={setApiError}
      />

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deletingMaterial}
        onOpenChange={(open) => {
          if (!open) setDeletingMaterial(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              Delete Material
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <strong>&quot;{deletingMaterial?.title}&quot;</strong>? This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDelete()}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ErrorModal
        open={!!apiError}
        onClose={() => setApiError(null)}
        error={apiError ?? ""}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// STUDENT VIEW
// ═══════════════════════════════════════════════════════════════════

function StudentView() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [apiError, setApiError] = useState<string | null>(null);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch materials
  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (subjectFilter !== "all") params.set("subject_id", subjectFilter);
    if (debouncedSearch) params.set("search", debouncedSearch);
    params.set("limit", "100"); // Fetch all for grouping

    const { data, error } = await safeApi<MaterialsApiResponse>(
      `/api/materials?${params}`
    );
    if (error) {
      setMaterials([]);
    } else if (data) {
      setMaterials(data.data ?? []);
    }
    setLoading(false);
  }, [subjectFilter, debouncedSearch]);

  useEffect(() => {
    void fetchMaterials();
  }, [fetchMaterials]);

  // Get unique subjects from materials
  const uniqueSubjects = useMemo(() => {
    const subjectMap = new Map<string, string>();
    for (const m of materials) {
      if (m.subjectId && m.subjectName) {
        subjectMap.set(m.subjectId, m.subjectName);
      }
    }
    return Array.from(subjectMap.entries()).map(([id, name]) => ({ id, name }));
  }, [materials]);

  // Group materials by topic
  const groupedByTopic = useMemo(() => {
    const groups: Record<string, Material[]> = {};
    for (const m of materials) {
      const t = m.topic || "Uncategorized";
      if (!groups[t]) groups[t] = [];
      groups[t].push(m);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [materials]);

  const handleDownload = async (m: Material) => {
    try {
      const { data, error } = await safeApi<{ url: string }>(
        `/api/materials/${m.id}/download`
      );
      if (error) {
        setApiError(error);
        return;
      }
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch {
      toast.error("Failed to download file");
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter bar */}
      <div className="flex flex-wrap items-end gap-3">
        {/* Subject filter pills */}
        <div className="flex flex-wrap gap-2 flex-1">
          <Button
            variant={subjectFilter === "all" ? "default" : "outline"}
            size="sm"
            className="rounded-full h-9 px-4"
            onClick={() => setSubjectFilter("all")}
          >
            All Subjects
          </Button>
          {uniqueSubjects.map((s) => (
            <Button
              key={s.id}
              variant={subjectFilter === s.id ? "default" : "outline"}
              size="sm"
              className="rounded-full h-9 px-4"
              onClick={() => setSubjectFilter(s.id)}
            >
              {s.name}
            </Button>
          ))}
        </div>
        <div className="w-full sm:w-auto min-w-[240px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search materials..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10 rounded-xl"
            />
          </div>
        </div>
      </div>

      {/* Materials grouped by topic */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <MaterialCardSkeleton key={i} />
          ))}
        </div>
      ) : groupedByTopic.length === 0 ? (
        <EmptyState
          message="No materials found"
          description={
            debouncedSearch || subjectFilter !== "all"
              ? "Try adjusting your filters or search query."
              : "Your teachers haven't uploaded any materials yet."
          }
        />
      ) : (
        <Accordion type="multiple" defaultValue={groupedByTopic.map(([t]) => t)} className="space-y-3">
          {groupedByTopic.map(([topic, mats]) => (
            <AccordionItem
              key={topic}
              value={topic}
              className="border border-border/50 rounded-xl overflow-hidden bg-card/50 px-4"
            >
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center h-8 w-8 rounded-lg bg-primary/10">
                    <BookOpen className="h-4 w-4 text-primary" />
                  </div>
                  <span className="font-semibold text-foreground">{topic}</span>
                  <Badge variant="secondary" className="text-xs ml-1">
                    {mats.length}
                  </Badge>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">
                  {mats.map((m, i) => (
                    <MaterialCard
                      key={m.id}
                      material={m}
                      index={i}
                      showTeacher
                      onDownload={handleDownload}
                    />
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      <ErrorModal
        open={!!apiError}
        onClose={() => setApiError(null)}
        error={apiError ?? ""}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ADMIN VIEW
// ═══════════════════════════════════════════════════════════════════

function AdminView() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalMaterials, setTotalMaterials] = useState(0);
  const [page, setPage] = useState(1);

  // Filters
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Dialogs
  const [deletingMaterial, setDeletingMaterial] = useState<Material | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset page on filter change
  useEffect(() => {
    setPage(1);
  }, [subjectFilter, typeFilter, debouncedSearch]);

  // Fetch subjects
  useEffect(() => {
    void (async () => {
      const { data } = await safeApi<{ data: Subject[] }>("/api/subjects");
      setSubjects(data?.data ?? []);
    })();
  }, []);

  // Fetch materials
  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (subjectFilter !== "all") params.set("subject_id", subjectFilter);
    if (debouncedSearch) params.set("search", debouncedSearch);
    params.set("page", String(page));
    params.set("limit", String(PAGE_LIMIT));

    const { data, error } = await safeApi<MaterialsApiResponse>(
      `/api/materials?${params}`
    );
    if (error) {
      setMaterials([]);
      setTotalMaterials(0);
    } else if (data) {
      setMaterials(data.data ?? []);
      setTotalMaterials(Number(data.total) || 0);
    }
    setLoading(false);
  }, [subjectFilter, debouncedSearch, page]);

  useEffect(() => {
    void fetchMaterials();
  }, [fetchMaterials]);

  const totalPages = Math.max(1, Math.ceil(totalMaterials / PAGE_LIMIT));

  // Compute stats from fetched data
  const stats = useMemo(() => {
    let pdf = 0;
    let video = 0;
    let image = 0;
    for (const m of materials) {
      const ft = (m.fileType ?? "").toLowerCase();
      if (ft.includes("pdf")) pdf++;
      else if (ft.includes("video") || ft.includes("mp4") || ft.includes("webm")) video++;
      else if (ft.includes("image") || ft.includes("png") || ft.includes("jpg") || ft.includes("jpeg") || ft.includes("gif")) image++;
    }
    return { total: totalMaterials, pdf, video, image };
  }, [materials, totalMaterials]);

  // Client-side file type filter
  const filteredMaterials = useMemo(() => {
    if (typeFilter === "all") return materials;
    return materials.filter((m) => {
      const ft = (m.fileType ?? "").toLowerCase();
      if (typeFilter === "pdf") return ft.includes("pdf");
      if (typeFilter === "video") return ft.includes("video") || ft.includes("mp4") || ft.includes("webm");
      if (typeFilter === "image") return ft.includes("image") || ft.includes("png") || ft.includes("jpg") || ft.includes("jpeg") || ft.includes("gif");
      return true;
    });
  }, [materials, typeFilter]);

  const handleDownload = async (m: Material) => {
    try {
      const { data, error } = await safeApi<{ url: string }>(
        `/api/materials/${m.id}/download`
      );
      if (error) {
        setApiError(error);
        return;
      }
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch {
      toast.error("Failed to download file");
    }
  };

  const handleDelete = async () => {
    if (!deletingMaterial) return;
    setDeleting(true);
    const { error } = await safeApi(`/api/materials/${deletingMaterial.id}`, {
      method: "DELETE",
    });
    if (error) {
      setApiError(error);
    } else {
      toast.success("Material deleted successfully");
      void fetchMaterials();
    }
    setDeleting(false);
    setDeletingMaterial(null);
  };

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Materials",
            value: stats.total,
            icon: BookOpen,
            gradient: "from-primary/15 to-primary/5",
            iconColor: "text-primary",
          },
          {
            label: "PDF Documents",
            value: stats.pdf,
            icon: FileText,
            gradient: "from-blue-500/15 to-blue-500/5",
            iconColor: "text-blue-500",
          },
          {
            label: "Videos",
            value: stats.video,
            icon: Video,
            gradient: "from-purple-500/15 to-purple-500/5",
            iconColor: "text-purple-500",
          },
          {
            label: "Images",
            value: stats.image,
            icon: ImageIcon,
            gradient: "from-emerald-500/15 to-emerald-500/5",
            iconColor: "text-emerald-500",
          },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            custom={i}
            variants={cardVariants}
            initial="hidden"
            animate="visible"
          >
            <Card
              className={cn(
                "relative overflow-hidden border-border/50 hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5"
              )}
            >
              <div
                className={cn(
                  "absolute inset-0 bg-gradient-to-br pointer-events-none",
                  stat.gradient
                )}
              />
              <CardContent className="relative pt-5 pb-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      {stat.label}
                    </p>
                    <p className="text-3xl font-bold text-foreground mt-1 tabular-nums">
                      {loading ? (
                        <Skeleton className="h-9 w-16 inline-block" />
                      ) : (
                        stat.value
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl bg-background/50 p-3 shadow-sm">
                    <stat.icon className={cn("h-6 w-6", stat.iconColor)} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <Card className="border-border/50 shadow-sm">
        <CardContent className="pt-5 pb-5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-auto flex-1 min-w-[200px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search materials..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-10 rounded-xl"
                />
              </div>
            </div>
            <div className="w-full sm:w-auto min-w-[160px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Subject</Label>
              <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="All Subjects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Subjects</SelectItem>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-full sm:w-auto min-w-[140px]">
              <Label className="text-xs text-muted-foreground mb-1 block">File Type</Label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="pdf">PDF</SelectItem>
                  <SelectItem value="video">Video</SelectItem>
                  <SelectItem value="image">Image</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-border/50 overflow-hidden shadow-sm">
        <CardContent className="p-0">
          {loading ? (
            <TableSkeleton />
          ) : filteredMaterials.length === 0 ? (
            <EmptyState
              message="No materials found"
              description="Try adjusting your filters or search query."
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="font-semibold">Title</TableHead>
                      <TableHead className="font-semibold">Subject</TableHead>
                      <TableHead className="font-semibold">Topic</TableHead>
                      <TableHead className="font-semibold">Teacher</TableHead>
                      <TableHead className="font-semibold">Batch</TableHead>
                      <TableHead className="font-semibold">Type</TableHead>
                      <TableHead className="font-semibold">Date</TableHead>
                      <TableHead className="font-semibold">Size</TableHead>
                      <TableHead className="font-semibold text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMaterials.map((m, i) => {
                      const ftInfo = getFileTypeInfo(m.fileType);
                      return (
                        <motion.tr
                          key={m.id}
                          custom={i}
                          variants={rowVariants}
                          initial="hidden"
                          animate="visible"
                          className="hover:bg-muted/50 transition-colors border-b border-border/50"
                        >
                          <TableCell className="font-medium max-w-[200px] truncate">
                            {m.title}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {m.subjectName ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-xs">
                              {m.topic}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {m.teacherName ?? "—"}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {m.batchName ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={cn(
                                "text-xs border-0",
                                ftInfo.bgColor,
                                ftInfo.color
                              )}
                            >
                              {ftInfo.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {formatDate(m.createdAt)}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {formatFileSize(m.fileSize)}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-primary hover:bg-primary/10"
                                onClick={() => void handleDownload(m)}
                              >
                                <DownloadCloud className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-destructive/70 hover:text-destructive hover:bg-destructive/10"
                                onClick={() => setDeletingMaterial(m)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </motion.tr>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden p-4 space-y-3">
                {filteredMaterials.map((m, i) => (
                  <MaterialCard
                    key={m.id}
                    material={m}
                    index={i}
                    showTeacher
                    showDelete
                    onDownload={handleDownload}
                    onDelete={(mat) => setDeletingMaterial(mat)}
                  />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-border/50 bg-muted/20">
                  <p className="text-sm text-muted-foreground">
                    Showing {(page - 1) * PAGE_LIMIT + 1}–
                    {Math.min(page * PAGE_LIMIT, totalMaterials)} of{" "}
                    {totalMaterials}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deletingMaterial}
        onOpenChange={(open) => {
          if (!open) setDeletingMaterial(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              Delete Material
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <strong>&quot;{deletingMaterial?.title}&quot;</strong>? This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDelete()}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ErrorModal
        open={!!apiError}
        onClose={() => setApiError(null)}
        error={apiError ?? ""}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// MAIN MATERIALS PAGE
// ═══════════════════════════════════════════════════════════════════

export default function MaterialsPage() {
  const currentUser = useCurrentUser();
  const role = currentUser?.role ?? "";

  const roleDescriptions: Record<string, string> = {
    superadmin:
      "View and manage study materials across all branches, subjects, and teachers.",
    admin:
      "View and manage study materials for your branch.",
    teacher:
      "Upload and manage study materials for your students.",
    student:
      "Access study materials shared by your teachers.",
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
      >
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5">
            <BookOpen className="h-6 w-6 text-primary" />
          </div>
          Study Materials
        </h1>
        <p className="text-muted-foreground mt-1.5 ml-[52px]">
          {roleDescriptions[role] ?? "Access and manage study materials."}
        </p>
      </motion.div>

      {/* Role-based view */}
      {role === "teacher" ? (
        <TeacherView />
      ) : role === "student" ? (
        <StudentView />
      ) : role === "superadmin" || role === "admin" ? (
        <AdminView />
      ) : (
        <Card className="border-border/50">
          <CardContent className="p-12 text-center">
            <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              Your account does not have access to study materials.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Footer */}
      <p className="text-center text-xs text-muted-foreground py-4">
        Powered by SmartCoach Academy
      </p>
    </motion.div>
  );
}
