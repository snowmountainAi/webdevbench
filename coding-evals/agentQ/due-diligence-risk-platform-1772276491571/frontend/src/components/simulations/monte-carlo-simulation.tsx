
import { useState, useEffect, useRef, useCallback } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Play,
  Plus,
  X,
  Loader2,
  AlertTriangle,
  Sparkles,
  Coins,
  Shield,
  TrendingDown,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";
import { api } from "@/api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface MonteCarloResult {
  simulation_id: string;
  status: string;
  result: {
    composite_risk_score: {
      percentile_5: number;
      percentile_25: number;
      median: number;
      percentile_75: number;
      percentile_95: number;
      mean: number;
      std_dev: number;
    };
    probability_distribution: Array<{
      bucket_start: number;
      bucket_end: number;
      probability: number;
      count: number;
    }>;
    scenario_summary: {
      best_case: ScenarioDetail;
      most_likely: ScenarioDetail;
      worst_case: ScenarioDetail;
    };
    sensitivity_analysis: Array<{
      variable_name: string;
      base_impact: number;
      stressed_impact: number;
      sensitivity_rank: number;
    }>;
    confidence_intervals: {
      ci_90: { lower: number; upper: number };
      ci_95: { lower: number; upper: number };
    };
    input_assumptions: Array<{
      variable_name: string;
      extracted_value: number;
      analyst_override?: number;
      source_document?: string;
      distribution_type: string;
    }>;
    metadata: {
      num_simulations: number;
      convergence_achieved: boolean;
      computation_time_ms: number;
    };
  };
}

interface ScenarioDetail {
  composite_score: number;
  risk_level: string;
  key_variables: Record<string, number>;
  narrative: string;
}

interface FinancialVariable {
  name: string;
  value: number;
  source_document?: string;
}

interface MonteCarloSimulationProps {
  caseId: string;
  financialVariables?: FinancialVariable[];
  userRole: string;
}

interface OverrideEntry {
  name: string;
  value: number;
  source_document?: string;
  overrideValue: string;
}

interface CustomAssumption {
  text: string;
}

