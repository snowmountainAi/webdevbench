import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { GraduationCap } from "lucide-react";
import type { TestScore, Test } from "@shared/schema";

type ScoreWithTest = TestScore & { test?: Test };

export default function StudentScores() {
  const { t } = useLanguage();

  const { data: scores, isLoading } = useQuery<ScoreWithTest[]>({
    queryKey: ["/api/student/scores"],
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const list = scores || [];
  const avgPct = list.length > 0
    ? Math.round(list.reduce((sum, s) => {
        const total = s.test?.totalMarks || 1;
        return sum + (s.score / total) * 100;
      }, 0) / list.length)
    : 0;

  return (
    <div className="p-6 space-y-6 overflow-auto max-h-[calc(100vh-4rem)]">
      <h1 className="text-2xl font-bold" data-testid="text-scores-title">{t("nav.tests")}</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card data-testid="card-total-tests">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("common.total")} Tests</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-tests">{list.length}</div>
          </CardContent>
        </Card>

        <Card data-testid="card-avg-score">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("common.average")} {t("common.percentage")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-avg-percentage">{avgPct}%</div>
          </CardContent>
        </Card>

        <Card data-testid="card-below-40">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Below 40%</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive" data-testid="text-below-40-count">
              {list.filter(s => {
                const total = s.test?.totalMarks || 1;
                return (s.score / total) * 100 < 40;
              }).length}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-scores-table">
        <CardHeader>
          <CardTitle className="text-base">{t("dashboard.recentTests")}</CardTitle>
        </CardHeader>
        <CardContent>
          {list.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-testid="text-no-scores">{t("common.noData")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("common.date")}</TableHead>
                  <TableHead>{t("common.score")}</TableHead>
                  <TableHead>{t("common.total")}</TableHead>
                  <TableHead>{t("common.percentage")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((s, idx) => {
                  const test = s.test;
                  const total = test?.totalMarks || 1;
                  const pct = Math.round((s.score / total) * 100);
                  const isLow = pct < 40;
                  return (
                    <TableRow
                      key={s.id || idx}
                      className={isLow ? "bg-red-50 dark:bg-red-900/10" : ""}
                      data-testid={`row-score-${s.id || idx}`}
                    >
                      <TableCell className="font-medium">{test?.name || "Test"}</TableCell>
                      <TableCell>{formatDateDDMMYYYY(test?.date)}</TableCell>
                      <TableCell>{s.score}</TableCell>
                      <TableCell>{test?.totalMarks || "?"}</TableCell>
                      <TableCell>
                        <Badge
                          variant={isLow ? "destructive" : "secondary"}
                          className="no-default-active-elevate"
                          data-testid={`badge-pct-${s.id || idx}`}
                        >
                          {pct}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
