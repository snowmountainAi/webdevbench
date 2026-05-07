import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { CalendarCheck, CalendarX } from "lucide-react";
import type { Attendance } from "@shared/schema";

export default function StudentAttendance() {
  const { t } = useLanguage();

  const { data: attendanceData, isLoading } = useQuery<Attendance[]>({
    queryKey: ["/api/student/attendance"],
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const records = attendanceData || [];
  const presentCount = records.filter(a => a.status === "present").length;
  const absentCount = records.filter(a => a.status === "absent").length;
  const totalCount = records.length;
  const percentage = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

  const monthGroups = groupByMonth(records);

  return (
    <div className="p-6 space-y-6 overflow-auto max-h-[calc(100vh-4rem)]">
      <h1 className="text-2xl font-bold" data-testid="text-attendance-title">{t("nav.attendance")}</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card data-testid="card-attendance-summary">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.attendanceAverage")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold" data-testid="text-attendance-pct">{percentage}%</div>
            <Progress value={percentage} className="mt-3 h-2" />
          </CardContent>
        </Card>

        <Card data-testid="card-present-count">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("common.present")}</CardTitle>
            <CalendarCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold" data-testid="text-present-count">{presentCount}</div>
            <p className="text-xs text-muted-foreground mt-1">out of {totalCount} days</p>
          </CardContent>
        </Card>

        <Card data-testid="card-absent-count">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("common.absent")}</CardTitle>
            <CalendarX className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold" data-testid="text-absent-count">{absentCount}</div>
            <p className="text-xs text-muted-foreground mt-1">out of {totalCount} days</p>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-attendance-calendar">
        <CardHeader>
          <CardTitle className="text-base">{t("nav.attendance")} - Calendar View</CardTitle>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-testid="text-no-attendance">{t("common.noData")}</p>
          ) : (
            <div className="space-y-6">
              {Object.entries(monthGroups).sort(([a], [b]) => b.localeCompare(a)).map(([monthKey, items]) => (
                <div key={monthKey}>
                  <h3 className="text-sm font-semibold mb-2 text-muted-foreground">{monthKey}</h3>
                  <div className="grid grid-cols-7 sm:grid-cols-10 gap-2">
                    {items.sort((a, b) => a.date.localeCompare(b.date)).map((record, idx) => {
                      const day = new Date(record.date).getDate();
                      return (
                        <div
                          key={record.id || idx}
                          className={`flex flex-col items-center justify-center rounded-md p-2 text-xs ${
                            record.status === "present"
                              ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200"
                              : "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200"
                          }`}
                          data-testid={`cell-attendance-${record.id || idx}`}
                        >
                          <span className="font-bold">{day}</span>
                          <span className="text-[10px]">{record.status === "present" ? "P" : "A"}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-attendance-list">
        <CardHeader>
          <CardTitle className="text-base">Detailed Records</CardTitle>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("common.noData")}</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-auto">
              {records.sort((a, b) => b.date.localeCompare(a.date)).map((record, idx) => (
                <div
                  key={record.id || idx}
                  className="flex items-center justify-between gap-2 py-1 border-b last:border-0"
                  data-testid={`row-attendance-${record.id || idx}`}
                >
                  <span className="text-sm">{formatDateDDMMYYYY(record.date)}</span>
                  <Badge
                    variant={record.status === "present" ? "secondary" : "destructive"}
                    className="no-default-active-elevate"
                    data-testid={`badge-status-${record.id || idx}`}
                  >
                    {record.status === "present" ? t("common.present") : t("common.absent")}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function groupByMonth(records: Attendance[]): Record<string, Attendance[]> {
  const groups: Record<string, Attendance[]> = {};
  for (const r of records) {
    const d = new Date(r.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("default", { month: "long", year: "numeric" });
    if (!groups[label]) groups[label] = [];
    groups[label].push(r);
  }
  return groups;
}
