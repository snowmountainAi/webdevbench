import { useState, useEffect, useCallback } from "react";
import {
  Shield,
  TrendingUp,
  Scale,
  Users as UsersIcon,
  Settings,
  AlertTriangle,
  Loader2,
  Coins,
  Check,
  ChevronDown,
  ChevronUp,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api } from "@/api";
import { getRiskColor, getConfidenceLabel, getConfidenceColor } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import type { Case } from "@/lib/cases-api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface RiskDimension {
  id: string;
  assessmentId: string;
  dimension: string;
  score: number | null;
  weight: number | null;
  confidence: string | null;
  reasoning: string | null;
  supportingEvidence: string[] | string | null;
  createdAt: string;
}

interface RiskAssessment {
  id: string;
  caseId: string;
  workspaceId: string;
  compositeScore: number | null;
  methodology: string | null;
  weightCalculation: string | null;
  highRiskFlag: boolean | null;
  status: string;
  dimensions: RiskDimension[];
  createdAt: string;
}

interface RiskAssessmentTabProps {
  caseData: Case;
  onRefresh: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DIMENSION CONFIG
// ═══════════════════════════════════════════════════════════════════════════════

const DIMENSION_CONFIG: Record<string, { icon: React.ElementType; label: string; color: string }> = {
  financial: { icon: TrendingUp, label: "Financial", color: "text-emerald-400" },
  regulatory: { icon: Scale, label: "Regulatory", color: "text-blue-400" },
  reputation: { icon: UsersIcon, label: "Reputation", color: "text-purple-400" },
  operational: { icon: Settings, label: "Operational", color: "text-amber-400" },
};

function getDimensionConfig(dim: string) {
  return DIMENSION_CONFIG[dim?.toLowerCase()] ?? { icon: Shield, label: dim ?? "Unknown", color: "text-slate-400" };
}

// ═══════════════════════════════════════════════════════════════════════════════
// CTA
// ═══════════════════════════════════════════════════════════════════════════════

function RiskCTA({ caseData, onRun }: { caseData: Case; onRun: () => void }) {
  const [isRunning, setIsRunning] = useState(false);

  const canRun =
    caseData.pipelineStage === "contradiction_analysis" ||
    caseData.pipelineStage === "risk_scoring" ||
    caseData.pipelineStage === "report_generation" ||
    caseData.pipelineStage === "completed";

  const handleRun = () => {
    setIsRunning(true);
    api(`/data/analysis/cases/${caseData.id}/risk-score`, undefined, {
      method: "POST",
    })
      .then(() => {
        toast.success("Risk assessment completed");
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
      disabled={!canRun || isRunning}
      className={cn(
        "transition-all duration-300",
        canRun && !isRunning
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
          <Shield className="h-4 w-4 mr-2" />
          Run Risk Assessment
          <Badge variant="outline" className="ml-2 border-white/20 text-white/80 text-[10px]">
            <Coins className="h-3 w-3 mr-1" />8
          </Badge>
        </>
      )}
    </Button>
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-slate-900/80 to-slate-800/40 backdrop-blur-xl p-8 text-center">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-purple-500/[0.03] via-transparent to-blue-500/[0.03]" />
      <div className="pointer-events-none absolute -top-20 -right-20 h-40 w-40 rounded-full bg-purple-500/10 blur-3xl" />

      <div className="relative">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-500/15 border border-purple-500/20">
          <Shield className="h-8 w-8 text-purple-400" />
        </div>
        <h3 className="text-lg font-bold text-slate-100 mb-2">Multi-Dimensional Risk Scoring</h3>
        <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
          AI evaluates financial, regulatory, reputation, and operational risk dimensions.
        </p>
        {!canRun ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span>{button}</span>
            </TooltipTrigger>
            <TooltipContent className="bg-slate-800 text-slate-200 border-slate-700">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-xs">Contradiction analysis must be completed first</span>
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
// RADIAL GAUGE SVG
// ═══════════════════════════════════════════════════════════════════════════════

function RadialGauge({ score, size = 180 }: { score: number; size?: number }) {
  const risk = getRiskColor(score);
  const radius = (size - 24) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 10) * circumference;
  const center = size / 2;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="rotate-[-90deg]">
        {/* Background circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          className="text-slate-800"
        />
        {/* Progress arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${progress} ${circumference}`}
          className={risk.text}
          style={{
            transition: "stroke-dasharray 1.5s ease-out",
          }}
        />
      </svg>
      {/* Score text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn("text-5xl font-bold tabular-nums", risk.text)}>
          {score.toFixed(1)}
        </span>
        <span className="text-sm text-slate-500">/ 10</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// DIMENSION CARD
// ═══════════════════════════════════════════════════════════════════════════════

function DimensionCard({ dimension }: { dimension: RiskDimension }) {
  const [expanded, setExpanded] = useState(false);
  const config = getDimensionConfig(dimension.dimension);
  const DimIcon = config.icon;
  const score = Number(dimension.score ?? 0);
  const risk = getRiskColor(score);
  const confidenceLabel = dimension.confidence ?? getConfidenceLabel(score * 10);

  let evidence: string[] = [];
  if (Array.isArray(dimension.supportingEvidence)) {
    evidence = dimension.supportingEvidence;
  } else if (typeof dimension.supportingEvidence === "string") {
    try {
      const parsed: unknown = JSON.parse(dimension.supportingEvidence);
      evidence = Array.isArray(parsed) ? (parsed as string[]) : [dimension.supportingEvidence];
    } catch {
      evidence = dimension.supportingEvidence ? [dimension.supportingEvidence] : [];
    }
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-white/[0.06] transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5",
        risk.bg
      )}
    >
      {/* Subtle gradient tint */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent to-slate-900/50" />

      <div className="relative p-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800/80">
              <DimIcon className={cn("h-4 w-4", config.color)} />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-200">{config.label}</h4>
              <Badge
                variant="outline"
                className={cn(
                  "text-[9px] mt-0.5",
                  confidenceLabel === "High"
                    ? "border-emerald-500/30 text-emerald-400"
                    : confidenceLabel === "Medium"
                      ? "border-amber-500/30 text-amber-400"
                      : "border-red-500/30 text-red-400"
                )}
              >
                {confidenceLabel} confidence
              </Badge>
            </div>
          </div>
          <span className={cn("text-3xl font-bold tabular-nums", risk.text)}>
            {score.toFixed(1)}
          </span>
        </div>

        {/* Score bar */}
        <div className="h-2 rounded-full bg-slate-800 overflow-hidden mb-4">
          <div
            className={cn("h-full rounded-full transition-all duration-1000 ease-out", risk.text.replace("text-", "bg-"))}
            style={{ width: `${score * 10}%` }}
          />
        </div>

        {/* Expand toggle */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 transition-colors"
        >
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          {expanded ? "Hide" : "View"} AI Reasoning
        </button>

        {/* Expanded content */}
        {expanded && (
          <div className="mt-3 space-y-3 animate-fade-in">
            {dimension.reasoning && (
              <div>
                <h5 className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1.5">
                  AI Reasoning
                </h5>
                <p className="text-xs text-slate-400 leading-relaxed whitespace-pre-wrap">
                  {dimension.reasoning}
                </p>
              </div>
            )}
            {evidence.length > 0 && (
              <div>
                <h5 className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1.5">
                  Supporting Evidence
                </h5>
                <ul className="space-y-1">
                  {evidence.map((e, i) => (
                    <li key={i} className="text-xs text-slate-400 flex items-start gap-1.5">
                      <span className="text-slate-600 mt-0.5">•</span>
                      {e}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// WEIGHT CONFIGURATION DIALOG
// ═══════════════════════════════════════════════════════════════════════════════

function WeightConfigDialog({
  open,
  onOpenChange,
  workspaceId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
}) {
  const [weights, setWeights] = useState({
    financial: 30,
    regulatory: 25,
    reputation: 25,
    operational: 20,
  });
  const [saving, setSaving] = useState(false);

  const total = weights.financial + weights.regulatory + weights.reputation + weights.operational;
  const isValid = total === 100;

  const handleSave = () => {
    if (!isValid) return;
    setSaving(true);
    api(`/data/analysis/workspaces/${workspaceId}/risk-weights`, undefined, {
      method: "PUT",
      body: JSON.stringify(weights),
    })
      .then(() => {
        toast.success("Risk weights saved");
        onOpenChange(false);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "Failed to save weights";
        toast.error(msg);
      })
      .finally(() => setSaving(false));
  };

  const updateWeight = (key: keyof typeof weights, value: number) => {
    setWeights(prev => ({ ...prev, [key]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-700 text-slate-100 max-w-md">
        <DialogHeader>
          <DialogTitle>Configure Risk Scoring Weights</DialogTitle>
          <DialogDescription className="text-slate-400">
            Adjust how each dimension contributes to the composite score. Weights must sum to 100%.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-4">
          {(["financial", "regulatory", "reputation", "operational"] as const).map((key) => {
            const config = getDimensionConfig(key);
            const DimIcon = config.icon;
            return (
              <div key={key} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DimIcon className={cn("h-4 w-4", config.color)} />
                    <Label className="text-sm text-slate-200">{config.label}</Label>
                  </div>
                  <span className="text-sm font-semibold text-slate-200 tabular-nums w-10 text-right">
                    {weights[key]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={weights[key]}
                  onChange={(e) => updateWeight(key, Number(e.target.value))}
                  className="w-full h-2 rounded-full appearance-none bg-slate-700 cursor-pointer accent-blue-500"
                />
              </div>
            );
          })}

          {/* Total indicator */}
          <div className={cn(
            "flex items-center justify-between rounded-lg border p-3",
            isValid ? "border-emerald-500/30 bg-emerald-500/10" : "border-red-500/30 bg-red-500/10"
          )}>
            <span className="text-sm font-medium text-slate-200">Total</span>
            <span className={cn("text-lg font-bold tabular-nums", isValid ? "text-emerald-400" : "text-red-400")}>
              {total}%
            </span>
          </div>
          {!isValid && (
            <p className="text-xs text-red-400 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              Weights must sum to 100%
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!isValid || saving}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save Weights
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function RiskAssessmentTab({ caseData, onRefresh }: RiskAssessmentTabProps) {
  const [assessment, setAssessment] = useState<RiskAssessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [showWeightConfig, setShowWeightConfig] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await api<{ data: RiskAssessment | null }>(`/data/analysis/cases/${caseData.id}/risk-assessment`);
      setAssessment(resp?.data ?? null);
    } catch {
      setAssessment(null);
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
      <div className="space-y-6">
        <Skeleton className="h-48 w-full bg-slate-800" />
        <div className="grid grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-40 bg-slate-800" />)}
        </div>
      </div>
    );
  }

  // No assessment — show CTA
  if (!assessment) {
    return <RiskCTA caseData={caseData} onRun={handleRun} />;
  }

  const compositeScore = Number(assessment.compositeScore ?? 0);
  const risk = getRiskColor(compositeScore);
  const dimensions = assessment.dimensions ?? [];
  const isHighRisk = compositeScore >= 7 || assessment.highRiskFlag;

  // Radar chart data
  const radarData = dimensions.map(d => ({
    dimension: getDimensionConfig(d.dimension).label,
    score: Number(d.score ?? 0),
    fullMark: 10,
  }));

  // Build weight calculation string
  const weightParts = dimensions.map(d => {
    const config = getDimensionConfig(d.dimension);
    const w = Number(d.weight ?? 25);
    const s = Number(d.score ?? 0);
    return `${config.label} (${w}%) × ${s.toFixed(1)}`;
  });
  const weightCalcString = assessment.weightCalculation ?? weightParts.join(" + ");

  return (
    <div className="space-y-6">
      {/* HIGH RISK BANNER */}
      {isHighRisk && (
        <div className="relative overflow-hidden rounded-xl border-2 border-red-500/50 bg-red-500/[0.08] p-5">
          <style>{`
            @keyframes risk-pulse-border {
              0%, 100% { border-color: rgba(239, 68, 68, 0.5); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.3); }
              50% { border-color: rgba(239, 68, 68, 0.8); box-shadow: 0 0 20px 0 rgba(239, 68, 68, 0.15); }
            }
          `}</style>
          <div
            className="absolute inset-0 rounded-xl"
            style={{ animation: "risk-pulse-border 2s ease-in-out infinite" }}
          />
          <div className="relative flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/20 shrink-0 animate-pulse-subtle">
              <AlertTriangle className="h-6 w-6 text-red-400" />
            </div>
            <div>
              <p className="text-base font-bold text-red-400">
                HIGH RISK DETECTED
              </p>
              <p className="text-sm text-red-400/70 mt-0.5">
                Senior review recommended before proceeding with this case
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Composite Score + Radar Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Composite Score Card */}
        <div className={cn(
          "relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-slate-900/80 to-slate-800/40 backdrop-blur-xl p-8 flex flex-col items-center justify-center",
          isHighRisk && "shadow-lg shadow-red-500/10"
        )}>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent to-slate-900/30" />
          <div className="relative flex flex-col items-center">
            <RadialGauge score={compositeScore} />
            <Badge className={cn("mt-4 text-sm font-semibold", risk.bg, risk.text, "border-0")}>
              {risk.label}
            </Badge>
            {/* Weight breakdown */}
            <p className="mt-4 text-[11px] text-slate-500 text-center max-w-sm leading-relaxed">
              {weightCalcString}
            </p>
          </div>
        </div>

        {/* Radar Chart */}
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-slate-900/50 backdrop-blur-sm p-6">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">Risk Profile</h4>
          {radarData.length >= 3 ? (
            <ResponsiveContainer width="100%" height={280}>
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.06)" />
                <PolarAngleAxis
                  dataKey="dimension"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 10]}
                  tick={{ fill: "#475569", fontSize: 9 }}
                  tickCount={6}
                />
                <Radar
                  name="Risk Score"
                  dataKey="score"
                  stroke="rgba(59,130,246,0.8)"
                  fill="rgba(59,130,246,0.2)"
                  fillOpacity={0.6}
                />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-sm text-slate-500">
              Insufficient dimensions for radar chart
            </div>
          )}
        </div>
      </div>

      {/* Dimension Cards (2x2 grid) */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Risk Dimensions
          </h3>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowWeightConfig(true)}
            className="border-slate-700 text-slate-400 hover:text-slate-200 hover:bg-slate-800 text-xs gap-1.5"
          >
            <Settings className="h-3.5 w-3.5" />
            Configure Weights
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {dimensions.map(d => (
            <DimensionCard key={d.id} dimension={d} />
          ))}
        </div>

        {dimensions.length === 0 && (
          <div className="text-center py-8 text-sm text-slate-500">
            No dimension breakdown available.
          </div>
        )}
      </div>

      {/* Analysis metadata */}
      <div className="text-[10px] text-slate-600 text-right">
        Assessment completed: {assessment.createdAt ? new Date(assessment.createdAt).toLocaleString() : "—"}
      </div>

      {/* Weight Configuration Dialog */}
      <WeightConfigDialog
        open={showWeightConfig}
        onOpenChange={setShowWeightConfig}
        workspaceId={caseData.workspaceId}
      />
    </div>
  );
}
