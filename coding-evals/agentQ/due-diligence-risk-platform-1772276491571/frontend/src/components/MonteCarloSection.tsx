import { useState, useEffect, useRef, useCallback } from "react";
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
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  runMonteCarloSimulation,
  getMonteCarloResult,
  type SimulationListItem,
  type MonteCarloSimulation,
} from "@/lib/simulationApi";
import { api } from "@/api";
import MonteCarloResults from "@/components/MonteCarloResults";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface MonteCarloSectionProps {
  caseId: string;
  userRole: string;
  simulations: SimulationListItem[];
  onRefresh: () => void;
}

interface FinancialVar {
  metricName: string;
  metricValue: string;
  numericValue: number | null;
  currency: string | null;
  period: string | null;
  overrideValue: string;
}

interface CustomAssumption {
  name: string;
  value: string;
}

type SimState = "idle" | "configuring" | "processing" | "complete";

export default function MonteCarloSection({
  caseId,
  userRole,
  simulations,
  onRefresh,
}: MonteCarloSectionProps) {
  const [state, setState] = useState<SimState>("idle");
  const [financialVars, setFinancialVars] = useState<FinancialVar[]>([]);
  const [customAssumptions, setCustomAssumptions] = useState<CustomAssumption[]>([]);
  const [loadingVars, setLoadingVars] = useState(false);
  const [latestResult, setLatestResult] = useState<MonteCarloSimulation | null>(null);
  const [loadingResult, setLoadingResult] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showErrorDialog, setShowErrorDialog] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const canRun = userRole === "lead_analyst" || userRole === "firm_admin";

  // Load the most recent completed simulation
  const latestCompleted = simulations.find((s) => s.status === "completed");
  const latestProcessing = simulations.find((s) => s.status === "processing");

  useEffect(() => {
    if (latestCompleted && !latestResult && state === "idle") {
      setLoadingResult(true);
      getMonteCarloResult(latestCompleted.id)
        .then((r) => setLatestResult(r))
        .catch(() => {})
        .finally(() => setLoadingResult(false));
    }
  }, [latestCompleted, latestResult, state]);

  // If there's a processing sim, poll it
  useEffect(() => {
    if (latestProcessing && state !== "processing") {
      setState("processing");
    }
  }, [latestProcessing, state]);

  useEffect(() => {
    if (state === "processing" && latestProcessing) {
      pollRef.current = setInterval(async () => {
        try {
          const result = await getMonteCarloResult(latestProcessing.id);
          if (result.status === "completed") {
            setLatestResult(result);
            setState("complete");
            onRefresh();
            if (pollRef.current) clearInterval(pollRef.current);
          } else if (result.status === "failed") {
            setState("idle");
            toast.error("Monte Carlo simulation failed");
            if (pollRef.current) clearInterval(pollRef.current);
          }
        } catch {
          // Continue polling
        }
      }, 3000);

      return () => {
        if (pollRef.current) clearInterval(pollRef.current);
      };
    }
  }, [state, latestProcessing, onRefresh]);

  const handleStartConfig = useCallback(async () => {
    setState("configuring");
    setLoadingVars(true);
    try {
      // Try to fetch extracted financials via analysis endpoint
      const resp = await api<{ financials?: Array<{ metricName: string; metricValue: string; numericValue: number | null; currency: string | null; period: string | null }> }>(
        `/data/analysis/cases/${caseId}/financials`
      );
      const fins = resp?.financials ?? [];
      setFinancialVars(
        fins.map((f) => ({
          metricName: f.metricName,
          metricValue: f.metricValue,
          numericValue: f.numericValue,
          currency: f.currency,
          period: f.period,
          overrideValue: "",
        }))
      );
    } catch {
      // If the endpoint doesn't exist, use empty
      setFinancialVars([]);
    } finally {
      setLoadingVars(false);
    }
  }, [caseId]);

  const handleAddAssumption = () => {
    setCustomAssumptions((prev) => [...prev, { name: "", value: "" }]);
  };

  const handleRemoveAssumption = (idx: number) => {
    setCustomAssumptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRunSimulation = async () => {
    setState("processing");
    try {
      const overrides = financialVars
        .filter((v) => v.overrideValue.trim() !== "")
        .map((v) => ({
          metric_name: v.metricName,
          override_value: Number(v.overrideValue),
        }));

      const assumptions = customAssumptions.filter(
        (a) => a.name.trim() !== "" && a.value.trim() !== ""
      );

      const resp = await runMonteCarloSimulation(caseId, overrides, assumptions);

      if (resp.status === "completed" && resp.data) {
        setLatestResult(resp.data);
        setState("complete");
        toast.success("Monte Carlo simulation completed!");
        onRefresh();
      } else if (resp.data?.status === "processing") {
        // Will be picked up by polling
        onRefresh();
      } else {
        setLatestResult(resp.data);
        setState("complete");
        onRefresh();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Simulation failed";
      setErrorMessage(msg);
      setShowErrorDialog(true);
      setState("idle");
    }
  };

  // ═══════ IDLE STATE ═══════
  if (state === "idle") {
    return (
      <div>
        {loadingResult ? (
          <div className="space-y-3">
            <Skeleton className="h-6 w-48 bg-slate-700" />
            <Skeleton className="h-40 w-full bg-slate-700 rounded-xl" />
          </div>
        ) : latestResult && latestResult.status === "completed" ? (
          <div>
            <MonteCarloResults simulation={latestResult} />
            {canRun && (
              <div className="mt-6 flex items-center gap-3">
                <Button
                  onClick={() => void handleStartConfig()}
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
        ) : (
          <div className="text-center py-10">
            <div className="relative inline-block mb-4">
              <div className="absolute inset-0 bg-purple-500/20 rounded-full blur-xl" />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-slate-800/80 border border-purple-500/20 mx-auto">
                <Sparkles className="h-7 w-7 text-purple-400" />
              </div>
            </div>
            <p className="text-sm text-slate-400 font-medium">No Monte Carlo simulations yet</p>
            <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
              Run a Monte Carlo simulation to model 1,000 risk scenarios with correlated financial variables.
            </p>
            {canRun && (
              <div className="mt-5 flex items-center justify-center gap-3">
                <Button
                  onClick={() => void handleStartConfig()}
                  className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-lg shadow-purple-600/20 gap-2"
                >
                  <Play className="h-4 w-4" />
                  Run Monte Carlo Simulation
                </Button>
                <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400 gap-1">
                  <Coins className="h-3 w-3" />
                  15 credits
                </Badge>
              </div>
            )}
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
              className="w-full h-32 bg-slate-800 border border-slate-700 rounded-lg p-3 text-xs text-slate-300 font-mono resize-none"
              value={errorMessage ?? ""}
            />
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(errorMessage ?? "");
                toast.success("Copied to clipboard");
              }}
              className="border-slate-700 text-slate-300"
            >
              Copy Error
            </Button>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ═══════ CONFIGURING STATE ═══════
  if (state === "configuring") {
    const hasEnoughVars = financialVars.length >= 3;

    return (
      <div className="space-y-5 animate-fade-in-up">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-200">Configure Simulation Parameters</h4>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setState("idle")}
            className="text-slate-400 hover:text-slate-200 gap-1"
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </Button>
        </div>

        {loadingVars ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full bg-slate-700 rounded-lg" />
            ))}
          </div>
        ) : (
          <>
            {!hasEnoughVars && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-400">Insufficient Financial Data</p>
                  <p className="text-xs text-amber-400/70 mt-1">
                    At least 3 financial variables are needed. Upload additional financial documents and run entity extraction first.
                  </p>
                </div>
              </div>
            )}

            {/* Financial Variables */}
            {financialVars.length > 0 && (
              <div className="rounded-xl border border-white/[0.06] bg-slate-800/30 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-white/[0.06] bg-slate-800/50">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Extracted Financial Variables</p>
                </div>
                <div className="divide-y divide-white/[0.04]">
                  {financialVars.map((v, idx) => (
                    <div key={idx} className="flex items-center gap-4 px-4 py-3 hover:bg-white/[0.02] transition-colors">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-slate-200 truncate">{v.metricName}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">{v.period ?? "—"} • {v.currency ?? "INR"}</p>
                      </div>
                      <div className="w-28 text-right">
                        <p className="text-xs text-slate-400 font-mono">{v.metricValue}</p>
                      </div>
                      <div className="w-36">
                        <Input
                          placeholder="Override..."
                          value={v.overrideValue}
                          onChange={(e) => {
                            const updated = [...financialVars];
                            updated[idx] = { ...updated[idx], overrideValue: e.target.value };
                            setFinancialVars(updated);
                          }}
                          className="h-8 text-xs bg-slate-800/50 border-slate-700 text-slate-200 placeholder:text-slate-600"
                          type="number"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Custom Assumptions */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Custom Assumptions</p>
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
                <p className="text-xs text-slate-600">No custom assumptions added.</p>
              ) : (
                <div className="space-y-2">
                  {customAssumptions.map((a, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        placeholder="Name"
                        value={a.name}
                        onChange={(e) => {
                          const updated = [...customAssumptions];
                          updated[idx] = { ...updated[idx], name: e.target.value };
                          setCustomAssumptions(updated);
                        }}
                        className="h-8 text-xs bg-slate-800/50 border-slate-700 text-slate-200 placeholder:text-slate-600 flex-1"
                      />
                      <Input
                        placeholder="Value"
                        value={a.value}
                        onChange={(e) => {
                          const updated = [...customAssumptions];
                          updated[idx] = { ...updated[idx], value: e.target.value };
                          setCustomAssumptions(updated);
                        }}
                        className="h-8 text-xs bg-slate-800/50 border-slate-700 text-slate-200 placeholder:text-slate-600 flex-1"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveAssumption(idx)}
                        className="h-8 w-8 text-slate-500 hover:text-red-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={() => void handleRunSimulation()}
                disabled={!hasEnoughVars}
                className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-lg shadow-purple-600/20 gap-2 disabled:opacity-40"
              >
                <Play className="h-4 w-4" />
                Run Simulation (15 Credits)
              </Button>
              <Button
                variant="outline"
                onClick={() => setState("idle")}
                className="border-slate-700 text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </Button>
            </div>
          </>
        )}
      </div>
    );
  }

  // ═══════ PROCESSING STATE ═══════
  if (state === "processing") {
    return <MCProcessingAnimation />;
  }

  // ═══════ COMPLETE STATE ═══════
  if (state === "complete" && latestResult) {
    return (
      <div>
        <MonteCarloResults simulation={latestResult} />
        {canRun && (
          <div className="mt-6 flex items-center gap-3">
            <Button
              onClick={() => void handleStartConfig()}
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

  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// PROCESSING ANIMATION
// ═══════════════════════════════════════════════════════════════════════════════

function MCProcessingAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = (canvas.width = 600);
    const h = (canvas.height = 200);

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

    for (let i = 0; i < 60; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        radius: Math.random() * 3 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: Math.random() * 0.7 + 0.3,
      });
    }

    let animId: number;
    const animate = () => {
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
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
        ctx.fillStyle = `${p.color} ${Math.max(0, p.alpha * 0.15)})`;
        ctx.fill();
      }

      // Draw connections
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 80) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(168, 85, 247, ${0.15 * (1 - dist / 80)})`;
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
    <div className="text-center py-6 animate-fade-in">
      <div className="relative rounded-2xl overflow-hidden border border-purple-500/10 bg-slate-900/50 mb-5">
        <canvas ref={canvasRef} className="w-full h-[200px]" style={{ imageRendering: "auto" }} />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="bg-slate-900/70 backdrop-blur-sm rounded-xl px-6 py-3 border border-purple-500/20">
            <Loader2 className="h-5 w-5 text-purple-400 animate-spin mx-auto mb-2" />
            <p className="text-sm font-medium text-purple-300">Running 1,000 scenario simulations</p>
            <p className="text-[10px] text-purple-400/60 mt-1 animate-pulse">Modeling correlated risk paths...</p>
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
