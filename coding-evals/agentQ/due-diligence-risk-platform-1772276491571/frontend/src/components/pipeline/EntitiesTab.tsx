import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Users as UsersIcon,
  Building2,
  Calendar,
  MapPin,
  Scale,
  Check,
  X,
  Pencil,
  AlertTriangle,
  Loader2,
  FileText,
  Eye,
  ArrowUpDown,
  IndianRupee,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api } from "@/api";
import { formatINR, getConfidenceColor, getConfidenceBgColor } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Case, Document as DocType } from "@/lib/cases-api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Entity {
  id: string;
  documentId: string;
  caseId: string;
  entityType: string;
  entityValue: string;
  confidenceScore: number | null;
  analystReviewStatus: string | null;
  originalValue: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  sourcePageNumber: number | null;
  sourceSection: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  workspaceId: string;
}

interface Financial {
  id: string;
  documentId: string;
  caseId: string;
  metricName: string;
  metricValue: number | null;
  currency: string | null;
  period: string | null;
  confidenceScore: number | null;
  sourceSection: string | null;
  createdAt: string;
}

interface Relationship {
  id: string;
  caseId: string;
  sourceEntityId: string | null;
  targetEntityId: string | null;
  relationshipType: string;
  confidenceScore: number | null;
  sourceEntity: { id: string; entityType: string; entityValue: string } | null;
  targetEntity: { id: string; entityType: string; entityValue: string } | null;
  createdAt: string;
}

