import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useNavigate } from "react-router";
import {
  Briefcase,
  Activity,
  AlertTriangle,
  Gauge,
  Plus,
  Search,
  X,
  Building2,
  User as UserIcon,
  Handshake,
  Shield as ShieldIcon,
  Landmark,
  FileText,
  MoreHorizontal,
  Eye,
  Pencil,
  Archive,
  ArchiveRestore,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/auth";
import { ROUTES, ROLES } from "@/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  fetchCases,
  archiveCase,
  unarchiveCase,
  deleteCase,
  type Case,
  type CaseFilters,
} from "@/lib/cases-api";
import CreateCaseDialog from "@/components/cases/CreateCaseDialog";
import EditCaseDialog from "@/components/cases/EditCaseDialog";

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function getRelativeTime(dateString: string | null | undefined): string {
  if (!dateString) return "—";
  try {
    const now = Date.now();
    const then = new Date(dateString).getTime();
    if (isNaN(then)) return "—";
    const diffMs = now - then;
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
    return new Date(dateString).toLocaleDateString();
  } catch {
    return "—";
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
}

const ENTITY_ICONS: Record<string, React.ElementType> = {
  company: Building2,
  individual: UserIcon,
  partnership: Handshake,
  trust: ShieldIcon,
  government_entity: Landmark,
};

const ENTITY_LABELS: Record<string, string> = {
  company: "Company",
  individual: "Individual",
  partnership: "Partnership",
  trust: "Trust",
  government_entity: "Gov. Entity",
};

const INVESTIGATION_LABELS: Record<string, string> = {
  pre_investment: "Pre-Investment DD",
  post_investment: "Post-Investment",
  annual_review: "Annual Review",
  incident_triggered: "Incident Triggered",
  regulatory_compliance: "Regulatory",
};

const PRIORITY_STYLES: Record<string, string> = {
  critical: "bg-red-500/15 text-red-400 border-red-500/30",
  high: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  medium: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  low: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
};

const STATUS_STYLES: Record<string, string> = {
  active: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  archived: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};

const PIPELINE_STAGES = [
  "not_started",
  "document_collection",
  "entity_extraction",
  "contradiction_analysis",
  "risk_scoring",
  "report_generation",
  "completed",
];

function getPipelineIndex(stage: string): number {
  const idx = PIPELINE_STAGES.indexOf(stage);
  return idx === -1 ? -1 : idx;
}

function PipelineDots({ stage }: { stage: string }) {
  const currentIdx = getPipelineIndex(stage);
  // Show 5 dots (stages 1-5, excluding not_started and completed as endpoints)
  const displayStages = PIPELINE_STAGES.slice(1, 6); // doc_collection through report_generation

  return (
    <div className="flex items-center gap-1">
      {displayStages.map((s, i) => {
        const stageIdx = i + 1; // offset since we sliced from index 1
        const isFilled = currentIdx >= stageIdx + 1 || stage === "completed";
        const isCurrent = currentIdx === stageIdx;
        return (
          <div
            key={s}
            className={cn(
              "h-2 w-2 rounded-full transition-all duration-300",
              isFilled
                ? "bg-emerald-400"
                : isCurrent
                  ? "bg-blue-400 animate-pulse-subtle"
                  : "bg-slate-600"
            )}
          />
        );
      })}
    </div>
  );
}

function RiskBar({ score }: { score: number | null }) {
  if (score === null || score === undefined) {
    return <span className="text-xs text-slate-600">—</span>;
  }
  const width = Math.min(100, Math.max(0, (score / 10) * 100));
  const color =
    score >= 7 ? "bg-red-500" : score >= 4 ? "bg-yellow-500" : "bg-emerald-500";
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1.5 rounded-full bg-slate-700 overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-500", color)}
          style={{ width: `${width}%` }}
        />
      </div>
      <span className="text-xs text-slate-400 tabular-nums">{Number(score).toFixed(1)}</span>
    </div>
  );
}

