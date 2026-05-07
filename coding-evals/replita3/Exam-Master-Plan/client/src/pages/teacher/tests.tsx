import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Plus, ClipboardList } from "lucide-react";
import type { Batch, Test, Subject, TestScore } from "@shared/schema";

interface TestWithDetails extends Test {
  subjectName?: string;
  batchName?: string;
}

interface StudentInfo {
  id: string;
  firstName: string | null;
  lastName: string | null;
}

export default function TeacherTests() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [scoreTestId, setScoreTestId] = useState<number | null>(null);
  const [scoreTestTotal, setScoreTestTotal] = useState<number>(100);
  const [scoresMap, setScoresMap] = useState<Record<string, string>>({});
  const [selectedBatchId, setSelectedBatchId] = useState<string>("");
  const [formData, setFormData] = useState({
    name: "",
    subjectId: "",
    batchId: "",
    totalMarks: "100",
    date: new Date().toISOString().split("T")[0],
  });

  const { data: batches } = useQuery<Batch[]>({
    queryKey: ["/api/teacher/batches"],
  });

  const { data: subjects } = useQuery<Subject[]>({
    queryKey: ["/api/subjects"],
  });

  const { data: tests, isLoading: testsLoading } = useQuery<TestWithDetails[]>({
    queryKey: ["/api/tests"],
  });

  const scoreBatchId = scoreTestId
    ? tests?.find((t) => t.id === scoreTestId)?.batchId
    : null;

  const { data: students } = useQuery<StudentInfo[]>({
    queryKey: ["/api/attendance/students", scoreBatchId],
    enabled: !!scoreBatchId,
  });

  const { data: existingScores } = useQuery<TestScore[]>({
    queryKey: ["/api/test-scores", scoreTestId],
    enabled: !!scoreTestId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; subjectId: number; batchId: number; totalMarks: number; date: string }) => {
      const res = await apiRequest("POST", "/api/tests", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Test created" });
      queryClient.invalidateQueries({ queryKey: ["/api/tests"] });
      setCreateOpen(false);
      setFormData({ name: "", subjectId: "", batchId: "", totalMarks: "100", date: new Date().toISOString().split("T")[0] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const scoresMutation = useMutation({
    mutationFn: async (data: { testId: number; scores: { studentId: string; score: number }[] }) => {
      const res = await apiRequest("POST", "/api/test-scores", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Scores saved" });
      queryClient.invalidateQueries({ queryKey: ["/api/test-scores", scoreTestId] });
      setScoreTestId(null);
      setScoresMap({});
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleCreateTest = () => {
    if (!formData.name || !formData.subjectId || !formData.batchId) {
      toast({ title: "Error", description: "Please fill all required fields", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      name: formData.name,
      subjectId: parseInt(formData.subjectId),
      batchId: parseInt(formData.batchId),
      totalMarks: parseInt(formData.totalMarks) || 100,
      date: formData.date,
    });
  };

  const handleSaveScores = () => {
    if (!scoreTestId) return;
    const scores = Object.entries(scoresMap)
      .filter(([, v]) => v !== "")
      .map(([studentId, score]) => ({
        studentId,
        score: parseFloat(score),
      }));
    if (scores.length === 0) {
      toast({ title: "Error", description: "Enter at least one score", variant: "destructive" });
      return;
    }
    scoresMutation.mutate({ testId: scoreTestId, scores });
  };

  const openScoreDialog = (test: TestWithDetails) => {
    setScoreTestId(test.id);
    setScoreTestTotal(test.totalMarks);
    setScoresMap({});
  };

  const filteredTests = tests?.filter(
    (test) => !selectedBatchId || test.batchId === parseInt(selectedBatchId)
  );

  const filteredSubjects = subjects?.filter(
    (s) => !formData.batchId || s.batchId === parseInt(formData.batchId)
  );

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold" data-testid="text-tests-title">
          {t("nav.tests")}
        </h1>
        <Button onClick={() => setCreateOpen(true)} data-testid="button-create-test">
          <Plus className="h-4 w-4 mr-1" /> {t("common.add")}
        </Button>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="w-48">
          <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
            <SelectTrigger data-testid="select-filter-batch-tests">
              <SelectValue placeholder={`${t("common.filter")} ${t("common.batch")}`} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Batches</SelectItem>
              {batches?.map((batch) => (
                <SelectItem key={batch.id} value={String(batch.id)}>
                  {batch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {testsLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : filteredTests && filteredTests.length > 0 ? (
        <div className="space-y-3">
          {filteredTests.map((test) => (
            <Card key={test.id} data-testid={`card-test-${test.id}`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="space-y-1">
                    <span className="font-medium" data-testid={`text-test-name-${test.id}`}>
                      {test.name}
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="no-default-active-elevate">
                        {test.subjectName || `Subject ${test.subjectId}`}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {t("common.total")}: {test.totalMarks}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateDDMMYYYY(test.date)}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openScoreDialog(test)}
                    data-testid={`button-enter-scores-${test.id}`}
                  >
                    <ClipboardList className="h-3 w-3 mr-1" />
                    Scores
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground" data-testid="text-no-tests">
              {t("common.noData")}
            </p>
          </CardContent>
        </Card>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("common.add")} Test</DialogTitle>
            <DialogDescription>Create a new test for your batch</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t("common.name")}</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                data-testid="input-test-name"
              />
            </div>
            <div className="space-y-2">
              <Label>{t("common.batch")}</Label>
              <Select
                value={formData.batchId}
                onValueChange={(v) => setFormData((p) => ({ ...p, batchId: v, subjectId: "" }))}
              >
                <SelectTrigger data-testid="select-test-batch">
                  <SelectValue placeholder={t("common.batch")} />
                </SelectTrigger>
                <SelectContent>
                  {batches?.map((batch) => (
                    <SelectItem key={batch.id} value={String(batch.id)}>
                      {batch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("common.subject")}</Label>
              <Select
                value={formData.subjectId}
                onValueChange={(v) => setFormData((p) => ({ ...p, subjectId: v }))}
              >
                <SelectTrigger data-testid="select-test-subject">
                  <SelectValue placeholder={t("common.subject")} />
                </SelectTrigger>
                <SelectContent>
                  {filteredSubjects?.map((subject) => (
                    <SelectItem key={subject.id} value={String(subject.id)}>
                      {subject.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("common.total")} Marks</Label>
              <Input
                type="number"
                value={formData.totalMarks}
                onChange={(e) => setFormData((p) => ({ ...p, totalMarks: e.target.value }))}
                data-testid="input-test-total-marks"
              />
            </div>
            <div className="space-y-2">
              <Label>{t("common.date")}</Label>
              <Input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData((p) => ({ ...p, date: e.target.value }))}
                data-testid="input-test-date"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleCreateTest}
              disabled={createMutation.isPending}
              data-testid="button-submit-test"
            >
              {createMutation.isPending ? t("common.loading") : t("common.submit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!scoreTestId} onOpenChange={(open) => { if (!open) { setScoreTestId(null); setScoresMap({}); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Enter Scores</DialogTitle>
            <DialogDescription>Enter scores for each student (max: {scoreTestTotal})</DialogDescription>
          </DialogHeader>
          {students && students.length > 0 ? (
            <div className="max-h-80 overflow-y-auto space-y-2">
              {students.map((student) => {
                const existing = existingScores?.find((s) => s.studentId === student.id);
                return (
                  <div
                    key={student.id}
                    className="flex items-center justify-between gap-3 p-2 rounded-md bg-muted/30"
                    data-testid={`row-score-student-${student.id}`}
                  >
                    <span className="text-sm font-medium flex-1">
                      {student.firstName || ""} {student.lastName || ""}
                    </span>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="0"
                        max={scoreTestTotal}
                        className="w-20"
                        placeholder={existing ? String(existing.score) : "0"}
                        value={scoresMap[student.id] || ""}
                        onChange={(e) => setScoresMap((p) => ({ ...p, [student.id]: e.target.value }))}
                        data-testid={`input-score-${student.id}`}
                      />
                      <span className="text-xs text-muted-foreground">/ {scoreTestTotal}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm text-center">{t("common.noData")}</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setScoreTestId(null); setScoresMap({}); }}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleSaveScores}
              disabled={scoresMutation.isPending}
              data-testid="button-save-scores"
            >
              {scoresMutation.isPending ? t("common.loading") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
