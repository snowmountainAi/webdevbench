import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { IndianRupee, Download, CheckCircle } from "lucide-react";
import type { Branch } from "@shared/schema";

type FeeRow = {
  id: number;
  studentId: string;
  studentName: string;
  branchName: string;
  month: number;
  year: number;
  amount: number;
  dueDate: string;
  paidDate: string | null;
  status: string;
};

type FeeReport = {
  records: FeeRow[];
  totalCollected: number;
  totalOutstanding: number;
  branchBreakdown: Array<{
    branchName: string;
    collected: number;
    outstanding: number;
  }>;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export default function AdminFees() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [selectedMonth, setSelectedMonth] = useState<string>(String(currentMonth));
  const [selectedYear, setSelectedYear] = useState<string>(String(currentYear));
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [markPaidDialogOpen, setMarkPaidDialogOpen] = useState(false);
  const [selectedFeeRecord, setSelectedFeeRecord] = useState<FeeRow | null>(null);

  const { data: branches } = useQuery<Branch[]>({
    queryKey: ["/api/branches"],
  });

  const { data: feeReport, isLoading } = useQuery<FeeReport>({
    queryKey: ["/api/admin/fee-report", selectedMonth, selectedYear],
  });

  const markPaidMutation = useMutation({
    mutationFn: async (feeRecordId: number) => {
      await apiRequest("POST", "/api/fees/mark-paid", { feeRecordId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/fee-report"] });
      toast({ title: "Fee marked as paid" });
      setMarkPaidDialogOpen(false);
      setSelectedFeeRecord(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  function handleExport() {
    if (!feeReport) return;
    const rows = [
      ["Student", "Branch", "Month", "Year", "Amount", "Due Date", "Paid Date", "Status"],
      ...feeReport.records.map((r) => [
        r.studentName,
        r.branchName,
        MONTHS[r.month - 1],
        String(r.year),
        String(r.amount),
        formatDateDDMMYYYY(r.dueDate),
        r.paidDate ? formatDateDDMMYYYY(r.paidDate) : "",
        r.status,
      ]),
    ];
    const csv = rows.map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-report-${selectedMonth}-${selectedYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function feeStatusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
    if (status === "paid") return "default";
    if (status === "overdue") return "destructive";
    return "outline";
  }

  const filteredRecords = (feeReport?.records || []).filter(
    (r) => branchFilter === "all" || r.branchName === branchFilter
  );

  const years = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold" data-testid="text-fee-management-title">
          {t("nav.fees")}
        </h1>
        <Button variant="outline" onClick={handleExport} data-testid="button-export-fees">
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger className="w-[150px]" data-testid="select-fee-month">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((m, i) => (
              <SelectItem key={i} value={String(i + 1)}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={selectedYear} onValueChange={setSelectedYear}>
          <SelectTrigger className="w-[120px]" data-testid="select-fee-year">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={branchFilter} onValueChange={setBranchFilter}>
          <SelectTrigger className="w-[180px]" data-testid="select-fee-branch-filter">
            <SelectValue placeholder={t("common.branch")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.branch")} - All</SelectItem>
            {branches?.map((b) => (
              <SelectItem key={b.id} value={b.name}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.feeCollected")}</CardTitle>
            <IndianRupee className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-collected">
              ₹{(feeReport?.totalCollected || 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.feeOutstanding")}</CardTitle>
            <IndianRupee className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-outstanding">
              ₹{(feeReport?.totalOutstanding || 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>

      {feeReport?.branchBreakdown && feeReport.branchBreakdown.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Branch-wise Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.branch")}</TableHead>
                  <TableHead>{t("dashboard.feeCollected")}</TableHead>
                  <TableHead>{t("dashboard.feeOutstanding")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {feeReport.branchBreakdown.map((bb) => (
                  <TableRow key={bb.branchName} data-testid={`row-branch-fee-${bb.branchName}`}>
                    <TableCell className="font-medium">{bb.branchName}</TableCell>
                    <TableCell>₹{bb.collected.toLocaleString()}</TableCell>
                    <TableCell>₹{bb.outstanding.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fee Records</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filteredRecords.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground" data-testid="text-no-fee-records">
              {t("common.noData")}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("common.branch")}</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>{t("common.status")}</TableHead>
                  <TableHead>{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRecords.map((record) => (
                  <TableRow key={record.id} data-testid={`row-fee-record-${record.id}`}>
                    <TableCell className="font-medium">{record.studentName}</TableCell>
                    <TableCell>{record.branchName}</TableCell>
                    <TableCell>₹{record.amount.toLocaleString()}</TableCell>
                    <TableCell>{formatDateDDMMYYYY(record.dueDate)}</TableCell>
                    <TableCell>
                      <Badge variant={feeStatusVariant(record.status)}>
                        {record.status === "paid"
                          ? t("common.paid")
                          : record.status === "overdue"
                            ? t("common.overdue")
                            : t("common.unpaid")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {record.status !== "paid" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedFeeRecord(record);
                            setMarkPaidDialogOpen(true);
                          }}
                          data-testid={`button-mark-paid-${record.id}`}
                        >
                          <CheckCircle className="mr-1 h-4 w-4" />
                          {t("common.paid")}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={markPaidDialogOpen} onOpenChange={setMarkPaidDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Fee as Paid</DialogTitle>
            <DialogDescription>
              Confirm payment for {selectedFeeRecord?.studentName} - ₹
              {selectedFeeRecord?.amount.toLocaleString()}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setMarkPaidDialogOpen(false)}
              data-testid="button-cancel-mark-paid"
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => selectedFeeRecord && markPaidMutation.mutate(selectedFeeRecord.id)}
              disabled={markPaidMutation.isPending}
              data-testid="button-confirm-mark-paid"
            >
              {markPaidMutation.isPending ? t("common.loading") : "Confirm Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
