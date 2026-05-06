import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useUpload } from "@/hooks/use-upload";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, Upload, Download, CheckCircle, Clock } from "lucide-react";
import type { Assignment, AssignmentSubmission } from "@shared/schema";

type AssignmentWithSubmission = Assignment & { submission?: AssignmentSubmission | null };

export default function StudentAssignments() {
  const { t } = useLanguage();
  const { toast } = useToast();

  const { data: assignments, isLoading } = useQuery<AssignmentWithSubmission[]>({
    queryKey: ["/api/student/assignments"],
  });

  const { uploadFile, isUploading } = useUpload({
    onSuccess: () => {
      toast({ title: "File uploaded" });
    },
    onError: (err) => {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    },
  });

  const submitMutation = useMutation({
    mutationFn: async ({ assignmentId, filePath }: { assignmentId: number; filePath: string }) => {
      await apiRequest("POST", "/api/student/submissions", { assignmentId, filePath });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/student/assignments"] });
      toast({ title: "Assignment submitted" });
    },
    onError: (err: Error) => {
      toast({ title: "Submission failed", description: err.message, variant: "destructive" });
    },
  });

  const [uploadingFor, setUploadingFor] = useState<number | null>(null);

  async function handleFileUpload(assignmentId: number, file: File) {
    setUploadingFor(assignmentId);
    const result = await uploadFile(file);
    if (result) {
      submitMutation.mutate({ assignmentId, filePath: result.objectPath });
    }
    setUploadingFor(null);
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-32" />)}
      </div>
    );
  }

  const list = assignments || [];
  const pending = list.filter(a => !a.submission);
  const submitted = list.filter(a => !!a.submission);

  return (
    <div className="p-6 space-y-6 overflow-auto max-h-[calc(100vh-4rem)]">
      <h1 className="text-2xl font-bold" data-testid="text-assignments-title">{t("nav.assignments")}</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card data-testid="card-pending-summary">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.pendingAssignments")}</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-pending-total">{pending.length}</div>
          </CardContent>
        </Card>
        <Card data-testid="card-submitted-summary">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Submitted</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-submitted-total">{submitted.length}</div>
          </CardContent>
        </Card>
      </div>

      {pending.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold" data-testid="text-pending-heading">{t("dashboard.pendingAssignments")}</h2>
          {pending.map((assignment) => (
            <Card key={assignment.id} data-testid={`card-assignment-${assignment.id}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="font-medium text-sm" data-testid={`text-assignment-title-${assignment.id}`}>{assignment.title}</span>
                      <Badge variant="outline" className="no-default-active-elevate" data-testid={`badge-pending-${assignment.id}`}>
                        Pending
                      </Badge>
                    </div>
                    {assignment.description && (
                      <p className="text-xs text-muted-foreground mt-1">{assignment.description}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {t("common.date")}: {formatDateDDMMYYYY(assignment.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {assignment.filePath && (
                      <Button variant="outline" size="sm" asChild data-testid={`button-download-${assignment.id}`}>
                        <a href={assignment.filePath} target="_blank" rel="noopener noreferrer">
                          <Download className="h-3 w-3 mr-1" /> Download
                        </a>
                      </Button>
                    )}
                    <label>
                      <input
                        type="file"
                        className="hidden"
                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(assignment.id, file);
                        }}
                        disabled={isUploading || submitMutation.isPending}
                        data-testid={`input-upload-${assignment.id}`}
                      />
                      <Button
                        variant="default"
                        size="sm"
                        disabled={isUploading && uploadingFor === assignment.id}
                        onClick={(e) => {
                          const input = (e.currentTarget as HTMLElement).previousElementSibling as HTMLInputElement;
                          input?.click();
                        }}
                        data-testid={`button-upload-${assignment.id}`}
                      >
                        <Upload className="h-3 w-3 mr-1" />
                        {isUploading && uploadingFor === assignment.id ? "Uploading..." : t("common.submit")}
                      </Button>
                    </label>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {submitted.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold" data-testid="text-submitted-heading">Submitted</h2>
          {submitted.map((assignment) => (
            <Card key={assignment.id} data-testid={`card-submitted-${assignment.id}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
                      <span className="font-medium text-sm">{assignment.title}</span>
                      <Badge variant="secondary" className="no-default-active-elevate">Submitted</Badge>
                    </div>
                    {assignment.description && (
                      <p className="text-xs text-muted-foreground mt-1">{assignment.description}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      Submitted: {formatDateDDMMYYYY(assignment.submission?.submittedAt)}
                    </p>
                  </div>
                  {assignment.filePath && (
                    <Button variant="outline" size="sm" asChild data-testid={`button-download-submitted-${assignment.id}`}>
                      <a href={assignment.filePath} target="_blank" rel="noopener noreferrer">
                        <Download className="h-3 w-3 mr-1" /> Download
                      </a>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {list.length === 0 && (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-sm text-muted-foreground" data-testid="text-no-assignments">{t("common.noData")}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
