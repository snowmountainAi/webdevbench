import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router";
import {
  ArrowLeft,
  Pencil,
  Archive,
  ArchiveRestore,
  Trash2,
  Zap,
  Building2,
  User as UserIcon,
  Handshake,
  Shield as ShieldIcon,
  Landmark,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  UploadCloud,
  Check,
  X,
  Loader2,
  Clock,
  Users as UsersIcon,
  DollarSign,
  Calendar,
  MapPin,
  Scale,
  AlertTriangle,
  Pentagon,
  BarChart3,
  FlaskConical,
  ChevronDown,
  ChevronUp,
  Target,
  Eye,
} from "lucide-react";
import PipelineStepperEnhanced from "@/components/pipeline/PipelineStepper";
import CreditBalanceIndicator from "@/components/pipeline/CreditBalanceIndicator";
import TriggerAnalysisButton from "@/components/pipeline/TriggerAnalysisButton";
import EntitiesTab from "@/components/pipeline/EntitiesTab";
import ContradictionsTab from "@/components/pipeline/ContradictionsTab";
import RiskAssessmentTab from "@/components/pipeline/RiskAssessmentTab";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/auth";
import { ROUTES, ROLES } from "@/constants";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  fetchCase,
  fetchDocument,
  archiveCase,
  unarchiveCase,
  deleteCase,
  requestUpload,
  uploadFileWithProgress,
  confirmUpload,
  deleteDocument,
  type Case,
  type Document as DocType,
} from "@/lib/cases-api";
import EditCaseDialog from "@/components/cases/EditCaseDialog";
import { fetchCaseReports, generateReport, type Report as ReportType } from "@/lib/reports-api";
import SimulationsTab from "@/components/SimulationsTab";
import { api } from "@/api";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

// ═══════════════════════════════════════════════════════════════════════════════
// CASE DASHBOARD TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface CaseDashboardData {
  case: any;
  documents: any[];
  analyses: any[];
  riskScores: {
    overall?: number;
    financial?: number;
    regulatory?: number;
    reputation?: number;
    operational?: number;
  } | null;
  contradictions: {
    critical: number;
    moderate: number;
    minor: number;
  } | null;
  pipelineStatus: {
    entityExtraction: string;
    contradictionDetection: string;
    riskScoring: string;
    reportGeneration: string;
  } | null;
  simulations: any;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CASE DASHBOARD SECTION
// ═══════════════════════════════════════════════════════════════════════════════

