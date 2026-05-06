import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Play,
  Loader2,
  AlertTriangle,
  TrendingUp,
  Coins,
} from "lucide-react";
import { toast } from "sonner";
import {
  runTemporalSimulation,
  getTemporalResult,
  type SimulationListItem,
  type TemporalSimulation,
} from "@/lib/simulationApi";
import TemporalResults from "@/components/TemporalResults";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface TemporalTrajectorySectionProps {
  caseId: string;
  userRole: string;
  simulations: SimulationListItem[];
  onRefresh: () => void;
}

type SimState = "idle" | "processing" | "complete";

export default function TemporalTrajectorySection({
  caseId,
  userRole,
  simulations,
  onRefresh,
}: TemporalTrajectorySectionProps) {
  const [state, setState] = useState<SimState>("idle");
  const [latestResult, setLatestResult] = useState<TemporalSimulation | null>(null);
  const [loadingResult, setLoadingResult] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showErrorDialog, setShowErrorDialog] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const canRun =
    userRole === "lead_analyst" ||
    userRole === "junior_analyst" ||
    userRole === "firm_admin";

  const latestCompleted = simulations.find((s) => s.status === "completed");
  const latestProcessing = simulations.find((s) => s.status === "processing");

  // Load the most recent completed simulation
  useEffect(() => {
    if (latestCompleted && !latestResult && state === "idle") {
      setLoadingResult(true);
      getTemporalResult(latestCompleted.id)
        .then((r) => setLatestResult(r))
        .catch(() => {})
        .finally(() => setLoadingResult(false));
    }
  }, [latestCompleted, latestResult, state]);

  // Poll processing simulation
  useEffect(() => {
    if (latestProcessing && state !== "processing") {
      setState("processing");
    }
  }, [latestProcessing, state]);

  useEffect(() => {
    if (state === "processing" && latestProcessing) {
      pollRef.current = setInterval(async () => {
        try {
          const result = await getTemporalResult(latestProcessing.id);
          if (result.status === "completed") {
            setLatestResult(result);
            setState("complete");
            onRefresh();
            if (pollRef.current) clearInterval(pollRef.current);
          } else if (result.status === "failed") {
            setState("idle");
            toast.error("Temporal analysis failed");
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

  const handleRun = async () => {
    setState("processing");
    try {
      const resp = await runTemporalSimulation(caseId);
      if (resp.status === "completed" && resp.data) {
        setLatestResult(resp.data);
        setState("complete");
        toast.success("Temporal trajectory analysis completed!");
        onRefresh();
      } else {
        // Will poll
        onRefresh();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Analysis failed";
      setErrorMessage(msg);
      setShowErrorDialog(true);
      setState("idle");
    }
  };

  // ═══════ IDLE ═══════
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
            <TemporalResults simulation={latestResult} />
            {canRun && (
              <div className="mt-6 flex items-center gap-3">
                <Button
                  onClick={() => void handleRun()}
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
        ) : (
          <div className="text-center py-10">
            <div className="relative inline-block mb-4">
              <div className="absolute inset-0 bg-cyan-500/20 rounded-full blur-xl" />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-slate-800/80 border border-cyan-500/20 mx-auto">
                <TrendingUp className="h-7 w-7 text-cyan-400" />
              </div>
            </div>
            <p className="text-sm text-slate-400 font-medium">No temporal analyses yet</p>
            <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
              Run a temporal trajectory analysis to project financial trends with widening confidence cones.
            </p>
            {canRun && (
              <div className="mt-5 flex items-center justify-center gap-3">
                <Button
                  onClick={() => void handleRun()}
                  className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white shadow-lg shadow-cyan-600/20 gap-2"
                >
                  <Play className="h-4 w-4" />
                  Run Temporal Analysis
                </Button>
                <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400 gap-1">
                  <Coins className="h-3 w-3" />
                  10 credits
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
                Analysis Error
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

  // ═══════ PROCESSING ═══════
  if (state === "processing") {
    return <TemporalProcessingAnimation />;
  }

  // ═══════ COMPLETE ═══════
  if (state === "complete" && latestResult) {
    return (
      <div>
        <TemporalResults simulation={latestResult} />
        {canRun && (
          <div className="mt-6 flex items-center gap-3">
            <Button
              onClick={() => void handleRun()}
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

  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEMPORAL PROCESSING ANIMATION
// ═══════════════════════════════════════════════════════════════════════════════

function TemporalProcessingAnimation() {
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
            className="relative z-10 mx-auto"
            style={{
              position: "absolute",
              left: `${8 + (i * 84) / 7}%`,
              transform: "translateX(-50%)",
            }}
          >
            <div
              className={`h-4 w-4 rounded-full border-2 transition-all duration-500 ${
                i <= dots
                  ? "bg-cyan-400 border-cyan-400 scale-110 shadow-lg shadow-cyan-400/40"
                  : "bg-slate-800 border-slate-600 scale-100"
              }`}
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
      <p className="text-sm font-medium text-cyan-300">
        Analyzing temporal patterns across document periods
      </p>
      <p className="text-[10px] text-cyan-400/60 mt-1.5 animate-pulse">
        Projecting trends with confidence intervals...
      </p>
    </div>
  );
}
