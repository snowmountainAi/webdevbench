import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Report, ReportVersion, Annotation, Case } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  CheckCircle,
  Lock,
  Download,
  History,
  Sparkles,
  PenLine,
  ArrowLeft,
  Shield,
} from "lucide-react";

const REPORT_SECTIONS = [
  { key: "executiveSummary", label: "Executive Summary" },
  { key: "entityProfile", label: "Entity Profile" },
  { key: "financialAnalysis", label: "Financial Analysis" },
  { key: "riskAssessment", label: "Risk Assessment" },
  { key: "contradictions", label: "Contradictions & Discrepancies" },
  { key: "recommendations", label: "Recommendations" },
];

function statusBadgeVariant(status: string) {
  switch (status) {
    case "finalized":
      return "default";
    case "approved":
      return "secondary";
    case "draft":
      return "outline";
    default:
      return "outline";
  }
}

function ConfidenceIndicator({ score }: { score?: number }) {
  const value = score ?? 0;
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-1.5">
      <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-xs text-muted-foreground">AI Confidence: {pct}%</span>
      <div className="w-16 h-1.5 bg-muted rounded-full">
        <div
          className="h-full bg-primary rounded-full transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function ReportDetailPage() {
  const [, params] = useRoute("/reports/:id");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const reportId = params?.id ? parseInt(params.id, 10) : null;

  const [annotationDialog, setAnnotationDialog] = useState(false);
  const [annotatingSection, setAnnotatingSection] = useState("");
  const [overrideContent, setOverrideContent] = useState("");
  const [justification, setJustification] = useState("");

  const reportQuery = useQuery<Report>({
    queryKey: ["/api/reports", reportId],
    enabled: !!reportId,
  });

  const versionsQuery = useQuery<ReportVersion[]>({
    queryKey: ["/api/reports", reportId, "versions"],
    enabled: !!reportId,
  });

  const annotationsQuery = useQuery<Annotation[]>({
    queryKey: ["/api/reports", reportId, "annotations"],
    enabled: !!reportId,
  });

  const caseQuery = useQuery<Case>({
    queryKey: ["/api/cases", reportQuery.data?.caseId],
    enabled: !!reportQuery.data?.caseId,
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/reports/${reportId}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports", reportId] });
      toast({ title: "Report approved" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to approve", description: error.message, variant: "destructive" });
    },
  });

  const finalizeMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/reports/${reportId}/finalize`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports", reportId] });
      toast({ title: "Report finalized" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to finalize", description: error.message, variant: "destructive" });
    },
  });

  const annotationMutation = useMutation({
    mutationFn: async (data: {
      section: string;
      originalContent: string;
      overrideContent: string;
      justification: string;
    }) => {
      await apiRequest("POST", `/api/reports/${reportId}/annotations`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports", reportId, "annotations"] });
      setAnnotationDialog(false);
      setOverrideContent("");
      setJustification("");
      toast({ title: "Annotation saved" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to save annotation", description: error.message, variant: "destructive" });
    },
  });

  const handleExportPDF = () => {
    window.open(`/api/reports/${reportId}/export/pdf`, "_blank");
  };

  if (reportQuery.isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!reportQuery.data) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Report not found.</p>
      </div>
    );
  }

  const report = reportQuery.data;
  const reportData = (report.reportData || {}) as Record<string, any>;
  const confidenceScores = (reportData.confidenceScores || {}) as Record<string, number>;
  const canApprove =
    user?.role === "lead_analyst" || user?.role === "firm_admin" || user?.role === "compliance_officer";
  const canFinalize = user?.role === "lead_analyst" || user?.role === "firm_admin";
  const isEditable = report.status === "draft";
  const versions = versionsQuery.data || [];
  const annotations = annotationsQuery.data || [];

  const openAnnotation = (sectionKey: string) => {
    setAnnotatingSection(sectionKey);
    const sectionContent =
      typeof reportData[sectionKey] === "string"
        ? reportData[sectionKey]
        : JSON.stringify(reportData[sectionKey] || "", null, 2);
    setOverrideContent(sectionContent);
    setJustification("");
    setAnnotationDialog(true);
  };

  const submitAnnotation = () => {
    const originalContent =
      typeof reportData[annotatingSection] === "string"
        ? reportData[annotatingSection]
        : JSON.stringify(reportData[annotatingSection] || "");
    annotationMutation.mutate({
      section: annotatingSection,
      originalContent,
      overrideContent,
      justification,
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/reports")}
          data-testid="button-back-reports"
        >
          <ArrowLeft className="mr-1" />
          Back
        </Button>
      </div>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-report-title">
            {caseQuery.data?.name
              ? `Report: ${caseQuery.data.name}`
              : `Report #${report.id}`}
          </h1>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            <Badge
              variant={statusBadgeVariant(report.status)}
              data-testid="badge-report-status"
            >
              {report.status === "finalized"
                ? "Finalized"
                : report.status === "approved"
                ? "Approved"
                : "Draft"}
            </Badge>
            <span className="text-sm text-muted-foreground" data-testid="text-report-version">
              Version {report.version}
            </span>
            {report.createdAt && (
              <span className="text-sm text-muted-foreground">
                Created {new Date(report.createdAt).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportPDF}
            data-testid="button-export-pdf"
          >
            <Download className="mr-1" />
            Export PDF
          </Button>
          {canApprove && report.status === "draft" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => approveMutation.mutate()}
              disabled={approveMutation.isPending}
              data-testid="button-approve-report"
            >
              <CheckCircle className="mr-1" />
              {approveMutation.isPending ? "Approving..." : "Approve"}
            </Button>
          )}
          {canFinalize && report.status === "approved" && (
            <Button
              size="sm"
              onClick={() => finalizeMutation.mutate()}
              disabled={finalizeMutation.isPending}
              data-testid="button-finalize-report"
            >
              <Lock className="mr-1" />
              {finalizeMutation.isPending ? "Finalizing..." : "Finalize"}
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="content">
        <TabsList>
          <TabsTrigger value="content" data-testid="tab-content">Content</TabsTrigger>
          <TabsTrigger value="versions" data-testid="tab-versions">
            <History className="mr-1 h-4 w-4" />
            Versions ({versions.length})
          </TabsTrigger>
          <TabsTrigger value="annotations" data-testid="tab-annotations">
            <PenLine className="mr-1 h-4 w-4" />
            Annotations ({annotations.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="content" className="space-y-4 mt-4">
          {REPORT_SECTIONS.map(({ key, label }) => {
            const content = reportData[key];
            const confidence = confidenceScores[key];
            const sectionAnnotations = annotations.filter((a) => a.section === key);
            const displayContent =
              sectionAnnotations.length > 0
                ? sectionAnnotations[sectionAnnotations.length - 1].overrideContent
                : typeof content === "string"
                ? content
                : content
                ? JSON.stringify(content, null, 2)
                : null;

            return (
              <Card key={key} data-testid={`card-section-${key}`}>
                <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 pb-3">
                  <div className="space-y-1">
                    <CardTitle className="text-base">{label}</CardTitle>
                    {confidence !== undefined && (
                      <ConfidenceIndicator score={confidence} />
                    )}
                    {sectionAnnotations.length > 0 && (
                      <div className="flex items-center gap-1">
                        <Shield className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          Analyst override applied
                        </span>
                      </div>
                    )}
                  </div>
                  {isEditable && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openAnnotation(key)}
                      data-testid={`button-annotate-${key}`}
                    >
                      <PenLine className="mr-1" />
                      Annotate
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {displayContent ? (
                    <div className="whitespace-pre-wrap text-sm leading-relaxed" data-testid={`text-section-content-${key}`}>
                      {displayContent}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">
                      No content generated for this section yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="versions" className="mt-4">
          {versions.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <History className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground" data-testid="text-no-versions">
                  No version history available
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {versions
                .sort((a, b) => b.versionNumber - a.versionNumber)
                .slice(0, 5)
                .map((version) => (
                  <Card key={version.id} data-testid={`card-version-${version.id}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <CardTitle className="text-sm">
                          Version {version.versionNumber}
                        </CardTitle>
                        <span className="text-xs text-muted-foreground">
                          {version.createdAt
                            ? new Date(version.createdAt).toLocaleString()
                            : "—"}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-sm text-muted-foreground">
                        {version.content &&
                        typeof version.content === "object" &&
                        Object.keys(version.content).length > 0 ? (
                          <div className="space-y-2">
                            {REPORT_SECTIONS.map(({ key, label }) => {
                              const val = (version.content as Record<string, any>)[key];
                              if (!val) return null;
                              const text = typeof val === "string" ? val : JSON.stringify(val);
                              const preview = text.length > 120 ? text.substring(0, 120) + "..." : text;
                              return (
                                <div key={key}>
                                  <span className="font-medium text-foreground">{label}: </span>
                                  <span>{preview}</span>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="italic">No diff data available</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="annotations" className="mt-4">
          {annotations.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <PenLine className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground" data-testid="text-no-annotations">
                  No annotations yet
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {annotations.map((annotation) => {
                const sectionLabel =
                  REPORT_SECTIONS.find((s) => s.key === annotation.section)?.label ||
                  annotation.section;
                return (
                  <Card key={annotation.id} data-testid={`card-annotation-${annotation.id}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <CardTitle className="text-sm">{sectionLabel}</CardTitle>
                        <span className="text-xs text-muted-foreground">
                          {annotation.createdAt
                            ? new Date(annotation.createdAt).toLocaleString()
                            : "—"}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Original
                        </p>
                        <p className="text-sm bg-muted rounded-md p-2">
                          {annotation.originalContent.length > 200
                            ? annotation.originalContent.substring(0, 200) + "..."
                            : annotation.originalContent}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Override
                        </p>
                        <p className="text-sm bg-muted rounded-md p-2">
                          {annotation.overrideContent.length > 200
                            ? annotation.overrideContent.substring(0, 200) + "..."
                            : annotation.overrideContent}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Justification
                        </p>
                        <p className="text-sm italic">{annotation.justification}</p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={annotationDialog} onOpenChange={setAnnotationDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Annotate Section</DialogTitle>
            <DialogDescription>
              Override the AI-generated content for{" "}
              {REPORT_SECTIONS.find((s) => s.key === annotatingSection)?.label ||
                annotatingSection}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Override Content</label>
              <Textarea
                value={overrideContent}
                onChange={(e) => setOverrideContent(e.target.value)}
                className="min-h-[120px]"
                data-testid="textarea-override-content"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Justification</label>
              <Textarea
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Explain why you are overriding the AI-generated content..."
                data-testid="textarea-justification"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAnnotationDialog(false)}
              data-testid="button-cancel-annotation"
            >
              Cancel
            </Button>
            <Button
              onClick={submitAnnotation}
              disabled={!overrideContent || !justification || annotationMutation.isPending}
              data-testid="button-save-annotation"
            >
              {annotationMutation.isPending ? "Saving..." : "Save Annotation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
