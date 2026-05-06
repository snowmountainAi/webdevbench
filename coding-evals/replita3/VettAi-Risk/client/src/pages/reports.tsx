import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import type { Report, Case } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { FileText, Search, Eye } from "lucide-react";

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

function statusLabel(status: string) {
  switch (status) {
    case "finalized":
      return "Finalized";
    case "approved":
      return "Approved";
    case "draft":
      return "Draft";
    default:
      return status;
  }
}

export default function ReportsPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const reportsQuery = useQuery<Report[]>({
    queryKey: ["/api/reports"],
  });

  const casesQuery = useQuery<Case[]>({
    queryKey: ["/api/cases"],
  });

  const casesMap = new Map<number, Case>();
  if (casesQuery.data) {
    casesQuery.data.forEach((c) => casesMap.set(c.id, c));
  }

  const filteredReports = (reportsQuery.data || []).filter((report) => {
    if (statusFilter !== "all" && report.status !== statusFilter) return false;
    if (searchQuery) {
      const caseName = casesMap.get(report.caseId)?.name?.toLowerCase() || "";
      return caseName.includes(searchQuery.toLowerCase());
    }
    return true;
  });

  if (reportsQuery.isLoading) {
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
            Reports
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            View and manage due diligence reports
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by case name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-reports"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px]" data-testid="select-status-filter">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="finalized">Finalized</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filteredReports.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground" data-testid="text-no-reports">
              No reports found
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Case</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReports.map((report) => {
                  const relatedCase = casesMap.get(report.caseId);
                  return (
                    <TableRow
                      key={report.id}
                      data-testid={`row-report-${report.id}`}
                    >
                      <TableCell className="font-medium" data-testid={`text-report-case-${report.id}`}>
                        {relatedCase?.name || `Case #${report.caseId}`}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={statusBadgeVariant(report.status)}
                          data-testid={`badge-report-status-${report.id}`}
                        >
                          {statusLabel(report.status)}
                        </Badge>
                      </TableCell>
                      <TableCell data-testid={`text-report-version-${report.id}`}>
                        v{report.version}
                      </TableCell>
                      <TableCell data-testid={`text-report-date-${report.id}`}>
                        {report.createdAt
                          ? new Date(report.createdAt).toLocaleDateString()
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(`/reports/${report.id}`)}
                          data-testid={`button-view-report-${report.id}`}
                        >
                          <Eye className="mr-1" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
