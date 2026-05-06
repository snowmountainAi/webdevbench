import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import type { AuditLog } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Search, Download, Shield, Clock } from "lucide-react";

function actionBadgeVariant(action: string) {
  if (action.includes("delete") || action.includes("remove")) return "destructive";
  if (action.includes("create") || action.includes("upload")) return "default";
  if (action.includes("approve") || action.includes("finalize")) return "secondary";
  return "outline";
}

function formatTimestamp(ts: string | Date | null) {
  if (!ts) return "—";
  const date = new Date(ts);
  return date.toLocaleString();
}

export default function AuditTrailPage() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const auditLogsQuery = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs"],
  });

  const filteredLogs = (auditLogsQuery.data || []).filter((log) => {
    if (actionFilter !== "all" && !log.action.includes(actionFilter)) return false;
    if (searchQuery) {
      const searchLower = searchQuery.toLowerCase();
      const actionMatch = log.action.toLowerCase().includes(searchLower);
      const detailsMatch = JSON.stringify(log.details || {})
        .toLowerCase()
        .includes(searchLower);
      if (!actionMatch && !detailsMatch) return false;
    }
    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      const logDate = new Date(log.timestamp);
      if (logDate < fromDate) return false;
    }
    if (dateTo) {
      const toDate = new Date(dateTo);
      toDate.setHours(23, 59, 59, 999);
      const logDate = new Date(log.timestamp);
      if (logDate > toDate) return false;
    }
    return true;
  });

  const handleExportCSV = () => {
    const headers = [
      "Timestamp",
      "User ID",
      "Action",
      "AI Model",
      "Credit Cost",
      "IP Address",
      "Details",
    ];
    const rows = filteredLogs.map((log) => [
      formatTimestamp(log.timestamp),
      log.userId,
      log.action,
      log.aiModel || "",
      log.creditCost ?? "",
      log.ipAddress || "",
      JSON.stringify(log.details || {}),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.map((v) => `"${v}"`).join(","))].join(
      "\n"
    );
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-trail-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const actionTypes = Array.from(
    new Set((auditLogsQuery.data || []).map((log) => log.action))
  ).sort();

  if (auditLogsQuery.isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">
            Audit Trail
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Immutable record of all system actions
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCSV}
          disabled={filteredLogs.length === 0}
          data-testid="button-export-csv"
        >
          <Download className="mr-1" />
          Export CSV
        </Button>
      </div>

      <div className="flex items-end gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search actions or details..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-audit"
          />
        </div>
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-[180px]" data-testid="select-action-filter">
            <SelectValue placeholder="Action type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            {actionTypes.map((action) => (
              <SelectItem key={action} value={action}>
                {action}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 flex-wrap">
          <div>
            <label className="text-xs text-muted-foreground block mb-1">From</label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-[140px]"
              data-testid="input-date-from"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">To</label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-[140px]"
              data-testid="input-date-to"
            />
          </div>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Shield className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground" data-testid="text-no-logs">
              No audit logs found
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>AI Model</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <TableRow key={log.id} data-testid={`row-audit-${log.id}`}>
                    <TableCell className="whitespace-nowrap" data-testid={`text-audit-time-${log.id}`}>
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm">{formatTimestamp(log.timestamp)}</span>
                      </div>
                    </TableCell>
                    <TableCell data-testid={`text-audit-user-${log.id}`}>
                      User #{log.userId}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={actionBadgeVariant(log.action)}
                        data-testid={`badge-audit-action-${log.id}`}
                      >
                        {log.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {log.aiModel || "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {log.creditCost != null ? (
                        <span data-testid={`text-audit-credits-${log.id}`}>
                          {log.creditCost > 0 ? `-${log.creditCost}` : log.creditCost}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {log.ipAddress || "—"}
                    </TableCell>
                    <TableCell className="max-w-[200px]">
                      {log.details && Object.keys(log.details).length > 0 ? (
                        <span
                          className="text-xs text-muted-foreground truncate block"
                          title={JSON.stringify(log.details, null, 2)}
                          data-testid={`text-audit-details-${log.id}`}
                        >
                          {JSON.stringify(log.details).substring(0, 60)}
                          {JSON.stringify(log.details).length > 60 ? "..." : ""}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <div className="text-sm text-muted-foreground text-center">
        Showing {filteredLogs.length} of {auditLogsQuery.data?.length || 0} entries
      </div>
    </div>
  );
}
