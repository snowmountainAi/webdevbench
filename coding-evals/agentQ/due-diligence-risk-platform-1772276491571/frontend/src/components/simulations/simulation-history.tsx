
import { useState, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Eye,
  FlaskConical,
  TrendingUp,
  Clock,
  BarChart3,
  Copy,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { api } from "@/api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface SimulationSummary {
  id: string;
  simulation_type: "monte_carlo" | "temporal";
  status: "processing" | "completed" | "failed";
  triggered_by: string;
  created_at: string;
  completed_at?: string;
}

interface SimulationHistoryProps {
  caseId: string;
  onViewResult: (simulation: SimulationSummary) => void;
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
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function SimulationHistoryComponent({ caseId, onViewResult }: SimulationHistoryProps) {
  const [simulations, setSimulations] = useState<SimulationSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showErrorDialog, setShowErrorDialog] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string>("");

  const loadSimulations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const resp = await api<{ data?: SimulationSummary[] } | SimulationSummary[]>(
        `/data/simulations/cases/${caseId}/simulations`
      );

      // Handle both response shapes
      if (Array.isArray(resp)) {
        setSimulations(resp);
      } else {
        setSimulations(resp?.data ?? []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load simulation history";
      setError(msg);
      setErrorDetail(
        `GET /data/simulations/cases/${caseId}/simulations\n\nError: ${msg}\n\nTo fix this error, please copy and paste this in the coding agent chat.`
      );
    } finally {
      setIsLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    void loadSimulations();
  }, [loadSimulations]);

  // ═══════ LOADING ═══════
  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-white/[0.06] bg-slate-800/20 p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-24 bg-slate-700/50 rounded-lg" />
              <Skeleton className="h-5 w-20 bg-slate-700/50 rounded" />
              <div className="flex-1" />
              <Skeleton className="h-5 w-16 bg-slate-700/50 rounded" />
              <Skeleton className="h-7 w-16 bg-slate-700/50 rounded" />
            </div>
            <div className="animate-shimmer h-full w-full absolute inset-0 rounded-xl" />
          </div>
        ))}
      </div>
    );
  }

  // ═══════ ERROR ═══════
  if (error) {
    return (
      <div className="space-y-3">
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-center">
          <AlertTriangle className="h-8 w-8 text-red-400/60 mx-auto mb-2" />
          <p className="text-xs text-red-400 font-medium mb-2">{error}</p>
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => void loadSimulations()}
              className="text-xs text-slate-400 hover:text-blue-400 transition-colors underline underline-offset-2"
            >
              Retry
            </button>
            <button
              onClick={() => setShowErrorDialog(true)}
              className="text-xs text-slate-400 hover:text-amber-400 transition-colors underline underline-offset-2"
            >
              View Details
            </button>
          </div>
        </div>

        <Dialog open={showErrorDialog} onOpenChange={setShowErrorDialog}>
          <DialogContent className="bg-slate-900 border-slate-700/50 text-slate-100 max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-red-400 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Error Loading History
              </DialogTitle>
              <DialogDescription className="text-slate-400">
                To fix this error, please copy and paste it in the coding agent chat.
              </DialogDescription>
            </DialogHeader>
            <textarea
              readOnly
              className="w-full h-32 bg-slate-800 border border-slate-700 rounded-lg p-3 text-xs text-slate-300 font-mono resize-none"
              value={errorDetail}
            />
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(errorDetail);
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

  // ═══════ EMPTY STATE ═══════
  if (simulations.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-10 text-center">
        <div className="relative inline-block mb-4">
          <div className="absolute inset-0 bg-slate-500/10 rounded-full blur-lg" />
          <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-slate-800/80 border border-slate-600/30 mx-auto">
            <BarChart3 className="h-6 w-6 text-slate-500" />
          </div>
        </div>
        <p className="text-sm text-slate-400 font-medium">No simulations run yet</p>
        <p className="text-xs text-slate-600 mt-1">Run your first simulation above to see results here.</p>
      </div>
    );
  }

  // ═══════ LIST ═══════
  return (
    <div className="space-y-2">
      {simulations.map((sim, i) => (
        <div
          key={sim.id}
          className={cn(
            "group relative rounded-xl border border-white/[0.06] bg-slate-800/20 p-4 transition-all duration-300",
            "hover:bg-white/[0.03] hover:border-white/[0.10] hover:shadow-lg",
            "animate-fade-in-up"
          )}
          style={{ animationDelay: `${i * 0.05}s` }}
        >
          <div className="flex items-center gap-3 flex-wrap">
            {/* Type Badge */}
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] px-2.5 py-0.5 gap-1.5 shrink-0",
                sim.simulation_type === "monte_carlo"
                  ? "border-purple-500/30 text-purple-400 bg-purple-500/5"
                  : "border-cyan-500/30 text-cyan-400 bg-cyan-500/5"
              )}
            >
              {sim.simulation_type === "monte_carlo" ? (
                <FlaskConical className="h-3 w-3" />
              ) : (
                <TrendingUp className="h-3 w-3" />
              )}
              {sim.simulation_type === "monte_carlo" ? "Monte Carlo" : "Temporal"}
            </Badge>

            {/* Status Badge */}
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] px-2 py-0.5 shrink-0",
                sim.status === "completed"
                  ? "border-emerald-500/30 text-emerald-400"
                  : sim.status === "processing"
                    ? "border-blue-500/30 text-blue-400"
                    : "border-red-500/30 text-red-400"
              )}
            >
              {sim.status === "processing" && (
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-blue-400 mr-1.5 animate-pulse" />
              )}
              {sim.status}
            </Badge>

            {/* Triggered By */}
            <span className="text-[10px] text-slate-500 hidden sm:inline">
              by {sim.triggered_by || "System"}
            </span>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Timestamp */}
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 shrink-0">
              <Clock className="h-3 w-3" />
              {getRelativeTime(sim.created_at)}
            </div>

            {/* Actions */}
            {sim.status === "completed" ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onViewResult(sim)}
                className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 h-7 text-[10px] gap-1 shrink-0"
              >
                <Eye className="h-3 w-3" />
                View Results
              </Button>
            ) : sim.status === "processing" ? (
              <span className="text-[10px] text-blue-400/60 shrink-0 animate-pulse">Processing...</span>
            ) : (
              <span className="text-[10px] text-red-400/60 shrink-0">Failed</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
