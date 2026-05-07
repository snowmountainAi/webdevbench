import { useState, useCallback, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type {
  Case,
  Document as DocType,
  EntityExtraction,
  Contradiction,
  RiskScore,
  Report,
  Simulation,
} from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  Upload,
  FileText,
  Trash2,
  Zap,
  AlertTriangle,
  Shield,
  BarChart3,
  FileCheck,
  Clock,
  CheckCircle2,
  Circle,
  Loader2,
  ChevronRight,
  Activity,
  TrendingUp,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Area,
  AreaChart,
} from "recharts";

function getPriorityVariant(priority: string) {
  switch (priority) {
    case "critical": return "destructive";
    case "high": return "default";
    case "standard": return "secondary";
    case "low": return "outline";
    default: return "secondary";
  }
}

function getStatusColor(status: string) {
  switch (status) {
    case "open": return "bg-blue-500/10 text-blue-700 dark:text-blue-400";
    case "in_progress": return "bg-amber-500/10 text-amber-700 dark:text-amber-400";
    case "review": return "bg-purple-500/10 text-purple-700 dark:text-purple-400";
    case "closed": return "bg-green-500/10 text-green-700 dark:text-green-400";
    default: return "";
  }
}

function formatStatus(status: string) {
  return status.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function getDeadlineInfo(deadline: string | Date | null) {
  if (!deadline) return { text: "No deadline", urgent: false };
  const d = new Date(deadline);
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  const formatted = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  if (days < 0) return { text: `Overdue by ${Math.abs(days)} days`, urgent: true };
  if (days === 0) return { text: "Due today", urgent: true };
  if (days <= 3) return { text: `${days} days remaining`, urgent: true };
  if (days <= 7) return { text: `${days} days remaining`, urgent: false };
  return { text: `Due ${formatted}`, urgent: false };
}

function getRiskLevel(score: number) {
  if (score >= 8) return { label: "HIGH", color: "text-red-600 dark:text-red-400" };
  if (score >= 5) return { label: "MEDIUM", color: "text-amber-600 dark:text-amber-400" };
  return { label: "LOW", color: "text-green-600 dark:text-green-400" };
}

function RiskScoreCard({ label, score }: { label: string; score: number }) {
  const risk = getRiskLevel(score);
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground mb-1">{label}</p>
        <div className="flex items-end gap-2">
          <span className={`text-2xl font-bold ${risk.color}`} data-testid={`text-risk-${label.toLowerCase().replace(/\s/g, "-")}`}>
            {score.toFixed(1)}
          </span>
          <span className="text-xs text-muted-foreground mb-1">/10</span>
        </div>
        <Progress value={score * 10} className="mt-2 h-1.5" />
      </CardContent>
    </Card>
  );
}

interface PipelineStageProps {
  number: number;
  title: string;
  completed: boolean;
  active: boolean;
}

function PipelineStage({ number, title, completed, active }: PipelineStageProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center justify-center">
        {completed ? (
          <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" />
        ) : active ? (
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
        ) : (
          <Circle className="w-5 h-5 text-muted-foreground" />
        )}
      </div>
      <div>
        <p className={`text-sm font-medium ${completed ? "text-green-700 dark:text-green-400" : active ? "" : "text-muted-foreground"}`}>
          Stage {number}: {title}
        </p>
      </div>
    </div>
  );
}

