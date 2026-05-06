import { useState, useEffect, useRef } from "react";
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
import { AlertTriangle, ChevronDown, ChevronUp, Shield, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MonteCarloSimulation } from "@/lib/simulationApi";

interface MonteCarloResultsProps {
  simulation: MonteCarloSimulation;
}

// Color mapping for risk scores
function getRiskBarColor(score: number): string {
  if (score <= 20) return "#22c55e";
  if (score <= 35) return "#4ade80";
  if (score <= 50) return "#eab308";
  if (score <= 65) return "#f97316";
  if (score <= 80) return "#ef4444";
  return "#dc2626";
}

function AnimatedNumber({ target, duration = 1200 }: { target: number; duration?: number }) {
  const [value, setValue] = useState(0);
  const ref = useRef<number>(0);

  useEffect(() => {
    const start = performance.now();
    const startVal = ref.current;
    const diff = target - startVal;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      const current = startVal + diff * eased;
      setValue(current);
      ref.current = current;
      if (progress < 1) requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }, [target, duration]);

  return <>{value.toFixed(1)}</>;
}

export default function MonteCarloResults({ simulation }: MonteCarloResultsProps) {
  const results = simulation?.results;
  const [showAssumptions, setShowAssumptions] = useState(false);

  if (!results) {
    return (
      <div className="text-center py-8 text-sm text-slate-500">
        No results available for this simulation.
      </div>
    );
  }

  const histogram = results.histogram ?? [];
  const worstCase = results.worst_case;
  const bestCase = results.best_case;
  const medianCase = results.median_case;
  const sensitivity = results.sensitivity_analysis ?? [];
  const confidence = results.confidence_interval_90;
  const summary = results.summary;
  const inputAssumptions = simulation.inputAssumptions;

  // Histogram data for recharts
  const histogramData = histogram.map((h, i) => ({
    name: `${Math.round(h.bucket_min)}-${Math.round(h.bucket_max)}`,
    probability: Number((h.probability * 100).toFixed(2)),
    midpoint: (h.bucket_min + h.bucket_max) / 2,
    index: i,
  }));

  // Sensitivity sorted by impact
  const sortedSensitivity = [...sensitivity].sort(
    (a, b) => Math.abs(b.impact_score) - Math.abs(a.impact_score)
  );

  const maxImpact = sortedSensitivity.length > 0
    ? Math.max(...sortedSensitivity.map((s) => Math.abs(s.impact_score)))
    : 1;

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* TRUST BANNER */}
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 flex items-center gap-3">
        <AlertTriangle className="h-4.5 w-4.5 text-amber-400 shrink-0" />
        <p className="text-xs text-amber-400/90">
          <span className="font-semibold">AI-Simulated</span> — Based on Extracted Data, Not Real-World Modeling
        </p>
      </div>

      {/* SUMMARY */}
      {summary && (
        <div className="rounded-xl border border-white/[0.06] bg-slate-800/30 p-4">
          <p className="text-xs text-slate-300 leading-relaxed">{summary}</p>
        </div>
      )}

      {/* HISTOGRAM CHART */}
      <div className="rounded-xl border border-white/[0.06] bg-slate-800/20 p-5">
        <h4 className="text-sm font-semibold text-slate-200 mb-4">Risk Score Distribution</h4>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={histogramData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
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
                backgroundColor: "#1e293b",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: "12px",
                padding: "8px 12px",
              }}
              labelStyle={{ color: "#94a3b8", fontSize: 11 }}
              itemStyle={{ color: "#e2e8f0", fontSize: 11 }}
              formatter={(value: number) => [`${value}%`, "Probability"]}
              labelFormatter={(label: string) => `Risk Score: ${label}`}
            />
            {bestCase && (
              <ReferenceLine
                x={histogramData.find((d) => d.midpoint >= (bestCase.risk_score ?? 0))?.name}
                stroke="#22c55e"
                strokeDasharray="4 4"
                label={{ value: "P5", position: "top", fill: "#22c55e", fontSize: 10 }}
              />
            )}
            {medianCase && (
              <ReferenceLine
                x={histogramData.find((d) => d.midpoint >= (medianCase.risk_score ?? 0))?.name}
                stroke="#3b82f6"
                strokeDasharray="4 4"
                label={{ value: "P50", position: "top", fill: "#3b82f6", fontSize: 10 }}
              />
            )}
            {worstCase && (
              <ReferenceLine
                x={histogramData.find((d) => d.midpoint >= (worstCase.risk_score ?? 0))?.name}
                stroke="#ef4444"
                strokeDasharray="4 4"
                label={{ value: "P95", position: "top", fill: "#ef4444", fontSize: 10 }}
              />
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

      {/* SCENARIO SUMMARY CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Best Case */}
        {bestCase && (
          <ScenarioCard
            label="Best Case"
            sublabel="5th Percentile"
            score={bestCase.risk_score}
            drivers={bestCase.key_drivers ?? []}
            accentColor="emerald"
            icon={<Shield className="h-4 w-4" />}
          />
        )}
        {/* Most Likely */}
        {medianCase && (
          <ScenarioCard
            label="Most Likely"
            sublabel="Median"
            score={medianCase.risk_score}
            drivers={medianCase.key_drivers ?? []}
            accentColor="blue"
            icon={<TrendingUp className="h-4 w-4" />}
          />
        )}
        {/* Worst Case */}
        {worstCase && (
          <ScenarioCard
            label="Worst Case"
            sublabel="95th Percentile"
            score={worstCase.risk_score}
            drivers={worstCase.key_drivers ?? []}
            accentColor="red"
            icon={<TrendingDown className="h-4 w-4" />}
          />
        )}
      </div>

      {/* SENSITIVITY ANALYSIS */}
      {sortedSensitivity.length > 0 && (
        <div className="rounded-xl border border-white/[0.06] bg-slate-800/20 p-5">
          <h4 className="text-sm font-semibold text-slate-200 mb-4">Sensitivity Analysis</h4>
          <div className="space-y-3">
            {sortedSensitivity.map((s, i) => {
              const pct = Math.abs(s.impact_score) / maxImpact;
              const isHigh = pct > 0.6;
              const isMed = pct > 0.3;
              const barColor = isHigh
                ? "bg-gradient-to-r from-red-500 to-orange-500"
                : isMed
                  ? "bg-gradient-to-r from-amber-500 to-yellow-500"
                  : "bg-gradient-to-r from-teal-500 to-cyan-500";

              return (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-40 min-w-[120px] text-right">
                    <span className="text-xs text-slate-400 truncate block">{s.variable}</span>
                  </div>
                  <div className="flex-1 h-6 bg-slate-800/50 rounded-full overflow-hidden relative">
                    <div
                      className={cn("h-full rounded-full transition-all duration-1000", barColor)}
                      style={{ width: `${Math.max(8, pct * 100)}%` }}
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-mono">
                      {s.impact_score.toFixed(1)}
                    </span>
                  </div>
                  <div className="w-16 text-center">
                    <span className={cn(
                      "text-[10px] font-medium px-1.5 py-0.5 rounded",
                      s.direction === "increasing"
                        ? "text-red-400 bg-red-500/10"
                        : s.direction === "decreasing"
                          ? "text-emerald-400 bg-emerald-500/10"
                          : "text-slate-400 bg-slate-500/10"
                    )}>
                      {s.direction === "increasing" ? "↑ Risk" : s.direction === "decreasing" ? "↓ Risk" : "Mixed"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CONFIDENCE INTERVAL */}
      {confidence && (
        <div className="rounded-xl border border-white/[0.06] bg-slate-800/20 p-5">
          <h4 className="text-sm font-semibold text-slate-200 mb-3">90% Confidence Interval</h4>
          <p className="text-xs text-slate-400 mb-4">
            With 90% confidence, the composite risk score falls between{" "}
            <span className="text-emerald-400 font-semibold">{Number(confidence.lower).toFixed(1)}</span>
            {" "}and{" "}
            <span className="text-red-400 font-semibold">{Number(confidence.upper).toFixed(1)}</span>
          </p>
          <ConfidenceGauge lower={confidence.lower} upper={confidence.upper} median={medianCase?.risk_score} />
        </div>
      )}

      {/* INPUT ASSUMPTIONS (Collapsible) */}
      {inputAssumptions?.financials && inputAssumptions.financials.length > 0 && (
        <div className="rounded-xl border border-white/[0.06] bg-slate-800/20 overflow-hidden">
          <button
            onClick={() => setShowAssumptions(!showAssumptions)}
            className="w-full flex items-center justify-between px-5 py-3 hover:bg-white/[0.02] transition-colors"
          >
            <h4 className="text-sm font-semibold text-slate-200">Input Assumptions</h4>
            {showAssumptions ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {showAssumptions && (
            <div className="px-5 pb-4">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th className="text-left py-2 text-slate-500 font-medium">Variable</th>
                    <th className="text-right py-2 text-slate-500 font-medium">Extracted Value</th>
                    <th className="text-right py-2 text-slate-500 font-medium">Currency</th>
                    <th className="text-right py-2 text-slate-500 font-medium">Period</th>
                  </tr>
                </thead>
                <tbody>
                  {inputAssumptions.financials.map((f, i) => (
                    <tr
                      key={i}
                      className={cn(
                        "border-b border-white/[0.03]",
                        i % 2 === 0 ? "bg-white/[0.01]" : ""
                      )}
                    >
                      <td className="py-2 text-slate-300">{f.metricName}</td>
                      <td className="py-2 text-right text-slate-400 font-mono">{f.metricValue}</td>
                      <td className="py-2 text-right text-slate-500">{f.currency ?? "INR"}</td>
                      <td className="py-2 text-right text-slate-500">{f.period ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {inputAssumptions.analystOverrides && inputAssumptions.analystOverrides.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/[0.06]">
                  <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-2">Analyst Overrides</p>
                  {inputAssumptions.analystOverrides.map((o, i) => (
                    <div key={i} className="flex justify-between py-1">
                      <span className="text-slate-400">{o.metric_name}</span>
                      <span className="text-amber-400 font-mono">{o.override_value}</span>
                    </div>
                  ))}
                </div>
              )}

              {inputAssumptions.customAssumptions && inputAssumptions.customAssumptions.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/[0.06]">
                  <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-2">Custom Assumptions</p>
                  {inputAssumptions.customAssumptions.map((a, i) => (
                    <div key={i} className="flex justify-between py-1">
                      <span className="text-slate-400">{a.name}</span>
                      <span className="text-blue-400">{a.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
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
  score,
  drivers,
  accentColor,
  icon,
}: {
  label: string;
  sublabel: string;
  score: number;
  drivers: string[];
  accentColor: "emerald" | "blue" | "red";
  icon: React.ReactNode;
}) {
  const colorMap = {
    emerald: {
      border: "border-l-emerald-500",
      bg: "bg-emerald-500/5",
      text: "text-emerald-400",
      glow: "shadow-emerald-500/10",
      iconBg: "bg-emerald-500/15",
    },
    blue: {
      border: "border-l-blue-500",
      bg: "bg-blue-500/5",
      text: "text-blue-400",
      glow: "shadow-blue-500/10",
      iconBg: "bg-blue-500/15",
    },
    red: {
      border: "border-l-red-500",
      bg: "bg-red-500/5",
      text: "text-red-400",
      glow: "shadow-red-500/10",
      iconBg: "bg-red-500/15",
    },
  };

  const c = colorMap[accentColor];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/[0.06] border-l-4 p-5 transition-all duration-300 hover:shadow-xl backdrop-blur-sm",
        c.border,
        c.bg,
        `hover:${c.glow}`
      )}
    >
      <div className="flex items-center gap-2 mb-3">
        <div className={cn("flex h-7 w-7 items-center justify-center rounded-lg", c.iconBg, c.text)}>
          {icon}
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-200">{label}</p>
          <p className="text-[10px] text-slate-500">{sublabel}</p>
        </div>
      </div>
      <div className={cn("text-3xl font-bold tracking-tight mb-2", c.text)}>
        <AnimatedNumber target={score} />
      </div>
      <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold mb-1.5">Key Drivers</p>
      <ul className="space-y-1">
        {drivers.slice(0, 3).map((d, i) => (
          <li key={i} className="text-[11px] text-slate-400 flex items-start gap-1.5">
            <span className={cn("mt-1.5 h-1 w-1 rounded-full shrink-0", c.text.replace("text-", "bg-"))} />
            {d}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIDENCE GAUGE
// ═══════════════════════════════════════════════════════════════════════════════

function ConfidenceGauge({
  lower,
  upper,
  median,
}: {
  lower: number;
  upper: number;
  median?: number;
}) {
  const min = 0;
  const max = 100;
  const lowerPct = ((lower - min) / (max - min)) * 100;
  const upperPct = ((upper - min) / (max - min)) * 100;
  const medianPct = median ? ((median - min) / (max - min)) * 100 : undefined;

  return (
    <div className="relative h-8 w-full rounded-full overflow-hidden bg-slate-800/50">
      {/* Full gradient background */}
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(to right, #22c55e, #eab308, #f97316, #ef4444)",
          opacity: 0.15,
        }}
      />
      {/* Highlighted range */}
      <div
        className="absolute top-0 bottom-0 rounded-sm"
        style={{
          left: `${lowerPct}%`,
          width: `${upperPct - lowerPct}%`,
          background: "linear-gradient(to right, rgba(34,197,94,0.4), rgba(239,68,68,0.4))",
          borderLeft: "2px solid #22c55e",
          borderRight: "2px solid #ef4444",
        }}
      />
      {/* Median marker */}
      {medianPct !== undefined && (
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
      {/* Labels */}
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