function isDeadlinePast(deadline: string | null | undefined): boolean {
  if (!deadline) return false;
  try {
    return new Date(deadline) < new Date();
  } catch {
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function CasesPage() {
  const navigate = useNavigate();
  const { workspace } = useAuth();
  const userRole = workspace?.role ?? "";

  // Data state
  const [cases, setCases] = useState<Case[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState("active");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [investigationFilter, setInvestigationFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Pagination & sort
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [sortBy, setSortBy] = useState("last_activity_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Dialogs
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingCase, setEditingCase] = useState<Case | null>(null);
  const [deleteConfirmCase, setDeleteConfirmCase] = useState<Case | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch data
  const loadCases = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const filters: CaseFilters = {
        page,
        limit,
        sort_by: sortBy,
        sort_order: sortOrder,
      };
      if (statusFilter !== "all") filters.status = statusFilter;
      if (priorityFilter !== "all") filters.priority = priorityFilter;
      if (investigationFilter !== "all") filters.investigation_type = investigationFilter;
      if (entityFilter !== "all") filters.entity_type = entityFilter;
      if (debouncedSearch) filters.search = debouncedSearch;

      const resp = await fetchCases(filters);
      setCases(resp?.cases ?? []);
      setTotal(resp?.total ?? 0);
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : "Failed to load cases";
      setError(msg);
      setCases([]);
      setTotal(0);
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, sortBy, sortOrder, statusFilter, priorityFilter, investigationFilter, entityFilter, debouncedSearch]);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  // Auto-refresh every 30s
  useEffect(() => {
    const interval = setInterval(() => {
      void loadCases();
    }, 30000);
    return () => clearInterval(interval);
  }, [loadCases]);

  // Stats
  const stats = useMemo(() => {
    const totalCount = total;
    const activeCases = cases.filter((c) => c.status === "active").length;
    const criticalCases = cases.filter((c) => c.priority === "critical").length;
    const avgRisk = cases.reduce((sum, c) => sum + (Number(c.riskScoreOverall) || 0), 0);
    const riskCount = cases.filter((c) => c.riskScoreOverall != null).length;
    return {
      total: totalCount,
      active: activeCases,
      critical: criticalCases,
      avgRisk: riskCount > 0 ? avgRisk / riskCount : 0,
    };
  }, [cases, total]);

  // Filter counts
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (statusFilter !== "active") count++;
    if (priorityFilter !== "all") count++;
    if (investigationFilter !== "all") count++;
    if (entityFilter !== "all") count++;
    if (searchQuery) count++;
    return count;
  }, [statusFilter, priorityFilter, investigationFilter, entityFilter, searchQuery]);

  const clearFilters = () => {
    setStatusFilter("active");
    setPriorityFilter("all");
    setInvestigationFilter("all");
    setEntityFilter("all");
    setSearchQuery("");
    setPage(1);
  };

  // Sort handler
  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortOrder("desc");
    }
    setPage(1);
  };

  // Selection handlers
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === cases.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(cases.map((c) => c.id)));
    }
  };

  // Bulk archive
  const handleBulkArchive = async () => {
    const ids = Array.from(selectedIds);
    try {
      await Promise.all(ids.map((id) => archiveCase(id)));
      toast.success(`${ids.length} case(s) archived`);
      setSelectedIds(new Set());
      void loadCases();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : "Failed to archive");
    }
  };

  // Single case actions
  const handleArchive = async (c: Case) => {
    try {
      await archiveCase(c.id);
      toast.success("Case archived");
      void loadCases();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : "Failed to archive case");
    }
  };

  const handleUnarchive = async (c: Case) => {
    try {
      await unarchiveCase(c.id);
      toast.success("Case unarchived");
      void loadCases();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : "Failed to unarchive case");
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmCase) return;
    setIsDeleting(true);
    try {
      await deleteCase(deleteConfirmCase.id);
      toast.success("Case deleted");
      setDeleteConfirmCase(null);
      void loadCases();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : "Failed to delete case");
    } finally {
      setIsDeleting(false);
    }
  };

  const canCreateCase = [ROLES.FIRM_ADMIN, ROLES.LEAD_ANALYST, ROLES.JUNIOR_ANALYST].includes(userRole as any);
  const canDelete = userRole === ROLES.FIRM_ADMIN;

  // Pagination
  const totalPages = Math.ceil(total / limit);
  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);

  const SortIcon = ({ column }: { column: string }) => {
    if (sortBy !== column) return <ArrowUpDown className="h-3 w-3 text-slate-600" />;
    return sortOrder === "asc" ? <ArrowUp className="h-3 w-3 text-blue-400" /> : <ArrowDown className="h-3 w-3 text-blue-400" />;
  };

  // ═════════════════════ RENDER ═════════════════════

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-100">
            Investigations
          </h1>
          <p className="text-sm text-slate-500 mt-1">Due Diligence Case Management</p>
        </div>
        {canCreateCase && (
          <Button
            onClick={() => setShowCreateDialog(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20 hover:shadow-blue-500/30 transition-all duration-300 hover:-translate-y-0.5"
          >
            <Plus className="h-4 w-4 mr-2" />
            New Investigation
          </Button>
        )}
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Cases", value: stats.total, icon: Briefcase, gradient: "from-blue-500/10 to-blue-600/5", iconColor: "text-blue-400", borderColor: "border-blue-500/20" },
          { label: "Active Cases", value: stats.active, icon: Activity, gradient: "from-emerald-500/10 to-emerald-600/5", iconColor: "text-emerald-400", borderColor: "border-emerald-500/20" },
          { label: "Critical Priority", value: stats.critical, icon: AlertTriangle, gradient: "from-red-500/10 to-amber-600/5", iconColor: "text-red-400", borderColor: "border-red-500/20", pulse: stats.critical > 0 },
          { label: "Avg Risk Score", value: stats.avgRisk, icon: Gauge, gradient: "from-purple-500/10 to-purple-600/5", iconColor: "text-purple-400", borderColor: "border-purple-500/20", isFloat: true },
        ].map((stat, i) => (
          <div
            key={stat.label}
            className={cn(
              "animate-fade-in-up relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 bg-slate-900/50",
              stat.gradient,
              stat.borderColor,
              i === 0 && "stagger-1",
              i === 1 && "stagger-2",
              i === 2 && "stagger-3",
              i === 3 && "stagger-4"
            )}
          >
            <div className="pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full bg-white/[0.02]" />
            <div className="relative flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{stat.label}</p>
                <p className={cn("text-3xl font-bold text-slate-100 mt-1 tabular-nums", stat.pulse && "animate-pulse-subtle")}>
                  {stat.isFloat ? Number(stat.value).toFixed(1) : stat.value}
                </p>
              </div>
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.05]")}>
                <stat.icon className={cn("h-5 w-5", stat.iconColor)} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="animate-fade-in-up stagger-5 rounded-2xl border border-white/[0.06] bg-slate-900/50 backdrop-blur-sm p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-[130px] bg-slate-800/50 border-slate-700 text-slate-200 h-9 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              <SelectItem value="all" className="text-slate-200 focus:bg-slate-700">All Status</SelectItem>
              <SelectItem value="active" className="text-slate-200 focus:bg-slate-700">Active</SelectItem>
              <SelectItem value="archived" className="text-slate-200 focus:bg-slate-700">Archived</SelectItem>
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={(v) => { setPriorityFilter(v); setPage(1); }}>
            <SelectTrigger className="w-[130px] bg-slate-800/50 border-slate-700 text-slate-200 h-9 text-xs">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              <SelectItem value="all" className="text-slate-200 focus:bg-slate-700">All Priority</SelectItem>
              <SelectItem value="critical" className="text-slate-200 focus:bg-slate-700">Critical</SelectItem>
              <SelectItem value="high" className="text-slate-200 focus:bg-slate-700">High</SelectItem>
              <SelectItem value="medium" className="text-slate-200 focus:bg-slate-700">Medium</SelectItem>
              <SelectItem value="low" className="text-slate-200 focus:bg-slate-700">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={investigationFilter} onValueChange={(v) => { setInvestigationFilter(v); setPage(1); }}>
            <SelectTrigger className="w-[170px] bg-slate-800/50 border-slate-700 text-slate-200 h-9 text-xs">
              <SelectValue placeholder="Investigation" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              <SelectItem value="all" className="text-slate-200 focus:bg-slate-700">All Types</SelectItem>
              <SelectItem value="pre_investment" className="text-slate-200 focus:bg-slate-700">Pre-Investment DD</SelectItem>
              <SelectItem value="post_investment" className="text-slate-200 focus:bg-slate-700">Post-Investment</SelectItem>
              <SelectItem value="annual_review" className="text-slate-200 focus:bg-slate-700">Annual Review</SelectItem>
              <SelectItem value="incident_triggered" className="text-slate-200 focus:bg-slate-700">Incident Triggered</SelectItem>
              <SelectItem value="regulatory_compliance" className="text-slate-200 focus:bg-slate-700">Regulatory</SelectItem>
            </SelectContent>
          </Select>

          <Select value={entityFilter} onValueChange={(v) => { setEntityFilter(v); setPage(1); }}>
            <SelectTrigger className="w-[145px] bg-slate-800/50 border-slate-700 text-slate-200 h-9 text-xs">
              <SelectValue placeholder="Entity" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              <SelectItem value="all" className="text-slate-200 focus:bg-slate-700">All Entities</SelectItem>
              <SelectItem value="company" className="text-slate-200 focus:bg-slate-700">Company</SelectItem>
              <SelectItem value="individual" className="text-slate-200 focus:bg-slate-700">Individual</SelectItem>
              <SelectItem value="partnership" className="text-slate-200 focus:bg-slate-700">Partnership</SelectItem>
              <SelectItem value="trust" className="text-slate-200 focus:bg-slate-700">Trust</SelectItem>
              <SelectItem value="government_entity" className="text-slate-200 focus:bg-slate-700">Gov. Entity</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cases..."
              className="pl-9 h-9 bg-slate-800/50 border-slate-700 text-slate-200 placeholder:text-slate-600 text-xs"
            />
          </div>

          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="text-slate-400 hover:text-slate-200 hover:bg-white/5 gap-1 h-9 text-xs"
            >
              <X className="h-3 w-3" />
              Clear
              <Badge variant="outline" className="ml-1 h-4 px-1 text-[10px] border-slate-600 text-slate-400">
                {activeFilterCount}
              </Badge>
            </Button>
          )}
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedIds.size > 0 && (
        <div className="animate-fade-in flex items-center gap-3 rounded-xl bg-blue-500/10 border border-blue-500/20 px-4 py-3">
          <span className="text-sm font-medium text-blue-400">{selectedIds.size} selected</span>
          <Button size="sm" variant="outline" onClick={handleBulkArchive} className="border-blue-500/30 text-blue-400 hover:bg-blue-500/10 h-8 text-xs">
            <Archive className="h-3 w-3 mr-1.5" />
            Archive Selected
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())} className="text-slate-400 hover:text-slate-200 h-8 text-xs">
            Clear Selection
          </Button>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          <p className="flex-1 text-sm text-amber-300/80">{error}</p>
          <Button variant="ghost" size="sm" onClick={() => void loadCases()} className="text-amber-400 hover:text-amber-300 hover:bg-amber-500/10">
            Retry
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="animate-fade-in-up stagger-6 rounded-2xl border border-white/[0.06] bg-slate-900/50 backdrop-blur-sm overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-4 w-4 bg-slate-800" />
                <Skeleton className="h-4 w-48 bg-slate-800" />
                <Skeleton className="h-4 w-32 bg-slate-800" />
                <Skeleton className="h-4 w-20 bg-slate-800" />
                <Skeleton className="h-4 w-16 bg-slate-800" />
                <Skeleton className="h-4 w-24 bg-slate-800" />
                <Skeleton className="h-4 w-16 bg-slate-800" />
              </div>
            ))}
          </div>
        ) : cases.length === 0 && !error ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center py-20 px-6">
            <div className="relative mb-6">
              {/* CSS-only magnifying glass illustration */}
              <div className="relative w-20 h-20">
                <div className="absolute inset-0 rounded-2xl bg-slate-800/50 border-2 border-dashed border-slate-700 flex items-center justify-center">
                  <FileText className="h-8 w-8 text-slate-600" />
                </div>
                <div className="absolute -bottom-2 -right-2 w-10 h-10 rounded-full border-4 border-slate-600 bg-slate-800/80 flex items-center justify-center">
                  <Search className="h-4 w-4 text-slate-500" />
                </div>
              </div>
            </div>
            <h3 className="text-xl font-bold text-slate-200 mb-2">
              {activeFilterCount > 0 ? "No Matching Investigations" : "No Investigations Yet"}
            </h3>
            <p className="text-sm text-slate-500 text-center max-w-sm mb-6">
              {activeFilterCount > 0
                ? "Try adjusting your filters to find what you're looking for."
                : "Start your first due diligence investigation to analyze entities and assess risks."}
            </p>
            {activeFilterCount > 0 ? (
              <Button variant="outline" onClick={clearFilters} className="border-slate-700 text-slate-300 hover:bg-slate-800">
                Clear Filters
              </Button>
            ) : canCreateCase ? (
              <Button onClick={() => setShowCreateDialog(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
                <Plus className="h-4 w-4 mr-2" />
                Create Investigation
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-white/[0.06] hover:bg-transparent">
                    <TableHead className="w-10 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
                      <Checkbox
                        checked={cases.length > 0 && selectedIds.size === cases.length}
                        onCheckedChange={toggleSelectAll}
                        className="border-slate-600"
                      />
                    </TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
                      <button onClick={() => handleSort("case_name")} className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors">
                        Case Name <SortIcon column="case_name" />
                      </button>
                    </TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10 text-xs uppercase tracking-wider text-slate-400">Target Entity</TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10 text-xs uppercase tracking-wider text-slate-400">Type</TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
                      <button onClick={() => handleSort("priority")} className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors">
                        Priority <SortIcon column="priority" />
                      </button>
                    </TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10 text-xs uppercase tracking-wider text-slate-400">Pipeline</TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
                      <button onClick={() => handleSort("risk_score_overall")} className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors">
                        Risk <SortIcon column="risk_score_overall" />
                      </button>
                    </TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10 text-xs uppercase tracking-wider text-slate-400">Docs</TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
                      <button onClick={() => handleSort("last_activity_at")} className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors">
                        Activity <SortIcon column="last_activity_at" />
                      </button>
                    </TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10 text-xs uppercase tracking-wider text-slate-400">Deadline</TableHead>
                    <TableHead className="bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10 w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cases.map((c, idx) => {
                    const EntityIcon = ENTITY_ICONS[c.entityType] ?? Building2;
                    const pastDue = isDeadlinePast(c.deadline);
                    return (
                      <TableRow
                        key={c.id}
                        className={cn(
                          "border-b border-white/[0.04] cursor-pointer transition-all duration-200 hover:bg-white/[0.03]",
                          selectedIds.has(c.id) && "bg-blue-500/5",
                          idx % 2 === 0 ? "bg-transparent" : "bg-white/[0.01]"
                        )}
                        onClick={(e) => {
                          // Don't navigate if clicking checkbox or dropdown
                          if ((e.target as HTMLElement).closest("[data-no-navigate]")) return;
                          navigate(`/cases/${c.id}`);
                        }}
                      >
                        <TableCell data-no-navigate>
                          <Checkbox
                            checked={selectedIds.has(c.id)}
                            onCheckedChange={() => toggleSelect(c.id)}
                            className="border-slate-600"
                          />
                        </TableCell>
                        <TableCell>
                          <span className="font-medium text-slate-200 hover:text-blue-400 transition-colors text-sm">
                            {c.caseName ?? "Untitled"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-slate-400">{c.targetEntityName ?? "—"}</span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <EntityIcon className="h-3.5 w-3.5 text-slate-500" />
                            <span className="text-xs text-slate-400">{ENTITY_LABELS[c.entityType] ?? c.entityType}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn("text-[10px] px-2 py-0.5 border", PRIORITY_STYLES[c.priority] ?? PRIORITY_STYLES.medium, c.priority === "critical" && "animate-pulse-subtle")}
                          >
                            {c.priority?.charAt(0).toUpperCase() + c.priority?.slice(1)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <PipelineDots stage={c.pipelineStage ?? "not_started"} />
                        </TableCell>
                        <TableCell>
                          <RiskBar score={c.riskScoreOverall} />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <FileText className="h-3 w-3 text-slate-500" />
                            <span className="text-xs text-slate-400 tabular-nums">{c.documentCount ?? 0}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs text-slate-500">{getRelativeTime(c.lastActivityAt ?? c.updatedAt)}</span>
                        </TableCell>
                        <TableCell>
                          {c.deadline ? (
                            <span className={cn("text-xs tabular-nums", pastDue ? "text-red-400 font-medium" : "text-slate-500")}>
                              {new Date(c.deadline).toLocaleDateString()}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </TableCell>
                        <TableCell data-no-navigate>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-slate-200 hover:bg-white/5">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44 bg-slate-800 border-slate-700 text-slate-200">
                              <DropdownMenuItem onClick={() => navigate(`/cases/${c.id}`)} className="focus:bg-slate-700 cursor-pointer">
                                <Eye className="h-3.5 w-3.5 mr-2 text-slate-400" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setEditingCase(c)} className="focus:bg-slate-700 cursor-pointer">
                                <Pencil className="h-3.5 w-3.5 mr-2 text-slate-400" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator className="bg-slate-700" />
                              {c.status === "active" ? (
                                <DropdownMenuItem onClick={() => handleArchive(c)} className="focus:bg-slate-700 cursor-pointer">
                                  <Archive className="h-3.5 w-3.5 mr-2 text-slate-400" />
                                  Archive
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={() => handleUnarchive(c)} className="focus:bg-slate-700 cursor-pointer">
                                  <ArchiveRestore className="h-3.5 w-3.5 mr-2 text-slate-400" />
                                  Unarchive
                                </DropdownMenuItem>
                              )}
                              {canDelete && (
                                <>
                                  <DropdownMenuSeparator className="bg-slate-700" />
                                  <DropdownMenuItem onClick={() => setDeleteConfirmCase(c)} className="text-red-400 focus:bg-red-500/10 focus:text-red-300 cursor-pointer">
                                    <Trash2 className="h-3.5 w-3.5 mr-2" />
                                    Delete
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-white/[0.06]">
                <span className="text-xs text-slate-500">
                  Showing {startItem}–{endItem} of {total} cases
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="h-8 w-8 text-slate-400 hover:text-slate-200 hover:bg-white/5 disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (page <= 3) {
                      pageNum = i + 1;
                    } else if (page >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = page - 2 + i;
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={page === pageNum ? "default" : "ghost"}
                        size="icon"
                        onClick={() => setPage(pageNum)}
                        className={cn(
                          "h-8 w-8 text-xs",
                          page === pageNum
                            ? "bg-blue-600 text-white hover:bg-blue-700"
                            : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                        )}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="h-8 w-8 text-slate-400 hover:text-slate-200 hover:bg-white/5 disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create Dialog */}
      <CreateCaseDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={() => void loadCases()}
      />

      {/* Edit Dialog */}
      <EditCaseDialog
        open={!!editingCase}
        onOpenChange={(open) => { if (!open) setEditingCase(null); }}
        onSuccess={() => void loadCases()}
        caseData={editingCase}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirmCase} onOpenChange={(open) => { if (!open) setDeleteConfirmCase(null); }}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-slate-100 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-slate-100">Delete Investigation</DialogTitle>
            <DialogDescription className="text-slate-400">
              Are you sure you want to delete "<span className="text-slate-200 font-medium">{deleteConfirmCase?.caseName}</span>"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteConfirmCase(null)} disabled={isDeleting} className="border-slate-700 text-slate-300 hover:bg-slate-800">
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting} className="bg-red-600 hover:bg-red-700">
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