function CaseDashboardSection({ caseId, caseData: parentCaseData }: { caseId: string; caseData: Case }) {
  const [dashData, setDashData] = useState<CaseDashboardData | null>(null);
  const [isOpen, setIsOpen] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!caseId) return;
    setLoading(true);
    api<Record<string, any>>(`/data/dashboard/case/${caseId}`)
      .then((resp) => {
        if (!resp) { setDashData(null); return; }
        // Map snake_case backend response to camelCase frontend shape
        const mapped: CaseDashboardData = {
          case: resp.case ?? null,
          documents: resp.document_list ?? [],
          analyses: [],
          riskScores: resp.current_risk_scores ? {
            overall: resp.current_risk_scores.overall,
            financial: resp.current_risk_scores.financial,
            regulatory: resp.current_risk_scores.regulatory,
            reputation: resp.current_risk_scores.reputation,
            operational: resp.current_risk_scores.operational,
          } : null,
          contradictions: resp.contradictions_summary ? {
            critical: resp.contradictions_summary.critical ?? 0,
            moderate: (resp.contradictions_summary.high ?? 0) + (resp.contradictions_summary.medium ?? 0),
            minor: resp.contradictions_summary.low ?? 0,
          } : null,
          pipelineStatus: resp.pipeline_progress ? {
            entityExtraction: resp.pipeline_progress.entity_extraction ?? "pending",
            contradictionDetection: resp.pipeline_progress.contradiction_detection ?? "pending",
            riskScoring: resp.pipeline_progress.risk_scoring ?? "pending",
            reportGeneration: resp.pipeline_progress.report_generation ?? "pending",
          } : null,
          simulations: { count: resp.simulation_count ?? 0 },
        };
        setDashData(mapped);
      })
      .catch(() => setDashData(null))
      .finally(() => setLoading(false));
  }, [caseId]);

  const riskScores = dashData?.riskScores ?? null;
  const contradictions = dashData?.contradictions ?? null;
  const pipelineStatus = dashData?.pipelineStatus ?? null;
  const docs = parentCaseData?.documents ?? [];

  // Document status distribution
  const docStatuses = {
    pending: docs.filter((d) => d.extractionStatus === "pending").length,
    processing: docs.filter((d) => d.extractionStatus === "processing").length,
    completed: docs.filter((d) => d.extractionStatus === "completed").length,
    failed: docs.filter((d) => d.extractionStatus === "failed").length,
  };

  const overallRisk = Number(riskScores?.overall ?? parentCaseData?.riskScoreOverall ?? 0);
  const riskColor = overallRisk > 70 ? "text-red-400" : overallRisk > 30 ? "text-amber-400" : "text-emerald-400";
  const riskBg = overallRisk > 70 ? "bg-red-500/10 border-red-500/20" : overallRisk > 30 ? "bg-amber-500/10 border-amber-500/20" : "bg-emerald-500/10 border-emerald-500/20";

  // Pipeline steps with status
  const pipelineSteps = [
    { label: "Entity Extraction", key: "entityExtraction", icon: Eye },
    { label: "Contradiction Detection", key: "contradictionDetection", icon: AlertTriangle },
    { label: "Risk Scoring", key: "riskScoring", icon: Target },
    { label: "Report Generation", key: "reportGeneration", icon: FileText },
  ];

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="rounded-2xl border border-white/[0.06] bg-slate-900/30 backdrop-blur-sm overflow-hidden animate-fade-in-up stagger-2">
        <CollapsibleTrigger asChild>
          <button className="w-full flex items-center justify-between px-5 py-3 hover:bg-white/[0.02] transition-colors">
            <span className="text-sm font-semibold text-slate-300 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-blue-400" />
              Case Intelligence Dashboard
            </span>
            {isOpen ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          {loading ? (
            <div className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="h-24 rounded-xl bg-slate-800/30 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="p-5 space-y-4">
              {/* Row 1: Pipeline Progress + Overall Risk */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Pipeline Visualization */}
                <div className="lg:col-span-2 rounded-xl border border-white/[0.04] bg-white/[0.02] p-4">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-3">Pipeline Status</p>
                  <div className="flex items-center gap-2">
                    {pipelineSteps.map((step, i) => {
                      const status = pipelineStatus?.[step.key as keyof typeof pipelineStatus] ?? "pending";
                      const isDone = status === "completed";
                      const isRunning = status === "running" || status === "processing";
                      const isFailed = status === "failed";
                      const StepIcon = step.icon;

                      return (
                        <div key={step.key} className="flex items-center flex-1 last:flex-initial">
                          <div className="flex flex-col items-center">
                            <div className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all",
                              isDone ? "border-emerald-400 bg-emerald-500/20" :
                              isRunning ? "border-blue-400 bg-blue-500/20 animate-pipeline-pulse" :
                              isFailed ? "border-red-400 bg-red-500/20" :
                              "border-slate-600 bg-slate-800/50"
                            )}>
                              {isDone ? <Check className="h-4 w-4 text-emerald-400" /> :
                               isFailed ? <X className="h-4 w-4 text-red-400" /> :
                               isRunning ? <Loader2 className="h-4 w-4 text-blue-400 animate-spin" /> :
                               <StepIcon className="h-4 w-4 text-slate-500" />}
                            </div>
                            <span className={cn(
                              "text-[9px] mt-1.5 text-center max-w-[70px] leading-tight font-medium",
                              isDone ? "text-emerald-400" : isRunning ? "text-blue-400" : isFailed ? "text-red-400" : "text-slate-600"
                            )}>
                              {step.label}
                            </span>
                          </div>
                          {i < pipelineSteps.length - 1 && (
                            <div className={cn(
                              "flex-1 h-0.5 mx-1 mt-[-16px]",
                              isDone ? "bg-emerald-400" : isRunning ? "bg-blue-400/40" : "bg-slate-700"
                            )} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Overall Risk Score */}
                <div className={cn("rounded-xl border p-4 flex flex-col items-center justify-center", riskBg)}>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-2">Overall Risk</p>
                  {overallRisk > 0 ? (
                    <>
                      <p className={cn("text-5xl font-bold tabular-nums", riskColor)}>
                        {overallRisk.toFixed(0)}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-1">/ 100</p>
                    </>
                  ) : (
                    <p className="text-sm text-slate-600">Not scored yet</p>
                  )}
                </div>
              </div>

              {/* Row 2: Contradictions + Document Status */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Contradiction cards */}
                <div className="rounded-xl border border-red-500/15 bg-red-500/5 p-3 text-center">
                  <p className="text-[10px] uppercase tracking-wider text-red-400/60 font-semibold">Critical</p>
                  <p className="text-2xl font-bold text-red-400 mt-1">{contradictions?.critical ?? 0}</p>
                </div>
                <div className="rounded-xl border border-amber-500/15 bg-amber-500/5 p-3 text-center">
                  <p className="text-[10px] uppercase tracking-wider text-amber-400/60 font-semibold">Moderate</p>
                  <p className="text-2xl font-bold text-amber-400 mt-1">{contradictions?.moderate ?? 0}</p>
                </div>
                <div className="rounded-xl border border-yellow-500/15 bg-yellow-500/5 p-3 text-center">
                  <p className="text-[10px] uppercase tracking-wider text-yellow-400/60 font-semibold">Minor</p>
                  <p className="text-2xl font-bold text-yellow-400 mt-1">{contradictions?.minor ?? 0}</p>
                </div>

                {/* Document Status */}
                <div className="rounded-xl border border-white/[0.04] bg-white/[0.02] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-2">Documents</p>
                  <div className="flex flex-wrap gap-1.5">
                    {docStatuses.completed > 0 && (
                      <Badge variant="outline" className="text-[9px] border-emerald-500/30 text-emerald-400 bg-emerald-500/10">
                        {docStatuses.completed} extracted
                      </Badge>
                    )}
                    {docStatuses.processing > 0 && (
                      <Badge variant="outline" className="text-[9px] border-blue-500/30 text-blue-400 bg-blue-500/10">
                        {docStatuses.processing} processing
                      </Badge>
                    )}
                    {docStatuses.pending > 0 && (
                      <Badge variant="outline" className="text-[9px] border-slate-500/30 text-slate-400">
                        {docStatuses.pending} pending
                      </Badge>
                    )}
                    {docStatuses.failed > 0 && (
                      <Badge variant="outline" className="text-[9px] border-red-500/30 text-red-400 bg-red-500/10">
                        {docStatuses.failed} failed
                      </Badge>
                    )}
                    {docs.length === 0 && (
                      <span className="text-[10px] text-slate-600">No documents</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function getRelativeTime(dateString: string | null | undefined): string {
  if (!dateString) return "—";
  try {
    const now = Date.now();
    const then = new Date(dateString).getTime();
    if (isNaN(then)) return "—";
    const diffMs = now - then;
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(dateString).toLocaleDateString();
  } catch {
    return "—";
  }
}

function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes) return "0 B";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
}

function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "—";
  try {
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

const ENTITY_ICONS: Record<string, React.ElementType> = {
  company: Building2,
  individual: UserIcon,
  partnership: Handshake,
  trust: ShieldIcon,
  government_entity: Landmark,
};

const ENTITY_LABELS: Record<string, string> = {
  company: "Company",
  individual: "Individual",
  partnership: "Partnership",
  trust: "Trust",
  government_entity: "Gov. Entity",
};

const INVESTIGATION_LABELS: Record<string, string> = {
  pre_investment: "Pre-Investment DD",
  post_investment: "Post-Investment Review",
  annual_review: "Annual Review",
  incident_triggered: "Incident Triggered",
  regulatory_compliance: "Regulatory Compliance",
};

const PRIORITY_STYLES: Record<string, string> = {
  critical: "bg-red-500/15 text-red-400 border-red-500/30",
  high: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  medium: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  low: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
};

const PIPELINE_STAGES = [
  { key: "document_collection", label: "Document Collection" },
  { key: "entity_extraction", label: "Entity Extraction" },
  { key: "contradiction_analysis", label: "Contradiction Detection" },
  { key: "risk_scoring", label: "Risk Scoring" },
  { key: "report_generation", label: "Report Generation" },
];

const ALL_PIPELINE_KEYS = ["not_started", ...PIPELINE_STAGES.map((s) => s.key), "completed"];

function getPipelineStageIndex(stage: string): number {
  return ALL_PIPELINE_KEYS.indexOf(stage);
}

function getDocIcon(fileName: string): { icon: React.ElementType; color: string } {
  const ext = fileName?.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return { icon: FileText, color: "text-red-400" };
  if (ext === "docx" || ext === "doc") return { icon: FileText, color: "text-blue-400" };
  if (ext === "xlsx" || ext === "xls") return { icon: FileSpreadsheet, color: "text-emerald-400" };
  if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) return { icon: ImageIcon, color: "text-purple-400" };
  return { icon: FileText, color: "text-slate-400" };
}

// ═══════════════════════════════════════════════════════════════════════════════
// PIPELINE STEPPER
// ═══════════════════════════════════════════════════════════════════════════════

function PipelineStepper({ stage }: { stage: string }) {
  const currentIdx = getPipelineStageIndex(stage);
  const isCompleted = stage === "completed";
  const isNotStarted = stage === "not_started";

  return (
    <div className="flex items-center w-full px-2">
      {PIPELINE_STAGES.map((s, i) => {
        const stageIdx = i + 1; // offset from not_started
        const isDone = isCompleted || currentIdx > stageIdx;
        const isCurrent = currentIdx === stageIdx && !isCompleted;
        const isFuture = !isDone && !isCurrent;

        return (
          <div key={s.key} className="flex items-center flex-1 last:flex-initial">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "relative flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-500",
                  isDone
                    ? "border-emerald-400 bg-emerald-500/20"
                    : isCurrent
                      ? "border-blue-400 bg-blue-500/20 animate-pipeline-pulse"
                      : "border-slate-600 bg-slate-800/50"
                )}
              >
                {isDone ? (
                  <Check className="h-5 w-5 text-emerald-400" />
                ) : isCurrent ? (
                  <div className="h-3 w-3 rounded-full bg-blue-400" />
                ) : (
                  <div className="h-2.5 w-2.5 rounded-full bg-slate-600" />
                )}
                {isCurrent && (
                  <div className="absolute inset-0 rounded-full border-2 border-blue-400/50 animate-spin-slow" style={{ borderTopColor: "transparent", borderRightColor: "transparent" }} />
                )}
              </div>
              <span className={cn(
                "text-[10px] mt-2 text-center max-w-[80px] leading-tight font-medium",
                isDone ? "text-emerald-400" : isCurrent ? "text-blue-400" : "text-slate-600"
              )}>
                {s.label}
              </span>
            </div>
            {i < PIPELINE_STAGES.length - 1 && (
              <div className={cn(
                "flex-1 h-0.5 mx-1 mt-[-20px] transition-all duration-500",
                isDone ? "bg-emerald-400" : isCurrent ? "bg-blue-400/50" : "bg-slate-700 border-t border-dashed border-slate-600 h-0"
              )} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// DOCUMENT CARD
// ═══════════════════════════════════════════════════════════════════════════════

function DocumentCard({
  doc,
  onSelect,
  onDelete,
}: {
  doc: DocType;
  onSelect: (doc: DocType) => void;
  onDelete: (doc: DocType) => void;
}) {
  const { icon: DocIcon, color } = getDocIcon(doc.fileName ?? "");

  return (
    <div
      onClick={() => onSelect(doc)}
      className="group relative rounded-xl border border-white/[0.06] bg-slate-800/30 p-4 cursor-pointer hover:shadow-lg hover:border-blue-500/20 transition-all duration-300 hover:-translate-y-0.5"
    >
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(doc); }}
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-all"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      <div className="flex items-start gap-3">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.05]")}>
          <DocIcon className={cn("h-5 w-5", color)} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-200 truncate group-hover:text-blue-400 transition-colors">
            {doc.fileName ?? "Untitled"}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {formatFileSize(doc.fileSize)} • {formatDate(doc.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-3">
        <Badge variant="outline" className={cn(
          "text-[9px] px-1.5 py-0",
          doc.extractionStatus === "completed"
            ? "border-emerald-500/30 text-emerald-400"
            : doc.extractionStatus === "failed"
              ? "border-red-500/30 text-red-400"
              : "border-yellow-500/30 text-yellow-400"
        )}>
          {doc.extractionStatus ?? "pending"}
        </Badge>
        {doc.ocrStatus && doc.ocrStatus !== "not_applicable" && (
          <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-blue-500/30 text-blue-400">
            OCR: {doc.ocrStatus}
          </Badge>
        )}
      </div>

      {doc.ocrConfidence != null && (
        <div className="mt-2">
          <div className="h-1 w-full rounded-full bg-slate-700 overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                Number(doc.ocrConfidence) > 80
                  ? "bg-emerald-500"
                  : Number(doc.ocrConfidence) > 50
                    ? "bg-yellow-500"
                    : "bg-red-500"
              )}
              style={{ width: `${Math.min(100, Number(doc.ocrConfidence))}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// DOCUMENT SIDE PANEL
// ═══════════════════════════════════════════════════════════════════════════════

function DocumentSidePanel({
  doc,
  onClose,
}: {
  doc: DocType | null;
  onClose: () => void;
}) {
  const [fullDoc, setFullDoc] = useState<DocType | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (doc?.id) {
      setLoading(true);
      fetchDocument(doc.id)
        .then((d) => setFullDoc(d))
        .catch(() => setFullDoc(doc))
        .finally(() => setLoading(false));
    } else {
      setFullDoc(null);
    }
  }, [doc]);

  if (!doc) return null;

  const displayDoc = fullDoc ?? doc;
  const { icon: DocIcon, color } = getDocIcon(displayDoc.fileName ?? "");

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="fixed right-0 top-0 z-50 h-full w-[500px] max-w-[90vw] bg-slate-900 border-l border-white/[0.06] shadow-2xl animate-slide-in-right flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <DocIcon className={cn("h-5 w-5 shrink-0", color)} />
            <h3 className="text-sm font-semibold text-slate-200 truncate">{displayDoc.fileName ?? "Document"}</h3>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-slate-400 hover:text-slate-200 hover:bg-white/5 h-8 w-8 shrink-0">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-4 w-3/4 bg-slate-800" />
              <Skeleton className="h-4 w-1/2 bg-slate-800" />
              <Skeleton className="h-32 w-full bg-slate-800" />
            </div>
          ) : (
            <>
              {/* File Info */}
              <div>
                <h4 className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-3">File Information</h4>
                <div className="space-y-2">
                  {[
                    ["Type", displayDoc.fileType ?? "—"],
                    ["Size", formatFileSize(displayDoc.fileSize)],
                    ["Uploaded", formatDate(displayDoc.createdAt)],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between py-1.5 border-b border-white/[0.04]">
                      <span className="text-xs text-slate-500">{label}</span>
                      <span className="text-xs text-slate-300">{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Status */}
              <div>
                <h4 className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-3">Processing Status</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between py-1.5 border-b border-white/[0.04]">
                    <span className="text-xs text-slate-500">Extraction</span>
                    <Badge variant="outline" className={cn(
                      "text-[10px] px-1.5 py-0",
                      displayDoc.extractionStatus === "completed"
                        ? "border-emerald-500/30 text-emerald-400"
                        : "border-yellow-500/30 text-yellow-400"
                    )}>
                      {displayDoc.extractionStatus ?? "pending"}
                    </Badge>
                  </div>
                  {displayDoc.ocrStatus && displayDoc.ocrStatus !== "not_applicable" && (
                    <div className="flex items-center justify-between py-1.5 border-b border-white/[0.04]">
                      <span className="text-xs text-slate-500">OCR</span>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-blue-500/30 text-blue-400">
                        {displayDoc.ocrStatus}
                      </Badge>
                    </div>
                  )}
                  {displayDoc.ocrConfidence != null && (
                    <div className="flex items-center justify-between py-1.5 border-b border-white/[0.04]">
                      <span className="text-xs text-slate-500">OCR Confidence</span>
                      <span className="text-xs text-slate-300">{Number(displayDoc.ocrConfidence).toFixed(0)}%</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Extracted Text */}
              <div>
                <h4 className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-3">Extracted Text</h4>
                {displayDoc.extractedText ? (
                  <div className="bg-slate-800/50 rounded-lg p-4 max-h-[300px] overflow-y-auto">
                    <pre className="text-xs text-slate-300 font-mono whitespace-pre-wrap break-words leading-relaxed">
                      {displayDoc.extractedText}
                    </pre>
                  </div>
                ) : (
                  <div className="text-center py-8 text-sm text-slate-500">
                    Text extraction pending or not yet completed.
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 p-4 border-t border-white/[0.06]">
          {displayDoc.downloadUrl && (
            <Button
              variant="outline"
              size="sm"
              className="border-slate-700 text-slate-300 hover:bg-slate-800 flex-1"
              onClick={() => {
                if (displayDoc.downloadUrl) window.open(displayDoc.downloadUrl, "_blank");
              }}
            >
              Download
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// UPLOAD ZONE
// ═══════════════════════════════════════════════════════════════════════════════

interface UploadState {
  file: File;
  progress: number;
  status: "uploading" | "processing" | "done" | "error";
  error?: string;
}

function UploadZone({ caseId, onUploadComplete }: { caseId: string; onUploadComplete: () => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploads, setUploads] = useState<UploadState[]>([]);

  const handleFiles = async (files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      const uploadState: UploadState = { file, progress: 0, status: "uploading" };
      setUploads((prev) => [...prev, uploadState]);

      try {
        // Step 1: Request upload URL
        const { document: doc, uploadUrl } = await requestUpload(caseId, {
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
        });

        // Step 2: Upload file with progress
        await uploadFileWithProgress(uploadUrl, file, (percent) => {
          setUploads((prev) =>
            prev.map((u) =>
              u.file === file ? { ...u, progress: percent } : u
            )
          );
        });

        // Step 3: Confirm upload
        setUploads((prev) =>
          prev.map((u) =>
            u.file === file ? { ...u, status: "processing", progress: 100 } : u
          )
        );
        await confirmUpload(caseId, doc.id);

        // Step 4: Done
        setUploads((prev) =>
          prev.map((u) =>
            u.file === file ? { ...u, status: "done" } : u
          )
        );
        toast.success(`${file.name} uploaded successfully`);
        onUploadComplete();
      } catch (err: any) {
        const msg = err instanceof Error ? err.message : "Upload failed";
        setUploads((prev) =>
          prev.map((u) =>
            u.file === file ? { ...u, status: "error", error: msg } : u
          )
        );
        toast.error(`Failed to upload ${file.name}: ${msg}`);
      }
    }

    // Clear completed uploads after 3s
    setTimeout(() => {
      setUploads((prev) => prev.filter((u) => u.status !== "done"));
    }, 3000);
  };

  return (
    <div>
      <div
        className={cn(
          "relative rounded-xl border-2 border-dashed p-8 text-center transition-all duration-300 cursor-pointer",
          isDragging
            ? "border-blue-400 bg-blue-500/5"
            : "border-slate-700 hover:border-slate-600 hover:bg-white/[0.02]"
        )}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple
          accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
          onChange={(e) => { if (e.target.files?.length) handleFiles(e.target.files); e.target.value = ""; }}
        />
        <UploadCloud className={cn("h-10 w-10 mx-auto mb-3 transition-colors", isDragging ? "text-blue-400" : "text-slate-600")} />
        <p className="text-sm text-slate-300 font-medium">Drop files here or click to browse</p>
        <p className="text-xs text-slate-500 mt-1">Supports PDF, DOCX, XLSX, JPG, PNG • Max 50MB</p>
      </div>

      {/* Upload Progress Cards */}
      {uploads.length > 0 && (
        <div className="mt-3 space-y-2">
          {uploads.map((u, i) => (
            <div key={i} className="rounded-lg border border-white/[0.06] bg-slate-800/30 p-3 flex items-center gap-3">
              <FileText className="h-4 w-4 text-slate-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-200 truncate">{u.file.name}</p>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      u.status === "error" ? "bg-red-500" : u.status === "done" ? "bg-emerald-500" : "bg-blue-500"
                    )}
                    style={{ width: `${u.progress}%` }}
                  />
                </div>
              </div>
              <span className="text-[10px] text-slate-500 shrink-0">
                {u.status === "uploading" && `${u.progress}%`}
                {u.status === "processing" && <Loader2 className="h-3 w-3 animate-spin text-blue-400" />}
                {u.status === "done" && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                {u.status === "error" && <X className="h-3.5 w-3.5 text-red-400" />}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PLACEHOLDER TABS
// ═══════════════════════════════════════════════════════════════════════════════

function PlaceholderTab({ message, mockCards }: { message: string; mockCards?: { icon: React.ElementType; label: string }[] }) {
  return (
    <div className="text-center py-12">
      <p className="text-sm text-slate-500 mb-6">{message}</p>
      {mockCards && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-w-lg mx-auto">
          {mockCards.map((card, i) => (
            <div key={i} className="rounded-xl border border-dashed border-slate-700/50 p-4 opacity-40">
              <card.icon className="h-6 w-6 mx-auto text-slate-600 mb-2" />
              <p className="text-xs text-slate-600 font-medium">{card.label}</p>
              <p className="text-lg text-slate-700 font-bold mt-1">—</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { workspace } = useAuth();
  const userRole = workspace?.role ?? "";

  const [caseData, setCaseData] = useState<Case | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dialogs
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Documents
  const [selectedDoc, setSelectedDoc] = useState<DocType | null>(null);
  const [deleteDocConfirm, setDeleteDocConfirm] = useState<DocType | null>(null);
  const [isDeletingDoc, setIsDeletingDoc] = useState(false);

  // Reports
  const [reports, setReports] = useState<ReportType[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [showGenerateConfirm, setShowGenerateConfirm] = useState(false);

  const canEdit = [ROLES.FIRM_ADMIN, ROLES.LEAD_ANALYST, ROLES.JUNIOR_ANALYST].includes(userRole as any);
  const canDelete = userRole === ROLES.FIRM_ADMIN;
  const canArchive = [ROLES.FIRM_ADMIN, ROLES.LEAD_ANALYST].includes(userRole as any);

  const loadCase = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const resp = await fetchCase(id);
      setCaseData(resp?.case ?? null);
    } catch (err: any) {
      setError(err instanceof Error ? err.message : "Failed to load case");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadCase();
  }, [loadCase]);

  // Load reports when case is loaded
  useEffect(() => {
    if (id) {
      setReportsLoading(true);
      fetchCaseReports(id)
        .then((r) => setReports(r))
        .catch(() => setReports([]))
        .finally(() => setReportsLoading(false));
    }
  }, [id, caseData?.pipelineStage]);

  const handleGenerateReport = async () => {
    if (!id) return;
    setIsGeneratingReport(true);
    try {
      await generateReport(id);
      toast.success("Report generation started! This may take a moment.");
      // Reload reports and case data
      const [, reportsResp] = await Promise.all([
        loadCase(),
        fetchCaseReports(id).catch(() => []),
      ]);
      setReports(reportsResp);
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : "Failed to generate report");
    } finally {
      setIsGeneratingReport(false);
      setShowGenerateConfirm(false);
    }
  };

  const handleArchive = async () => {
    if (!caseData) return;
    try {
      if (caseData.status === "active") {
        await archiveCase(caseData.id);
        toast.success("Case archived");
      } else {
        await unarchiveCase(caseData.id);
        toast.success("Case unarchived");
      }
      void loadCase();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  };

  const handleDelete = async () => {
    if (!caseData) return;
    setIsDeleting(true);
    try {
      await deleteCase(caseData.id);
      toast.success("Case deleted");
      navigate(ROUTES.CASES);
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteDoc = async () => {
    if (!deleteDocConfirm) return;
    setIsDeletingDoc(true);
    try {
      await deleteDocument(deleteDocConfirm.id);
      toast.success("Document deleted");
      setDeleteDocConfirm(null);
      void loadCase();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : "Failed to delete document");
    } finally {
      setIsDeletingDoc(false);
    }
  };

  // Loading
  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 bg-slate-800" />
        <Skeleton className="h-6 w-64 bg-slate-800" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-20 bg-slate-800" />
          <Skeleton className="h-6 w-20 bg-slate-800" />
          <Skeleton className="h-6 w-20 bg-slate-800" />
        </div>
        <Skeleton className="h-16 w-full bg-slate-800" />
        <Skeleton className="h-64 w-full bg-slate-800" />
      </div>
    );
  }

  // Error
  if (error || !caseData) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <AlertTriangle className="h-10 w-10 text-amber-400 mb-4" />
        <h2 className="text-lg font-bold text-slate-200 mb-2">Failed to Load Case</h2>
        <p className="text-sm text-slate-500 mb-4">{error ?? "Case not found"}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate(ROUTES.CASES)} className="border-slate-700 text-slate-300">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Cases
          </Button>
          <Button onClick={() => void loadCase()} className="bg-blue-600 hover:bg-blue-700 text-white">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const EntityIcon = ENTITY_ICONS[caseData.entityType] ?? Building2;
  const docs = caseData.documents ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fade-in-up">
        <button
          onClick={() => navigate(ROUTES.CASES)}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-blue-400 transition-colors mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Investigations
        </button>

        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <h1 className="text-3xl font-bold tracking-tight text-slate-100 truncate">
              {caseData.caseName ?? "Untitled Case"}
            </h1>
            <p className="text-lg text-slate-500 mt-1">{caseData.targetEntityName ?? ""}</p>

            <div className="flex flex-wrap items-center gap-2 mt-3">
              <Badge variant="outline" className="text-xs border-slate-600 text-slate-300 gap-1">
                <EntityIcon className="h-3 w-3" />
                {ENTITY_LABELS[caseData.entityType] ?? caseData.entityType}
              </Badge>
              <Badge variant="outline" className="text-xs border-slate-600 text-slate-300">
                {INVESTIGATION_LABELS[caseData.investigationType] ?? caseData.investigationType}
              </Badge>
              <Badge variant="outline" className={cn("text-xs border", PRIORITY_STYLES[caseData.priority])}>
                {caseData.priority?.charAt(0).toUpperCase() + caseData.priority?.slice(1)}
              </Badge>
              <Badge variant="outline" className={cn(
                "text-xs border",
                caseData.status === "active"
                  ? "border-blue-500/30 text-blue-400"
                  : "border-slate-500/30 text-slate-400"
              )}>
                {caseData.status?.charAt(0).toUpperCase() + caseData.status?.slice(1)}
              </Badge>
            </div>

            <div className="flex items-center gap-4 mt-3 text-xs text-slate-500">
              <span>Created: {formatDate(caseData.createdAt)}</span>
              <span>•</span>
              <span>Updated: {getRelativeTime(caseData.updatedAt)}</span>
              <span>•</span>
              <span>Documents: {docs.length}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowEditDialog(true)}
                className="border-slate-700 text-slate-300 hover:bg-slate-800 gap-1.5"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            )}
            {canArchive && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleArchive}
                className="border-slate-700 text-slate-300 hover:bg-slate-800 gap-1.5"
              >
                {caseData.status === "active" ? (
                  <><Archive className="h-3.5 w-3.5" />Archive</>
                ) : (
                  <><ArchiveRestore className="h-3.5 w-3.5" />Unarchive</>
                )}
              </Button>
            )}
            {canDelete && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDeleteDialog(true)}
                className="border-red-500/30 text-red-400 hover:bg-red-500/10 gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
            <CreditBalanceIndicator />
            <TriggerAnalysisButton
              caseData={caseData}
              onAnalysisComplete={() => void loadCase()}
            />
          </div>
        </div>
      </div>

      {/* Pipeline Progress — Enhanced Stepper */}
      <div className="animate-fade-in-up stagger-2">
        <PipelineStepperEnhanced stage={caseData.pipelineStage ?? "not_started"} />
      </div>

      {/* Case Intelligence Dashboard */}
      <CaseDashboardSection caseId={caseData.id} caseData={caseData} />

      {/* Tabs */}
      <div className="animate-fade-in-up stagger-3">
        <Tabs defaultValue="documents">
          <TabsList className="bg-slate-800/50 border border-white/[0.06]">
            <TabsTrigger value="documents" className="text-xs data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-400">
              Documents ({docs.length})
            </TabsTrigger>
            <TabsTrigger value="entities" className="text-xs data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-400">
              Entities
            </TabsTrigger>
            <TabsTrigger value="contradictions" className="text-xs data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-400">
              Contradictions
            </TabsTrigger>
            <TabsTrigger value="risk" className="text-xs data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-400">
              Risk Assessment
            </TabsTrigger>
            <TabsTrigger value="reports" className="text-xs data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-400">
              Reports
            </TabsTrigger>
            <TabsTrigger value="simulations" className="text-xs data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-400">
              Simulations
            </TabsTrigger>
          </TabsList>

          {/* Documents Tab */}
          <TabsContent value="documents" className="mt-4 space-y-4">
            {canEdit && (
              <UploadZone caseId={caseData.id} onUploadComplete={() => void loadCase()} />
            )}

            {docs.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No documents uploaded yet. Upload files to begin analysis.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {docs.map((doc) => (
                  <DocumentCard
                    key={doc.id}
                    doc={doc}
                    onSelect={setSelectedDoc}
                    onDelete={setDeleteDocConfirm}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* Entities Tab */}
          <TabsContent value="entities" className="mt-4">
            <EntitiesTab caseData={caseData} onRefresh={() => void loadCase()} />
          </TabsContent>

          {/* Contradictions Tab */}
          <TabsContent value="contradictions" className="mt-4">
            <ContradictionsTab caseData={caseData} onRefresh={() => void loadCase()} />
          </TabsContent>

          {/* Risk Assessment Tab */}
          <TabsContent value="risk" className="mt-4">
            <RiskAssessmentTab caseData={caseData} onRefresh={() => void loadCase()} />
          </TabsContent>

          {/* Reports Tab */}
          <TabsContent value="reports" className="mt-4 space-y-4">
            {/* Generate Report Button */}
            {userRole === ROLES.LEAD_ANALYST && (
              <div className="flex items-center justify-between">
                <div />
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-slate-500">Cost: 20 Credits</span>
                  <Button
                    size="sm"
                    onClick={() => setShowGenerateConfirm(true)}
                    disabled={
                      isGeneratingReport ||
                      !caseData ||
                      !["risk_scoring", "report_generation", "completed"].includes(caseData.pipelineStage ?? "")
                    }
                    className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white gap-1.5 shadow-lg shadow-blue-600/20"
                  >
                    {isGeneratingReport ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Zap className="h-3.5 w-3.5" />
                    )}
                    Generate Due Diligence Report
                  </Button>
                </div>
              </div>
            )}

            {/* Reports List */}
            {reportsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full bg-slate-800" />
                ))}
              </div>
            ) : reports.length === 0 ? (
              <div className="text-center py-12">
                <BarChart3 className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No reports generated yet.</p>
                <p className="text-xs text-slate-600 mt-1">
                  {caseData && ["risk_scoring", "report_generation", "completed"].includes(caseData.pipelineStage ?? "")
                    ? "Click 'Generate Due Diligence Report' to create one."
                    : "Complete risk scoring (Stage 4) first to generate reports."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {reports.map((report) => {
                  const statusStyles: Record<string, string> = {
                    draft: "border-slate-500/30 text-slate-400",
                    ready_for_review: "border-blue-500/30 text-blue-400",
                    changes_requested: "border-amber-500/30 text-amber-400",
                    approved: "border-emerald-500/30 text-emerald-400",
                    flagged: "border-red-500/30 text-red-400",
                  };

                  return (
                    <Link
                      key={report.id}
                      to={ROUTES.REPORT_VIEWER.replace(":id", report.id)}
                      className="block"
                    >
                      <div className="group rounded-xl border border-white/[0.06] bg-slate-800/30 p-4 hover:shadow-lg hover:border-blue-500/20 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 border border-blue-500/20">
                              <FileText className="h-5 w-5 text-blue-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-slate-200 group-hover:text-blue-400 transition-colors">
                                {report.title ?? report.reportType ?? "Due Diligence Report"}
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                v{report.version ?? 1} • Created {report.createdAt ? new Date(report.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                                {report.updatedAt ? ` • Updated ${new Date(report.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant="outline"
                            className={cn("text-[10px] px-1.5 py-0 shrink-0", statusStyles[report.status] ?? statusStyles.draft)}
                          >
                            {(report.status ?? "draft").replace(/_/g, " ")}
                          </Badge>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Generate Report Confirmation Dialog */}
            <Dialog open={showGenerateConfirm} onOpenChange={setShowGenerateConfirm}>
              <DialogContent className="bg-slate-900 border-slate-700/50 text-slate-100 max-w-md">
                <DialogHeader>
                  <DialogTitle className="text-slate-100">Generate Due Diligence Report</DialogTitle>
                  <DialogDescription className="text-slate-400">
                    This will generate a comprehensive AI due diligence report and consume <span className="text-amber-400 font-semibold">20 credits</span>. This process may take a few minutes.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter className="gap-2 sm:gap-0">
                  <Button
                    variant="outline"
                    onClick={() => setShowGenerateConfirm(false)}
                    disabled={isGeneratingReport}
                    className="border-slate-700 text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleGenerateReport}
                    disabled={isGeneratingReport}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {isGeneratingReport ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4 mr-2" />
                        Generate (20 Credits)
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* Simulations Tab */}
          <TabsContent value="simulations" className="mt-4">
            <SimulationsTab caseId={caseData.id} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Document Side Panel */}
      <DocumentSidePanel doc={selectedDoc} onClose={() => setSelectedDoc(null)} />

      {/* Edit Dialog */}
      <EditCaseDialog
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
        onSuccess={() => void loadCase()}
        caseData={caseData}
      />

      {/* Delete Case Confirmation */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-slate-100 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-slate-100">Delete Investigation</DialogTitle>
            <DialogDescription className="text-slate-400">
              Are you sure you want to delete "<span className="text-slate-200 font-medium">{caseData.caseName}</span>"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)} disabled={isDeleting} className="border-slate-700 text-slate-300 hover:bg-slate-800">
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting} className="bg-red-600 hover:bg-red-700">
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Document Confirmation */}
      <Dialog open={!!deleteDocConfirm} onOpenChange={(open) => { if (!open) setDeleteDocConfirm(null); }}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-slate-100 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-slate-100">Delete Document</DialogTitle>
            <DialogDescription className="text-slate-400">
              Are you sure you want to delete "<span className="text-slate-200 font-medium">{deleteDocConfirm?.fileName}</span>"?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteDocConfirm(null)} disabled={isDeletingDoc} className="border-slate-700 text-slate-300 hover:bg-slate-800">
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteDoc} disabled={isDeletingDoc} className="bg-red-600 hover:bg-red-700">
              {isDeletingDoc ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
