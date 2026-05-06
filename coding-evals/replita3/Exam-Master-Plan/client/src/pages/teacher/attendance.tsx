import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { formatDateDDMMYYYY, todayISO } from "@/lib/date-utils";
import { Check, X, Users } from "lucide-react";
import type { Batch, Attendance } from "@shared/schema";

interface StudentInfo {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
}

export default function TeacherAttendance() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [selectedBatchId, setSelectedBatchId] = useState<string>("");
  const [attendanceDate, setAttendanceDate] = useState<Date>(new Date());
  const [attendanceMap, setAttendanceMap] = useState<Record<string, "present" | "absent">>({});

  const { data: batches, isLoading: batchesLoading } = useQuery<Batch[]>({
    queryKey: ["/api/teacher/batches"],
  });

  const batchId = selectedBatchId ? parseInt(selectedBatchId) : null;

  const { data: students, isLoading: studentsLoading } = useQuery<StudentInfo[]>({
    queryKey: ["/api/attendance/students", batchId],
    enabled: !!batchId,
  });

  const { data: existingAttendance, isLoading: attendanceLoading } = useQuery<Attendance[]>({
    queryKey: ["/api/attendance", batchId],
    enabled: !!batchId,
  });

  const markAttendanceMutation = useMutation({
    mutationFn: async (data: { batchId: number; date: string; records: { studentId: string; status: string }[] }) => {
      const res = await apiRequest("POST", "/api/attendance", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t("common.save"), description: "Attendance marked successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/attendance", batchId] });
      setAttendanceMap({});
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const toggleAttendance = (studentId: string) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: prev[studentId] === "present" ? "absent" : "present",
    }));
  };

  const markAllPresent = () => {
    if (!students) return;
    const map: Record<string, "present" | "absent"> = {};
    students.forEach((s) => { map[s.id] = "present"; });
    setAttendanceMap(map);
  };

  const markAllAbsent = () => {
    if (!students) return;
    const map: Record<string, "present" | "absent"> = {};
    students.forEach((s) => { map[s.id] = "absent"; });
    setAttendanceMap(map);
  };

  const handleSubmitAttendance = () => {
    if (!batchId) return;
    const records = Object.entries(attendanceMap).map(([studentId, status]) => ({
      studentId,
      status,
    }));
    if (records.length === 0) {
      toast({ title: "Error", description: "Please mark attendance for at least one student", variant: "destructive" });
      return;
    }
    const dateStr = attendanceDate.toISOString().split("T")[0];
    markAttendanceMutation.mutate({ batchId, date: dateStr, records });
  };

  const attendanceDates = existingAttendance
    ? Array.from(new Set(existingAttendance.map((a) => a.date))).map((d) => new Date(d))
    : [];

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <h1 className="text-2xl font-bold" data-testid="text-attendance-title">
        {t("nav.attendance")}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                {t("nav.attendance")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4 flex-wrap">
                <div className="w-48">
                  <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
                    <SelectTrigger data-testid="select-batch">
                      <SelectValue placeholder={t("common.batch")} />
                    </SelectTrigger>
                    <SelectContent>
                      {batchesLoading ? (
                        <SelectItem value="loading" disabled>
                          {t("common.loading")}
                        </SelectItem>
                      ) : batches && batches.length > 0 ? (
                        batches.map((batch) => (
                          <SelectItem key={batch.id} value={String(batch.id)}>
                            {batch.name}
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="none" disabled>
                          {t("common.noData")}
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <span className="text-sm text-muted-foreground">
                  {t("common.date")}: {formatDateDDMMYYYY(attendanceDate)}
                </span>
              </div>

              {batchId && (
                <div className="flex items-center gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={markAllPresent} data-testid="button-mark-all-present">
                    <Check className="h-3 w-3 mr-1" /> All {t("common.present")}
                  </Button>
                  <Button variant="outline" size="sm" onClick={markAllAbsent} data-testid="button-mark-all-absent">
                    <X className="h-3 w-3 mr-1" /> All {t("common.absent")}
                  </Button>
                </div>
              )}

              {studentsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : students && students.length > 0 ? (
                <div className="space-y-2">
                  {students.map((student) => {
                    const status = attendanceMap[student.id];
                    return (
                      <div
                        key={student.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-md bg-muted/30"
                        data-testid={`row-student-attendance-${student.id}`}
                      >
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm font-medium" data-testid={`text-student-name-${student.id}`}>
                            {student.firstName || ""} {student.lastName || ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant={status === "present" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => {
                              setAttendanceMap((prev) => ({ ...prev, [student.id]: "present" }));
                            }}
                            data-testid={`button-present-${student.id}`}
                          >
                            <Check className="h-3 w-3" />
                          </Button>
                          <Button
                            variant={status === "absent" ? "destructive" : "ghost"}
                            size="sm"
                            onClick={() => {
                              setAttendanceMap((prev) => ({ ...prev, [student.id]: "absent" }));
                            }}
                            data-testid={`button-absent-${student.id}`}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : batchId ? (
                <p className="text-muted-foreground text-sm" data-testid="text-no-students">
                  {t("common.noData")}
                </p>
              ) : null}

              {batchId && students && students.length > 0 && (
                <Button
                  onClick={handleSubmitAttendance}
                  disabled={markAttendanceMutation.isPending || Object.keys(attendanceMap).length === 0}
                  className="w-full"
                  data-testid="button-submit-attendance"
                >
                  {markAttendanceMutation.isPending ? t("common.loading") : t("common.submit")}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                {t("common.date")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Calendar
                mode="single"
                selected={attendanceDate}
                onSelect={(d) => d && setAttendanceDate(d)}
                modifiers={{ attended: attendanceDates }}
                modifiersClassNames={{
                  attended: "bg-primary/20 text-foreground font-bold",
                }}
                data-testid="calendar-attendance"
              />
              {attendanceDates.length > 0 && (
                <p className="text-xs text-muted-foreground mt-2">
                  Highlighted dates have recorded attendance
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
