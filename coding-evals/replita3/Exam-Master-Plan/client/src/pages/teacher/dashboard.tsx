import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Link } from "wouter";
import { Users, ClipboardCheck, BookOpen, Calendar } from "lucide-react";
import type { Batch, Announcement } from "@shared/schema";

interface LeaderboardEntry {
  studentId: string;
  studentName: string;
  branchName: string;
  averageScore: number;
  totalTests: number;
}

export default function TeacherDashboard() {
  const { t } = useLanguage();

  const { data: batches, isLoading: batchesLoading } = useQuery<Batch[]>({
    queryKey: ["/api/teacher/batches"],
  });

  const { data: announcements, isLoading: announcementsLoading } = useQuery<Announcement[]>({
    queryKey: ["/api/announcements"],
  });

  const { data: leaderboard, isLoading: leaderboardLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/leaderboard"],
  });

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <h1 className="text-2xl font-bold" data-testid="text-teacher-dashboard-title">
        {t("nav.dashboard")}
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("nav.attendance")}</CardTitle>
            <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Link href="/teacher/attendance">
              <Button variant="outline" className="w-full" data-testid="button-quick-attendance">
                {t("nav.attendance")}
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("nav.assignments")}</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Link href="/teacher/assignments">
              <Button variant="outline" className="w-full" data-testid="button-quick-assignments">
                {t("nav.assignments")}
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("nav.tests")}</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Link href="/teacher/tests">
              <Button variant="outline" className="w-full" data-testid="button-quick-tests">
                {t("nav.tests")}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base font-semibold">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                {t("common.batch")}
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {batchesLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : batches && batches.length > 0 ? (
              <div className="space-y-2">
                {batches.map((batch) => (
                  <div
                    key={batch.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50"
                    data-testid={`card-batch-${batch.id}`}
                  >
                    <span className="font-medium" data-testid={`text-batch-name-${batch.id}`}>
                      {batch.name}
                    </span>
                    <Badge variant="secondary" className="no-default-active-elevate">
                      {batch.examType}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm" data-testid="text-no-batches">
                {t("common.noData")}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              {t("nav.leaderboard")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {leaderboardLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
            ) : leaderboard && leaderboard.length > 0 ? (
              <div className="space-y-2">
                {leaderboard.slice(0, 10).map((entry, index) => (
                  <div
                    key={entry.studentId}
                    className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/30"
                    data-testid={`row-leaderboard-${index}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-muted-foreground w-6 text-center">
                        {index + 1}
                      </span>
                      <div>
                        <span className="text-sm font-medium" data-testid={`text-leader-name-${index}`}>
                          {entry.studentName}
                        </span>
                        <span className="text-xs text-muted-foreground ml-2">
                          {entry.branchName}
                        </span>
                      </div>
                    </div>
                    <Badge variant="outline" className="no-default-active-elevate">
                      {entry.averageScore.toFixed(1)}%
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm" data-testid="text-no-leaderboard">
                {t("common.noData")}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            {t("nav.announcements")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {announcementsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : announcements && announcements.length > 0 ? (
            <div className="space-y-3">
              {announcements.slice(0, 5).map((ann) => (
                <div
                  key={ann.id}
                  className="p-3 rounded-md bg-muted/30"
                  data-testid={`card-announcement-${ann.id}`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-medium text-sm" data-testid={`text-announcement-title-${ann.id}`}>
                      {ann.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDateDDMMYYYY(ann.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{ann.content}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm" data-testid="text-no-announcements">
              {t("common.noData")}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
