import { memo } from "react";
import { motion } from "framer-motion";
import { Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

export interface LeaderboardEntry {
  rank: number;
  studentName: string;
  score?: number;
  averagePercentage?: number;
  branchName: string;
  testsTaken?: number;
}

interface LeaderboardWidgetProps {
  leaderboard: LeaderboardEntry[];
  className?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function getRankDecoration(rank: number) {
  if (rank === 1)
    return {
      medal: "🥇",
      bg: "bg-gradient-to-r from-yellow-500/20 via-amber-400/15 to-yellow-500/20",
      border: "border-yellow-500/30",
      glow: "shadow-yellow-500/10",
    };
  if (rank === 2)
    return {
      medal: "🥈",
      bg: "bg-gradient-to-r from-gray-300/20 via-slate-300/15 to-gray-300/20",
      border: "border-gray-400/30",
      glow: "shadow-gray-400/10",
    };
  if (rank === 3)
    return {
      medal: "🥉",
      bg: "bg-gradient-to-r from-amber-700/15 via-orange-600/10 to-amber-700/15",
      border: "border-amber-600/30",
      glow: "shadow-amber-600/10",
    };
  return {
    medal: null,
    bg: "bg-transparent",
    border: "border-transparent",
    glow: "",
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// Animation variants
// ═══════════════════════════════════════════════════════════════════════════════

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const rowVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 },
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export const LeaderboardWidget = memo(function LeaderboardWidget({
  leaderboard,
  className,
}: LeaderboardWidgetProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl bg-card/80 backdrop-blur-xl border border-border/50 shadow-2xl",
        className
      )}
    >
      {/* Decorative top glow */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-yellow-500/60 via-amber-400/80 to-yellow-500/60" />

      {/* Header */}
      <div className="px-6 pt-6 pb-4 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 shadow-lg shadow-amber-400/25">
          <Trophy className="h-5.5 w-5.5 text-white" />
        </div>
        <h3 className="text-xl font-bold bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 bg-clip-text text-transparent">
          🏆 Top 10 Leaderboard
        </h3>
      </div>

      {/* Entries */}
      <div className="px-4 pb-5">
        {leaderboard.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10 mb-4">
              <Trophy className="h-8 w-8 text-amber-500/40" />
            </div>
            <p className="text-sm font-medium text-foreground mb-1">
              No scores yet
            </p>
            <p className="text-xs text-muted-foreground max-w-xs">
              Leaderboard will appear once test scores are recorded.
            </p>
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-1.5"
          >
            {leaderboard.slice(0, 10).map((entry, idx) => {
              const rank = entry.rank ?? idx + 1;
              const deco = getRankDecoration(rank);
              const isTop3 = rank <= 3;

              return (
                <motion.div
                  key={`${entry.studentName}-${rank}`}
                  variants={rowVariants}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-300 hover:bg-muted/40 border",
                    deco.bg,
                    deco.border,
                    isTop3 && `shadow-lg ${deco.glow}`
                  )}
                >
                  {/* Rank */}
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold text-sm",
                      rank === 1 && "text-yellow-500",
                      rank === 2 && "text-gray-400",
                      rank === 3 && "text-amber-700",
                      rank > 3 && "text-muted-foreground"
                    )}
                  >
                    {deco.medal ?? rank}
                  </div>

                  {/* Name + Branch */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {entry.studentName ?? "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {entry.branchName ?? "—"}
                    </p>
                  </div>

                  {/* Score */}
                  <span className="shrink-0 font-mono font-bold text-sm text-foreground tabular-nums">
                    {Number(entry.averagePercentage ?? entry.score ?? 0).toFixed(1)}%
                  </span>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </div>
    </div>
  );
});

export default LeaderboardWidget;
