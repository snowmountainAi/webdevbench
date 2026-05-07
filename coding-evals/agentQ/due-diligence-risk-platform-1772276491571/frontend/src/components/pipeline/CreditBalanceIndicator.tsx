import { useState, useEffect } from "react";
import { Coins, AlertTriangle } from "lucide-react";
import { api } from "@/api";
import { cn } from "@/lib/utils";

interface CreditBalance {
  balance: number;
  low_credit_warning: boolean;
}

interface CreditBalanceIndicatorProps {
  className?: string;
}

export default function CreditBalanceIndicator({ className }: CreditBalanceIndicatorProps) {
  const [data, setData] = useState<CreditBalance | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchBalance = async () => {
    try {
      const resp = await api<CreditBalance>("/data/credits/balance");
      setData(resp);
    } catch {
      // silently fail - non-critical
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchBalance();
    // Refresh every 30s
    const interval = setInterval(() => void fetchBalance(), 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading || !data) {
    return (
      <div className={cn("flex items-center gap-1.5 rounded-full bg-slate-800/60 border border-white/[0.06] px-3 py-1.5 animate-pulse", className)}>
        <Coins className="h-3.5 w-3.5 text-slate-600" />
        <span className="text-xs text-slate-600">—</span>
      </div>
    );
  }

  const isLow = data.low_credit_warning;

  return (
    <div
      className={cn(
        "relative flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-all duration-500",
        isLow
          ? "bg-amber-500/10 border-amber-500/30 shadow-[0_0_12px_rgba(245,158,11,0.15)]"
          : "bg-slate-800/60 border-white/[0.06]",
        className
      )}
    >
      {isLow && (
        <div className="absolute inset-0 rounded-full animate-pulse-subtle bg-amber-500/5" />
      )}
      <div className="relative flex items-center gap-1.5">
        {isLow ? (
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
        ) : (
          <Coins className="h-3.5 w-3.5 text-blue-400" />
        )}
        <span className={cn(
          "text-xs font-semibold tabular-nums",
          isLow ? "text-amber-400" : "text-slate-200"
        )}>
          {data.balance.toLocaleString()}
        </span>
        <span className="text-[10px] text-slate-500">credits</span>
      </div>
    </div>
  );
}
