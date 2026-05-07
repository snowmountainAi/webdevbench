import { useState, useEffect } from "react";
import { Zap, Check, Loader2, Coins, AlertTriangle } from "lucide-react";
import { api } from "@/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import type { Case, Document as DocType } from "@/lib/cases-api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface TriggerAnalysisButtonProps {
  caseData: Case;
  onAnalysisComplete: () => void;
  className?: string;
}

interface CreditBalance {
  balance: number;
  low_credit_warning: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE CONFIG
// ═══════════════════════════════════════════════════════════════════════════════

function getNextAction(pipelineStage: string, docs: DocType[]): {
  label: string;
  creditCost: number;
  action: "extract" | "contradictions" | "risk" | "complete";
  disabled: boolean;
  disabledReason?: string;
} {
  const completedDocs = docs.filter(d => d.extractionStatus === "completed");

  if (pipelineStage === "not_started" || pipelineStage === "document_collection") {
    if (docs.length === 0) {
      return {
        label: "Upload Documents First",
        creditCost: 0,
        action: "extract",
        disabled: true,
        disabledReason: "Upload at least one document before running analysis",
      };
    }
    const pendingDocs = docs.filter(d => d.extractionStatus === "pending");
    const cost = pendingDocs.length * 3;
    return {
      label: `Run Entity Extraction`,
      creditCost: cost > 0 ? cost : 3,
      action: "extract",
      disabled: false,
    };
  }

  if (pipelineStage === "entity_extraction") {
    if (completedDocs.length < 2) {
      return {
        label: "Run Contradiction Detection",
        creditCost: 5,
        action: "contradictions",
        disabled: true,
        disabledReason: "At least 2 documents with completed extraction are needed",
      };
    }
    return {
      label: "Run Contradiction Detection",
      creditCost: 5,
      action: "contradictions",
      disabled: false,
    };
  }

  if (pipelineStage === "contradiction_analysis") {
    return {
      label: "Run Risk Assessment",
      creditCost: 8,
      action: "risk",
      disabled: false,
    };
  }

  // risk_scoring, report_generation, completed
  return {
    label: "Analysis Complete",
    creditCost: 0,
    action: "complete",
    disabled: true,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function TriggerAnalysisButton({
  caseData,
  onAnalysisComplete,
  className,
}: TriggerAnalysisButtonProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [creditBalance, setCreditBalance] = useState<number | null>(null);

  useEffect(() => {
    api<CreditBalance>("/data/credits/balance")
      .then(r => setCreditBalance(r?.balance ?? null))
      .catch(() => {});
  }, []);

  const docs = caseData.documents ?? [];
  const nextAction = getNextAction(caseData.pipelineStage, docs);
  const insufficientCredits = creditBalance !== null && nextAction.creditCost > 0 && creditBalance < nextAction.creditCost;

  const handleRun = () => {
    if (nextAction.disabled || isRunning) return;
    setIsRunning(true);

    const runAnalysis = async () => {
      try {
        if (nextAction.action === "extract") {
          const pendingDocs = docs.filter(d => d.extractionStatus === "pending");
          const docsToProcess = pendingDocs.length > 0 ? pendingDocs : docs;
          let successCount = 0;
          for (const doc of docsToProcess) {
            try {
              await api(`/data/analysis/documents/${doc.id}/extract-entities`, undefined, {
                method: "POST",
              });
              successCount++;
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : "Unknown error";
              toast.error(`Failed for ${doc.fileName}: ${msg}`);
            }
          }
          if (successCount > 0) {
            toast.success(`Entity extraction completed for ${successCount} document(s)`);
          }
        } else if (nextAction.action === "contradictions") {
          await api(`/data/analysis/cases/${caseData.id}/contradictions`, undefined, {
            method: "POST",
          });
          toast.success("Contradiction detection completed");
        } else if (nextAction.action === "risk") {
          await api(`/data/analysis/cases/${caseData.id}/risk-score`, undefined, {
            method: "POST",
          });
          toast.success("Risk assessment completed");
        }

        onAnalysisComplete();
        api<CreditBalance>("/data/credits/balance")
          .then(r => setCreditBalance(r?.balance ?? null))
          .catch(() => {});
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Analysis failed";
        toast.error(msg);
      } finally {
        setIsRunning(false);
      }
    };

    void runAnalysis();
  };

  const isComplete = nextAction.action === "complete";
  const isDisabled = nextAction.disabled || insufficientCredits || isRunning;

  const buttonContent = (
    <Button
      onClick={handleRun}
      disabled={isDisabled}
      className={cn(
        "relative overflow-hidden transition-all duration-300 h-auto py-2 px-4",
        isComplete
          ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
          : isDisabled
            ? "bg-slate-800 border border-slate-700 text-slate-500"
            : "bg-gradient-to-r from-blue-600 to-blue-500 text-white border-0 shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:-translate-y-0.5",
        className
      )}
    >
      {/* Shimmer effect */}
      {!isComplete && !isDisabled && !isRunning && (
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" />
      )}

      <div className="relative flex items-center gap-2">
        {isRunning ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : isComplete ? (
          <Check className="h-4 w-4" />
        ) : (
          <Zap className="h-4 w-4" />
        )}

        <span className="text-sm font-medium">
          {isRunning ? "Running..." : nextAction.label}
        </span>

        {nextAction.creditCost > 0 && !isComplete && (
          <span className={cn(
            "ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
            insufficientCredits
              ? "bg-red-500/20 text-red-400"
              : "bg-white/15 text-white/80"
          )}>
            <Coins className="h-3 w-3" />
            {nextAction.creditCost}
          </span>
        )}
      </div>
    </Button>
  );

  // Wrap in tooltip if disabled
  if (isDisabled && !isRunning && !isComplete) {
    const reason = insufficientCredits
      ? `Insufficient credits. Need ${nextAction.creditCost}, have ${creditBalance ?? 0}.`
      : nextAction.disabledReason ?? "Action not available";

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span>{buttonContent}</span>
        </TooltipTrigger>
        <TooltipContent className="bg-slate-800 text-slate-200 border-slate-700 max-w-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="text-xs">{reason}</span>
          </div>
        </TooltipContent>
      </Tooltip>
    );
  }

  return buttonContent;
}
