import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Download,
  Share2,
  History,
  CheckCircle2,
  AlertTriangle,
  Flag,
  FlagOff,
  Send,
  Loader2,
  Sparkles,
  PenLine,
  X,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  FileText,
  TrendingUp,
  BarChart3,
  Target,
  BookOpen,
} from "lucide-react";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
} from "recharts";
import { cn } from "@/lib/utils";
import { useAuth } from "@/auth";
import { ROUTES, ROLES } from "@/constants";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  fetchReport,
  markReadyForReview,
  requestChanges,
  approveReport,
  flagReport,
  unflagReport,
  exportReportPdf,
  fetchAnnotations,
  createAnnotation,
  type Report,
  type Annotation,
} from "@/lib/reports-api";
import {
  formatINR,
  getConfidenceColor,
  getConfidenceLabel,
  getRiskColor,
} from "@/lib/formatters";
import VersionHistoryPanel from "@/components/reports/VersionHistoryPanel";
import ShareLinkDialog from "@/components/reports/ShareLinkDialog";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION VARIANTS
// ═══════════════════════════════════════════════════════════════════════════════

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};

// ═══════════════════════════════════════════════════════════════════════════════
// STATUS HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; border: string; icon: React.ElementType }> = {
  draft: { label: "Draft", color: "text-slate-400", bg: "bg-slate-500/10", border: "border-slate-500/20", icon: FileText },
  ready_for_review: { label: "Ready for Review", color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20", icon: Send },
  changes_requested: { label: "Changes Requested", color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20", icon: AlertTriangle },
  approved: { label: "Approved", color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20", icon: CheckCircle2 },
  flagged: { label: "Flagged", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20", icon: Flag },
};

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION RENDERING COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

interface SectionWrapperProps {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
  sectionKey: string;
  annotations: Annotation[];
  onAddAnnotation: (sectionKey: string) => void;
  confidence?: number | null;
}

function SectionWrapper({
  title,
  icon: Icon,
  children,
  sectionKey,
  annotations,
  onAddAnnotation,
  confidence,
}: SectionWrapperProps) {
  const sectionAnnotations = annotations.filter((a) => a.sectionKey === sectionKey);

  return (
    <motion.div variants={itemVariants}>
      <div className="relative rounded-2xl border border-white/[0.06] bg-slate-900/50 backdrop-blur-sm overflow-hidden group">
        {/* Subtle top gradient */}
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-blue-500/20 to-transparent" />

        <div className="p-6 lg:p-8">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 border border-blue-500/20">
                <Icon className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-100">{title}</h2>
                {confidence != null && (
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={cn("text-xs font-medium", getConfidenceColor(confidence))}>
                      {getConfidenceLabel(confidence)} Confidence ({Number(confidence).toFixed(0)}%)
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-purple-500/30 text-purple-400 bg-purple-500/5 opacity-60">
                <Sparkles className="h-2.5 w-2.5 mr-0.5" />
                AI-Generated
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onAddAnnotation(sectionKey)}
                className="text-xs text-slate-500 hover:text-blue-400 hover:bg-blue-500/10 h-7 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <PenLine className="h-3 w-3 mr-1" />
                Annotate
              </Button>
            </div>
          </div>

          {/* Content */}
          {children}

          {/* Annotations */}
          {sectionAnnotations.length > 0 && (
            <div className="mt-6 space-y-3">
              {sectionAnnotations.map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-lg border-l-4 border-l-blue-500 bg-blue-500/5 border border-blue-500/10 p-4"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-blue-500/30 text-blue-400">
                      Manual Override
                    </Badge>
                    <span className="text-[10px] text-slate-500">
                      by {ann.createdByName ?? "Analyst"}
                    </span>
                  </div>
                  <p className="text-sm text-slate-200">{ann.overrideText}</p>
                  {ann.justification && (
                    <p className="text-xs text-slate-500 mt-2 italic">
                      Justification: {ann.justification}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Executive Summary
// ═══════════════════════════════════════════════════════════════════════════════

function ExecutiveSummarySection({ data }: { data: any }) {
  if (!data) return null;
  const content = typeof data === "string" ? data : data.content ?? data.summary ?? "";
  return (
    <div className="prose prose-invert prose-sm max-w-none">
      <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
        {typeof content === "string" ? content : JSON.stringify(content, null, 2)}
      </p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Entity Profile
// ═══════════════════════════════════════════════════════════════════════════════

function EntityProfileSection({ data }: { data: any }) {
  if (!data) return null;
  const items: Array<{ key: string; value: any }> = [];
  const obj = data.content ?? data.details ?? data;
  if (typeof obj === "object" && obj !== null && !Array.isArray(obj)) {
    Object.entries(obj).forEach(([key, value]) => {
      if (key !== "title" && key !== "confidence") {
        items.push({ key, value });
      }
    });
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-slate-400">
        {typeof data === "string" ? data : "No entity profile data available."}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {items.map(({ key, value }) => (
        <div key={key} className="flex justify-between items-start py-2.5 px-3 rounded-lg bg-slate-800/30 border border-white/[0.04]">
          <span className="text-xs text-slate-500 capitalize">{key.replace(/_/g, " ")}</span>
          <span className="text-xs text-slate-200 text-right max-w-[60%] break-words">
            {typeof value === "object" ? JSON.stringify(value) : String(value ?? "—")}
          </span>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Financial Analysis
// ═══════════════════════════════════════════════════════════════════════════════

function FinancialAnalysisSection({ data }: { data: any }) {
  if (!data) return null;
  const content = data.content ?? data;

  if (typeof content === "string") {
    return <p className="text-sm text-slate-300 whitespace-pre-wrap">{content}</p>;
  }

  const items = Array.isArray(content) ? content : content?.items ?? content?.metrics ?? [];
  if (Array.isArray(items) && items.length > 0) {
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/[0.06]">
              <th className="text-left py-3 px-4 text-xs text-slate-500 font-semibold uppercase tracking-wider">Metric</th>
              <th className="text-right py-3 px-4 text-xs text-slate-500 font-semibold uppercase tracking-wider">Value</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item: any, idx: number) => {
              const label = item.label ?? item.metric ?? item.name ?? `Item ${idx + 1}`;
              const value = item.value ?? item.amount ?? "—";
              const isNumeric = typeof value === "number" || !isNaN(Number(value));
              const displayValue = isNumeric && Number(value) > 1000 ? formatINR(value) : String(value);
              return (
                <tr key={idx} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                  <td className="py-2.5 px-4 text-slate-300">{label}</td>
                  <td className="py-2.5 px-4 text-right text-slate-200 font-medium tabular-nums">{displayValue}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  // Fallback: render object as key-value
  if (typeof content === "object") {
    return (
      <div className="space-y-2">
        {Object.entries(content).filter(([k]) => k !== "title" && k !== "confidence").map(([key, value]) => (
          <div key={key} className="flex justify-between py-2 px-3 rounded-lg bg-slate-800/30">
            <span className="text-xs text-slate-500 capitalize">{key.replace(/_/g, " ")}</span>
            <span className="text-xs text-slate-200 tabular-nums">
              {typeof value === "number" ? formatINR(value) : String(value ?? "—")}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Risk Assessment
// ═══════════════════════════════════════════════════════════════════════════════

function RiskAssessmentSection({ data }: { data: any }) {
  if (!data) return null;
  const content = data.content ?? data;
  const dimensions = content?.dimensions ?? content?.scores ?? [];
  const overallScore = content?.overallScore ?? content?.overall_score ?? null;
  const riskInfo = getRiskColor(overallScore);

  // Format radar data
  const radarData = Array.isArray(dimensions)
    ? dimensions.map((d: any) => ({
        dimension: d.name ?? d.dimension ?? d.label ?? "Unknown",
        score: Number(d.score ?? d.value ?? 0),
        fullMark: 10,
      }))
    : [];

  return (
    <div className="space-y-6">
      {/* Overall Risk Banner */}
      {overallScore != null && (
        <div className={cn("rounded-xl border p-5", riskInfo.bg, Number(overallScore) >= 7 ? "border-red-500/30" : Number(overallScore) >= 4 ? "border-amber-500/30" : "border-emerald-500/30")}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Overall Risk Score</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className={cn("text-4xl font-bold tabular-nums", riskInfo.text)}>
                  {Number(overallScore).toFixed(1)}
                </span>
                <span className="text-sm text-slate-500">/ 10</span>
              </div>
            </div>
            <Badge variant="outline" className={cn("text-sm px-3 py-1", riskInfo.text, Number(overallScore) >= 7 ? "border-red-500/30" : Number(overallScore) >= 4 ? "border-amber-500/30" : "border-emerald-500/30")}>
              {riskInfo.label}
            </Badge>
          </div>
          {Number(overallScore) >= 7 && (
            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-red-500/20">
              <ShieldAlert className="h-4 w-4 text-red-400" />
              <p className="text-xs text-red-300">High risk entity — exercise enhanced due diligence</p>
            </div>
          )}
        </div>
      )}

      {/* Radar Chart */}
      {radarData.length > 0 && (
        <div className="rounded-xl border border-white/[0.06] bg-slate-800/20 p-4">
          <ResponsiveContainer width="100%" height={300}>
            <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="75%">
              <PolarGrid stroke="rgba(148,163,184,0.1)" />
              <PolarAngleAxis
                dataKey="dimension"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 10]}
                tick={{ fill: "#64748b", fontSize: 10 }}
              />
              <Radar
                name="Risk"
                dataKey="score"
                stroke="#3b82f6"
                fill="#3b82f6"
                fillOpacity={0.15}
                strokeWidth={2}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Dimension Cards */}
      {radarData.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {radarData.map((d) => {
            const dimRisk = getRiskColor(d.score);
            return (
              <div key={d.dimension} className={cn("rounded-xl border p-4 transition-all", dimRisk.bg, "border-white/[0.06]")}>
                <p className="text-xs text-slate-500 mb-1">{d.dimension}</p>
                <p className={cn("text-2xl font-bold tabular-nums", dimRisk.text)}>{d.score.toFixed(1)}</p>
                <p className="text-[10px] text-slate-600 mt-0.5">{dimRisk.label}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Narrative content fallback */}
      {typeof content === "string" && (
        <p className="text-sm text-slate-300 whitespace-pre-wrap">{content}</p>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Contradictions
// ═══════════════════════════════════════════════════════════════════════════════

function ContradictionsSection({ data }: { data: any }) {
  if (!data) return null;
  const items = Array.isArray(data) ? data : data.items ?? data.content ?? [];

  if (!Array.isArray(items) || items.length === 0) {
    return (
      <div className="text-center py-8">
        <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto mb-2" />
        <p className="text-sm text-slate-400">No contradictions or red flags detected</p>
      </div>
    );
  }

  const severityStyles: Record<string, string> = {
    critical: "border-red-500/30 bg-red-500/5",
    high: "border-red-500/20 bg-red-500/5",
    moderate: "border-amber-500/20 bg-amber-500/5",
    medium: "border-amber-500/20 bg-amber-500/5",
    low: "border-blue-500/20 bg-blue-500/5",
  };

  const severityBadge: Record<string, string> = {
    critical: "bg-red-500/20 text-red-400 border-red-500/30",
    high: "bg-red-500/15 text-red-400 border-red-500/25",
    moderate: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    medium: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    low: "bg-blue-500/15 text-blue-400 border-blue-500/25",
  };

  return (
    <div className="space-y-3">
      {items.map((item: any, idx: number) => {
        const severity = (item.severity ?? "moderate").toLowerCase();
        return (
          <div key={idx} className={cn("rounded-xl border p-4", severityStyles[severity] ?? severityStyles.moderate)}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 uppercase", severityBadge[severity] ?? severityBadge.moderate)}>
                    {severity}
                  </Badge>
                  {item.type && (
                    <span className="text-[10px] text-slate-500">{item.type}</span>
                  )}
                </div>
                <p className="text-sm text-slate-200">{item.description ?? item.text ?? item.finding ?? String(item)}</p>
                {item.sources && (
                  <p className="text-xs text-slate-500 mt-2">
                    Sources: {Array.isArray(item.sources) ? item.sources.join(", ") : item.sources}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Recommendations
// ═══════════════════════════════════════════════════════════════════════════════

function RecommendationsSection({ data }: { data: any }) {
  if (!data) return null;
  const content = data.content ?? data;
  const recommendation = content?.recommendation ?? content?.verdict ?? content?.decision ?? null;
  const details = content?.details ?? content?.rationale ?? content?.explanation ?? null;
  const conditions = content?.conditions ?? [];

  const recColors: Record<string, { bg: string; text: string; border: string }> = {
    proceed: { bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/30" },
    "proceed with conditions": { bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/30" },
    "proceed_with_conditions": { bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/30" },
    "do not proceed": { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/30" },
    "do_not_proceed": { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/30" },
    reject: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/30" },
  };

  const recKey = typeof recommendation === "string" ? recommendation.toLowerCase() : "";
  const colors = recColors[recKey] ?? { bg: "bg-slate-500/10", text: "text-slate-400", border: "border-slate-500/30" };

  return (
    <div className="space-y-4">
      {recommendation && (
        <div className={cn("rounded-xl border p-6 text-center", colors.bg, colors.border)}>
          <p className={cn("text-2xl font-bold uppercase tracking-wide", colors.text)}>
            {typeof recommendation === "string" ? recommendation.replace(/_/g, " ") : String(recommendation)}
          </p>
        </div>
      )}

      {details && (
        <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
          {typeof details === "string" ? details : JSON.stringify(details, null, 2)}
        </p>
      )}

      {Array.isArray(conditions) && conditions.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Conditions</h4>
          <ul className="space-y-1.5">
            {conditions.map((c: any, i: number) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                <span className="text-amber-400 mt-0.5">•</span>
                {typeof c === "string" ? c : c.description ?? JSON.stringify(c)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* String fallback */}
      {typeof content === "string" && (
        <p className="text-sm text-slate-300 whitespace-pre-wrap">{content}</p>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Appendix
// ═══════════════════════════════════════════════════════════════════════════════

function AppendixSection({ data }: { data: any }) {
  if (!data) return null;
  const items = Array.isArray(data) ? data : data.items ?? data.content ?? [];

  if (!Array.isArray(items) || items.length === 0) {
    if (typeof data === "string") {
      return <p className="text-sm text-slate-300 whitespace-pre-wrap">{data}</p>;
    }
    return <p className="text-sm text-slate-500">No appendix items.</p>;
  }

  return (
    <div className="space-y-2">
      {items.map((item: any, idx: number) => (
        <Collapsible key={idx}>
          <CollapsibleTrigger className="flex items-center justify-between w-full rounded-lg bg-slate-800/30 px-4 py-3 text-sm text-slate-300 hover:bg-slate-800/50 transition-colors group">
            <span>{item.title ?? item.name ?? `Appendix ${idx + 1}`}</span>
            <ChevronDown className="h-4 w-4 text-slate-500 group-data-[state=open]:rotate-180 transition-transform" />
          </CollapsibleTrigger>
          <CollapsibleContent className="px-4 py-3">
            <pre className="text-xs text-slate-400 whitespace-pre-wrap break-words font-mono">
              {typeof item.content === "string"
                ? item.content
                : JSON.stringify(item.content ?? item, null, 2)}
            </pre>
          </CollapsibleContent>
        </Collapsible>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN: ReportViewer
// ═══════════════════════════════════════════════════════════════════════════════

export default function ReportViewer() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { workspace } = useAuth();
  const userRole = workspace?.role ?? "";

  const [report, setReport] = useState<Report | null>(null);
  const [displayContent, setDisplayContent] = useState<Record<string, any> | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Action states
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false);
  const [showFlagDialog, setShowFlagDialog] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [flagNote, setFlagNote] = useState("");

  // Panels
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);

  // Annotation form
  const [annotationTarget, setAnnotationTarget] = useState<string | null>(null);
  const [annotationOverride, setAnnotationOverride] = useState("");
  const [annotationJustification, setAnnotationJustification] = useState("");
  const [isAnnotating, setIsAnnotating] = useState(false);

  // PDF export
  const [isExporting, setIsExporting] = useState(false);

  const loadReport = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const [rep, anns] = await Promise.all([
        fetchReport(id),
        fetchAnnotations(id).catch(() => []),
      ]);
      setReport(rep);
      setDisplayContent(rep?.contentJson ?? null);
      setAnnotations(anns);
    } catch (err: any) {
      setError(err?.message ?? "Failed to load report");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  // Action handlers
  const handleAction = async (action: () => Promise<void>, successMsg: string) => {
    setIsActionLoading(true);
    try {
      await action();
      toast.success(successMsg);
      void loadReport();
    } catch (err: any) {
      toast.error(err?.message ?? "Action failed");
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleRequestChanges = async () => {
    if (!id || !feedbackText.trim()) return;
    await handleAction(
      () => requestChanges(id, feedbackText.trim()),
      "Changes requested"
    );
    setShowFeedbackDialog(false);
    setFeedbackText("");
  };

  const handleFlag = async () => {
    if (!id || !flagNote.trim()) return;
    await handleAction(
      () => flagReport(id, flagNote.trim()),
      "Report flagged"
    );
    setShowFlagDialog(false);
    setFlagNote("");
  };

  const handleExportPdf = async () => {
    if (!id) return;
    setIsExporting(true);
    try {
      await exportReportPdf(id);
      toast.success("PDF downloaded");
    } catch (err: any) {
      toast.error(err?.message ?? "Export failed");
    } finally {
      setIsExporting(false);
    }
  };

  const handleAddAnnotation = async () => {
    if (!id || !annotationTarget || !annotationOverride.trim()) return;
    setIsAnnotating(true);
    try {
      await createAnnotation(id, {
        section_key: annotationTarget,
        override_text: annotationOverride.trim(),
        justification: annotationJustification.trim(),
      });
      toast.success("Annotation added");
      setAnnotationTarget(null);
      setAnnotationOverride("");
      setAnnotationJustification("");
      // Reload annotations
      const anns = await fetchAnnotations(id).catch(() => []);
      setAnnotations(anns);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to add annotation");
    } finally {
      setIsAnnotating(false);
    }
  };

  const handleVersionSelect = (contentJson: Record<string, any> | null) => {
    if (contentJson) {
      setDisplayContent(contentJson);
    } else {
      setDisplayContent(report?.contentJson ?? null);
    }
  };

  // Loading State
  if (isLoading) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-8 w-48 bg-slate-800" />
        <Skeleton className="h-6 w-96 bg-slate-800" />
        <Skeleton className="h-16 w-full bg-slate-800 rounded-2xl" />
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full bg-slate-800 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  // Error State
  if (error || !report) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <AlertTriangle className="h-10 w-10 text-amber-400 mb-4" />
        <h2 className="text-lg font-bold text-slate-200 mb-2">Failed to Load Report</h2>
        <p className="text-sm text-slate-500 mb-4">{error ?? "Report not found"}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate(-1)} className="border-slate-700 text-slate-300">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Go Back
          </Button>
          <Button onClick={() => void loadReport()} className="bg-blue-600 hover:bg-blue-700 text-white">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const statusConfig = STATUS_CONFIG[report.status] ?? STATUS_CONFIG.draft;
  const StatusIcon = statusConfig.icon;
  const content = displayContent ?? {};

  const canMarkReady = userRole === ROLES.JUNIOR_ANALYST && (report.status === "draft" || report.status === "changes_requested");
  const canApprove = userRole === ROLES.LEAD_ANALYST && report.status === "ready_for_review";
  const canRequestChanges = userRole === ROLES.LEAD_ANALYST && report.status === "ready_for_review";
  const canFlag = userRole === ROLES.COMPLIANCE_OFFICER && report.status !== "flagged";
  const canUnflag = userRole === ROLES.COMPLIANCE_OFFICER && report.status === "flagged";
  const canShare = report.status === "approved" && report.status !== "flagged";

  return (
    <div className="max-w-4xl mx-auto">
      <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-6">
        {/* Header Bar */}
        <motion.div variants={itemVariants} className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <button
              onClick={() => {
                if (report.caseId) {
                  navigate(ROUTES.CASE_DETAIL.replace(":id", report.caseId));
                } else {
                  navigate(-1);
                }
              }}
              className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-blue-400 transition-colors mb-3"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Case
            </button>
            <h1 className="text-3xl font-bold tracking-tight text-slate-100">
              Due Diligence Report
            </h1>
            <p className="text-slate-500 mt-1">
              {report.caseName ?? `Report #${report.id?.slice(0, 8)}`} • Version {report.version ?? 1}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowVersionHistory(true)}
              className="border-slate-700 text-slate-300 hover:bg-slate-800 gap-1.5"
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Versions</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportPdf}
              disabled={isExporting}
              className="border-slate-700 text-slate-300 hover:bg-slate-800 gap-1.5"
            >
              {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">PDF</span>
            </Button>
            {canShare && (
              <Button
                size="sm"
                onClick={() => setShowShareDialog(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 shadow-lg shadow-blue-600/20"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Share</span>
              </Button>
            )}
          </div>
        </motion.div>

        {/* Status Banner */}
        <motion.div variants={itemVariants}>
          <div className={cn("rounded-2xl border p-5", statusConfig.bg, statusConfig.border)}>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <StatusIcon className={cn("h-5 w-5", statusConfig.color)} />
                <div>
                  <span className={cn("text-sm font-semibold", statusConfig.color)}>
                    {statusConfig.label}
                  </span>
                  {report.status === "changes_requested" && report.feedback && (
                    <p className="text-xs text-amber-300/80 mt-1">
                      Feedback: {report.feedback}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {canMarkReady && (
                  <Button
                    size="sm"
                    onClick={() => handleAction(() => markReadyForReview(id!), "Marked as ready for review")}
                    disabled={isActionLoading}
                    className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 shadow-lg shadow-blue-600/20"
                  >
                    {isActionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Mark Ready for Review
                  </Button>
                )}
                {canApprove && (
                  <Button
                    size="sm"
                    onClick={() => handleAction(() => approveReport(id!), "Report approved")}
                    disabled={isActionLoading}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                  >
                    {isActionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    Approve
                  </Button>
                )}
                {canRequestChanges && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowFeedbackDialog(true)}
                    disabled={isActionLoading}
                    className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10 gap-1.5"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Request Changes
                  </Button>
                )}
                {canFlag && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowFlagDialog(true)}
                    disabled={isActionLoading}
                    className="border-red-500/30 text-red-400 hover:bg-red-500/10 gap-1.5"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Flag for Review
                  </Button>
                )}
                {canUnflag && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleAction(() => unflagReport(id!), "Flag removed")}
                    disabled={isActionLoading}
                    className="border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 gap-1.5"
                  >
                    <FlagOff className="h-3.5 w-3.5" />
                    Remove Flag
                  </Button>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Flagged Banner */}
        {report.status === "flagged" && report.flagNote && (
          <motion.div variants={itemVariants}>
            <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
              <div className="flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-400">Compliance Flag</p>
                  <p className="text-sm text-red-300/80 mt-1">{report.flagNote}</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Confidence Summary */}
        {report.overallConfidence != null && (
          <motion.div variants={itemVariants}>
            <div className="rounded-2xl border border-white/[0.06] bg-slate-900/50 p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Overall Analysis Confidence</p>
                <p className={cn("text-2xl font-bold mt-1", getConfidenceColor(report.overallConfidence))}>
                  {Number(report.overallConfidence).toFixed(0)}%{" "}
                  <span className="text-sm font-normal">
                    — {getConfidenceLabel(report.overallConfidence)}
                  </span>
                </p>
              </div>
              <div className={cn("h-14 w-14 rounded-full flex items-center justify-center border-4", getConfidenceColor(report.overallConfidence), Number(report.overallConfidence) >= 80 ? "border-emerald-500/30" : Number(report.overallConfidence) >= 60 ? "border-amber-500/30" : "border-red-500/30")}>
                <span className={cn("text-lg font-bold tabular-nums", getConfidenceColor(report.overallConfidence))}>
                  {Number(report.overallConfidence).toFixed(0)}
                </span>
              </div>
            </div>
          </motion.div>
        )}

        {/* ═══════════════ REPORT SECTIONS ═══════════════ */}

        {/* Executive Summary */}
        {content.executiveSummary && (
          <SectionWrapper
            title="Executive Summary"
            icon={BookOpen}
            sectionKey="executiveSummary"
            annotations={annotations}
            onAddAnnotation={setAnnotationTarget}
            confidence={content.executiveSummary?.confidence}
          >
            <ExecutiveSummarySection data={content.executiveSummary} />
          </SectionWrapper>
        )}

        {/* Entity Profile */}
        {content.entityProfile && (
          <SectionWrapper
            title="Entity Profile"
            icon={Target}
            sectionKey="entityProfile"
            annotations={annotations}
            onAddAnnotation={setAnnotationTarget}
            confidence={content.entityProfile?.confidence}
          >
            <EntityProfileSection data={content.entityProfile} />
          </SectionWrapper>
        )}

        {/* Financial Analysis */}
        {content.financialAnalysis && (
          <SectionWrapper
            title="Financial Analysis"
            icon={TrendingUp}
            sectionKey="financialAnalysis"
            annotations={annotations}
            onAddAnnotation={setAnnotationTarget}
            confidence={content.financialAnalysis?.confidence}
          >
            <FinancialAnalysisSection data={content.financialAnalysis} />
          </SectionWrapper>
        )}

        {/* Risk Assessment */}
        {content.riskAssessment && (
          <SectionWrapper
            title="Risk Assessment"
            icon={BarChart3}
            sectionKey="riskAssessment"
            annotations={annotations}
            onAddAnnotation={setAnnotationTarget}
            confidence={content.riskAssessment?.confidence}
          >
            <RiskAssessmentSection data={content.riskAssessment} />
          </SectionWrapper>
        )}

        {/* Contradictions & Red Flags */}
        {content.contradictions && (
          <SectionWrapper
            title="Contradictions & Red Flags"
            icon={AlertTriangle}
            sectionKey="contradictions"
            annotations={annotations}
            onAddAnnotation={setAnnotationTarget}
            confidence={content.contradictions?.confidence}
          >
            <ContradictionsSection data={content.contradictions} />
          </SectionWrapper>
        )}

        {/* Recommendations */}
        {content.recommendations && (
          <SectionWrapper
            title="Recommendations"
            icon={CheckCircle2}
            sectionKey="recommendations"
            annotations={annotations}
            onAddAnnotation={setAnnotationTarget}
            confidence={content.recommendations?.confidence}
          >
            <RecommendationsSection data={content.recommendations} />
          </SectionWrapper>
        )}

        {/* Appendix */}
        {content.appendix && (
          <SectionWrapper
            title="Appendix"
            icon={FileText}
            sectionKey="appendix"
            annotations={annotations}
            onAddAnnotation={setAnnotationTarget}
          >
            <AppendixSection data={content.appendix} />
          </SectionWrapper>
        )}
      </motion.div>

      {/* ═══════════════ DIALOGS & PANELS ═══════════════ */}

      {/* Request Changes Dialog */}
      <Dialog open={showFeedbackDialog} onOpenChange={setShowFeedbackDialog}>
        <DialogContent className="bg-slate-900 border-white/[0.08] text-slate-100 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-slate-100">Request Changes</DialogTitle>
            <DialogDescription className="text-slate-400">
              Provide feedback for the analyst to address before re-submission.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder="Describe the changes needed..."
            className="bg-slate-800/50 border-white/[0.08] text-slate-200 min-h-[120px]"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFeedbackDialog(false)} className="border-slate-700 text-slate-300">
              Cancel
            </Button>
            <Button
              onClick={handleRequestChanges}
              disabled={!feedbackText.trim() || isActionLoading}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {isActionLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Send Feedback
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Flag Dialog */}
      <Dialog open={showFlagDialog} onOpenChange={setShowFlagDialog}>
        <DialogContent className="bg-slate-900 border-white/[0.08] text-slate-100 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-slate-100 flex items-center gap-2">
              <Flag className="h-5 w-5 text-red-400" />
              Flag for Compliance Review
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              This will flag the report for compliance review. Provide a note explaining the concern.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={flagNote}
            onChange={(e) => setFlagNote(e.target.value)}
            placeholder="Describe the compliance concern..."
            className="bg-slate-800/50 border-white/[0.08] text-slate-200 min-h-[120px]"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFlagDialog(false)} className="border-slate-700 text-slate-300">
              Cancel
            </Button>
            <Button
              onClick={handleFlag}
              disabled={!flagNote.trim() || isActionLoading}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isActionLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Flag Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Annotation Dialog */}
      <Dialog open={!!annotationTarget} onOpenChange={(open) => { if (!open) setAnnotationTarget(null); }}>
        <DialogContent className="bg-slate-900 border-white/[0.08] text-slate-100 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-slate-100 flex items-center gap-2">
              <PenLine className="h-5 w-5 text-blue-400" />
              Add Annotation
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              Override the AI-generated content for the "{annotationTarget?.replace(/([A-Z])/g, " $1").trim()}" section.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm text-slate-300">Override Text</Label>
              <Textarea
                value={annotationOverride}
                onChange={(e) => setAnnotationOverride(e.target.value)}
                placeholder="Your corrected content..."
                className="bg-slate-800/50 border-white/[0.08] text-slate-200 min-h-[100px]"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-slate-300">Justification</Label>
              <Input
                value={annotationJustification}
                onChange={(e) => setAnnotationJustification(e.target.value)}
                placeholder="Why is this override necessary?"
                className="bg-slate-800/50 border-white/[0.08] text-slate-200"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAnnotationTarget(null)} className="border-slate-700 text-slate-300">
              Cancel
            </Button>
            <Button
              onClick={handleAddAnnotation}
              disabled={!annotationOverride.trim() || isAnnotating}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {isAnnotating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Save Annotation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Share Link Dialog */}
      <ShareLinkDialog
        open={showShareDialog}
        onOpenChange={setShowShareDialog}
        reportId={id ?? ""}
        existingLinks={report.shareLinks ?? []}
        onLinksChange={() => void loadReport()}
      />

      {/* Version History Panel */}
      <VersionHistoryPanel
        reportId={id ?? ""}
        open={showVersionHistory}
        onClose={() => setShowVersionHistory(false)}
        onSelectVersion={handleVersionSelect}
      />
    </div>
  );
}
