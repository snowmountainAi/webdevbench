
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Play,
  Loader2,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
  Coins,
  Info,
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
import { formatINR } from "@/lib/format";
import { api } from "@/api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface TemporalResult {
  simulation_id: string;
  status: string;
  result: {
    trajectories: Array<{
      metric_name: string;
      data_points: Array<{
        period: string;
        value: number;
        is_projected: boolean;
        confidence_lower?: number;
        confidence_upper?: number;
      }>;
      trend_direction: "improving" | "declining" | "stable";
      trend_strength: number;
    }>;
    metadata: {
      time_periods_analyzed: number;
      projection_periods: number;
      computation_time_ms: number;
    };
  };
}

interface TemporalTrajectoryProps {
  caseId: string;
  userRole: string;
}

type ViewState = "pre-run" | "processing" | "results";

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function TemporalTrajectory({ caseId, userRole }: TemporalTrajectoryProps) {
  const [viewState, setViewState] = useState<ViewState>("pre-run");
  const [result, setResult] = useState<TemporalResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showErrorDialog, setShowErrorDialog] = useState(false);

  // Processing animation
  const [processingStage, setProcessingStage] = useState(0);
  const processingStages = [
    "Analyzing historical trends...",
    "Projecting future trajectories...",
    "Calculating confidence bands...",
  ];

  const canRun =
    userRole === "lead_analyst" ||
    userRole === "junior_analyst" ||
    userRole === "firm_admin";

  useEffect(() => {
    if (viewState !== "processing") return;
    const interval = setInterval(() => {
      setProcessingStage((s) => (s + 1) % processingStages.length);
    }, 2800);
    return () => clearInterval(interval);
  }, [viewState, processingStages.length]);

  const handleRun = useCallback(async () => {
    setViewState("processing");
    setProcessingStage(0);

    try {
      const resp = await api<TemporalResult>(
        `/data/simulations/cases/${caseId}/simulate/temporal`,
        undefined,
        { method: "POST" }
      );

      if (resp && (resp.status === "completed" || resp.result)) {
        setResult(resp);
        setViewState("results");
        toast.success("Temporal trajectory analysis completed!");
      } else {
        setResult(resp);
        setViewState("results");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Analysis failed";
      setErrorMessage(
        `POST /data/simulations/cases/${caseId}/simulate/temporal\n\nError: ${msg}\n\nTo fix this error, please copy and paste this in the coding agent chat.`
      );
      setShowErrorDialog(true);
      setViewState("pre-run");
    }
  }, [caseId]);

  // ═══════ PRE-RUN ═══════
  if (viewState === "pre-run") {
    return (
      <div className="space-y-5">
        <div className="text-center py-10">
          <div className="relative inline-block mb-4">
            <div className="absolute inset-0 bg-cyan-500/20 rounded-full blur-xl" />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-slate-800/80 border border-cyan-500/20 mx-auto">
              <TrendingUp className="h-7 w-7 text-cyan-400" />
            </div>
          </div>
          <h3 className="text-sm font-semibold text-slate-200 mb-1">Temporal Trajectory Analysis</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Project financial trends over time with widening confidence cones based on extracted historical data from case documents.
          </p>

          {canRun && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <div className="relative group">
                <div className="absolute -inset-[2px] rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-teal-500 opacity-50 group-hover:opacity-100 blur-sm transition-opacity duration-500" />
                <div className="absolute -inset-[1px] rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-teal-500 opacity-60 group-hover:opacity-100 transition-opacity duration-500" />
                <Button
                  onClick={() => void handleRun()}
                  className="relative bg-slate-900 hover:bg-slate-800 text-white px-6 py-2.5 rounded-xl font-semibold gap-2 z-10"
                >
                  <Play className="h-4 w-4" />
                  Run Temporal Analysis
                </Button>
              </div>
              <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400 gap-1 shrink-0">
                <Coins className="h-3 w-3" />
                10 credits
              </Badge>
            </div>
          )}
        </div>

        {/* Error Dialog */}
        <Dialog open={showErrorDialog} onOpenChange={setShowErrorDialog}>
          <DialogContent className="bg-slate-900 border-slate-700/50 text-slate-100 max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-red-400 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Analysis Error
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

  // ═══════ PROCESSING ═══════
  if (viewState === "processing") {
    return <TemporalProcessingView stage={processingStages[processingStage] ?? processingStages[0]} />;
  }

  // ═══════ RESULTS ═══════
  if (viewState === "results" && result) {
    return (
      <TemporalResultsView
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

function TemporalProcessingView({ stage }: { stage: string }) {
  const [dots, setDots] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((d) => (d + 1) % 8);
    }, 400);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="text-center py-8 animate-fade-in">
      {/* Animated Timeline */}
      <div className="relative h-24 flex items-center justify-center mb-6 px-8">
        <div className="absolute left-8 right-8 h-0.5 bg-slate-700 top-1/2 -translate-y-1/2" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="relative z-10"
            style={{
              position: "absolute",
              left: `${8 + (i * 84) / 7}%`,
              transform: "translateX(-50%)",
            }}
          >
            <div
              className={cn(
                "h-4 w-4 rounded-full border-2 transition-all duration-500",
                i <= dots
                  ? "bg-cyan-400 border-cyan-400 scale-110 shadow-lg shadow-cyan-400/40"
                  : "bg-slate-800 border-slate-600 scale-100"
              )}
            />
            {i <= dots && (
              <div
                className="absolute inset-0 rounded-full bg-cyan-400/30 animate-ping"
                style={{ animationDuration: "2s", animationDelay: `${i * 0.15}s` }}
              />
            )}
          </div>
        ))}
        {/* Animated line fill */}
        <div
          className="absolute left-8 h-0.5 bg-gradient-to-r from-cyan-500 to-blue-500 top-1/2 -translate-y-1/2 transition-all duration-500"
          style={{ width: `${(dots / 7) * 84}%` }}
        />
      </div>

      <Loader2 className="h-5 w-5 text-cyan-400 animate-spin mx-auto mb-3" />
      <p className="text-sm font-semibold text-cyan-300">{stage}</p>
      <p className="text-[10px] text-cyan-400/60 mt-1.5 animate-pulse">
        Building widening confidence cones...
      </p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// RESULTS VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function TemporalResultsView({
  result,
  onRunAgain,
  canRun,
}: {
  result: TemporalResult;
  onRunAgain: () => void;
  canRun: boolean;
}) {
  const [chartVisible, setChartVisible] = useState(false);
  const trajectories = result?.result?.trajectories ?? [];
  const [selectedMetric, setSelectedMetric] = useState(trajectories[0]?.metric_name ?? "");

  useEffect(() => {
    const timer = setTimeout(() => setChartVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  // When trajectories change, reset to first metric
  useEffect(() => {
    if (trajectories.length > 0 && !trajectories.find((t) => t.metric_name === selectedMetric)) {
      setSelectedMetric(trajectories[0]?.metric_name ?? "");
    }
  }, [trajectories, selectedMetric]);

  const selectedTrajectory = useMemo(
    () => trajectories.find((t) => t.metric_name === selectedMetric),
    [trajectories, selectedMetric]
  );

  const chartData = useMemo(() => {
    if (!selectedTrajectory) return [];
    const points: Array<{
      period: string;
      value: number | null;
      projected: number | null;
      upper: number | null;
      lower: number | null;
    }> = [];

    for (const dp of selectedTrajectory.data_points) {
      if (!dp.is_projected) {
        points.push({
          period: dp.period,
          value: dp.value,
          projected: null,
          upper: null,
          lower: null,
        });
      }
    }

    // Bridge: last historical gets projected value too
    const lastHistorical = points[points.length - 1];
    const projectedPoints = selectedTrajectory.data_points.filter((dp) => dp.is_projected);

    if (lastHistorical && projectedPoints.length > 0) {
      lastHistorical.projected = lastHistorical.value;
      lastHistorical.upper = lastHistorical.value;
      lastHistorical.lower = lastHistorical.value;
    }

    for (const dp of projectedPoints) {
      points.push({
        period: dp.period,
        value: null,
        projected: dp.value,
        upper: dp.confidence_upper ?? null,
        lower: dp.confidence_lower ?? null,
      });
    }

    return points;
  }, [selectedTrajectory]);

  const boundaryPeriod = useMemo(() => {
    if (!selectedTrajectory) return "";
    const historical = selectedTrajectory.data_points.filter((dp) => !dp.is_projected);
    return historical[historical.length - 1]?.period ?? "";
  }, [selectedTrajectory]);

  const trendIcon = (dir: string | undefined) => {
    if (dir === "improving") return <TrendingUp className="h-3 w-3 text-emerald-400" />;
    if (dir === "declining") return <TrendingDown className="h-3 w-3 text-red-400" />;
    return <Minus className="h-3 w-3 text-slate-400" />;
  };

  if (trajectories.length === 0) {
    return (
      <div className="text-center py-10 text-sm text-slate-500">
        No trajectory data available from this simulation.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Trust Banner */}
      <div className="rounded-xl border border-blue-500/20 bg-blue-500/[0.05] backdrop-blur-sm px-4 py-3 flex items-center gap-3">
        <Info className="h-4 w-4 text-blue-400 shrink-0" />
        <p className="text-xs text-blue-400/90">
          <span className="font-semibold">Projected trends</span> based on historical document data. Not a forecast.
        </p>
      </div>

      {/* Metric Selector */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-slate-500 font-medium mr-1">Metric:</span>
        {trajectories.map((t) => (
          <button
            key={t.metric_name}
            onClick={() => setSelectedMetric(t.metric_name)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 border",
              selectedMetric === t.metric_name
                ? "bg-cyan-500/15 border-cyan-500/30 text-cyan-400 shadow-sm shadow-cyan-500/10"
                : "bg-slate-800/30 border-white/[0.06] text-slate-400 hover:text-slate-200 hover:border-white/[0.12]"
            )}
          >
            {trendIcon(t.trend_direction)}
            {t.metric_name}
          </button>
        ))}
      </div>

      {/* Trajectory Chart */}
      {chartData.length > 0 && (
        <div
          className={cn(
            "rounded-2xl border border-white/[0.06] bg-slate-800/20 p-5 transition-all duration-700",
            chartVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          )}
        >
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-semibold text-slate-200">
              {selectedMetric} — Trajectory
            </h4>
            {selectedTrajectory && (
              <div
                className={cn(
                  "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg",
                  selectedTrajectory.trend_direction === "improving"
                    ? "bg-emerald-500/10 text-emerald-400"
                    : selectedTrajectory.trend_direction === "declining"
                      ? "bg-red-500/10 text-red-400"
                      : "bg-slate-500/10 text-slate-400"
                )}
              >
                {trendIcon(selectedTrajectory.trend_direction)}
                {selectedTrajectory.trend_direction?.charAt(0).toUpperCase() +
                  (selectedTrajectory.trend_direction?.slice(1) ?? "")}
                {selectedTrajectory.trend_strength != null && (
                  <span className="ml-1 text-[10px] opacity-70">
                    ({(selectedTrajectory.trend_strength * 100).toFixed(0)}%)
                  </span>
                )}
              </div>
            )}
          </div>

          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <defs>
                <linearGradient id="temporalConfidenceFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="period"
                tick={{ fill: "#64748b", fontSize: 10 }}
                axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#64748b", fontSize: 10 }}
                axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                tickLine={false}
                tickFormatter={(v: number) => formatINR(v)}
              />
              <RechartsTooltip
                contentStyle={{
                  backgroundColor: "rgba(15, 23, 42, 0.85)",
                  backdropFilter: "blur(12px)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "12px",
                  padding: "10px 14px",
                }}
                labelStyle={{ color: "#94a3b8", fontSize: 11, marginBottom: 4 }}
                formatter={(value: number | null, name: string) => {
                  if (value === null) return ["-", name];
                  const labels: Record<string, string> = {
                    value: "Actual",
                    projected: "Projected",
                    upper: "Upper Bound",
                    lower: "Lower Bound",
                  };
                  return [formatINR(value), labels[name] ?? name];
                }}
              />
              {boundaryPeriod && (
                <ReferenceLine
                  x={boundaryPeriod}
                  stroke="#64748b"
                  strokeDasharray="6 4"
                  label={{
                    value: "Projected →",
                    position: "insideTopRight",
                    fill: "#64748b",
                    fontSize: 10,
                  }}
                />
              )}

              {/* Confidence cone */}
              <Area
                type="monotone"
                dataKey="upper"
                stroke="none"
                fill="url(#temporalConfidenceFill)"
                isAnimationActive={true}
                animationDuration={1500}
              />
              <Area
                type="monotone"
                dataKey="lower"
                stroke="none"
                fill="#0f172a"
                isAnimationActive={true}
                animationDuration={1500}
              />

              {/* Historical line */}
              <Line
                type="monotone"
                dataKey="value"
                stroke="#22d3ee"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#22d3ee", stroke: "#0f172a", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: "#22d3ee", stroke: "rgba(34,211,238,0.3)", strokeWidth: 4 }}
                connectNulls={false}
                isAnimationActive={true}
                animationDuration={1200}
              />

              {/* Projected line */}
              <Line
                type="monotone"
                dataKey="projected"
                stroke="#22d3ee"
                strokeWidth={2}
                strokeDasharray="8 4"
                dot={{ r: 3, fill: "#22d3ee", stroke: "#0f172a", strokeWidth: 2, opacity: 0.7 }}
                connectNulls={false}
                isAnimationActive={true}
                animationDuration={1500}
                opacity={0.7}
              />

              {/* Bound lines */}
              <Line
                type="monotone"
                dataKey="upper"
                stroke="rgba(34,211,238,0.25)"
                strokeWidth={1}
                strokeDasharray="4 4"
                dot={false}
                connectNulls={false}
                isAnimationActive={true}
                animationDuration={1500}
              />
              <Line
                type="monotone"
                dataKey="lower"
                stroke="rgba(34,211,238,0.25)"
                strokeWidth={1}
                strokeDasharray="4 4"
                dot={false}
                connectNulls={false}
                isAnimationActive={true}
                animationDuration={1500}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Confidence Band Legend */}
      <div className="rounded-xl border border-cyan-500/10 bg-cyan-500/[0.03] px-4 py-3 flex items-start gap-3">
        <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
        <div className="text-xs text-cyan-400/80 leading-relaxed space-y-1">
          <div className="flex items-center gap-2">
            <div className="h-0.5 w-6 bg-cyan-400 rounded" />
            <span>Solid line = Historical data</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-0.5 w-6 bg-cyan-400/50 rounded" style={{ backgroundImage: "repeating-linear-gradient(90deg, #22d3ee 0, #22d3ee 4px, transparent 4px, transparent 8px)" }} />
            <span>Dashed line = Projected values</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-6 bg-cyan-400/10 rounded border border-cyan-400/20" />
            <span>Shaded area = Confidence range (widens with uncertainty)</span>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      {trajectories.length > 0 && (
        <div className="rounded-2xl border border-white/[0.06] bg-slate-800/20 p-5">
          <h4 className="text-sm font-semibold text-slate-200 mb-3">Metric Summaries</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {trajectories.map((t) => {
              const historical = t.data_points.filter((d) => !d.is_projected);
              const projected = t.data_points.filter((d) => d.is_projected);
              const currentValue = historical[historical.length - 1]?.value ?? 0;
              const nextProjected = projected[0]?.value ?? 0;
              const lastProjected = projected[projected.length - 1];

              return (
                <div
                  key={t.metric_name}
                  className="rounded-xl border border-white/[0.06] bg-slate-800/30 p-3.5 flex items-start gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-lg shrink-0",
                      t.trend_direction === "improving"
                        ? "bg-emerald-500/10 text-emerald-400"
                        : t.trend_direction === "declining"
                          ? "bg-red-500/10 text-red-400"
                          : "bg-slate-500/10 text-slate-400"
                    )}
                  >
                    {trendIcon(t.trend_direction)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-200 truncate">{t.metric_name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] text-slate-500">Current: {formatINR(currentValue)}</span>
                      <span className="text-[10px] text-slate-600">→</span>
                      <span className="text-[10px] text-cyan-400">Next: {formatINR(nextProjected)}</span>
                    </div>
                    {lastProjected?.confidence_lower != null && lastProjected?.confidence_upper != null && (
                      <p className="text-[10px] text-slate-600 mt-0.5">
                        Range: {formatINR(lastProjected.confidence_lower)} – {formatINR(lastProjected.confidence_upper)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Run Again */}
      {canRun && (
        <div className="flex items-center gap-3 pt-2">
          <Button
            onClick={onRunAgain}
            className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white shadow-lg shadow-cyan-600/20 gap-2"
          >
            <Play className="h-4 w-4" />
            Run New Analysis
          </Button>
          <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400 gap-1">
            <Coins className="h-3 w-3" />
            10 credits
          </Badge>
        </div>
      )}
    </div>
  );
}

// Helper for trend icon outside component
function trendIcon(dir: string | undefined) {
  if (dir === "improving") return <TrendingUp className="h-3 w-3 text-emerald-400" />;
  if (dir === "declining") return <TrendingDown className="h-3 w-3 text-red-400" />;
  return <Minus className="h-3 w-3 text-slate-400" />;
}
