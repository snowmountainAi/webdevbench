import { useState, useEffect, useCallback } from "react";
import {
  GitCompareArrows,
  AlertTriangle,
  Check,
  Loader2,
  ChevronDown,
  ChevronUp,
  Coins,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api } from "@/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Case } from "@/lib/cases-api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface ContradictionAnalysis {
  id: string;
  caseId: string;
  status: string;
  totalContradictions: number | null;
  criticalCount: number | null;
  moderateCount: number | null;
  minorCount: number | null;
  triggeredBy: string | null;
  createdAt: string;
}

interface Contradiction {
  id: string;
  analysisId: string;
  severity: string;
  category: string | null;
  description: string;
  documentAId: string | null;
  documentAName: string | null;
  valueA: string | null;
  documentBId: string | null;
  documentBName: string | null;
  valueB: string | null;
  aiReasoning: string | null;
  createdAt: string;
}

interface ContradictionsData {
  analysis: ContradictionAnalysis;
  contradictions: Contradiction[];
}

interface ContradictionsTabProps {
  caseData: Case;
  onRefresh: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SEVERITY CONFIG
// ═══════════════════════════════════════════════════════════════════════════════

const SEVERITY_CONFIG: Record<string, { color: string; bg: string; border: string; label: string }> = {
  critical: { color: "text-red-400", bg: "bg-red-500/15", border: "border-red-500/30", label: "Critical" },
  moderate: { color: "text-amber-400", bg: "bg-amber-500/15", border: "border-amber-500/30", label: "Moderate" },
  minor: { color: "text-yellow-400", bg: "bg-yellow-500/15", border: "border-yellow-500/30", label: "Minor" },
};

function getSeverityConfig(severity: string) {
  return SEVERITY_CONFIG[severity?.toLowerCase()] ?? SEVERITY_CONFIG.minor;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CTA CARD
// ═══════════════════════════════════════════════════════════════════════════════

function ContradictionCTA({
  caseData,
  onRun,
}: {
  caseData: Case;
  onRun: () => void;
}) {
  const [isRunning, setIsRunning] = useState(false);
  const hasEntities =
    caseData.pipelineStage !== "not_started" &&
    caseData.pipelineStage !== "document_collection";

  const handleRun = () => {
    setIsRunning(true);
    api(`/data/analysis/cases/${caseData.id}/contradictions`, undefined, {
      method: "POST",
    })
      .then(() => {
        toast.success("Contradiction analysis completed");
        onRun();
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "Failed";
        toast.error(msg);
      })
      .finally(() => setIsRunning(false));
  };

  const button = (
    <Button
      onClick={handleRun}
      disabled={!hasEntities || isRunning}
      className={cn(
        "transition-all duration-300",
        hasEntities && !isRunning
          ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:-translate-y-0.5"
          : "bg-slate-800 text-slate-500"
      )}
    >
      {isRunning ? (
        <>
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          Analyzing...
        </>
      ) : (
        <>
          <GitCompareArrows className="h-4 w-4 mr-2" />
          Run Analysis
          <Badge variant="outline" className="ml-2 border-white/20 text-white/80 text-[10px]">
            <Coins className="h-3 w-3 mr-1" />5
          </Badge>
        </>
      )}
    </Button>
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-slate-900/80 to-slate-800/40 backdrop-blur-xl p-8 text-center">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-amber-500/[0.03] via-transparent to-red-500/[0.03]" />
      <div className="pointer-events-none absolute -top-20 -right-20 h-40 w-40 rounded-full bg-amber-500/10 blur-3xl" />

      <div className="relative">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/20">
          <GitCompareArrows className="h-8 w-8 text-amber-400" />
        </div>
        <h3 className="text-lg font-bold text-slate-100 mb-2">Cross-Document Contradiction Detection</h3>
        <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
          AI compares entities and financials across all documents to identify inconsistencies and conflicting data.
        </p>

        {!hasEntities ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span>{button}</span>
            </TooltipTrigger>
            <TooltipContent className="bg-slate-800 text-slate-200 border-slate-700">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-xs">Entity extraction must be completed first</span>
              </div>
            </TooltipContent>
          </Tooltip>
        ) : (
          button
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONTRADICTION ROW
// ═══════════════════════════════════════════════════════════════════════════════

function ContradictionRow({ item }: { item: Contradiction }) {
  const [expanded, setExpanded] = useState(false);
  const config = getSeverityConfig(item.severity);

  return (
    <div
      className={cn(
        "rounded-lg border transition-all duration-200",
        item.severity === "critical"
          ? "border-l-4 border-l-red-500 border-t-white/[0.04] border-r-white/[0.04] border-b-white/[0.04] bg-red-500/[0.03]"
          : item.severity === "moderate"
            ? "border-l-4 border-l-amber-500 border-t-white/[0.04] border-r-white/[0.04] border-b-white/[0.04] bg-amber-500/[0.02]"
            : "border-l-4 border-l-yellow-400 border-t-white/[0.04] border-r-white/[0.04] border-b-white/[0.04]"
      )}
    >
      <div
        className="flex items-start gap-3 p-4 cursor-pointer hover:bg-white/[0.02] transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        {/* Severity */}
        <Badge variant="outline" className={cn("shrink-0 text-[10px]", config.border, config.color)}>
          {config.label}
        </Badge>

        {/* Description */}
        <div className="flex-1 min-w-0">
          {item.category && (
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">{item.category}</span>
          )}
          <p className="text-sm text-slate-200 mt-0.5">{item.description ?? "—"}</p>
          <div className="flex items-center gap-6 mt-2 text-xs">
            <div>
              <span className="text-slate-500">Doc A: </span>
              <span className="text-slate-300">{item.documentAName ?? "—"}</span>
              {item.valueA && <span className="text-slate-400 ml-1">= {item.valueA}</span>}
            </div>
            <div>
              <span className="text-slate-500">Doc B: </span>
              <span className="text-slate-300">{item.documentBName ?? "—"}</span>
              {item.valueB && <span className="text-slate-400 ml-1">= {item.valueB}</span>}
            </div>
          </div>
        </div>

        {/* Expand */}
        {item.aiReasoning && (
          <button className="shrink-0 text-slate-500 hover:text-slate-300 transition-colors p-1">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* AI Reasoning (expanded) */}
      {expanded && item.aiReasoning && (
        <div className="px-4 pb-4 border-t border-white/[0.04] pt-3">
          <h4 className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-2">AI Reasoning</h4>
          <p className="text-xs text-slate-400 leading-relaxed whitespace-pre-wrap">{item.aiReasoning}</p>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function ContradictionsTab({ caseData, onRefresh }: ContradictionsTabProps) {
  const [data, setData] = useState<ContradictionsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState("all");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await api<{ data: ContradictionsData | null }>(`/data/analysis/cases/${caseData.id}/contradictions`);
      setData(resp?.data ?? null);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [caseData.id]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleRun = () => {
    void fetchData();
    onRefresh();
  };

  // Loading
  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full bg-slate-800" />
        <Skeleton className="h-16 w-full bg-slate-800" />
        <Skeleton className="h-16 w-full bg-slate-800" />
      </div>
    );
  }

  // No analysis yet — show CTA
  if (!data?.analysis) {
    return <ContradictionCTA caseData={caseData} onRun={handleRun} />;
  }

  const analysis = data.analysis;
  const allContradictions = data.contradictions ?? [];
  const criticalCount = Number(analysis.criticalCount ?? 0);
  const moderateCount = Number(analysis.moderateCount ?? 0);
  const minorCount = Number(analysis.minorCount ?? 0);
  const totalCount = Number(analysis.totalContradictions ?? allContradictions.length);

  // Filter
  const filtered =
    severityFilter === "all"
      ? allContradictions
      : allContradictions.filter(c => c.severity?.toLowerCase() === severityFilter);

  // Sort: critical first
  const sortOrder: Record<string, number> = { critical: 0, moderate: 1, minor: 2 };
  const sorted = [...filtered].sort((a, b) => {
    return (sortOrder[a.severity?.toLowerCase()] ?? 3) - (sortOrder[b.severity?.toLowerCase()] ?? 3);
  });

  return (
    <div className="space-y-6">
      {/* Critical Alert Banner */}
      {criticalCount > 0 && (
        <div className="relative overflow-hidden rounded-xl border-2 border-red-500/40 bg-red-500/[0.08] p-4">
          {/* Pulsing border overlay */}
          <div className="absolute inset-0 rounded-xl border-2 border-red-500/20 animate-pulse" />
          <div className="relative flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/20 shrink-0">
              <ShieldAlert className="h-5 w-5 text-red-400" />
            </div>
            <div>
              <p className="text-sm font-bold text-red-400">
                CRITICAL CONTRADICTIONS DETECTED
              </p>
              <p className="text-xs text-red-400/70 mt-0.5">
                {criticalCount} critical issue{criticalCount > 1 ? "s" : ""} found — Immediate review recommended
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Summary header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="text-center">
            <p className="text-2xl font-bold text-slate-100 tabular-nums">{totalCount}</p>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">Total</p>
          </div>

          <div className="flex items-center gap-2">
            {criticalCount > 0 && (
              <Badge variant="outline" className="border-red-500/30 text-red-400 text-xs animate-pulse-subtle">
                {criticalCount} Critical
              </Badge>
            )}
            {moderateCount > 0 && (
              <Badge variant="outline" className="border-amber-500/30 text-amber-400 text-xs">
                {moderateCount} Moderate
              </Badge>
            )}
            {minorCount > 0 && (
              <Badge variant="outline" className="border-yellow-500/30 text-yellow-400 text-xs">
                {minorCount} Minor
              </Badge>
            )}
          </div>
        </div>

        {/* Filter */}
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="w-[150px] h-8 text-xs bg-slate-800 border-slate-700 text-slate-200">
            <SelectValue placeholder="Severity" />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="all">All Severity</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="moderate">Moderate</SelectItem>
            <SelectItem value="minor">Minor</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Contradictions list */}
      {sorted.length > 0 ? (
        <div className="space-y-3">
          {sorted.map(c => (
            <ContradictionRow key={c.id} item={c} />
          ))}
        </div>
      ) : totalCount === 0 ? (
        /* Success state — no contradictions */
        <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.05] p-8 text-center">
          <div className="relative">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30">
              <Check className="h-7 w-7 text-emerald-400" />
            </div>
            <h3 className="text-lg font-bold text-emerald-400 mb-1">No Contradictions Detected</h3>
            <p className="text-sm text-slate-400">
              All data is consistent across documents — no conflicting information found.
            </p>
          </div>
        </div>
      ) : (
        <div className="text-center py-8 text-sm text-slate-500">
          No contradictions match the selected filter.
        </div>
      )}

      {/* Analysis metadata */}
      <div className="text-[10px] text-slate-600 text-right">
        Analysis completed: {analysis.createdAt ? new Date(analysis.createdAt).toLocaleString() : "—"}
      </div>
    </div>
  );
}
