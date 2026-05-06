import { useState, useCallback } from "react";
import {
  BarChart3,
  Download,
  FileText,
  Loader2,
  IndianRupee,
  TrendingUp,
  AlertTriangle,
  Clock,
  Printer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useTranslation } from "@/i18n";
import { useFeeStore } from "@/stores/feeStore";
import { useError } from "@/contexts/ErrorContext";

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function getStatusBadge(status: string) {
  switch (status) {
    case "paid":
      return <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border-0">Paid</Badge>;
    case "overdue":
      return <Badge className="bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 border-0">Overdue</Badge>;
    default:
      return <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 border-0">Pending</Badge>;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main Page
// ═══════════════════════════════════════════════════════════════════════════════

export default function FeeReports() {
  const { t } = useTranslation();
  const { showError } = useError();
  const feeReport = useFeeStore((s) => s.feeReport);
  const loading = useFeeStore((s) => s.feeReportLoading);
  const fetchFeeReport = useFeeStore((s) => s.fetchFeeReport);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1));
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [generated, setGenerated] = useState(false);
  const [branchExpanded, setBranchExpanded] = useState<Record<string, boolean>>({});

  const handleGenerate = useCallback(async () => {
    try {
      await fetchFeeReport(Number(selectedMonth), Number(selectedYear));
      setGenerated(true);
    } catch (err) {
      showError(err, `GET /admin/fees/report/${selectedMonth}/${selectedYear}`);
    }
  }, [fetchFeeReport, selectedMonth, selectedYear, showError]);

  // Download CSV
  const handleDownloadCSV = useCallback(() => {
    if (!feeReport) return;
    const headers = ["Student Name", "Branch", "Batch", "Amount Due", "Amount Paid", "Status"];
    const rows = feeReport.students.map((s) => [
      s.student_name,
      s.branch,
      s.batch,
      String(s.amount_due),
      String(s.amount_paid),
      s.status,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee_report_${String(selectedMonth).padStart(2, "0")}_${selectedYear}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [feeReport, selectedMonth, selectedYear]);

  // Download / Print PDF
  const handleDownloadPDF = useCallback(() => {
    if (!feeReport) return;
    const monthLabel = MONTHS[Number(selectedMonth) - 1] ?? "";
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Fee Report - ${monthLabel} ${selectedYear}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #333; }
          h1 { font-size: 24px; margin-bottom: 4px; }
          h2 { font-size: 18px; margin-top: 24px; }
          .subtitle { color: #666; font-size: 14px; margin-bottom: 24px; }
          .stats { display: flex; gap: 20px; margin-bottom: 24px; }
          .stat { flex: 1; padding: 16px; border: 1px solid #e5e7eb; border-radius: 8px; }
          .stat-label { font-size: 12px; color: #666; margin-bottom: 4px; }
          .stat-value { font-size: 22px; font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin-top: 12px; }
          th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid #e5e7eb; font-size: 13px; }
          th { background: #f9fafb; font-weight: 600; }
          .paid { color: #059669; }
          .pending { color: #d97706; }
          .overdue { color: #dc2626; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <h1>ExamEdge Academy — Fee Report</h1>
        <p class="subtitle">${monthLabel} ${selectedYear}</p>
        <div class="stats">
          <div class="stat"><div class="stat-label">Total Collected</div><div class="stat-value" style="color:#059669">₹${new Intl.NumberFormat("en-IN").format(feeReport.summary.total_collected)}</div></div>
          <div class="stat"><div class="stat-label">Total Pending</div><div class="stat-value" style="color:#d97706">₹${new Intl.NumberFormat("en-IN").format(feeReport.summary.total_pending)}</div></div>
          <div class="stat"><div class="stat-label">Total Overdue</div><div class="stat-value" style="color:#dc2626">₹${new Intl.NumberFormat("en-IN").format(feeReport.summary.total_overdue)}</div></div>
        </div>
        <h2>Branch-wise Breakdown</h2>
        <table>
          <thead><tr><th>Branch</th><th>Collected</th><th>Pending</th><th>Overdue</th><th>Students</th></tr></thead>
          <tbody>
            ${feeReport.branch_breakdown.map((b) => `<tr><td>${b.branch_name}</td><td class="paid">₹${new Intl.NumberFormat("en-IN").format(b.collected)}</td><td class="pending">₹${new Intl.NumberFormat("en-IN").format(b.pending)}</td><td class="overdue">₹${new Intl.NumberFormat("en-IN").format(b.overdue)}</td><td>${b.student_count}</td></tr>`).join("")}
          </tbody>
        </table>
        <h2>Student Details</h2>
        <table>
          <thead><tr><th>Student Name</th><th>Branch</th><th>Batch</th><th>Due</th><th>Paid</th><th>Status</th></tr></thead>
          <tbody>
            ${feeReport.students.map((s) => `<tr><td>${s.student_name}</td><td>${s.branch}</td><td>${s.batch}</td><td>₹${new Intl.NumberFormat("en-IN").format(s.amount_due)}</td><td>₹${new Intl.NumberFormat("en-IN").format(s.amount_paid)}</td><td class="${s.status}">${s.status.charAt(0).toUpperCase() + s.status.slice(1)}</td></tr>`).join("")}
          </tbody>
        </table>
      </body>
      </html>
    `;
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(() => win.print(), 500);
    }
  }, [feeReport, selectedMonth, selectedYear]);

  const summary = feeReport?.summary;
  const totalAmount = (summary?.total_collected ?? 0) + (summary?.total_pending ?? 0) + (summary?.total_overdue ?? 0);
  const collectionRate = totalAmount > 0 ? Math.round(((summary?.total_collected ?? 0) / totalAmount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <span className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
            {t("fees.feeReports")}
          </span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1 ml-12">
          Generate and download monthly fee reports
        </p>
      </div>

      {/* Report Selector */}
      <div className="rounded-2xl border border-border/50 bg-card p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Month</label>
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-[180px] h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                {MONTHS.map((m, i) => (
                  <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Year</label>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-[120px] h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[2024, 2025, 2026].map((y) => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={() => void handleGenerate()}
            disabled={loading}
            className="h-11 gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white shadow-lg shadow-indigo-500/25"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Generate Report
          </Button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      )}

      {/* Report Display */}
      {!loading && generated && feeReport && (
        <>
          {/* Download Buttons */}
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={handleDownloadCSV} className="gap-2">
              <Download className="w-4 h-4" />
              Download CSV
            </Button>
            <Button variant="outline" onClick={handleDownloadPDF} className="gap-2">
              <Printer className="w-4 h-4" />
              Print / PDF
            </Button>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-border/50 bg-card p-5 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-emerald-600" />
              <div className="flex items-center gap-3 mb-2">
                <IndianRupee className="w-5 h-5 text-emerald-600" />
                <span className="text-sm text-muted-foreground">Collected</span>
              </div>
              <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400">{formatINR(summary?.total_collected ?? 0)}</p>
            </div>

            <div className="rounded-2xl border border-border/50 bg-card p-5 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-400 to-amber-600" />
              <div className="flex items-center gap-3 mb-2">
                <Clock className="w-5 h-5 text-amber-600" />
                <span className="text-sm text-muted-foreground">Pending</span>
              </div>
              <p className="text-2xl font-black text-amber-700 dark:text-amber-400">{formatINR(summary?.total_pending ?? 0)}</p>
            </div>

            <div className="rounded-2xl border border-border/50 bg-card p-5 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-400 to-red-600" />
              <div className="flex items-center gap-3 mb-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <span className="text-sm text-muted-foreground">Overdue</span>
              </div>
              <p className="text-2xl font-black text-red-700 dark:text-red-400">{formatINR(summary?.total_overdue ?? 0)}</p>
            </div>

            <div className="rounded-2xl border border-border/50 bg-card p-5 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-400 to-purple-600" />
              <div className="flex items-center gap-3 mb-2">
                <TrendingUp className="w-5 h-5 text-indigo-600" />
                <span className="text-sm text-muted-foreground">Collection Rate</span>
              </div>
              <p className="text-2xl font-black text-indigo-700 dark:text-indigo-400">{collectionRate}%</p>
            </div>
          </div>

          {/* Branch-wise Breakdown */}
          <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
            <div className="p-5 border-b border-border/50">
              <h2 className="text-lg font-semibold">Branch-wise Breakdown</h2>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="font-semibold">Branch</TableHead>
                  <TableHead className="font-semibold text-right">Collected</TableHead>
                  <TableHead className="font-semibold text-right">Pending</TableHead>
                  <TableHead className="font-semibold text-right">Overdue</TableHead>
                  <TableHead className="font-semibold text-right">Students</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(feeReport.branch_breakdown ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No data for this period
                    </TableCell>
                  </TableRow>
                ) : (
                  feeReport.branch_breakdown.map((b) => (
                    <TableRow key={b.branch_name} className="hover:bg-muted/20 transition-colors">
                      <TableCell className="font-medium">{b.branch_name}</TableCell>
                      <TableCell className="text-right text-emerald-700 dark:text-emerald-400 font-semibold">{formatINR(b.collected)}</TableCell>
                      <TableCell className="text-right text-amber-700 dark:text-amber-400 font-semibold">{formatINR(b.pending)}</TableCell>
                      <TableCell className="text-right text-red-700 dark:text-red-400 font-semibold">{formatINR(b.overdue)}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="secondary" className="text-xs">{b.student_count}</Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Per-student Details */}
          <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
            <Collapsible
              open={branchExpanded["students"] ?? false}
              onOpenChange={(o) => setBranchExpanded((s) => ({ ...s, students: o }))}
            >
              <CollapsibleTrigger asChild>
                <button className="w-full flex items-center justify-between p-5 border-b border-border/50 hover:bg-muted/20 transition-colors text-left">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-muted-foreground" />
                    <h2 className="text-lg font-semibold">Student Details</h2>
                    <Badge variant="secondary" className="text-xs">{feeReport.students.length}</Badge>
                  </div>
                  <span className="text-sm text-primary font-medium">
                    {branchExpanded["students"] ? "Hide" : "Show"} Details
                  </span>
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="font-semibold">Student</TableHead>
                      <TableHead className="font-semibold hidden sm:table-cell">Branch</TableHead>
                      <TableHead className="font-semibold hidden md:table-cell">Batch</TableHead>
                      <TableHead className="font-semibold text-right">Due</TableHead>
                      <TableHead className="font-semibold text-right">Paid</TableHead>
                      <TableHead className="font-semibold">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {feeReport.students.map((s, idx) => (
                      <TableRow key={idx} className="hover:bg-muted/20 transition-colors">
                        <TableCell className="font-medium">{s.student_name}</TableCell>
                        <TableCell className="text-muted-foreground hidden sm:table-cell">{s.branch}</TableCell>
                        <TableCell className="text-muted-foreground hidden md:table-cell">{s.batch}</TableCell>
                        <TableCell className="text-right font-semibold">{formatINR(s.amount_due)}</TableCell>
                        <TableCell className="text-right">{formatINR(s.amount_paid)}</TableCell>
                        <TableCell>{getStatusBadge(s.status)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CollapsibleContent>
            </Collapsible>
          </div>
        </>
      )}

      {/* Empty state */}
      {!loading && generated && !feeReport && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-20 h-20 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
            <FileText className="w-10 h-10 text-muted-foreground/50" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No Data Available</h3>
          <p className="text-sm text-muted-foreground">No fee records found for the selected period.</p>
        </div>
      )}

      {/* Initial state */}
      {!loading && !generated && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-600/10 flex items-center justify-center mb-4">
            <BarChart3 className="w-10 h-10 text-indigo-500/50" />
          </div>
          <h3 className="text-lg font-semibold mb-1">Generate a Report</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            Select a month and year above, then click "Generate Report" to view fee collection data.
          </p>
        </div>
      )}
    </div>
  );
}