interface EntitiesTabProps {
  caseData: Case;
  onRefresh: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ENTITY ICON MAP
// ═══════════════════════════════════════════════════════════════════════════════

const ENTITY_TYPE_CONFIG: Record<string, { icon: React.ElementType; label: string; color: string }> = {
  person: { icon: UsersIcon, label: "People", color: "text-blue-400" },
  people: { icon: UsersIcon, label: "People", color: "text-blue-400" },
  company: { icon: Building2, label: "Companies", color: "text-purple-400" },
  organization: { icon: Building2, label: "Organizations", color: "text-purple-400" },
  amount: { icon: IndianRupee, label: "Amounts", color: "text-emerald-400" },
  financial: { icon: IndianRupee, label: "Financial", color: "text-emerald-400" },
  date: { icon: Calendar, label: "Dates", color: "text-amber-400" },
  location: { icon: MapPin, label: "Locations", color: "text-red-400" },
  regulatory: { icon: Scale, label: "Regulatory", color: "text-cyan-400" },
};

function getEntityConfig(type: string) {
  return ENTITY_TYPE_CONFIG[type?.toLowerCase()] ?? {
    icon: FileText,
    label: type ?? "Unknown",
    color: "text-slate-400",
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXTRACTION CTA
// ═══════════════════════════════════════════════════════════════════════════════

function ExtractionCTA({
  caseData,
  onExtracted,
}: {
  caseData: Case;
  onExtracted: () => void;
}) {
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const docs = caseData.documents ?? [];

  const handleRun = () => {
    setIsRunning(true);
    setProgress(0);

    const runExtraction = async () => {
      let successCount = 0;
      for (let i = 0; i < docs.length; i++) {
        const doc = docs[i];
        try {
          await api(`/data/analysis/documents/${doc.id}/extract-entities`, undefined, {
            method: "POST",
          });
          successCount++;
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "Failed";
          toast.error(`${doc.fileName}: ${msg}`);
        }
        setProgress(Math.round(((i + 1) / docs.length) * 100));
      }
      if (successCount > 0) {
        toast.success(`Extracted entities from ${successCount} document(s)`);
      }
      setIsRunning(false);
      onExtracted();
    };

    void runExtraction();
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-slate-900/80 to-slate-800/40 backdrop-blur-xl p-8 text-center">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-blue-500/[0.04] via-transparent to-purple-500/[0.04]" />
      <div className="pointer-events-none absolute -top-20 -right-20 h-40 w-40 rounded-full bg-blue-500/10 blur-3xl" />

      <div className="relative">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/15 border border-blue-500/20">
          <Search className="h-8 w-8 text-blue-400" />
        </div>
        <h3 className="text-lg font-bold text-slate-100 mb-2">AI Entity Extraction</h3>
        <p className="text-sm text-slate-400 max-w-md mx-auto mb-4">
          Extract entities, financials, and relationships from all case documents using advanced NLP.
        </p>
        <Badge variant="outline" className="border-amber-500/30 text-amber-400 mb-6">
          3 credits per document • {docs.length} document(s) = {docs.length * 3} credits
        </Badge>

        {isRunning ? (
          <div className="max-w-xs mx-auto space-y-3">
            <Progress value={progress} className="h-2" />
            <div className="flex items-center justify-center gap-2 text-sm text-blue-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Processing documents... {progress}%
            </div>
          </div>
        ) : (
          <Button
            onClick={handleRun}
            disabled={docs.length === 0}
            className="bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:-translate-y-0.5 transition-all"
          >
            <Search className="h-4 w-4 mr-2" />
            Run Extraction
          </Button>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ENTITY ROW
// ═══════════════════════════════════════════════════════════════════════════════

function EntityRow({
  entity,
  docs,
  onReview,
}: {
  entity: Entity;
  docs: DocType[];
  onReview: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(entity.entityValue ?? "");
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const config = getEntityConfig(entity.entityType);
  const EntityIcon = config.icon;
  const confidence = Number(entity.confidenceScore ?? 0);
  const isLowConfidence = confidence < 60;
  const isRejected = entity.analystReviewStatus === "rejected";
  const docName = docs.find(d => d.id === entity.documentId)?.fileName ?? "Unknown";

  const handleAction = async (action: "accept" | "edit" | "reject", newValue?: string) => {
    setIsSaving(true);
    try {
      const body: Record<string, string> = { action };
      if (newValue) body.new_value = newValue;

      await api(`/data/analysis/entities/${entity.id}/review`, undefined, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      toast.success(`Entity ${action === "accept" ? "accepted" : action === "edit" ? "updated" : "rejected"}`);
      setIsEditing(false);
      setShowRejectDialog(false);
      onReview();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <div
        className={cn(
          "group flex items-center gap-3 rounded-lg border p-3 transition-all duration-200 hover:shadow-md",
          isLowConfidence && !isRejected
            ? "bg-amber-500/[0.05] border-amber-500/20"
            : isRejected
              ? "bg-slate-800/30 border-slate-700/30 opacity-60"
              : "bg-slate-800/20 border-white/[0.04] hover:border-white/[0.08]"
        )}
      >
        {/* Icon */}
        <div className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
          isRejected ? "bg-slate-800" : "bg-slate-800/60"
        )}>
          <EntityIcon className={cn("h-4 w-4", isRejected ? "text-slate-600" : config.color)} />
        </div>

        {/* Value */}
        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div className="flex items-center gap-2">
              <Input
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="h-7 text-sm bg-slate-800 border-slate-600"
                autoFocus
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void handleAction("edit", editValue)}
                disabled={isSaving || !editValue.trim()}
                className="h-7 px-2 text-emerald-400 hover:text-emerald-300"
              >
                {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => { setIsEditing(false); setEditValue(entity.entityValue ?? ""); }}
                className="h-7 px-2 text-slate-400"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ) : (
            <p className={cn(
              "text-sm font-medium truncate",
              isRejected ? "text-slate-500 line-through" : "text-slate-200"
            )}>
              {entity.entityValue}
            </p>
          )}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[10px] text-slate-500 truncate">{docName}</span>
            {entity.sourcePageNumber && (
              <span className="text-[10px] text-slate-600">p.{entity.sourcePageNumber}</span>
            )}
          </div>
        </div>

        {/* Confidence bar */}
        <div className="flex items-center gap-2 shrink-0 w-24">
          <div className="flex-1 h-1.5 rounded-full bg-slate-700 overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all", getConfidenceBgColor(confidence))}
              style={{ width: `${Math.min(100, confidence)}%` }}
            />
          </div>
          <span className={cn("text-[10px] font-semibold tabular-nums w-8 text-right", getConfidenceColor(confidence))}>
            {confidence}%
          </span>
        </div>

        {/* Low confidence warning */}
        {isLowConfidence && !isRejected && (
          <Badge variant="outline" className="border-amber-500/30 text-amber-400 text-[9px] px-1.5 shrink-0">
            <AlertTriangle className="h-2.5 w-2.5 mr-1" />
            Review
          </Badge>
        )}

        {/* Review status */}
        {entity.analystReviewStatus && entity.analystReviewStatus !== "pending" && (
          <Badge
            variant="outline"
            className={cn(
              "text-[9px] px-1.5 shrink-0",
              entity.analystReviewStatus === "accepted" || entity.analystReviewStatus === "edited"
                ? "border-emerald-500/30 text-emerald-400"
                : "border-red-500/30 text-red-400"
            )}
          >
            {entity.analystReviewStatus}
          </Badge>
        )}

        {/* Action buttons */}
        {!isRejected && !isEditing && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleAction("accept")}
              disabled={isSaving}
              className="h-7 w-7 p-0 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
            >
              <Check className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => { setIsEditing(true); setEditValue(entity.entityValue ?? ""); }}
              className="h-7 w-7 p-0 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowRejectDialog(true)}
              className="h-7 w-7 p-0 text-red-400 hover:text-red-300 hover:bg-red-500/10"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      {/* Reject Confirmation */}
      <AlertDialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <AlertDialogContent className="bg-slate-900 border-slate-700 text-slate-100">
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Entity</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Are you sure you want to reject "{entity.entityValue}"? This will mark it as invalid.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleAction("reject")}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isSaving ? "Rejecting..." : "Reject"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// FINANCIALS TABLE
// ═══════════════════════════════════════════════════════════════════════════════

function FinancialsTable({ caseId, docs }: { caseId: string; docs: DocType[] }) {
  const [financials, setFinancials] = useState<Financial[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<string>("metricName");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    api<{ data: Financial[] }>(`/data/analysis/cases/${caseId}/financials`)
      .then(r => setFinancials(r?.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [caseId]);

  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full bg-slate-800" />)}
      </div>
    );
  }

  if (financials.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-slate-500">
        No financial figures extracted yet.
      </div>
    );
  }

  const sorted = [...financials].sort((a, b) => {
    const aVal = (a as Record<string, unknown>)[sortKey];
    const bVal = (b as Record<string, unknown>)[sortKey];
    const aStr = typeof aVal === "string" ? aVal : typeof aVal === "number" ? String(aVal) : "";
    const bStr = typeof bVal === "string" ? bVal : typeof bVal === "number" ? String(bVal) : "";
    return sortDir === "asc" ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
  });

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  return (
    <div className="rounded-xl border border-white/[0.06] overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="border-white/[0.06] hover:bg-transparent">
            <TableHead onClick={() => toggleSort("metricName")} className="text-slate-400 cursor-pointer hover:text-slate-200">
              <div className="flex items-center gap-1">Metric <ArrowUpDown className="h-3 w-3" /></div>
            </TableHead>
            <TableHead onClick={() => toggleSort("metricValue")} className="text-slate-400 cursor-pointer hover:text-slate-200">
              <div className="flex items-center gap-1">Value <ArrowUpDown className="h-3 w-3" /></div>
            </TableHead>
            <TableHead className="text-slate-400">Period</TableHead>
            <TableHead className="text-slate-400">Source</TableHead>
            <TableHead onClick={() => toggleSort("confidenceScore")} className="text-slate-400 cursor-pointer hover:text-slate-200">
              <div className="flex items-center gap-1">Confidence <ArrowUpDown className="h-3 w-3" /></div>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((f, idx) => {
            const docName = docs.find(d => d.id === f.documentId)?.fileName ?? "—";
            const conf = Number(f.confidenceScore ?? 0);
            return (
              <TableRow key={f.id} className={cn(
                "border-white/[0.04]",
                idx % 2 === 0 ? "bg-slate-800/20" : "bg-transparent"
              )}>
                <TableCell className="text-sm text-slate-200 font-medium">{f.metricName ?? "—"}</TableCell>
                <TableCell className="text-sm text-emerald-400 font-semibold tabular-nums">
                  {formatINR(f.metricValue)}
                </TableCell>
                <TableCell className="text-sm text-slate-400">{f.period ?? "—"}</TableCell>
                <TableCell className="text-xs text-slate-500 truncate max-w-[150px]">{docName}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="w-12 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                      <div className={cn("h-full rounded-full", getConfidenceBgColor(conf))} style={{ width: `${conf}%` }} />
                    </div>
                    <span className={cn("text-[10px] font-semibold tabular-nums", getConfidenceColor(conf))}>{conf}%</span>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// RELATIONSHIPS DISPLAY
// ═══════════════════════════════════════════════════════════════════════════════

function RelationshipsDisplay({ caseId }: { caseId: string }) {
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ data: Relationship[] }>(`/data/analysis/cases/${caseId}/relationships`)
      .then(r => setRelationships(r?.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [caseId]);

  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full bg-slate-800" />)}
      </div>
    );
  }

  if (relationships.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-slate-500">
        No relationships extracted yet.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {relationships.map(r => (
        <div key={r.id} className="flex items-center gap-3 rounded-lg border border-white/[0.04] bg-slate-800/20 p-3">
          <span className="text-sm text-slate-200 font-medium truncate flex-1">
            {r.sourceEntity?.entityValue ?? "Unknown"}
          </span>
          <Badge variant="outline" className="border-blue-500/30 text-blue-400 text-[10px] shrink-0">
            {r.relationshipType ?? "related"}
          </Badge>
          <span className="text-sm text-slate-200 font-medium truncate flex-1 text-right">
            {r.targetEntity?.entityValue ?? "Unknown"}
          </span>
          {r.confidenceScore != null && (
            <span className={cn("text-[10px] font-semibold tabular-nums shrink-0", getConfidenceColor(r.confidenceScore))}>
              {Number(r.confidenceScore)}%
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN ENTITIES TAB
// ═══════════════════════════════════════════════════════════════════════════════

export default function EntitiesTab({ caseData, onRefresh }: EntitiesTabProps) {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);

  // Filters
  const [typeFilter, setTypeFilter] = useState("all");
  const [confidenceFilter, setConfidenceFilter] = useState("all");
  const [reviewFilter, setReviewFilter] = useState("all");

  const docs = caseData.documents ?? [];

  const fetchEntities = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "200" });
      if (typeFilter !== "all") params.set("entity_type", typeFilter);
      if (confidenceFilter === "high") params.set("confidence_min", "80");
      else if (confidenceFilter === "medium") params.set("confidence_min", "60");
      if (reviewFilter !== "all") params.set("review_status", reviewFilter);

      const resp = await api<{ data: Entity[]; total: number }>(
        `/data/analysis/cases/${caseData.id}/entities?${params.toString()}`
      );
      setEntities(resp?.data ?? []);
      setTotalCount(resp?.total ?? 0);
    } catch {
      // Entities may not exist yet
      setEntities([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [caseData.id, typeFilter, confidenceFilter, reviewFilter]);

  useEffect(() => {
    void fetchEntities();
  }, [fetchEntities]);

  const handleReview = () => {
    void fetchEntities();
    onRefresh();
  };

  const handleExtracted = () => {
    void fetchEntities();
    onRefresh();
  };

  // Show CTA if no entities and pipeline is early stage
  const showCTA = !loading && entities.length === 0 &&
    (caseData.pipelineStage === "not_started" || caseData.pipelineStage === "document_collection");

  if (showCTA) {
    return <ExtractionCTA caseData={caseData} onExtracted={handleExtracted} />;
  }

  // Group entities by type
  const groupedEntities: Record<string, Entity[]> = {};
  for (const e of entities) {
    const type = e.entityType ?? "unknown";
    if (!groupedEntities[type]) groupedEntities[type] = [];
    groupedEntities[type].push(e);
  }

  // Apply confidence filter on client side for medium range
  const filteredGrouped: Record<string, Entity[]> = {};
  for (const [type, ents] of Object.entries(groupedEntities)) {
    let filtered = ents;
    if (confidenceFilter === "medium") {
      filtered = ents.filter(e => {
        const c = Number(e.confidenceScore ?? 0);
        return c >= 60 && c < 80;
      });
    } else if (confidenceFilter === "low") {
      filtered = ents.filter(e => Number(e.confidenceScore ?? 0) < 60);
    }
    if (filtered.length > 0) {
      filteredGrouped[type] = filtered;
    }
  }

  return (
    <div className="space-y-6">
      {/* Filter controls */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[160px] h-8 text-xs bg-slate-800 border-slate-700 text-slate-200">
            <SelectValue placeholder="Entity Type" />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="person">People</SelectItem>
            <SelectItem value="company">Companies</SelectItem>
            <SelectItem value="amount">Amounts</SelectItem>
            <SelectItem value="date">Dates</SelectItem>
            <SelectItem value="location">Locations</SelectItem>
            <SelectItem value="regulatory">Regulatory</SelectItem>
          </SelectContent>
        </Select>

        <Select value={confidenceFilter} onValueChange={setConfidenceFilter}>
          <SelectTrigger className="w-[160px] h-8 text-xs bg-slate-800 border-slate-700 text-slate-200">
            <SelectValue placeholder="Confidence" />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="all">All Confidence</SelectItem>
            <SelectItem value="high">High (80+)</SelectItem>
            <SelectItem value="medium">Medium (60-80)</SelectItem>
            <SelectItem value="low">Low (&lt;60)</SelectItem>
          </SelectContent>
        </Select>

        <Select value={reviewFilter} onValueChange={setReviewFilter}>
          <SelectTrigger className="w-[160px] h-8 text-xs bg-slate-800 border-slate-700 text-slate-200">
            <SelectValue placeholder="Review Status" />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="accepted">Accepted</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>

        <div className="ml-auto">
          <Badge variant="outline" className="border-slate-600 text-slate-400 text-xs">
            {totalCount} entities
          </Badge>
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-6 w-32 bg-slate-800" />
              <Skeleton className="h-16 w-full bg-slate-800" />
              <Skeleton className="h-16 w-full bg-slate-800" />
            </div>
          ))}
        </div>
      )}

      {/* Entities grouped by type */}
      {!loading && Object.keys(filteredGrouped).length > 0 && (
        <Accordion type="multiple" defaultValue={Object.keys(filteredGrouped)} className="space-y-3">
          {Object.entries(filteredGrouped).map(([type, ents]) => {
            const config = getEntityConfig(type);
            const TypeIcon = config.icon;
            return (
              <AccordionItem key={type} value={type} className="rounded-xl border border-white/[0.06] bg-slate-800/20 overflow-hidden">
                <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-white/[0.02] transition-colors">
                  <div className="flex items-center gap-2">
                    <TypeIcon className={cn("h-4 w-4", config.color)} />
                    <span className="text-sm font-medium text-slate-200">{config.label}</span>
                    <Badge variant="outline" className="border-slate-600 text-slate-400 text-[10px] ml-1">
                      {ents.length}
                    </Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4 space-y-2">
                  {ents.map(entity => (
                    <EntityRow key={entity.id} entity={entity} docs={docs} onReview={handleReview} />
                  ))}
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}

      {/* Empty state */}
      {!loading && entities.length === 0 && !showCTA && (
        <div className="text-center py-12">
          <Eye className="h-10 w-10 text-slate-600 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No entities found matching your filters.</p>
        </div>
      )}

      {/* Financial Figures */}
      {!loading && entities.length > 0 && (
        <>
          <div className="pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
              Financial Figures
            </h3>
            <FinancialsTable caseId={caseData.id} docs={docs} />
          </div>

          <div className="pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
              Entity Relationships
            </h3>
            <RelationshipsDisplay caseId={caseData.id} />
          </div>
        </>
      )}
    </div>
  );
}
