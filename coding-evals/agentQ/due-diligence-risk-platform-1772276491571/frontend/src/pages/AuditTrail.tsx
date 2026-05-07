import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  ScrollText,
  Download,
  Filter,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
  X,
  Cpu,
  Coins,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/auth";
import { ROLES } from "@/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  fetchAuditTrail,
  fetchAuditActions,
  exportAuditTrailCsv,
  type AuditEntry,
  type AuditTrailFilters,
} from "@/lib/reports-api";
import { toast } from "sonner";
import { format } from "date-fns";

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION VARIANTS
// ═══════════════════════════════════════════════════════════════════════════════

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } },
};

// ═══════════════════════════════════════════════════════════════════════════════
// ACTION BADGE COLORS
// ═══════════════════════════════════════════════════════════════════════════════

function getActionBadgeColor(action: string): string {
  const a = action?.toLowerCase() ?? "";
  if (a.includes("create") || a.includes("insert") || a.includes("add")) return "bg-emerald-500/15 text-emerald-400 border-emerald-500/25";
  if (a.includes("update") || a.includes("edit") || a.includes("modify")) return "bg-blue-500/15 text-blue-400 border-blue-500/25";
  if (a.includes("delete") || a.includes("remove") || a.includes("archive")) return "bg-red-500/15 text-red-400 border-red-500/25";
  if (a.includes("ai") || a.includes("generate") || a.includes("analyze") || a.includes("extract")) return "bg-purple-500/15 text-purple-400 border-purple-500/25";
  if (a.includes("approve") || a.includes("flag") || a.includes("review")) return "bg-amber-500/15 text-amber-400 border-amber-500/25";
  return "bg-slate-500/15 text-slate-400 border-slate-500/25";
}

const ENTITY_TYPES = [
  { value: "all_types", label: "All Types" },
  { value: "case", label: "Case" },
  { value: "report", label: "Report" },
  { value: "document", label: "Document" },
  { value: "user", label: "User" },
  { value: "workspace", label: "Workspace" },
  { value: "annotation", label: "Annotation" },
  { value: "share_link", label: "Share Link" },
];

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN: AuditTrail
// ═══════════════════════════════════════════════════════════════════════════════

