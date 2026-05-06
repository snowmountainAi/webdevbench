import { useState, useMemo } from "react";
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
import { AlertTriangle, Info, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/formatters";
import type { TemporalSimulation } from "@/lib/simulationApi";

interface TemporalResultsProps {
  simulation: TemporalSimulation;
}

function formatIndianCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) return "₹0";
  return formatINR(value);
}

export default function TemporalResults({ simulation }: TemporalResultsProps) {
  const historicalData = useMemo(() => simulation?.historicalData ?? [], [simulation?.historicalData]);
  const projectedData = useMemo(() => simulation?.projectedData ?? [], [simulation?.projectedData]);
  const metricsAnalyzed = useMemo(() => simulation?.metricsAnalyzed ?? [], [simulation?.metricsAnalyzed]);

  const [selectedMetric, setSelectedMetric] = useState<string>(metricsAnalyzed[0] ?? "");

  // Merge historical + projected data for the selected metric
  const chartData = useMemo(() => {
    if (!selectedMetric) return [];

    const points: Array<{
      period: string;
      value: number | null;
      projected: number | null;
      upper: number | null;
      lower: number | null;
      isProjected: boolean;
    }> = [];

    // Historical points
    for (const hp of historicalData) {
      const metric = hp.metrics?.find((m) => m.name === selectedMetric);
      points.push({
        period: hp.period ?? "",
        value: metric?.value ?? null,
        projected: null,
        upper: null,
        lower: null,
        isProjected: false,
      });
    }

    // Add last historical point as the start of projection (bridge)
    const lastHistorical = points[points.length - 1];

    // Projected points
    for (const pp of projectedData) {
      const metric = pp.metrics?.find((m) => m.name === selectedMetric);
      if (metric) {
        points.push({
          period: pp.period ?? "",
          value: null,
          projected: metric.value ?? null,
          upper: metric.upper_bound ?? null,
          lower: metric.lower_bound ?? null,
          isProjected: true,
        });
      }
    }

    // Bridge: last historical also gets projected value for continuity
    if (lastHistorical && points.length > historicalData.length) {
      lastHistorical.projected = lastHistorical.value;
      const firstProjected = points[historicalData.length];
      if (firstProjected) {
        lastHistorical.upper = lastHistorical.value;
        lastHistorical.lower = lastHistorical.value;
      }
    }

    return points;
  }, [selectedMetric, historicalData, projectedData]);

  // Find the boundary period
  const boundaryPeriod = historicalData.length > 0
    ? historicalData[historicalData.length - 1]?.period ?? ""
    : "";

  // Get trend direction for current metric
  const trendDirections = useMemo(() => {
    // Try to infer from the projected data
    if (!selectedMetric || projectedData.length < 2) return null;
    const first = projectedData[0]?.metrics?.find((m) => m.name === selectedMetric);
    const last = projectedData[projectedData.length - 1]?.metrics?.find((m) => m.name === selectedMetric);
    if (!first || !last) return null;
    const diff = (last.value ?? 0) - (first.value ?? 0);
    if (Math.abs(diff) < 0.01 * Math.abs(first.value ?? 1)) return "stable";
    return diff > 0 ? "increasing" : "decreasing";
  }, [selectedMetric, projectedData]);

  if (metricsAnalyzed.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-slate-500">
        No temporal analysis data available.
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* TRUST BANNER */}
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 flex items-center gap-3">
        <AlertTriangle className="h-4.5 w-4.5 text-amber-400 shrink-0" />
        <p className="text-xs text-amber-400/90">
          <span className="font-semibold">Projected trends</span> based on historical document data. Not a forecast.
        </p>
      </div>

      {/* METRIC SELECTOR */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-slate-500 font-medium mr-1">Metric:</span>
        {metricsAnalyzed.map((metric) => (
          <button
            key={metric}
            onClick={() => setSelectedMetric(metric)}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 border",
              selectedMetric === metric
                ? "bg-cyan-500/15 border-cyan-500/30 text-cyan-400 shadow-sm shadow-cyan-500/10"
                : "bg-slate-800/30 border-white/[0.06] text-slate-400 hover:text-slate-200 hover:border-white/[0.12]"
            )}
          >
            {metric}
          </button>
        ))}
      </div>

      {/* TRAJECTORY CHART */}
      {chartData.length > 0 && (
        <div className="rounded-xl border border-white/[0.06] bg-slate-800/20 p-5">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-semibold text-slate-200">
              {selectedMetric} — Trajectory
            </h4>
            {trendDirections && (
              <div className={cn(
                "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg",
                trendDirections === "increasing"
                  ? "bg-emerald-500/10 text-emerald-400"
                  : trendDirections === "decreasing"
                    ? "bg-red-500/10 text-red-400"
                    : "bg-slate-500/10 text-slate-400"
              )}>
                {trendDirections === "increasing" && <TrendingUp className="h-3 w-3" />}
                {trendDirections === "decreasing" && <TrendingDown className="h-3 w-3" />}
                {trendDirections === "stable" && <Minus className="h-3 w-3" />}
                {trendDirections.charAt(0).toUpperCase() + trendDirections.slice(1)}
              </div>
            )}
          </div>

          <ResponsiveContainer width="100%" height={320}>
            <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <defs>
                <linearGradient id="confidenceFill" x1="0" y1="0" x2="0" y2="1">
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
                tickFormatter={(v: number) => formatIndianCurrency(v)}
              />
              <RechartsTooltip
                contentStyle={{
                  backgroundColor: "#1e293b",
                  border: "1px solid rgba(255,255,255,0.1)",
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
                  return [formatIndianCurrency(value), labels[name] ?? name];
                }}
              />

              {/* Boundary line */}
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

              {/* Confidence Cone (Area between upper and lower) */}
              <Area
                type="monotone"
                dataKey="upper"
                stroke="none"
                fill="url(#confidenceFill)"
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

              {/* Historical line (solid) */}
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

              {/* Projected line (dashed) */}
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

              {/* Upper/Lower bound lines (subtle) */}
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

      {/* CONFIDENCE BAND LEGEND */}
      <div className="rounded-xl border border-cyan-500/10 bg-cyan-500/[0.03] px-4 py-3 flex items-start gap-3">
        <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
        <p className="text-xs text-cyan-400/80 leading-relaxed">
          The shaded cone represents the range of possible outcomes. It widens over time to reflect
          increasing uncertainty in longer-term projections. Dashed lines indicate projected values.
        </p>
      </div>

      {/* TREND SUMMARY */}
      {simulation?.projectedData && simulation.projectedData.length > 0 && (
        <div className="rounded-xl border border-white/[0.06] bg-slate-800/20 p-5">
          <h4 className="text-sm font-semibold text-slate-200 mb-3">Trend Summary</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {metricsAnalyzed.map((metric) => {
              // Compute trend from projected data
              const first = projectedData[0]?.metrics?.find((m) => m.name === metric);
              const last = projectedData[projectedData.length - 1]?.metrics?.find((m) => m.name === metric);
              const diff = (last?.value ?? 0) - (first?.value ?? 0);
              const pctChange = first?.value ? ((diff / Math.abs(first.value)) * 100) : 0;
              const direction = Math.abs(pctChange) < 2 ? "stable" : pctChange > 0 ? "increasing" : "decreasing";
              const lastUpper = last?.upper_bound;
              const lastLower = last?.lower_bound;

              return (
                <div
                  key={metric}
                  className="rounded-lg border border-white/[0.06] bg-slate-800/30 p-3 flex items-start gap-3"
                >
                  <div className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg shrink-0",
                    direction === "increasing"
                      ? "bg-emerald-500/10 text-emerald-400"
                      : direction === "decreasing"
                        ? "bg-red-500/10 text-red-400"
                        : "bg-slate-500/10 text-slate-400"
                  )}>
                    {direction === "increasing" && <TrendingUp className="h-4 w-4" />}
                    {direction === "decreasing" && <TrendingDown className="h-4 w-4" />}
                    {direction === "stable" && <Minus className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-200 truncate">{metric}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {direction === "stable" ? "Stable" : `${pctChange > 0 ? "+" : ""}${pctChange.toFixed(1)}% projected change`}
                      {lastUpper != null && lastLower != null && (
                        <span className="text-slate-600"> • Range: {formatIndianCurrency(lastLower)} – {formatIndianCurrency(lastUpper)}</span>
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
