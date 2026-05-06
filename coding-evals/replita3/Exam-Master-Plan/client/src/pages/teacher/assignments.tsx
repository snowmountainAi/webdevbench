import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useUpload } from "@/hooks/use-upload";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Plus, FileText, Upload, Eye } from "lucide-react";
import type { Batch, Assignment, Subject, AssignmentSubmission } from "@shared/schema";

interface AssignmentWithSubject extends Assignment {
  subjectName?: string;
  batchName?: string;
}

export default function TeacherAssignments() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [viewSubmissionsId, setViewSubmissionsId] = useState<number | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string>("");
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    subjectId: "",
    batchId: "",
    filePath: "",
  });

  const { uploadFile, isUploading } = useUpload({
    onSuccess: (response) => {
      setFormData((prev) => ({ ...prev, filePath: response.objectPath }));
      toast({ title: "File uploaded" });
    },
    onError: (error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });

  const { data: batches, isLoading: batchesLoading } = useQuery<Batch[]>({
    queryKey: ["/api/teacher/batches"],
  });

  const { data: subjects, isLoading: subjectsLoading } = useQuery<Subject[]>({
    queryKey: ["/api/subjects"],
  });

  const { data: assignments, isLoading: assignmentsLoading } = useQuery<AssignmentWithSubject[]>({
    queryKey: ["/api/assignments"],
  });

  const { data: submissions, isLoading: submissionsLoading } = useQuery<AssignmentSubmission[]>({
    queryKey: ["/api/assignments", viewSubmissionsId, "submissions"],
    enabled: !!viewSubmissionsId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { title: string; description: string; subjectId: number; batchId: number; filePath: string }) => {
      const res = await apiRequest("POST", "/api/assignments", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Assignment created" });
      queryClient.invalidateQueries({ queryKey: ["/api/assignments"] });
      setCreateOpen(false);
      setFormData({ title: "", description: "", subjectId: "", batchId: "", filePath: "" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleCreate = () => {
    if (!formData.title || !formData.subjectId || !formData.batchId) {
      toast({ title: "Error", description: "Please fill required fields", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      title: formData.title,
      description: formData.description,
      subjectId: parseInt(formData.subjectId),
      batchId: parseInt(formData.batchId),
      filePath: formData.filePath,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadFile(file);
    }
  };

  const filteredAssignments = assignments?.filter(
    (a) => !selectedBatchId || a.batchId === parseInt(selectedBatchId)
  );

  const filteredSubjects = subjects?.filter(
    (s) => !formData.batchId || s.batchId === parseInt(formData.batchId)
  );

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold" data-testid="text-assignments-title">
          {t("nav.assignments")}
        </h1>
        <Button onClick={() => setCreateOpen(true)} data-testid="button-create-assignment">
          <Plus className="h-4 w-4 mr-1" /> {t("common.add")}
        </Button>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="w-48">
          <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
            <SelectTrigger data-testid="select-filter-batch">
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

      {assignmentsLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : filteredAssignments && filteredAssignments.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAssignments.map((assignment) => (
            <Card key={assignment.id} data-testid={`card-assignment-${assignment.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <CardTitle className="text-base" data-testid={`text-assignment-title-${assignment.id}`}>
                    {assignment.title}
                  </CardTitle>
                  <Badge variant="secondary" className="no-default-active-elevate">
                    {assignment.subjectName || `Subject ${assignment.subjectId}`}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {assignment.description && (
                  <p className="text-sm text-muted-foreground">{assignment.description}</p>
                )}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs text-muted-foreground">
                    {formatDateDDMMYYYY(assignment.createdAt)}
                  </span>
                  <div className="flex items-center gap-2">
                    {assignment.filePath && (
                      <Badge variant="outline" className="no-default-active-elevate">
                        <FileText className="h-3 w-3 mr-1" /> File
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setViewSubmissionsId(assignment.id)}
                      data-testid={`button-view-submissions-${assignment.id}`}
                    >
                      <Eye className="h-3 w-3 mr-1" /> Submissions
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground" data-testid="text-no-assignments">
              {t("common.noData")}
            </p>
          </CardContent>
        </Card>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("common.add")} {t("nav.assignments")}</DialogTitle>
            <DialogDescription>Create a new assignment for your batch</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t("common.name")}</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                data-testid="input-assignment-title"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                data-testid="input-assignment-description"
              />
            </div>
            <div className="space-y-2">
              <Label>{t("common.batch")}</Label>
              <Select
                value={formData.batchId}
                onValueChange={(v) => setFormData((p) => ({ ...p, batchId: v, subjectId: "" }))}
              >
                <SelectTrigger data-testid="select-assignment-batch">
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
                <SelectTrigger data-testid="select-assignment-subject">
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
              <Label>File (optional)</Label>
              <Input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={handleFileChange}
                disabled={isUploading}
                data-testid="input-assignment-file"
              />
              {isUploading && <p className="text-xs text-muted-foreground">{t("common.loading")}</p>}
              {formData.filePath && (
                <p className="text-xs text-muted-foreground">Uploaded: {formData.filePath}</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleCreate}
              disabled={createMutation.isPending}
              data-testid="button-submit-assignment"
            >
              {createMutation.isPending ? t("common.loading") : t("common.submit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewSubmissionsId} onOpenChange={(open) => !open && setViewSubmissionsId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submissions</DialogTitle>
            <DialogDescription>Student submissions for this assignment</DialogDescription>
          </DialogHeader>
          {submissionsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : submissions && submissions.length > 0 ? (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/30"
                  data-testid={`row-submission-${sub.id}`}
                >
                  <span className="text-sm" data-testid={`text-submission-student-${sub.id}`}>
                    {sub.studentId}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {formatDateDDMMYYYY(sub.submittedAt)}
                    </span>
                    {sub.filePath && (
                      <Badge variant="outline" className="no-default-active-elevate">
                        <FileText className="h-3 w-3" />
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm text-center" data-testid="text-no-submissions">
              {t("common.noData")}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
