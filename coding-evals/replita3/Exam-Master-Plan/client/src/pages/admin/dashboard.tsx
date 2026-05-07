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
import {
  Users,
  GraduationCap,
  Building2,
  IndianRupee,
  CalendarCheck,
  ClipboardList,
} from "lucide-react";

type DashboardData = {
  totalStudents: number;
  totalTeachers: number;
  totalBranches: number;
  feeCollected: number;
  feeOutstanding: number;
  branchAttendance: Array<{
    branchId: number;
    branchName: string;
    average: number;
  }>;
  upcomingTests: Array<{
    id: number;
    name: string;
    date: string;
    batchName: string;
    subjectName: string;
  }>;
};

function StatCard({
  title,
  value,
  icon: Icon,
  testId,
}: {
  title: string;
  value: string | number;
  icon: typeof Users;
  testId: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold" data-testid={testId}>
          {value}
        </div>
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { t } = useLanguage();

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["/api/admin/dashboard"],
  });

  if (isLoading || !data) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-6" data-testid="text-admin-dashboard-title">
          {t("nav.dashboard")}
        </h1>
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold" data-testid="text-admin-dashboard-title">
        {t("nav.dashboard")}
      </h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t("dashboard.totalStudents")}
          value={data.totalStudents}
          icon={GraduationCap}
          testId="text-total-students"
        />
        <StatCard
          title={t("dashboard.totalTeachers")}
          value={data.totalTeachers}
          icon={Users}
          testId="text-total-teachers"
        />
        <StatCard
          title={t("dashboard.branches")}
          value={data.totalBranches}
          icon={Building2}
          testId="text-total-branches"
        />
        <StatCard
          title={t("dashboard.feeCollected")}
          value={`₹${data.feeCollected.toLocaleString()}`}
          icon={IndianRupee}
          testId="text-fee-collected"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard
          title={t("dashboard.feeOutstanding")}
          value={`₹${data.feeOutstanding.toLocaleString()}`}
          icon={IndianRupee}
          testId="text-fee-outstanding"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base font-semibold">
              {t("dashboard.attendanceAverage")}
            </CardTitle>
            <CalendarCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {data.branchAttendance.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="text-no-attendance">
                {t("common.noData")}
              </p>
            ) : (
              <div className="space-y-3">
                {data.branchAttendance.map((branch) => (
                  <div
                    key={branch.branchId}
                    className="flex items-center justify-between gap-2"
                    data-testid={`row-branch-attendance-${branch.branchId}`}
                  >
                    <span className="text-sm font-medium">{branch.branchName}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.min(branch.average, 100)}%` }}
                        />
                      </div>
                      <span className="text-sm text-muted-foreground w-12 text-right">
                        {branch.average.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base font-semibold">
              {t("dashboard.upcomingTests")}
            </CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {data.upcomingTests.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="text-no-upcoming-tests">
                {t("common.noData")}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("common.name")}</TableHead>
                    <TableHead>{t("common.subject")}</TableHead>
                    <TableHead>{t("common.date")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.upcomingTests.map((test) => (
                    <TableRow key={test.id} data-testid={`row-upcoming-test-${test.id}`}>
                      <TableCell className="font-medium">{test.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{test.subjectName}</Badge>
                      </TableCell>
                      <TableCell>{formatDateDDMMYYYY(test.date)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