export default function CaseDetailPage() {
  const [, params] = useRoute("/cases/:id");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [activeTab, setActiveTab] = useState("documents");

  const caseId = params?.id ? parseInt(params.id) : 0;

  const caseQuery = useQuery<Case>({
    queryKey: ["/api/cases", caseId],
    enabled: caseId > 0,
  });

  const docsQuery = useQuery<DocType[]>({
    queryKey: ["/api/cases", caseId, "documents"],
    enabled: caseId > 0,
  });

  const extractionsQuery = useQuery<EntityExtraction[]>({
    queryKey: ["/api/cases", caseId, "extractions"],
    enabled: caseId > 0,
  });

  const contradictionsQuery = useQuery<Contradiction[]>({
    queryKey: ["/api/cases", caseId, "contradictions"],
    enabled: caseId > 0,
  });

  const riskScoresQuery = useQuery<RiskScore[]>({
    queryKey: ["/api/cases", caseId, "risk-scores"],
    enabled: caseId > 0,
  });

  const reportsQuery = useQuery<Report[]>({
    queryKey: ["/api/cases", caseId, "reports"],
    enabled: caseId > 0,
  });

  const uploadMutation = useMutation({
    mutationFn: async (files: FileList) => {
      const formData = new FormData();
      Array.from(files).forEach((file) => formData.append("files", file));
      const res = await fetch(`/api/cases/${caseId}/documents`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Upload failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId, "documents"] });
      toast({ title: "Documents uploaded", description: "Files have been uploaded successfully." });
    },
    onError: (error: Error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: async (docId: number) => {
      await apiRequest("DELETE", `/api/documents/${docId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId, "documents"] });
      toast({ title: "Document deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    },
  });

  const extractMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/cases/${caseId}/extract`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId, "extractions"] });
      toast({ title: "Entity extraction complete", description: "Entities have been extracted from documents." });
    },
    onError: (error: Error) => {
      toast({ title: "Extraction failed", description: error.message, variant: "destructive" });
    },
  });

  const contradictionMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/cases/${caseId}/contradictions`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId, "contradictions"] });
      toast({ title: "Contradiction detection complete" });
    },
    onError: (error: Error) => {
      toast({ title: "Detection failed", description: error.message, variant: "destructive" });
    },
  });

  const riskScoreMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/cases/${caseId}/risk-score`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId, "risk-scores"] });
      toast({ title: "Risk scoring complete" });
    },
    onError: (error: Error) => {
      toast({ title: "Scoring failed", description: error.message, variant: "destructive" });
    },
  });

  const reportMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/cases/${caseId}/report`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId, "reports"] });
      toast({ title: "Report generated" });
    },
    onError: (error: Error) => {
      toast({ title: "Report generation failed", description: error.message, variant: "destructive" });
    },
  });

  const simulationsQuery = useQuery<Simulation[]>({
    queryKey: ["/api/cases", caseId, "simulations"],
    enabled: caseId > 0,
  });

  const monteCarloMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/cases/${caseId}/simulate/monte-carlo`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId, "simulations"] });
      toast({ title: "Monte Carlo simulation complete" });
    },
    onError: (error: Error) => {
      toast({ title: "Simulation failed", description: error.message, variant: "destructive" });
    },
  });

  const temporalMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/cases/${caseId}/simulate/temporal`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId, "simulations"] });
      toast({ title: "Temporal trajectory simulation complete" });
    },
    onError: (error: Error) => {
      toast({ title: "Simulation failed", description: error.message, variant: "destructive" });
    },
  });

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files.length > 0) {
        uploadMutation.mutate(e.dataTransfer.files);
      }
    },
    [uploadMutation]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        uploadMutation.mutate(e.target.files);
        e.target.value = "";
      }
    },
    [uploadMutation]
  );

  const caseData = caseQuery.data;
  const documents = docsQuery.data || [];
  const extractions = extractionsQuery.data || [];
  const contradictions = contradictionsQuery.data || [];
  const riskScores = riskScoresQuery.data || [];
  const reports = reportsQuery.data || [];
  const latestRisk = riskScores.length > 0 ? riskScores[0] : null;
  const hasHighRisk = latestRisk && (
    latestRisk.financialRisk >= 8 ||
    latestRisk.regulatoryRisk >= 8 ||
    latestRisk.reputationRisk >= 8 ||
    latestRisk.operationalRisk >= 8 ||
    latestRisk.compositeScore >= 8
  );

  const simulations = simulationsQuery.data || [];
  const monteCarloSims = simulations.filter((s) => s.type === "monte_carlo");
  const temporalSims = simulations.filter((s) => s.type === "temporal");

  const hasDocuments = documents.length > 0;
  const hasExtractions = extractions.length > 0;
  const hasContradictions = contradictions.length > 0;
  const hasRiskScores = riskScores.length > 0;
  const hasReports = reports.length > 0;

  const isAnalyst = user?.role === "lead_analyst" || user?.role === "junior_analyst" || user?.role === "firm_admin";
  const isLead = user?.role === "lead_analyst" || user?.role === "firm_admin";
  const canUpload = user?.role !== "viewer";

  if (caseQuery.isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (caseQuery.isError || !caseData) {
    return (
      <div className="p-6">
        <Button variant="ghost" onClick={() => navigate("/cases")} data-testid="button-back">
          <ArrowLeft />
          Back to Cases
        </Button>
        <div className="text-center py-12" data-testid="text-case-not-found">
          <p className="text-muted-foreground">Case not found or you don't have access.</p>
        </div>
      </div>
    );
  }

  const deadlineInfo = getDeadlineInfo(caseData.deadline);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Button variant="ghost" size="sm" onClick={() => navigate("/cases")} className="mb-2" data-testid="button-back">
            <ArrowLeft />
            Back to Cases
          </Button>
          <h1 className="text-2xl font-semibold" data-testid="text-case-name">
            {caseData.name}
          </h1>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            <Badge variant={getPriorityVariant(caseData.priority)} className="no-default-active-elevate" data-testid="badge-case-priority">
              {caseData.priority.charAt(0).toUpperCase() + caseData.priority.slice(1)}
            </Badge>
            <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${getStatusColor(caseData.status)}`} data-testid="text-case-status">
              {formatStatus(caseData.status)}
            </span>
            <span className="text-sm text-muted-foreground flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span className={deadlineInfo.urgent ? "text-red-600 dark:text-red-400 font-medium" : ""} data-testid="text-deadline">
                {deadlineInfo.text}
              </span>
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-2" data-testid="text-target-entity">
            Target: {caseData.targetEntity} ({caseData.entityType}) &middot; {caseData.investigationType}
          </p>
        </div>
      </div>

      {hasHighRisk && (
        <Card className="border-red-500/50 bg-red-500/5">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
            <div>
              <p className="font-semibold text-red-700 dark:text-red-400" data-testid="text-high-risk-banner">
                HIGH RISK DETECTED
              </p>
              <p className="text-sm text-red-600/80 dark:text-red-400/80">
                One or more risk dimensions scored 8 or above. Immediate review recommended.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">AI Analysis Pipeline</CardTitle>
          <CardDescription>Progress through the four-stage analysis workflow</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-3">
              <PipelineStage
                number={1}
                title="Entity Extraction"
                completed={hasExtractions}
                active={extractMutation.isPending}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={!hasDocuments || extractMutation.isPending || !isAnalyst}
                onClick={() => extractMutation.mutate()}
                data-testid="button-extract"
              >
                {extractMutation.isPending ? <Loader2 className="animate-spin" /> : <Zap />}
                Extract (3 cr/doc)
              </Button>
            </div>
            <div className="space-y-3">
              <PipelineStage
                number={2}
                title="Contradictions"
                completed={hasContradictions}
                active={contradictionMutation.isPending}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={!hasExtractions || contradictionMutation.isPending || !isAnalyst}
                onClick={() => contradictionMutation.mutate()}
                data-testid="button-contradictions"
              >
                {contradictionMutation.isPending ? <Loader2 className="animate-spin" /> : <AlertTriangle />}
                Detect (5 cr)
              </Button>
            </div>
            <div className="space-y-3">
              <PipelineStage
                number={3}
                title="Risk Scoring"
                completed={hasRiskScores}
                active={riskScoreMutation.isPending}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={!hasExtractions || riskScoreMutation.isPending || !isAnalyst}
                onClick={() => riskScoreMutation.mutate()}
                data-testid="button-risk-score"
              >
                {riskScoreMutation.isPending ? <Loader2 className="animate-spin" /> : <Shield />}
                Score (8 cr)
              </Button>
            </div>
            <div className="space-y-3">
              <PipelineStage
                number={4}
                title="Report Generation"
                completed={hasReports}
                active={reportMutation.isPending}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={!hasRiskScores || reportMutation.isPending || !isLead}
                onClick={() => reportMutation.mutate()}
                data-testid="button-generate-report"
              >
                {reportMutation.isPending ? <Loader2 className="animate-spin" /> : <FileCheck />}
                Generate (20 cr)
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {latestRisk && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Risk Assessment</h2>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <RiskScoreCard label="Financial Risk" score={latestRisk.financialRisk} />
            <RiskScoreCard label="Regulatory Risk" score={latestRisk.regulatoryRisk} />
            <RiskScoreCard label="Reputation Risk" score={latestRisk.reputationRisk} />
            <RiskScoreCard label="Operational Risk" score={latestRisk.operationalRisk} />
            <RiskScoreCard label="Composite Score" score={latestRisk.compositeScore} />
          </div>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="documents" data-testid="tab-documents">
            Documents ({documents.length})
          </TabsTrigger>
          <TabsTrigger value="extractions" data-testid="tab-extractions">
            Extractions ({extractions.length})
          </TabsTrigger>
          <TabsTrigger value="contradictions" data-testid="tab-contradictions">
            Contradictions ({contradictions.length})
          </TabsTrigger>
          <TabsTrigger value="reports" data-testid="tab-reports">
            Reports ({reports.length})
          </TabsTrigger>
          <TabsTrigger value="simulations" data-testid="tab-simulations">
            Simulations ({simulations.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="documents" className="space-y-4">
          {canUpload && (
            <div
              className={`border-2 border-dashed rounded-md p-8 text-center transition-colors ${
                isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25"
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              data-testid="dropzone-documents"
            >
              <Upload className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground mb-2">
                Drag and drop files here, or click to browse
              </p>
              <p className="text-xs text-muted-foreground mb-3">
                Supports PDF, DOCX, TXT, CSV, XLS, XLSX
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadMutation.isPending}
                data-testid="button-browse-files"
              >
                {uploadMutation.isPending ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Uploading...
                  </>
                ) : (
                  "Browse Files"
                )}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.txt,.csv,.xls,.xlsx"
                className="hidden"
                onChange={handleFileSelect}
                data-testid="input-file-upload"
              />
            </div>
          )}

          {docsQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : documents.length === 0 ? (
            <div className="text-center py-8" data-testid="text-no-documents">
              <FileText className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                No documents uploaded yet. Upload files to begin analysis.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Filename</TableHead>
                  <TableHead>OCR Status</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((doc) => (
                  <TableRow key={doc.id} data-testid={`row-document-${doc.id}`}>
                    <TableCell className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                      <span className="font-medium" data-testid={`text-doc-name-${doc.id}`}>
                        {doc.filename}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          doc.ocrStatus === "completed"
                            ? "secondary"
                            : doc.ocrStatus === "failed"
                            ? "destructive"
                            : "outline"
                        }
                        className="no-default-active-elevate"
                        data-testid={`badge-ocr-${doc.id}`}
                      >
                        {doc.ocrStatus === "processing" && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                        {doc.ocrStatus.charAt(0).toUpperCase() + doc.ocrStatus.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(doc.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </TableCell>
                    <TableCell>
                      {canUpload && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteDocMutation.mutate(doc.id)}
                          disabled={deleteDocMutation.isPending}
                          data-testid={`button-delete-doc-${doc.id}`}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="extractions" className="space-y-4">
          {extractionsQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : extractions.length === 0 ? (
            <div className="text-center py-8" data-testid="text-no-extractions">
              <Zap className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                No entity extractions yet. Upload documents and run extraction.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {extractions.map((ext) => (
                <Card key={ext.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-sm font-medium" data-testid={`text-extraction-${ext.id}`}>
                        Document #{ext.documentId}
                      </p>
                      <Badge variant="outline" className="no-default-active-elevate">
                        Confidence: {((ext.confidenceScores as Record<string, number>)?.overall ?? 0).toFixed(0)}%
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Entities</p>
                        <p className="text-sm font-medium">{(ext.entities as unknown[])?.length || 0} found</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Financial Figures</p>
                        <p className="text-sm font-medium">{(ext.financialFigures as unknown[])?.length || 0} found</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Regulatory Refs</p>
                        <p className="text-sm font-medium">{(ext.regulatoryRefs as unknown[])?.length || 0} found</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="contradictions" className="space-y-4">
          {contradictionsQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : contradictions.length === 0 ? (
            <div className="text-center py-8" data-testid="text-no-contradictions">
              <AlertTriangle className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                No contradictions detected yet. Run entity extraction first, then detect contradictions.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {contradictions.map((c) => (
                <Card key={c.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant={c.severity === "critical" || c.severity === "high" ? "destructive" : "secondary"}
                          className="no-default-active-elevate"
                          data-testid={`badge-severity-${c.id}`}
                        >
                          {c.severity.charAt(0).toUpperCase() + c.severity.slice(1)}
                        </Badge>
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                            c.status === "resolved"
                              ? "bg-green-500/10 text-green-700 dark:text-green-400"
                              : c.status === "dismissed"
                              ? "bg-muted text-muted-foreground"
                              : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                          }`}
                          data-testid={`text-contradiction-status-${c.id}`}
                        >
                          {formatStatus(c.status)}
                        </span>
                      </div>
                    </div>
                    {Array.isArray(c.contradictionData) && (c.contradictionData as Record<string, unknown>[]).map((item, idx) => (
                      <div key={idx} className="text-sm text-muted-foreground mt-1">
                        {(item as Record<string, unknown>).description
                          ? String((item as Record<string, unknown>).description)
                          : JSON.stringify(item)}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="reports" className="space-y-4">
          {reportsQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : reports.length === 0 ? (
            <div className="text-center py-8" data-testid="text-no-reports">
              <FileCheck className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                No reports generated yet. Complete the analysis pipeline to generate a report.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((report) => (
                <Card key={report.id} className="hover-elevate cursor-pointer" onClick={() => navigate(`/reports/${report.id}`)}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-3 flex-wrap">
                        <BarChart3 className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium" data-testid={`text-report-${report.id}`}>
                            Report v{report.version}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(report.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            report.status === "finalized"
                              ? "default"
                              : report.status === "approved"
                              ? "secondary"
                              : "outline"
                          }
                          className="no-default-active-elevate"
                          data-testid={`badge-report-status-${report.id}`}
                        >
                          {report.status.charAt(0).toUpperCase() + report.status.slice(1)}
                        </Badge>
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="simulations" className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            {isLead && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => monteCarloMutation.mutate()}
                disabled={monteCarloMutation.isPending}
                data-testid="button-run-monte-carlo"
              >
                <Activity className="mr-1" />
                {monteCarloMutation.isPending ? "Running..." : "Monte Carlo Simulation"}
              </Button>
            )}
            {isAnalyst && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => temporalMutation.mutate()}
                disabled={temporalMutation.isPending}
                data-testid="button-run-temporal"
              >
                <TrendingUp className="mr-1" />
                {temporalMutation.isPending ? "Running..." : "Temporal Trajectory"}
              </Button>
            )}
          </div>

          {simulationsQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-48 w-full" />
              ))}
            </div>
          ) : simulations.length === 0 ? (
            <div className="text-center py-8" data-testid="text-no-simulations">
              <Activity className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                No simulations run yet. Use the buttons above to run Monte Carlo or Temporal simulations.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {monteCarloSims.map((sim) => {
                const results = (sim.results || {}) as Record<string, any>;
                const histogram = (results.histogram || []) as { bin: string; frequency: number }[];
                const mean = results.mean as number | undefined;
                const stdDev = results.stdDev as number | undefined;
                const p5 = results.percentile5 as number | undefined;
                const p95 = results.percentile95 as number | undefined;
                const sensitivity = (results.sensitivity || []) as { factor: string; impact: number }[];

                return (
                  <Card key={sim.id} data-testid={`card-simulation-mc-${sim.id}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <CardTitle className="text-base">Monte Carlo Simulation</CardTitle>
                        <span className="text-xs text-muted-foreground">
                          {sim.createdAt
                            ? new Date(sim.createdAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            : ""}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {(mean !== undefined || p5 !== undefined) && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {mean !== undefined && (
                            <div>
                              <p className="text-xs text-muted-foreground">Mean</p>
                              <p className="text-lg font-semibold" data-testid={`text-mc-mean-${sim.id}`}>
                                {mean.toFixed(2)}
                              </p>
                            </div>
                          )}
                          {stdDev !== undefined && (
                            <div>
                              <p className="text-xs text-muted-foreground">Std Dev</p>
                              <p className="text-lg font-semibold">{stdDev.toFixed(2)}</p>
                            </div>
                          )}
                          {p5 !== undefined && (
                            <div>
                              <p className="text-xs text-muted-foreground">5th Percentile</p>
                              <p className="text-lg font-semibold">{p5.toFixed(2)}</p>
                            </div>
                          )}
                          {p95 !== undefined && (
                            <div>
                              <p className="text-xs text-muted-foreground">95th Percentile</p>
                              <p className="text-lg font-semibold">{p95.toFixed(2)}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {histogram.length > 0 && (
                        <div>
                          <p className="text-sm font-medium mb-2">Distribution</p>
                          <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={histogram}>
                                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                                <XAxis dataKey="bin" tick={{ fontSize: 11 }} className="text-muted-foreground" />
                                <YAxis tick={{ fontSize: 11 }} className="text-muted-foreground" />
                                <RechartsTooltip
                                  contentStyle={{ borderRadius: "6px", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                                />
                                <Bar dataKey="frequency" fill="hsl(var(--chart-1))" radius={[2, 2, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}

                      {sensitivity.length > 0 && (
                        <div>
                          <p className="text-sm font-medium mb-2">Sensitivity Analysis</p>
                          <div className="h-40">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={sensitivity} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                                <XAxis type="number" tick={{ fontSize: 11 }} />
                                <YAxis dataKey="factor" type="category" tick={{ fontSize: 11 }} width={100} />
                                <RechartsTooltip
                                  contentStyle={{ borderRadius: "6px", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                                />
                                <Bar dataKey="impact" fill="hsl(var(--chart-4))" radius={[0, 2, 2, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}

              {temporalSims.map((sim) => {
                const results = (sim.results || {}) as Record<string, any>;
                const trajectory = (results.trajectory || []) as {
                  period: string;
                  value: number;
                  upper: number;
                  lower: number;
                }[];

                return (
                  <Card key={sim.id} data-testid={`card-simulation-temporal-${sim.id}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <CardTitle className="text-base">Temporal Trajectory</CardTitle>
                        <span className="text-xs text-muted-foreground">
                          {sim.createdAt
                            ? new Date(sim.createdAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            : ""}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {trajectory.length > 0 ? (
                        <div className="h-56">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={trajectory}>
                              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                              <XAxis dataKey="period" tick={{ fontSize: 11 }} className="text-muted-foreground" />
                              <YAxis tick={{ fontSize: 11 }} className="text-muted-foreground" />
                              <RechartsTooltip
                                contentStyle={{ borderRadius: "6px", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                              />
                              <Area
                                type="monotone"
                                dataKey="upper"
                                stroke="none"
                                fill="hsl(var(--chart-2))"
                                fillOpacity={0.15}
                              />
                              <Area
                                type="monotone"
                                dataKey="lower"
                                stroke="none"
                                fill="hsl(var(--background))"
                                fillOpacity={1}
                              />
                              <Line
                                type="monotone"
                                dataKey="value"
                                stroke="hsl(var(--chart-1))"
                                strokeWidth={2}
                                dot={false}
                              />
                              <Line
                                type="monotone"
                                dataKey="upper"
                                stroke="hsl(var(--chart-2))"
                                strokeWidth={1}
                                strokeDasharray="4 4"
                                dot={false}
                              />
                              <Line
                                type="monotone"
                                dataKey="lower"
                                stroke="hsl(var(--chart-2))"
                                strokeWidth={1}
                                strokeDasharray="4 4"
                                dot={false}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground italic">
                          No trajectory data available.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {caseData.notes && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap" data-testid="text-case-notes">
              {caseData.notes}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
