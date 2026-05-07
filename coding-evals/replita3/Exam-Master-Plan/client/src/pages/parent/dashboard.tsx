import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  CalendarCheck,
  GraduationCap,
  Trophy,
  AlertTriangle,
  Megaphone,
  User,
} from "lucide-react";
import type { Attendance, TestScore, Test, FeeRecord, Announcement } from "@shared/schema";

type ScoreWithTest = TestScore & { test?: Test };

export default function ParentDashboard() {
  const { t } = useLanguage();

  const { data: childInfo, isLoading: childLoading } = useQuery<{
    studentId: string;
    name: string;
    email?: string;
  } | null>({
    queryKey: ["/api/parent/child"],
  });

  const { data: attendanceData, isLoading: attendanceLoading } = useQuery<Attendance[]>({
    queryKey: ["/api/parent/attendance"],
  });

  const { data: scores, isLoading: scoresLoading } = useQuery<ScoreWithTest[]>({
    queryKey: ["/api/parent/scores"],
  });

  const { data: fees, isLoading: feesLoading } = useQuery<FeeRecord[]>({
    queryKey: ["/api/parent/fees"],
  });

  const { data: announcements, isLoading: announcementsLoading } = useQuery<Announcement[]>({
    queryKey: ["/api/announcements"],
  });

  const { data: leaderboard, isLoading: leaderboardLoading } = useQuery<{ studentId: string; studentName: string; branchName: string; averageScore: number; totalTests: number }[]>({
    queryKey: ["/api/leaderboard"],
  });

  const attendancePercentage = attendanceData && attendanceData.length > 0
    ? Math.round((attendanceData.filter(a => a.status === "present").length / attendanceData.length) * 100)
    : 0;

  const overdueCount = fees?.filter(f => f.status === "overdue").length || 0;
  const recentScores = scores?.slice(0, 5) || [];
  const recentAnnouncements = announcements?.slice(0, 3) || [];

  const isLoading = childLoading || attendanceLoading || scoresLoading || feesLoading;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 overflow-auto max-h-[calc(100vh-4rem)]">
      <h1 className="text-2xl font-bold" data-testid="text-parent-dashboard-title">
        {t("nav.dashboard")}
      </h1>

      {childInfo && (
        <Card data-testid="card-child-info">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <User className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium" data-testid="text-child-name">{t("dashboard.childInfo")}: {childInfo.name}</p>
                {childInfo.email && (
                  <p className="text-xs text-muted-foreground">{childInfo.email}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {overdueCount > 0 && (
        <div
          className="flex items-center gap-3 rounded-md bg-yellow-100 dark:bg-yellow-900/30 border border-yellow-300 dark:border-yellow-700 p-3"
          data-testid="banner-overdue-fees"
        >
          <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 shrink-0" />
          <p className="text-sm text-yellow-800 dark:text-yellow-200">
            {overdueCount} {t("common.overdue").toLowerCase()} fee(s) pending for your child.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card data-testid="card-child-attendance">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.attendanceAverage")}</CardTitle>
            <CalendarCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold" data-testid="text-child-attendance-pct">{attendancePercentage}%</div>
            <Progress value={attendancePercentage} className="mt-2 h-2" />
            <p className="text-xs text-muted-foreground mt-1">
              {attendanceData?.filter(a => a.status === "present").length || 0} / {attendanceData?.length || 0} days present
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-child-latest-score">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.recentTests")}</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {recentScores.length > 0 ? (
              <>
                <div className="text-3xl font-bold" data-testid="text-child-latest-score">
                  {recentScores[0].score}/{recentScores[0].test?.totalMarks || "?"}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{recentScores[0].test?.name || ""}</p>
              </>
            ) : (
              <div className="text-sm text-muted-foreground">{t("common.noData")}</div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-child-fee-status">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("nav.fees")}</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {overdueCount > 0 ? (
              <>
                <div className="text-3xl font-bold text-destructive" data-testid="text-child-overdue">{overdueCount}</div>
                <p className="text-xs text-muted-foreground mt-1">{t("common.overdue")}</p>
              </>
            ) : (
              <div className="text-sm text-muted-foreground" data-testid="text-child-fees-clear">{t("common.paid")}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card data-testid="card-child-scores-list">
          <CardHeader>
            <CardTitle className="text-base">{t("dashboard.recentTests")}</CardTitle>
          </CardHeader>
          <CardContent>
            {recentScores.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("common.noData")}</p>
            ) : (
              <div className="space-y-3">
                {recentScores.map((s, idx) => {
                  const test = s.test;
                  const pct = test?.totalMarks ? Math.round((s.score / test.totalMarks) * 100) : 0;
                  const isLow = pct < 40;
                  return (
                    <div
                      key={s.id || idx}
                      className="flex items-center justify-between gap-2"
                      data-testid={`row-child-score-${s.id || idx}`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{test?.name || "Test"}</p>
                        <p className="text-xs text-muted-foreground">{formatDateDDMMYYYY(test?.date)}</p>
                      </div>
                      <Badge
                        variant={isLow ? "destructive" : "secondary"}
                        className="no-default-active-elevate"
                        data-testid={`badge-child-pct-${s.id || idx}`}
                      >
                        {s.score}/{test?.totalMarks} ({pct}%)
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-parent-leaderboard">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">{t("nav.leaderboard")}</CardTitle>
            <Trophy className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {leaderboardLoading ? (
              <Skeleton className="h-32" />
            ) : !leaderboard || leaderboard.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("common.noData")}</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.slice(0, 10).map((entry, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2" data-testid={`row-parent-leaderboard-${idx}`}>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold w-6 text-center text-muted-foreground">#{idx + 1}</span>
                      <span className="text-sm">{entry.studentName}</span>
                    </div>
                    <Badge variant="outline" className="no-default-active-elevate">
                      {Math.round(entry.averageScore)}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-parent-announcements">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">{t("nav.announcements")}</CardTitle>
          <Megaphone className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          {announcementsLoading ? (
            <Skeleton className="h-20" />
          ) : !recentAnnouncements.length ? (
            <p className="text-sm text-muted-foreground" data-testid="text-no-parent-announcements">{t("common.noData")}</p>
          ) : (
            <div className="space-y-3">
              {recentAnnouncements.map((ann) => (
                <div key={ann.id} className="border-b pb-2 last:border-0 last:pb-0" data-testid={`row-parent-announcement-${ann.id}`}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-sm font-medium">{ann.title}</p>
                    <span className="text-xs text-muted-foreground">{formatDateDDMMYYYY(ann.createdAt)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{ann.content}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-fee-records">
        <CardHeader>
          <CardTitle className="text-base">{t("nav.fees")} Records</CardTitle>
        </CardHeader>
        <CardContent>
          {!fees || fees.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("common.noData")}</p>
          ) : (
            <div className="space-y-2">
              {fees.map((fee, idx) => (
                <div
                  key={fee.id || idx}
                  className="flex items-center justify-between gap-2 py-1 border-b last:border-0"
                  data-testid={`row-fee-${fee.id || idx}`}
                >
                  <div>
                    <p className="text-sm">{fee.month}/{fee.year}</p>
                    <p className="text-xs text-muted-foreground">Due: {formatDateDDMMYYYY(fee.dueDate)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{fee.amount}</span>
                    <Badge
                      variant={fee.status === "paid" ? "secondary" : fee.status === "overdue" ? "destructive" : "outline"}
                      className="no-default-active-elevate"
                      data-testid={`badge-fee-status-${fee.id || idx}`}
                    >
                      {fee.status === "paid" ? t("common.paid") : fee.status === "overdue" ? t("common.overdue") : t("common.unpaid")}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
