import { useState, useEffect, useCallback } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { FlaskConical, TrendingUp, History } from "lucide-react";
import { useAuth } from "@/auth";
import {
  getCaseSimulations,
  type SimulationListItem,
} from "@/lib/simulationApi";
import MonteCarloSection from "@/components/MonteCarloSection";
import TemporalTrajectorySection from "@/components/TemporalTrajectorySection";
import SimulationHistory from "@/components/SimulationHistory";
import MonteCarloResults from "@/components/MonteCarloResults";
import TemporalResults from "@/components/TemporalResults";
import {
  getMonteCarloResult,
  getTemporalResult,
  type MonteCarloSimulation,
  type TemporalSimulation,
} from "@/lib/simulationApi";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface SimulationsTabProps {
  caseId: string;
}

export default function SimulationsTab({ caseId }: SimulationsTabProps) {
  const { workspace } = useAuth();
  const userRole = workspace?.role ?? "";

  const [simulations, setSimulations] = useState<SimulationListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // For viewing results from history
  const [viewingMC, setViewingMC] = useState<MonteCarloSimulation | null>(null);
  const [viewingTemp, setViewingTemp] = useState<TemporalSimulation | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  const loadSimulations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCaseSimulations(caseId);
      setSimulations(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load simulations";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    void loadSimulations();
  }, [loadSimulations]);

  const mcSimulations = simulations.filter((s) => s.type === "monte_carlo");
  const tempSimulations = simulations.filter((s) => s.type === "temporal");

  const handleViewResult = async (sim: SimulationListItem) => {
    if (sim.status !== "completed") return;
    setViewLoading(true);
    try {
      if (sim.type === "monte_carlo") {
        const result = await getMonteCarloResult(sim.id);
        setViewingMC(result);
      } else {
        const result = await getTemporalResult(sim.id);
        setViewingTemp(result);
      }
    } catch {
      // Silently handle
    } finally {
      setViewLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full bg-slate-800 rounded-2xl" />
        <Skeleton className="h-48 w-full bg-slate-800 rounded-2xl" />
        <Skeleton className="h-32 w-full bg-slate-800 rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-8 text-center">
        <FlaskConical className="h-10 w-10 text-red-400 mx-auto mb-3" />
        <p className="text-sm text-red-400 font-medium">{error}</p>
        <button
          onClick={() => void loadSimulations()}
          className="mt-3 text-xs text-slate-400 hover:text-blue-400 transition-colors underline underline-offset-2"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Monte Carlo Section */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-slate-800/20 backdrop-blur-sm shadow-xl">
        <div className="absolute top-0 right-0 w-48 h-48 bg-purple-500/5 rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        <div className="relative p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/10 border border-purple-500/20">
              <FlaskConical className="h-4.5 w-4.5 text-purple-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-100">Monte Carlo Risk Simulation</h3>
              <p className="text-[11px] text-slate-500">1,000 scenario paths • Correlated risk modeling</p>
            </div>
          </div>
          <MonteCarloSection
            caseId={caseId}
            userRole={userRole}
            simulations={mcSimulations}
            onRefresh={() => void loadSimulations()}
          />
        </div>
      </section>

      {/* Temporal Trajectory Section */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-slate-800/20 backdrop-blur-sm shadow-xl">
        <div className="absolute top-0 left-0 w-40 h-40 bg-cyan-500/5 rounded-full -translate-y-1/2 -translate-x-1/2 pointer-events-none" />
        <div className="relative p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/10 border border-cyan-500/20">
              <TrendingUp className="h-4.5 w-4.5 text-cyan-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-100">Temporal Trajectory Analysis</h3>
              <p className="text-[11px] text-slate-500">Trend projection • Widening confidence cones</p>
            </div>
          </div>
          <TemporalTrajectorySection
            caseId={caseId}
            userRole={userRole}
            simulations={tempSimulations}
            onRefresh={() => void loadSimulations()}
          />
        </div>
      </section>

      {/* Simulation History */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-slate-800/20 backdrop-blur-sm shadow-xl">
        <div className="relative p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-500/10 border border-slate-500/20">
              <History className="h-4.5 w-4.5 text-slate-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-100">Simulation History</h3>
              <p className="text-[11px] text-slate-500">All past simulation runs for this case</p>
            </div>
          </div>
          <SimulationHistory
            simulations={simulations}
            onViewResult={(sim) => void handleViewResult(sim)}
          />
        </div>
      </section>

      {/* MC Result Viewer Dialog */}
      <Dialog open={!!viewingMC} onOpenChange={() => setViewingMC(null)}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-slate-100 max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-slate-100">Monte Carlo Simulation Results</DialogTitle>
            <DialogDescription className="text-slate-400">Viewing historical simulation run</DialogDescription>
          </DialogHeader>
          {viewingMC && <MonteCarloResults simulation={viewingMC} />}
        </DialogContent>
      </Dialog>

      {/* Temporal Result Viewer Dialog */}
      <Dialog open={!!viewingTemp} onOpenChange={() => setViewingTemp(null)}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-slate-100 max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-slate-100">Temporal Trajectory Results</DialogTitle>
            <DialogDescription className="text-slate-400">Viewing historical simulation run</DialogDescription>
          </DialogHeader>
          {viewingTemp && <TemporalResults simulation={viewingTemp} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
