import { Check, X, Search, GitCompareArrows, Shield, FileText, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface PipelineStepperProps {
  stage: string;
  className?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE DEFINITIONS
// ═══════════════════════════════════════════════════════════════════════════════

const STAGES = [
  {
    key: "entity_extraction",
    label: "Entity Extraction",
    icon: Search,
    description: "Extract entities from documents",
  },
  {
    key: "contradiction_analysis",
    label: "Contradiction Detection",
    icon: GitCompareArrows,
    description: "Detect cross-document contradictions",
  },
  {
    key: "risk_scoring",
    label: "Risk Scoring",
    icon: Shield,
    description: "Multi-dimensional risk assessment",
  },
  {
    key: "report_generation",
    label: "Report Generation",
    icon: FileText,
    description: "Generate final report",
    isFuture: true,
  },
] as const;

const ALL_KEYS = ["not_started", "document_collection", "entity_extraction", "contradiction_analysis", "risk_scoring", "report_generation", "completed"];

function getStageIndex(stage: string): number {
  return ALL_KEYS.indexOf(stage);
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function PipelineStepper({ stage, className }: PipelineStepperProps) {
  const currentIdx = getStageIndex(stage);
  const isCompleted = stage === "completed";

  return (
    <div className={cn(
      "relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-slate-900/80 via-slate-900/60 to-slate-800/40 backdrop-blur-xl p-6 shadow-xl",
      className
    )}>
      {/* Glassmorphism overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-blue-500/[0.03] via-transparent to-purple-500/[0.03]" />
      <div className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full bg-blue-500/[0.05] blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-16 h-32 w-32 rounded-full bg-purple-500/[0.05] blur-3xl" />

      {/* Header */}
      <div className="relative mb-6 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Analysis Pipeline
        </h3>
        {isCompleted && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-400 animate-scale-in">
            <Check className="h-3 w-3" />
            Complete
          </span>
        )}
      </div>

      {/* Stepper */}
      <div className="relative flex items-start justify-between">
        {STAGES.map((s, i) => {
          const stageIdx = ALL_KEYS.indexOf(s.key);
          const isDone = isCompleted || currentIdx > stageIdx;
          const isCurrent = currentIdx === stageIdx && !isCompleted;
          const isFuture = !isDone && !isCurrent;
          const StageIcon = s.icon;

          return (
            <div key={s.key} className="flex flex-1 items-start">
              {/* Stage node */}
              <div className="flex flex-col items-center relative z-10 group">
                {/* Icon container */}
                <div
                  className={cn(
                    "relative flex h-12 w-12 items-center justify-center rounded-xl border-2 transition-all duration-500",
                    isDone
                      ? "border-emerald-400/60 bg-emerald-500/15 shadow-lg shadow-emerald-500/10"
                      : isCurrent
                        ? "border-blue-400/60 bg-blue-500/15 shadow-lg shadow-blue-500/20"
                        : s.isFuture
                          ? "border-slate-700/50 bg-slate-800/30 opacity-40"
                          : "border-slate-700/50 bg-slate-800/50",
                    !isFuture && !s.isFuture && "group-hover:scale-110 group-hover:shadow-xl",
                    isCurrent && "animate-pipeline-pulse"
                  )}
                >
                  {isDone ? (
                    <Check className="h-5 w-5 text-emerald-400 animate-scale-in" />
                  ) : isCurrent ? (
                    <Loader2 className="h-5 w-5 text-blue-400 animate-spin" />
                  ) : (
                    <StageIcon className={cn(
                      "h-5 w-5 transition-colors",
                      s.isFuture ? "text-slate-700" : "text-slate-500"
                    )} />
                  )}

                  {/* Pulsing ring for current */}
                  {isCurrent && (
                    <>
                      <div className="absolute inset-0 rounded-xl border-2 border-blue-400/30 animate-ping opacity-40" />
                      <div className="absolute -inset-1 rounded-xl bg-blue-400/5 animate-pulse-subtle" />
                    </>
                  )}
                </div>

                {/* Label */}
                <span className={cn(
                  "mt-3 text-center text-[11px] font-medium leading-tight max-w-[90px] transition-colors",
                  isDone ? "text-emerald-400" : isCurrent ? "text-blue-400" : s.isFuture ? "text-slate-700" : "text-slate-500"
                )}>
                  {s.label}
                </span>

                {/* Hover tooltip */}
                {!s.isFuture && (
                  <div className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <div className="rounded-lg bg-slate-800 border border-white/10 px-2.5 py-1 text-[10px] text-slate-300 whitespace-nowrap shadow-xl">
                      {s.description}
                    </div>
                  </div>
                )}
              </div>

              {/* Connecting line */}
              {i < STAGES.length - 1 && (
                <div className="relative flex-1 mt-6 mx-2">
                  {/* Background track */}
                  <div className="h-0.5 w-full rounded-full bg-slate-800" />
                  {/* Filled progress */}
                  <div
                    className={cn(
                      "absolute top-0 left-0 h-0.5 rounded-full transition-all duration-700 ease-out",
                      isDone
                        ? "w-full bg-gradient-to-r from-emerald-400 to-emerald-400"
                        : isCurrent
                          ? "w-1/2 bg-gradient-to-r from-blue-400 to-blue-400/30"
                          : "w-0"
                    )}
                  />
                  {/* Animated dot for current */}
                  {isCurrent && (
                    <div className="absolute top-1/2 left-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-blue-400 shadow-lg shadow-blue-400/50 animate-pulse" />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
