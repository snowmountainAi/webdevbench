import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import {
  CalendarCheck,
  FileText,
  GraduationCap,
  Trophy,
  AlertTriangle,
  Megaphone,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Attendance, Assignment, AssignmentSubmission, Test, TestScore, FeeRecord, Announcement } from "@shared/schema";

export default function StudentDashboard() {
  const { t } = useLanguage();

  const { data: attendanceData, isLoading: attendanceLoading } = useQuery<Attendance[]>({
    queryKey: ["/api/student/attendance"],
  });

  const { data: assignments, isLoading: assignmentsLoading } = useQuery<(Assignment & { submission?: AssignmentSubmission | null })[]>({
    queryKey: ["/api/student/assignments"],
  });

  const { data: scores, isLoading: scoresLoading } = useQuery<(TestScore & { test?: Test })[]>({
    queryKey: ["/api/student/scores"],
  });

  const { data: fees, isLoading: feesLoading } = useQuery<FeeRecord[]>({
    queryKey: ["/api/fees/my"],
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

  const pendingAssignments = assignments?.filter(a => !a.submission) || [];
  const recentScores = scores?.slice(0, 5) || [];
  const overduefees = fees?.filter(f => f.status === "overdue") || [];
  const recentAnnouncements = announcements?.slice(0, 3) || [];

  const isLoading = attendanceLoading || assignmentsLoading || scoresLoading || feesLoading;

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
      <h1 className="text-2xl font-bold" data-testid="text-student-dashboard-title">
        {t("nav.dashboard")}
      </h1>

      {overdueFeeBanner(overdueFeesCount(fees), t)}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card data-testid="card-attendance-percentage">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.attendanceAverage")}</CardTitle>
            <CalendarCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-attendance-percentage">{attendancePercentage}%</div>
            <Progress value={attendancePercentage} className="mt-2 h-2" />
            <p className="text-xs text-muted-foreground mt-1">
              {attendanceData?.filter(a => a.status === "present").length || 0} / {attendanceData?.length || 0} {t("common.present").toLowerCase()}
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-pending-assignments">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.pendingAssignments")}</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-pending-count">{pendingAssignments.length}</div>
            <Link href="/student/assignments">
              <span className="text-xs text-muted-foreground flex items-center gap-1 mt-1 cursor-pointer" data-testid="link-view-assignments">
                {t("common.viewAll")} <ArrowRight className="h-3 w-3" />
              </span>
            </Link>
          </CardContent>
        </Card>

        <Card data-testid="card-recent-score">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.recentTests")}</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {recentScores.length > 0 ? (
              <>
                <div className="text-2xl font-bold" data-testid="text-latest-score">
                  {recentScores[0].score}/{(recentScores[0] as any).test?.totalMarks || "?"}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {(recentScores[0] as any).test?.name || ""}
                </p>
              </>
            ) : (
              <div className="text-sm text-muted-foreground" data-testid="text-no-scores">{t("common.noData")}</div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-fee-status">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("nav.fees")}</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {overdueFeesCount(fees) > 0 ? (
              <>
                <div className="text-2xl font-bold text-destructive" data-testid="text-overdue-fees">{overdueFeesCount(fees)}</div>
                <p className="text-xs text-muted-foreground mt-1">{t("common.overdue")}</p>
              </>
            ) : (
              <div className="text-sm text-muted-foreground" data-testid="text-fees-clear">{t("common.paid")}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card data-testid="card-recent-scores-list">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">{t("dashboard.recentTests")}</CardTitle>
            <Link href="/student/scores">
              <Button variant="ghost" size="sm" data-testid="link-view-scores">
                {t("common.viewAll")}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recentScores.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="text-no-recent-scores">{t("common.noData")}</p>
            ) : (
              <div className="space-y-3">
                {recentScores.map((s, idx) => {
                  const test = (s as any).test;
                  const pct = test?.totalMarks ? Math.round((s.score / test.totalMarks) * 100) : 0;
                  return (
                    <div key={s.id || idx} className="flex items-center justify-between gap-2" data-testid={`row-score-${s.id || idx}`}>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{test?.name || "Test"}</p>
                        <p className="text-xs text-muted-foreground">{formatDateDDMMYYYY(test?.date)}</p>
                      </div>
                      <Badge
                        variant={pct < 40 ? "destructive" : "secondary"}
                        className="no-default-active-elevate"
                        data-testid={`badge-score-pct-${s.id || idx}`}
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

        <Card data-testid="card-leaderboard">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">{t("nav.leaderboard")}</CardTitle>
            <Trophy className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {leaderboardLoading ? (
              <Skeleton className="h-32" />
            ) : !leaderboard || leaderboard.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="text-no-leaderboard">{t("common.noData")}</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.slice(0, 10).map((entry, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2" data-testid={`row-leaderboard-${idx}`}>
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

      <Card data-testid="card-announcements">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">{t("nav.announcements")}</CardTitle>
          <Megaphone className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          {announcementsLoading ? (
            <Skeleton className="h-20" />
          ) : !recentAnnouncements.length ? (
            <p className="text-sm text-muted-foreground" data-testid="text-no-announcements">{t("common.noData")}</p>
          ) : (
            <div className="space-y-3">
              {recentAnnouncements.map((ann) => (
                <div key={ann.id} className="border-b pb-2 last:border-0 last:pb-0" data-testid={`row-announcement-${ann.id}`}>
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
    </div>
  );
}

function overdueFeesCount(fees?: FeeRecord[] | null): number {
  if (!fees) return 0;
  return fees.filter(f => f.status === "overdue").length;
}

function overdueFeeBanner(count: number, t: (key: string) => string) {
  if (count === 0) return null;
  return (
    <div
      className="flex items-center gap-3 rounded-md bg-yellow-100 dark:bg-yellow-900/30 border border-yellow-300 dark:border-yellow-700 p-3"
      data-testid="banner-overdue-fees"
    >
      <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 shrink-0" />
      <p className="text-sm text-yellow-800 dark:text-yellow-200">
        {count} {t("common.overdue").toLowerCase()} fee(s) pending. Please clear your dues.
      </p>
    </div>
  );
}
