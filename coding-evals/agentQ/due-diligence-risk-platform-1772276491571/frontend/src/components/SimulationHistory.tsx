import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, FlaskConical, TrendingUp, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SimulationListItem } from "@/lib/simulationApi";

interface SimulationHistoryProps {
  simulations: SimulationListItem[];
  onViewResult: (simulation: SimulationListItem) => void;
}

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
    });
  } catch {
    return "—";
  }
}

export default function SimulationHistory({
  simulations,
  onViewResult,
}: SimulationHistoryProps) {
  if (simulations.length === 0) {
    return (
      <div className="text-center py-8">
        <Clock className="h-8 w-8 text-slate-700 mx-auto mb-2" />
        <p className="text-xs text-slate-600">No simulation history yet.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.06]">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-slate-800/50 border-b border-white/[0.06]">
            <th className="text-left py-2.5 px-4 text-slate-500 font-medium">Type</th>
            <th className="text-left py-2.5 px-4 text-slate-500 font-medium">Status</th>
            <th className="text-left py-2.5 px-4 text-slate-500 font-medium hidden sm:table-cell">Summary</th>
            <th className="text-left py-2.5 px-4 text-slate-500 font-medium">Date</th>
            <th className="text-right py-2.5 px-4 text-slate-500 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {simulations.map((sim, i) => (
            <tr
              key={sim.id}
              className={cn(
                "border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors",
                i % 2 === 0 ? "bg-transparent" : "bg-white/[0.01]"
              )}
            >
              <td className="py-2.5 px-4">
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[10px] px-2 py-0.5 gap-1",
                    sim.type === "monte_carlo"
                      ? "border-purple-500/30 text-purple-400"
                      : "border-cyan-500/30 text-cyan-400"
                  )}
                >
                  {sim.type === "monte_carlo" ? (
                    <FlaskConical className="h-2.5 w-2.5" />
                  ) : (
                    <TrendingUp className="h-2.5 w-2.5" />
                  )}
                  {sim.type === "monte_carlo" ? "Monte Carlo" : "Temporal"}
                </Badge>
              </td>
              <td className="py-2.5 px-4">
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[10px] px-2 py-0.5",
                    sim.status === "completed"
                      ? "border-emerald-500/30 text-emerald-400"
                      : sim.status === "processing"
                        ? "border-blue-500/30 text-blue-400 animate-pulse"
                        : "border-red-500/30 text-red-400"
                  )}
                >
                  {sim.status === "processing" && (
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-blue-400 mr-1 animate-pulse" />
                  )}
                  {sim.status}
                </Badge>
              </td>
              <td className="py-2.5 px-4 text-slate-500 hidden sm:table-cell max-w-[200px] truncate">
                {sim.summary ?? "—"}
              </td>
              <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                {getRelativeTime(sim.createdAt)}
              </td>
              <td className="py-2.5 px-4 text-right">
                {sim.status === "completed" ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onViewResult(sim)}
                    className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 h-7 text-[10px] gap-1"
                  >
                    <Eye className="h-3 w-3" />
                    View
                  </Button>
                ) : sim.status === "processing" ? (
                  <span className="text-[10px] text-blue-400/60">Processing...</span>
                ) : (
                  <span className="text-[10px] text-red-400/60">Failed</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
