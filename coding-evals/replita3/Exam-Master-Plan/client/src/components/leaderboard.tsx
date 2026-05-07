import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Medal } from "lucide-react";

type LeaderboardEntry = {
  studentId: string;
  studentName: string;
  branchName: string;
  averageScore: number;
  totalTests: number;
};

export function Leaderboard() {
  const { t } = useLanguage();

  const { data: entries, isLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/leaderboard"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
          <CardTitle className="text-lg" data-testid="text-leaderboard-title">
            <div className="flex items-center gap-2 flex-wrap">
              <Trophy className="h-5 w-5 text-amber-500" />
              {t("nav.leaderboard")}
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-32 mb-1" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-5 w-12" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const leaderboard = entries || [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-lg" data-testid="text-leaderboard-title">
          <div className="flex items-center gap-2 flex-wrap">
            <Trophy className="h-5 w-5 text-amber-500" />
            {t("nav.leaderboard")}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {leaderboard.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-testid="text-leaderboard-empty">
            {t("common.noData")}
          </p>
        ) : (
          <div className="space-y-3">
            {leaderboard.map((entry, index) => {
              const rank = index + 1;
              const initials = entry.studentName
                ? entry.studentName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2)
                : "?";

              return (
                <div
                  key={entry.studentId}
                  className="flex items-center gap-3"
                  data-testid={`row-leaderboard-${rank}`}
                >
                  <div className="flex items-center justify-center w-7 shrink-0">
                    {rank <= 3 ? (
                      <Medal
                        className={`h-5 w-5 ${
                          rank === 1
                            ? "text-amber-500"
                            : rank === 2
                              ? "text-slate-400"
                              : "text-amber-700"
                        }`}
                      />
                    ) : (
                      <span className="text-sm font-medium text-muted-foreground">
                        {rank}
                      </span>
                    )}
                  </div>
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-sm font-medium truncate"
                      data-testid={`text-leaderboard-name-${rank}`}
                    >
                      {entry.studentName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {entry.branchName}
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className="shrink-0"
                    data-testid={`text-leaderboard-score-${rank}`}
                  >
                    {entry.averageScore.toFixed(1)}%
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
