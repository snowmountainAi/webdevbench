import { useState, useEffect } from "react";
import { Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { api } from "@/api";
import { useTranslation } from "@/i18n";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface LeaderboardEntry {
  rank: number;
  studentName: string;
  branchName: string;
  averagePercentage: number;
  testsTaken: number;
}

interface LeaderboardResponse {
  data: LeaderboardEntry[];
  message?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION STYLES
// ═══════════════════════════════════════════════════════════════════════════════

const LB_STYLE_ID = "leaderboard-widget-animations";
function ensureLBAnimations() {
  if (typeof document === "undefined") return;
  if (document.getElementById(LB_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = LB_STYLE_ID;
  style.textContent = `
    @keyframes lbFadeIn {
      from { opacity: 0; transform: translateX(-12px); }
      to { opacity: 1; transform: translateX(0); }
    }
    @keyframes lbGoldShine {
      0%, 100% { box-shadow: 0 0 8px rgba(234,179,8,0.15); }
      50% { box-shadow: 0 0 20px rgba(234,179,8,0.3); }
    }
    .lb-fadeIn { animation: lbFadeIn 0.4s ease forwards; opacity: 0; }
    .lb-goldShine { animation: lbGoldShine 2.5s ease-in-out infinite; }
  `;
  document.head.appendChild(style);
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function getPercentageColor(pct: number): string {
  if (pct < 40) return "text-red-600";
  if (pct < 60) return "text-amber-600";
  return "text-emerald-600";
}

function getPercentageBg(pct: number): string {
  if (pct < 40) return "bg-red-500/10";
  if (pct < 60) return "bg-amber-500/10";
  return "bg-emerald-500/10";
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function LeaderboardWidget() {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ensureLBAnimations();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchLeaderboard() {
      setLoading(true);
      try {
        const res = await api<LeaderboardResponse>("/leaderboard/top10");
        if (!cancelled) {
          setEntries(res?.data ?? []);
        }
      } catch {
        if (!cancelled) setEntries([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchLeaderboard();
    return () => { cancelled = true; };
  }, []);

  return (
    <Card className="overflow-hidden border-border/50 bg-card/80 backdrop-blur-xl transition-all duration-500 hover:shadow-xl hover:border-primary/20">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 shadow-lg shadow-amber-400/25">
            <Trophy className="h-5 w-5 text-white" />
          </div>
          <CardTitle className="text-lg">{t("tests.leaderboardTitle")}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3 py-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-lg" />
                <Skeleton className="h-5 flex-1 rounded" />
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10 mb-4">
              <Trophy className="h-8 w-8 text-amber-500/40" />
            </div>
            <p className="text-sm font-medium text-foreground mb-1">{t("tests.noScoresYet")}</p>
            <p className="text-xs text-muted-foreground max-w-xs">{t("tests.leaderboardEmpty")}</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {entries.map((entry, idx) => {
              const rank = entry.rank ?? idx + 1;
              const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : null;
              const isTop3 = rank <= 3;
              const rankBg = rank === 1
                ? "bg-yellow-500/15 border-yellow-500/20"
                : rank === 2
                  ? "bg-gray-400/10 border-gray-400/20"
                  : rank === 3
                    ? "bg-amber-700/10 border-amber-700/20"
                    : "bg-muted/50 border-transparent";
              const rankColor = rank === 1
                ? "text-yellow-500"
                : rank === 2
                  ? "text-gray-400"
                  : rank === 3
                    ? "text-amber-700"
                    : "text-muted-foreground";

              return (
                <div
                  key={`${entry.studentName}-${rank}`}
                  className={`lb-fadeIn flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-300 hover:bg-muted/40 border ${rankBg} ${isTop3 ? "lb-goldShine" : ""}`}
                  style={{ animationDelay: `${idx * 80}ms` }}
                >
                  {/* Rank */}
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold text-sm ${rankColor}`}>
                    {medal ?? rank}
                  </div>

                  {/* Name + Branch */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {entry.studentName ?? "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {entry.branchName ?? "—"} • {entry.testsTaken ?? 0} {t("tests.testsTaken").toLowerCase()}
                    </p>
                  </div>

                  {/* Score */}
                  <Badge
                    variant="outline"
                    className={`shrink-0 font-bold text-xs px-2.5 py-1 rounded-full border ${getPercentageBg(entry.averagePercentage ?? 0)} ${getPercentageColor(entry.averagePercentage ?? 0)}`}
                  >
                    {Number(entry.averagePercentage ?? 0).toFixed(1)}%
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