export default function AuditTrail() {
  const { workspace } = useAuth();
  const userRole = workspace?.role ?? "";

  // Check access
  const hasAccess = userRole === ROLES.FIRM_ADMIN || userRole === ROLES.COMPLIANCE_OFFICER;

  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [actionTypes, setActionTypes] = useState<string[]>([]);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Filters
  const [page, setPage] = useState(1);
  const limit = 20;
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [actionType, setActionType] = useState("all_actions");
  const [entityType, setEntityType] = useState("all_types");
  const [searchText, setSearchText] = useState("");

  const buildFilters = useCallback((): AuditTrailFilters => {
    const filters: AuditTrailFilters = { page, limit };
    if (startDate) filters.start_date = startDate;
    if (endDate) filters.end_date = endDate;
    if (actionType && actionType !== "all_actions") filters.action_type = actionType;
    if (entityType && entityType !== "all_types") filters.entity_type = entityType;
    return filters;
  }, [page, startDate, endDate, actionType, entityType]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const resp = await fetchAuditTrail(buildFilters());
      setEntries(resp?.entries ?? []);
      setTotal(resp?.total ?? 0);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to load audit trail");
    } finally {
      setIsLoading(false);
    }
  }, [buildFilters]);

  const loadActionTypes = useCallback(async () => {
    try {
      const actions = await fetchAuditActions();
      setActionTypes(actions);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    if (hasAccess) {
      void loadData();
      void loadActionTypes();
    }
  }, [hasAccess, loadData, loadActionTypes]);

  const handleApplyFilters = () => {
    setPage(1);
    void loadData();
  };

  const handleClearFilters = () => {
    setStartDate("");
    setEndDate("");
    setActionType("all_actions");
    setEntityType("all_types");
    setSearchText("");
    setPage(1);
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      await exportAuditTrailCsv(buildFilters());
      toast.success("CSV exported");
    } catch (err: any) {
      toast.error(err?.message ?? "Export failed");
    } finally {
      setIsExporting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  // Filter entries locally by search text
  const filteredEntries = searchText.trim()
    ? entries.filter((e) => {
        const search = searchText.toLowerCase();
        return (
          (e.action?.toLowerCase().includes(search)) ||
          (e.entityType?.toLowerCase().includes(search)) ||
          (e.entityId?.toLowerCase().includes(search)) ||
          (e.userName?.toLowerCase().includes(search))
        );
      })
    : entries;

  // Access denied
  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <ScrollText className="h-10 w-10 text-slate-600 mb-4" />
        <h2 className="text-lg font-bold text-slate-200">Access Denied</h2>
        <p className="text-sm text-slate-500 mt-1">Audit trail is only accessible to Firm Admins and Compliance Officers.</p>
      </div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-6">
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-100">Audit Trail</h1>
          <p className="text-slate-500 mt-1">Complete activity log for compliance and governance</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          disabled={isExporting}
          className="border-slate-700 text-slate-300 hover:bg-slate-800 gap-1.5"
        >
          {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Export CSV
        </Button>
      </motion.div>

      {/* Filters */}
      <motion.div variants={itemVariants}>
        <div className="rounded-2xl border border-white/[0.06] bg-slate-900/50 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-300">Filters</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1 block">Start Date</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-slate-800/50 border-white/[0.08] text-slate-200 text-xs h-9"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1 block">End Date</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-slate-800/50 border-white/[0.08] text-slate-200 text-xs h-9"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1 block">Action Type</label>
              <Select value={actionType} onValueChange={setActionType}>
                <SelectTrigger className="bg-slate-800/50 border-white/[0.08] text-slate-200 text-xs h-9">
                  <SelectValue placeholder="All Actions" />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700/50 text-slate-200">
                  <SelectItem value="all_actions">All Actions</SelectItem>
                  {actionTypes.map((a) => (
                    <SelectItem key={a} value={a}>{a}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1 block">Entity Type</label>
              <Select value={entityType} onValueChange={setEntityType}>
                <SelectTrigger className="bg-slate-800/50 border-white/[0.08] text-slate-200 text-xs h-9">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700/50 text-slate-200">
                  {ENTITY_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1 block">Search</label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                <Input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Filter results..."
                  className="bg-slate-800/50 border-white/[0.08] text-slate-200 text-xs h-9 pl-8"
                />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-4">
            <Button size="sm" onClick={handleApplyFilters} className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-8">
              Apply Filters
            </Button>
            <Button size="sm" variant="outline" onClick={handleClearFilters} className="border-slate-700 text-slate-400 hover:bg-slate-800 text-xs h-8">
              <X className="h-3 w-3 mr-1" />
              Clear
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Data Table */}
      <motion.div variants={itemVariants}>
        <div className="rounded-2xl border border-white/[0.06] bg-slate-900/50 overflow-hidden">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full bg-slate-800/50" />
              ))}
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <ScrollText className="h-10 w-10 text-slate-700 mb-3" />
              <p className="text-sm text-slate-500">No audit entries found</p>
              <p className="text-xs text-slate-600 mt-1">Try adjusting your filters</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/[0.06] hover:bg-transparent">
                    <TableHead className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Timestamp</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">User</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Action</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Entity</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Entity ID</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">IP</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">AI</TableHead>
                    <TableHead className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold text-right">Credits</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEntries.map((entry) => {
                    const isExpanded = expandedRow === entry.id;
                    let timestampStr = "";
                    try {
                      timestampStr = format(new Date(entry.createdAt), "dd MMM yyyy, HH:mm:ss");
                    } catch {
                      timestampStr = entry.createdAt ?? "—";
                    }

                    return (
                      <TableRow
                        key={entry.id}
                        className={cn("border-white/[0.04] cursor-pointer transition-colors", isExpanded ? "bg-white/[0.02]" : "hover:bg-white/[0.02]")}
                        onClick={() => setExpandedRow(isExpanded ? null : entry.id)}
                      >
                        <TableCell className="text-xs text-slate-400 font-mono whitespace-nowrap">{timestampStr}</TableCell>
                        <TableCell className="text-xs text-slate-300">{entry.userName ?? "System"}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", getActionBadgeColor(entry.action))}>
                            {entry.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-slate-400">{entry.entityType ?? "—"}</TableCell>
                        <TableCell className="text-xs text-slate-500 font-mono max-w-[120px] truncate">{entry.entityId ?? "—"}</TableCell>
                        <TableCell className="text-xs text-slate-600 font-mono">{entry.ipAddress ?? "—"}</TableCell>
                        <TableCell>
                          {entry.aiModel ? (
                            <Badge variant="outline" className="text-[9px] px-1 py-0 border-purple-500/30 text-purple-400">
                              <Cpu className="h-2.5 w-2.5 mr-0.5" />
                              {entry.aiModel}
                            </Badge>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {entry.creditsUsed ? (
                            <span className="text-xs text-amber-400 font-medium tabular-nums flex items-center justify-end gap-1">
                              <Coins className="h-3 w-3" />
                              {entry.creditsUsed}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {/* Expanded Row Detail */}
              {expandedRow && (() => {
                const entry = filteredEntries.find((e) => e.id === expandedRow);
                if (!entry?.changes) return null;
                return (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="border-t border-white/[0.06] bg-slate-800/20 px-6 py-4"
                  >
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-2">Changes Detail</p>
                    <pre className="text-xs text-slate-400 font-mono whitespace-pre-wrap break-words bg-slate-800/50 rounded-lg p-4 max-h-[300px] overflow-auto">
                      {JSON.stringify(entry.changes, null, 2)}
                    </pre>
                  </motion.div>
                );
              })()}
            </div>
          )}
        </div>
      </motion.div>

      {/* Pagination */}
      {!isLoading && total > 0 && (
        <motion.div variants={itemVariants} className="flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Showing {((page - 1) * limit) + 1}–{Math.min(page * limit, total)} of {total} entries
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="border-slate-700 text-slate-400 hover:bg-slate-800 h-8"
            >
              <ChevronLeft className="h-3.5 w-3.5 mr-1" />
              Previous
            </Button>
            <span className="text-xs text-slate-400 px-2">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="border-slate-700 text-slate-400 hover:bg-slate-800 h-8"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