type ViewState = "pre-run" | "processing" | "results";

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function getRiskBarColor(score: number): string {
  if (score <= 20) return "#22c55e";
  if (score <= 35) return "#4ade80";
  if (score <= 50) return "#eab308";
  if (score <= 65) return "#f97316";
  if (score <= 80) return "#ef4444";
  return "#dc2626";
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED NUMBER DISPLAY
// ═══════════════════════════════════════════════════════════════════════════════

function AnimatedScore({ target, className }: { target: number; className?: string }) {
  const animated = useAnimatedCounter(target, 1400);
  return <span className={className}>{animated.toFixed(1)}</span>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function MonteCarloSimulation({
  caseId,
  financialVariables,
  userRole,
}: MonteCarloSimulationProps) {
  const [viewState, setViewState] = useState<ViewState>("pre-run");
  const [result, setResult] = useState<MonteCarloResult | null>(null);
  const [overrides, setOverrides] = useState<OverrideEntry[]>([]);
  const [customAssumptions, setCustomAssumptions] = useState<CustomAssumption[]>([]);
  const [loadingVars, setLoadingVars] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showErrorDialog, setShowErrorDialog] = useState(false);

  // Processing animation state
  const [processingStage, setProcessingStage] = useState(0);
  const processingStages = [
    "Generating 1,000 scenarios...",
    "Calculating correlations...",
    "Building probability distribution...",
    "Analyzing sensitivity...",
  ];

  const canRun = userRole === "lead_analyst" || userRole === "firm_admin";

  // Load financial variables on mount
  useEffect(() => {
    if (financialVariables && financialVariables.length > 0) {
      setOverrides(
        financialVariables.map((v) => ({
          name: v.name,
          value: v.value,
          source_document: v.source_document,
          overrideValue: "",
        }))
      );
    } else {
      // Fetch from API
      setLoadingVars(true);
      api<{ financials?: Array<{ metricName: string; metricValue: string; numericValue: number | null; currency: string | null; period: string | null }> }>(
        `/data/analysis/cases/${caseId}/financials`
      )
        .then((resp) => {
          const fins = resp?.financials ?? [];
          setOverrides(
            fins.map((f) => ({
              name: f.metricName,
              value: f.numericValue ?? 0,
              source_document: f.period ?? undefined,
              overrideValue: "",
            }))
          );
        })
        .catch(() => setOverrides([]))
        .finally(() => setLoadingVars(false));
    }
  }, [caseId, financialVariables]);

  // Processing stage cycling
  useEffect(() => {
    if (viewState !== "processing") return;
    const interval = setInterval(() => {
      setProcessingStage((s) => (s + 1) % processingStages.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [viewState, processingStages.length]);

  const handleAddAssumption = () => {
    setCustomAssumptions((prev) => [...prev, { text: "" }]);
  };

  const handleRemoveAssumption = (idx: number) => {
    setCustomAssumptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRunSimulation = useCallback(async () => {
    setViewState("processing");
    setProcessingStage(0);

    try {
      const analyst_overrides: Record<string, number> = {};
      for (const o of overrides) {
        if (o.overrideValue.trim() !== "") {
          analyst_overrides[o.name] = Number(o.overrideValue);
        }
      }

      const custom_assumptions = customAssumptions
        .filter((a) => a.text.trim() !== "")
        .map((a) => a.text);

      const resp = await api<MonteCarloResult>(
        `/data/simulations/cases/${caseId}/simulate/monte-carlo`,
        undefined,
        {
          method: "POST",
          body: JSON.stringify({
            analyst_overrides: Object.keys(analyst_overrides).length > 0 ? analyst_overrides : undefined,
            custom_assumptions: custom_assumptions.length > 0 ? custom_assumptions : undefined,
          }),
        }
      );

      if (resp && (resp.status === "completed" || resp.result)) {
        setResult(resp);
        setViewState("results");
        toast.success("Monte Carlo simulation completed!");
      } else {
        // Might be processing — poll
        setResult(resp);
        setViewState("results");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Simulation failed";
      setErrorMessage(
        `POST /data/simulations/cases/${caseId}/simulate/monte-carlo\n\nError: ${msg}\n\nTo fix this error, please copy and paste this in the coding agent chat.`
      );
      setShowErrorDialog(true);
      setViewState("pre-run");
    }
  }, [caseId, overrides, customAssumptions]);

  const hasEnoughVars = overrides.length >= 3;

  // ═══════ PRE-RUN STATE ═══════
  if (viewState === "pre-run") {
    return (
      <div className="space-y-5">
        {/* Financial Variables Grid */}
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.06] bg-white/[0.02]">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-200">Extracted Financial Variables</h4>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  {overrides.length} variable{overrides.length !== 1 ? "s" : ""} detected from documents
                </p>
              </div>
              {!hasEnoughVars && !loadingVars && (
                <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400 gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  Min 3 required
                </Badge>
              )}
            </div>
          </div>

          {loadingVars ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full bg-slate-700/50 rounded-lg" />
              ))}
            </div>
          ) : overrides.length === 0 ? (
            <div className="p-8 text-center">
              <AlertTriangle className="h-8 w-8 text-amber-400/50 mx-auto mb-3" />
              <p className="text-sm text-slate-400">No financial variables extracted yet</p>
              <p className="text-xs text-slate-600 mt-1">Upload financial documents and run entity extraction first.</p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {overrides.map((v, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-4 px-5 py-3 hover:bg-white/[0.02] transition-colors group"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-200 truncate">{v.name}</p>
                    {v.source_document && (
                      <Badge variant="outline" className="text-[9px] px-1.5 py-0 mt-1 border-blue-500/20 text-blue-400/70">
                        {v.source_document}
                      </Badge>
                    )}
                  </div>
                  <div className="w-28 text-right shrink-0">
                    <p className="text-xs text-slate-400 font-mono">
                      {typeof v.value === "number" ? v.value.toLocaleString("en-IN") : v.value}
                    </p>
                  </div>
                  <div className="w-36 shrink-0">
                    <Input
                      placeholder="Override..."
                      value={v.overrideValue}
                      onChange={(e) => {
                        const updated = [...overrides];
                        updated[idx] = { ...updated[idx], overrideValue: e.target.value };
                        setOverrides(updated);
                      }}
                      className="h-8 text-xs bg-slate-800/50 border-slate-700 text-slate-200 placeholder:text-slate-600"
                      type="number"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Custom Assumptions */}
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Custom Assumptions</h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleAddAssumption}
              className="text-blue-400 hover:text-blue-300 gap-1 h-7"
            >
              <Plus className="h-3 w-3" />
              Add
            </Button>
          </div>
          {customAssumptions.length === 0 ? (
            <p className="text-xs text-slate-600">No custom assumptions. Click "Add" to include scenario parameters.</p>
          ) : (
            <div className="space-y-2">
              {customAssumptions.map((a, idx) => (
                <div key={idx} className="flex items-center gap-2 animate-fade-in-up">
                  <Input
                    placeholder="e.g., Revenue growth capped at 15%"
                    value={a.text}
                    onChange={(e) => {
                      const updated = [...customAssumptions];
                      updated[idx] = { text: e.target.value };
                      setCustomAssumptions(updated);
                    }}
                    className="h-8 text-xs bg-slate-800/50 border-slate-700 text-slate-200 placeholder:text-slate-600 flex-1"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveAssumption(idx)}
                    className="h-8 w-8 text-slate-500 hover:text-red-400 shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Run Button */}
        {canRun && (
          <div className="flex items-center gap-4">
            <div className="relative group">
              {/* Animated gradient border */}
              <div className="absolute -inset-[2px] rounded-xl bg-gradient-to-r from-purple-500 via-pink-500 to-indigo-500 opacity-60 group-hover:opacity-100 blur-sm transition-opacity duration-500" />
              <div className="absolute -inset-[1px] rounded-xl bg-gradient-to-r from-purple-500 via-pink-500 to-indigo-500 opacity-70 group-hover:opacity-100 transition-opacity duration-500" style={{ animation: "gradient-rotate 3s linear infinite" }} />
              <Button
                onClick={() => void handleRunSimulation()}
                disabled={!hasEnoughVars}
                className="relative bg-slate-900 hover:bg-slate-800 text-white px-6 py-2.5 rounded-xl font-semibold gap-2 disabled:opacity-40 disabled:cursor-not-allowed z-10"
              >
                <Sparkles className="h-4 w-4" />
                Run Monte Carlo Simulation
              </Button>
            </div>
            <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400 gap-1 shrink-0">
              <Coins className="h-3 w-3" />
              15 credits
            </Badge>
          </div>
        )}

        {!hasEnoughVars && !loadingVars && overrides.length > 0 && (
          <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.04] p-4 flex items-start gap-3">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-400/80">
              At least 3 financial variables are required. Upload additional financial documents and run extraction to unlock simulation.
            </p>
          </div>
        )}

        {/* Error Dialog */}
        <Dialog open={showErrorDialog} onOpenChange={setShowErrorDialog}>
          <DialogContent className="bg-slate-900 border-slate-700/50 text-slate-100 max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-red-400 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Simulation Error
              </DialogTitle>
              <DialogDescription className="text-slate-400">
                To fix this error, please copy and paste it in the coding agent chat.
              </DialogDescription>
            </DialogHeader>
            <textarea
              readOnly
              className="w-full h-40 bg-slate-800 border border-slate-700 rounded-lg p-3 text-xs text-slate-300 font-mono resize-none"
              value={errorMessage ?? ""}
            />
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(errorMessage ?? "");
                toast.success("Copied to clipboard");
              }}
              className="border-slate-700 text-slate-300 gap-2"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Error
            </Button>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ═══════ PROCESSING STATE ═══════
  if (viewState === "processing") {
    return <MCProcessingView stage={processingStages[processingStage] ?? processingStages[0]} />;
  }

  // ═══════ RESULTS STATE ═══════
  if (viewState === "results" && result) {
    return (
      <MCResultsView
        result={result}
        onRunAgain={() => setViewState("pre-run")}
        canRun={canRun}
      />
    );
  }

  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROCESSING VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function MCProcessingView({ stage }: { stage: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = (canvas.width = 640);
    const h = (canvas.height = 220);

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      color: string;
      alpha: number;
    }

    const particles: Particle[] = [];
    const colors = [
      "rgba(168, 85, 247,",
      "rgba(99, 102, 241,",
      "rgba(59, 130, 246,",
      "rgba(236, 72, 153,",
      "rgba(34, 211, 238,",
    ];

    for (let i = 0; i < 70; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 1.8,
        vy: (Math.random() - 0.5) * 1.8,
        radius: Math.random() * 3 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: Math.random() * 0.7 + 0.3,
      });
    }

    let animId: number;
    const animate = () => {
      ctx.clearRect(0, 0, w, h);

      // Gradually converge particles toward a bell curve
      const time = Date.now() * 0.001;
      const convergence = Math.min(1, time % 10 / 5);

      for (const p of particles) {
        // Target position = bell curve shape
        const targetY = h / 2 + Math.sin((p.x / w) * Math.PI) * -(h * 0.35) * Math.exp(-Math.pow((p.x / w - 0.5) * 3, 2));
        p.x += p.vx;
        p.y += p.vy + (targetY - p.y) * 0.002 * convergence;

        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        p.alpha = 0.3 + Math.sin(Date.now() * 0.003 + p.x * 0.01) * 0.4;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `${p.color} ${Math.max(0, p.alpha)})`;
        ctx.fill();

        // Glow
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 3, 0, Math.PI * 2);
        ctx.fillStyle = `${p.color} ${Math.max(0, p.alpha * 0.12)})`;
        ctx.fill();
      }

      // Draw connections
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 70) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(168, 85, 247, ${0.12 * (1 - dist / 70)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(animate);
    };

    animate();
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="text-center py-4 animate-fade-in">
      <div className="relative rounded-2xl overflow-hidden border border-purple-500/10 bg-slate-900/50 mb-5 animate-pulse-glow">
        <canvas ref={canvasRef} className="w-full h-[220px]" style={{ imageRendering: "auto" }} />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="bg-slate-900/75 backdrop-blur-sm rounded-xl px-8 py-4 border border-purple-500/20">
            <Loader2 className="h-6 w-6 text-purple-400 animate-spin mx-auto mb-3" />
            <p className="text-sm font-semibold text-purple-300">Running Monte Carlo Simulation</p>
            <p className="text-xs text-purple-400/70 mt-2 animate-shimmer bg-clip-text">
              {stage}
            </p>
          </div>
        </div>
      </div>
      <div className="flex justify-center gap-1.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-2 w-2 rounded-full bg-purple-400"
            style={{
              animation: `pulse-subtle 1.5s ease-in-out ${i * 0.2}s infinite`,
              opacity: 0.4 + i * 0.12,
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// RESULTS VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function MCResultsView({
  result,
  onRunAgain,
  canRun,
}: {
  result: MonteCarloResult;
  onRunAgain: () => void;
  canRun: boolean;
}) {
  const [chartVisible, setChartVisible] = useState(false);
  const [showAssumptions, setShowAssumptions] = useState(false);
  const data = result?.result;

  useEffect(() => {
    const timer = setTimeout(() => setChartVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  if (!data) {
    return (
      <div className="text-center py-10 text-sm text-slate-500">
        No results available yet. The simulation may still be processing.
      </div>
    );
  }

  const histogramData = (data.probability_distribution ?? []).map((h, i) => ({
    name: `${Math.round(h.bucket_start)}-${Math.round(h.bucket_end)}`,
    probability: Number((h.probability * 100).toFixed(2)),
    midpoint: (h.bucket_start + h.bucket_end) / 2,
    index: i,
  }));

  const riskScore = data.composite_risk_score;
  const scenarios = data.scenario_summary;
  const sensitivity = [...(data.sensitivity_analysis ?? [])].sort(
    (a, b) => Math.abs(b.stressed_impact) - Math.abs(a.stressed_impact)
  );
  const maxImpact = sensitivity.length > 0
    ? Math.max(...sensitivity.map((s) => Math.abs(s.stressed_impact)))
    : 1;
  const ci90 = data.confidence_intervals?.ci_90;
  const assumptions = data.input_assumptions ?? [];

  return (
    <div className="space-y-6">
      {/* Trust Banner */}
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] backdrop-blur-sm px-4 py-3 flex items-center gap-3">
        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
        <p className="text-xs text-amber-400/90">
          <span className="font-semibold">AI-Simulated</span> — Based on Extracted Data, Not Real-World Modeling
        </p>
      </div>

      {/* Histogram Chart */}
      {histogramData.length > 0 && (
        <div
          className={cn(
            "rounded-2xl border border-white/[0.06] bg-slate-800/20 p-5 transition-all duration-700",
            chartVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          )}
        >
          <h4 className="text-sm font-semibold text-slate-200 mb-4">Risk Score Probability Distribution</h4>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={histogramData} margin={{ top: 15, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="name"
                tick={{ fill: "#64748b", fontSize: 10 }}
                axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                tickLine={false}
                interval={Math.max(0, Math.floor(histogramData.length / 8))}
              />
              <YAxis
                tick={{ fill: "#64748b", fontSize: 10 }}
                axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                tickLine={false}
                tickFormatter={(v: number) => `${v}%`}
              />
              <RechartsTooltip
                contentStyle={{
                  backgroundColor: "rgba(15, 23, 42, 0.85)",
                  backdropFilter: "blur(12px)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "12px",
                  padding: "10px 14px",
                }}
                labelStyle={{ color: "#94a3b8", fontSize: 11 }}
                itemStyle={{ color: "#e2e8f0", fontSize: 11 }}
                formatter={(value: number) => [`${value}%`, "Probability"]}
                labelFormatter={(label: string) => `Risk Score: ${label}`}
              />
              {riskScore && (
                <>
                  <ReferenceLine
                    x={histogramData.find((d) => d.midpoint >= riskScore.percentile_5)?.name}
                    stroke="#22c55e"
                    strokeDasharray="4 4"
                    label={{ value: "P5", position: "top", fill: "#22c55e", fontSize: 10 }}
                  />
                  <ReferenceLine
                    x={histogramData.find((d) => d.midpoint >= riskScore.median)?.name}
                    stroke="#3b82f6"
                    strokeDasharray="4 4"
                    label={{ value: "P50", position: "top", fill: "#3b82f6", fontSize: 10 }}
                  />
                  <ReferenceLine
                    x={histogramData.find((d) => d.midpoint >= riskScore.percentile_95)?.name}
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                    label={{ value: "P95", position: "top", fill: "#ef4444", fontSize: 10 }}
                  />
                </>
              )}
              <Bar
                dataKey="probability"
                isAnimationActive={true}
                animationDuration={1500}
                animationEasing="ease-out"
                radius={[3, 3, 0, 0]}
              >
                {histogramData.map((entry) => (
                  <Cell key={entry.name} fill={getRiskBarColor(entry.midpoint)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Scenario Cards */}
      {scenarios && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {scenarios.best_case && (
            <ScenarioCard
              label="Best Case"
              sublabel="5th Percentile"
              scenario={scenarios.best_case}
              accentColor="emerald"
              icon={<Shield className="h-4 w-4" />}
            />
          )}
          {scenarios.most_likely && (
            <ScenarioCard
              label="Most Likely"
              sublabel="Median"
              scenario={scenarios.most_likely}
              accentColor="blue"
              icon={<TrendingUp className="h-4 w-4" />}
            />
          )}
          {scenarios.worst_case && (
            <ScenarioCard
              label="Worst Case"
              sublabel="95th Percentile"
              scenario={scenarios.worst_case}
              accentColor="red"
              icon={<TrendingDown className="h-4 w-4" />}
            />
          )}
        </div>
      )}

      {/* Sensitivity Analysis */}
      {sensitivity.length > 0 && (
        <div className="rounded-2xl border border-white/[0.06] bg-slate-800/20 p-5">
          <h4 className="text-sm font-semibold text-slate-200 mb-4">Sensitivity Analysis</h4>
          <div className="space-y-3">
            {sensitivity.map((s, i) => {
              const pct = Math.abs(s.stressed_impact) / maxImpact;
              const isHigh = pct > 0.6;
              const isMed = pct > 0.3;
              const barColor = isHigh
                ? "bg-gradient-to-r from-red-500 to-orange-500"
                : isMed
                  ? "bg-gradient-to-r from-amber-500 to-yellow-500"
                  : "bg-gradient-to-r from-teal-500 to-cyan-500";

              return (
                <div
                  key={i}
                  className="flex items-center gap-3 animate-slide-in-left"
                  style={{ animationDelay: `${i * 0.08}s` }}
                >
                  <div className="w-40 min-w-[120px] text-right shrink-0">
                    <span className="text-xs text-slate-400 truncate block">{s.variable_name}</span>
                  </div>
                  <div className="flex-1 h-6 bg-slate-800/50 rounded-full overflow-hidden relative">
                    <div
                      className={cn("h-full rounded-full transition-all duration-1000", barColor)}
                      style={{ width: `${Math.max(8, pct * 100)}%` }}
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-mono">
                      {s.stressed_impact.toFixed(1)}
                    </span>
                  </div>
                  <div className="w-8 text-center shrink-0">
                    <span className="text-[10px] text-slate-500">#{s.sensitivity_rank}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Confidence Interval */}
      {ci90 && (
        <div className="rounded-2xl border border-white/[0.06] bg-slate-800/20 p-5">
          <h4 className="text-sm font-semibold text-slate-200 mb-3">90% Confidence Interval</h4>
          <p className="text-sm text-slate-300 mb-4">
            With 90% confidence, the composite risk score falls between{" "}
            <span className="text-emerald-400 font-bold">
              <AnimatedScore target={ci90.lower} />
            </span>
            {" "}and{" "}
            <span className="text-red-400 font-bold">
              <AnimatedScore target={ci90.upper} />
            </span>
          </p>
          <ConfidenceGauge lower={ci90.lower} upper={ci90.upper} median={riskScore?.median} />
        </div>
      )}

      {/* Input Assumptions (Collapsible) */}
      {assumptions.length > 0 && (
        <div className="rounded-2xl border border-white/[0.06] bg-slate-800/20 overflow-hidden">
          <button
            onClick={() => setShowAssumptions(!showAssumptions)}
            className="w-full flex items-center justify-between px-5 py-3 hover:bg-white/[0.02] transition-colors"
          >
            <h4 className="text-sm font-semibold text-slate-200">Input Assumptions ({assumptions.length})</h4>
            {showAssumptions ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>
          <div
            className="overflow-hidden transition-all duration-500 ease-in-out"
            style={{ maxHeight: showAssumptions ? "600px" : "0px" }}
          >
            <div className="px-5 pb-4">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th className="text-left py-2 text-slate-500 font-medium">Variable</th>
                    <th className="text-right py-2 text-slate-500 font-medium">Extracted</th>
                    <th className="text-right py-2 text-slate-500 font-medium">Override</th>
                    <th className="text-right py-2 text-slate-500 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {assumptions.map((a, i) => (
                    <tr
                      key={i}
                      className={cn(
                        "border-b border-white/[0.03]",
                        i % 2 === 0 ? "bg-white/[0.01]" : ""
                      )}
                    >
                      <td className="py-2 text-slate-300">{a.variable_name}</td>
                      <td className="py-2 text-right text-slate-400 font-mono">{a.extracted_value?.toLocaleString("en-IN") ?? "—"}</td>
                      <td className="py-2 text-right">
                        {a.analyst_override != null ? (
                          <span className="text-amber-400 font-mono bg-amber-500/10 px-1.5 py-0.5 rounded">
                            {a.analyst_override.toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-2 text-right text-slate-500 text-[10px]">{a.source_document ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Run Again */}
      {canRun && (
        <div className="flex items-center gap-3 pt-2">
          <Button
            onClick={onRunAgain}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-lg shadow-purple-600/20 gap-2"
          >
            <Play className="h-4 w-4" />
            Run New Simulation
          </Button>
          <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400 gap-1">
            <Coins className="h-3 w-3" />
            15 credits
          </Badge>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCENARIO CARD
// ═══════════════════════════════════════════════════════════════════════════════

function ScenarioCard({
  label,
  sublabel,
  scenario,
  accentColor,
  icon,
}: {
  label: string;
  sublabel: string;
  scenario: ScenarioDetail;
  accentColor: "emerald" | "blue" | "red";
  icon: React.ReactNode;
}) {
  const colorMap = {
    emerald: {
      border: "border-l-emerald-500",
      bg: "from-emerald-500/10 to-emerald-500/5",
      text: "text-emerald-400",
      iconBg: "bg-emerald-500/15",
      dot: "bg-emerald-400",
    },
    blue: {
      border: "border-l-blue-500",
      bg: "from-blue-500/10 to-blue-500/5",
      text: "text-blue-400",
      iconBg: "bg-blue-500/15",
      dot: "bg-blue-400",
    },
    red: {
      border: "border-l-red-500",
      bg: "from-red-500/10 to-red-500/5",
      text: "text-red-400",
      iconBg: "bg-red-500/15",
      dot: "bg-red-400",
    },
  };

  const c = colorMap[accentColor];
  const keyVars = Object.entries(scenario.key_variables ?? {});

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/[0.06] border-l-4 p-5 transition-all duration-300",
        "hover:shadow-xl hover:-translate-y-1 backdrop-blur-xl bg-gradient-to-br",
        c.border,
        c.bg
      )}
    >
      <div className="absolute top-0 right-0 w-24 h-24 bg-white/[0.02] rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="relative">
        <div className="flex items-center gap-2 mb-3">
          <div className={cn("flex h-7 w-7 items-center justify-center rounded-lg", c.iconBg, c.text)}>
            {icon}
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-200">{label}</p>
            <p className="text-[10px] text-slate-500">{sublabel}</p>
          </div>
        </div>
        <div className={cn("text-3xl font-bold tracking-tight mb-1", c.text)}>
          <AnimatedScore target={scenario.composite_score} />
        </div>
        <Badge variant="outline" className={cn("text-[9px] mb-3", `border-${accentColor}-500/30`, c.text)}>
          {scenario.risk_level}
        </Badge>
        {keyVars.length > 0 && (
          <>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold mb-1.5">Key Variables</p>
            <ul className="space-y-1">
              {keyVars.slice(0, 3).map(([key, val]) => (
                <li key={key} className="text-[11px] text-slate-400 flex items-start gap-1.5">
                  <span className={cn("mt-1.5 h-1 w-1 rounded-full shrink-0", c.dot)} />
                  {key}: {typeof val === "number" ? val.toFixed(1) : String(val)}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIDENCE GAUGE
// ═══════════════════════════════════════════════════════════════════════════════

function ConfidenceGauge({ lower, upper, median }: { lower: number; upper: number; median?: number }) {
  const min = 0;
  const max = 100;
  const lowerPct = ((lower - min) / (max - min)) * 100;
  const upperPct = ((upper - min) / (max - min)) * 100;
  const medianPct = median != null ? ((median - min) / (max - min)) * 100 : undefined;

  return (
    <div className="relative h-8 w-full rounded-full overflow-hidden bg-slate-800/50">
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(to right, #22c55e, #eab308, #f97316, #ef4444)",
          opacity: 0.15,
        }}
      />
      <div
        className="absolute top-0 bottom-0 rounded-sm transition-all duration-1000"
        style={{
          left: `${lowerPct}%`,
          width: `${upperPct - lowerPct}%`,
          background: "linear-gradient(to right, rgba(34,197,94,0.4), rgba(239,68,68,0.4))",
          borderLeft: "2px solid #22c55e",
          borderRight: "2px solid #ef4444",
        }}
      />
      {medianPct != null && (
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-blue-400 z-10"
          style={{ left: `${medianPct}%` }}
        >
          <div className="absolute -top-0 left-1/2 -translate-x-1/2 -translate-y-full">
            <span className="text-[9px] text-blue-400 font-bold whitespace-nowrap">
              Median: {median?.toFixed(1)}
            </span>
          </div>
        </div>
      )}
      <div
        className="absolute bottom-0.5 text-[9px] font-mono text-emerald-400 z-10"
        style={{ left: `${lowerPct}%`, transform: "translateX(-50%)" }}
      >
        {lower.toFixed(1)}
      </div>
      <div
        className="absolute bottom-0.5 text-[9px] font-mono text-red-400 z-10"
        style={{ left: `${upperPct}%`, transform: "translateX(-50%)" }}
      >
        {upper.toFixed(1)}
      </div>
    </div>
  );
}
