import { useEffect, useState, useCallback, useRef } from "react";
import { toast } from "sonner";
import {
  IndianRupee,
  Clock,
  AlertTriangle,
  Search,
  CheckCircle2,
  Loader2,
  UserPlus,
  Filter,
  ChevronLeft,
  ChevronRight,
  CreditCard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "@/i18n";
import { useFeeStore } from "@/stores/feeStore";
import type { FeeRecord, FeePlan } from "@/stores/feeStore";
import { api } from "@/api";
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

function monthYearLabel(m: number, y: number): string {
  return `${MONTHS[m - 1] ?? "Unknown"} ${y}`;
}

function getStatusBadge(status: string) {
  switch (status) {
    case "paid":
      return <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border-0 shadow-sm shadow-emerald-500/10">Paid</Badge>;
    case "overdue":
      return <Badge className="bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 border-0 shadow-sm shadow-red-500/10 animate-pulse">Overdue</Badge>;
    default:
      return <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 border-0 shadow-sm shadow-amber-500/10">Pending</Badge>;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Animated Counter Component
// ═══════════════════════════════════════════════════════════════════════════════

function AnimatedNumber({ value, prefix = "" }: { value: number; prefix?: string }) {
  const [display, setDisplay] = useState(0);
  const ref = useRef<number | null>(null);

  useEffect(() => {
    if (ref.current !== null) cancelAnimationFrame(ref.current);
    const start = display;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 800;
    const startTime = performance.now();
    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + diff * eased));
      if (progress < 1) ref.current = requestAnimationFrame(step);
    };
    ref.current = requestAnimationFrame(step);
    return () => { if (ref.current !== null) cancelAnimationFrame(ref.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <>{prefix}{new Intl.NumberFormat("en-IN").format(display)}</>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main Page
// ═══════════════════════════════════════════════════════════════════════════════

export default function FeeDashboard() {
  const { t } = useTranslation();
  const { showError } = useError();
  const feeRecords = useFeeStore((s) => s.feeRecords);
  const feeRecordsTotal = useFeeStore((s) => s.feeRecordsTotal);
  const recordsLoading = useFeeStore((s) => s.feeRecordsLoading);
  const fetchFeeRecords = useFeeStore((s) => s.fetchFeeRecords);
  const markFeePaid = useFeeStore((s) => s.markFeePaid);
  const assignFeePlan = useFeeStore((s) => s.assignFeePlan);
  const feeReport = useFeeStore((s) => s.feeReport);
  const reportLoading = useFeeStore((s) => s.feeReportLoading);
  const fetchFeeReport = useFeeStore((s) => s.fetchFeeReport);
  const fetchFeePlans = useFeeStore((s) => s.fetchFeePlans);
  const feePlans = useFeeStore((s) => s.feePlans);

  const now = new Date();
  const [filterMonth, setFilterMonth] = useState(String(now.getMonth() + 1));
  const [filterYear, setFilterYear] = useState(String(now.getFullYear()));
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterBranch, setFilterBranch] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const limit = 20;

  // Mark as paid dialog
  const [markingFee, setMarkingFee] = useState<FeeRecord | null>(null);
  const [paidAmount, setPaidAmount] = useState("");
  const [paidDate, setPaidDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [markingSubmitting, setMarkingSubmitting] = useState(false);

  // Assign fee plan dialog
  const [showAssign, setShowAssign] = useState(false);
  const [assignStudentSearch, setAssignStudentSearch] = useState("");
  const [assignStudents, setAssignStudents] = useState<{ id: number; name: string; email: string }[]>([]);
  const [assignStudentId, setAssignStudentId] = useState("");
  const [assignPlanId, setAssignPlanId] = useState("");
  const [assignStartMonth, setAssignStartMonth] = useState(String(now.getMonth() + 1));
  const [assignStartYear, setAssignStartYear] = useState(String(now.getFullYear()));
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [studentsLoading, setStudentsLoading] = useState(false);

  // Branches
  const [branchList, setBranchList] = useState<{ id: number; name: string }[]>([]);

  // Fetch data
  useEffect(() => {
    void fetchFeeReport(Number(filterMonth), Number(filterYear));
  }, [fetchFeeReport, filterMonth, filterYear]);

  useEffect(() => {
    const params: Record<string, string | number> = {
      page,
      limit,
      month: filterMonth,
      year: filterYear,
    };
    if (filterStatus !== "all") params.status = filterStatus;
    if (filterBranch !== "all") params.branch_id = filterBranch;
    if (searchQuery.trim()) params.search = searchQuery.trim();
    void fetchFeeRecords(params);
  }, [fetchFeeRecords, page, filterMonth, filterYear, filterStatus, filterBranch, searchQuery]);

  useEffect(() => {
    void fetchFeePlans();
    // Fetch branches
    api<{ id: number; name: string }[]>("/admin/branches")
      .then((data) => setBranchList(data ?? []))
      .catch(() => setBranchList([]));
  }, [fetchFeePlans]);

  // Search students for assign dialog
  useEffect(() => {
    if (!showAssign) return;
    setStudentsLoading(true);
    const params = new URLSearchParams({ role: "student", limit: "100" });
    if (assignStudentSearch.trim()) params.set("search", assignStudentSearch.trim());
    api<{ data: { id: number; name: string; email: string }[] }>(`/admin/users?${params}`)
      .then((res) => setAssignStudents(res?.data ?? []))
      .catch(() => setAssignStudents([]))
      .finally(() => setStudentsLoading(false));
  }, [showAssign, assignStudentSearch]);

  const totalPages = Math.max(1, Math.ceil(feeRecordsTotal / limit));

  // Mark as paid
  const handleMarkPaid = useCallback(async () => {
    if (!markingFee) return;
    setMarkingSubmitting(true);
    try {
      await markFeePaid(markingFee.id, {
        amount_paid: Number(paidAmount),
        paid_date: paidDate,
      });
      toast.success(`Fee marked as paid for ${markingFee.student_name}`);
      setMarkingFee(null);
      // Refresh
      const params: Record<string, string | number> = { page, limit, month: filterMonth, year: filterYear };
      if (filterStatus !== "all") params.status = filterStatus;
      if (filterBranch !== "all") params.branch_id = filterBranch;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      void fetchFeeRecords(params);
      void fetchFeeReport(Number(filterMonth), Number(filterYear));
    } catch (err) {
      showError(err, `PUT /admin/fees/${markingFee.id}/mark-paid`);
    } finally {
      setMarkingSubmitting(false);
    }
  }, [markingFee, paidAmount, paidDate, markFeePaid, fetchFeeRecords, fetchFeeReport, page, filterMonth, filterYear, filterStatus, filterBranch, searchQuery, showError]);

  // Assign fee plan
  const handleAssign = useCallback(async () => {
    if (!assignStudentId || !assignPlanId) return;
    setAssignSubmitting(true);
    try {
      await assignFeePlan(Number(assignStudentId), {
        fee_plan_id: Number(assignPlanId),
        start_month: Number(assignStartMonth),
        start_year: Number(assignStartYear),
      });
      toast.success("Fee plan assigned successfully!");
      setShowAssign(false);
      setAssignStudentId("");
      setAssignPlanId("");
      // Refresh
      const params: Record<string, string | number> = { page, limit, month: filterMonth, year: filterYear };
      void fetchFeeRecords(params);
      void fetchFeeReport(Number(filterMonth), Number(filterYear));
    } catch (err) {
      showError(err, `POST /admin/students/${assignStudentId}/assign-fee-plan`);
    } finally {
      setAssignSubmitting(false);
    }
  }, [assignStudentId, assignPlanId, assignStartMonth, assignStartYear, assignFeePlan, fetchFeeRecords, fetchFeeReport, page, filterMonth, filterYear, showError]);

  const summary = feeReport?.summary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <CreditCard className="w-5 h-5 text-white" />
            </div>
            <span className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
              {t("fees.feeManagement")}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1 ml-12">
            Track and manage student fee payments
          </p>
        </div>
        <Button
          onClick={() => setShowAssign(true)}
          variant="outline"
          className="gap-2 border-primary/30 hover:border-primary/50 hover:bg-primary/5"
        >
          <UserPlus className="w-4 h-4" />
          Assign Fee Plan
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Collected */}
        <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-card p-6 shadow-sm transition-all duration-300 hover:shadow-lg group">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-emerald-600" />
          <div className="absolute -top-10 -right-10 w-28 h-28 bg-emerald-500/5 rounded-full transition-transform duration-500 group-hover:scale-150" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">Total Collected</p>
            </div>
            <p className="text-3xl font-black text-foreground tracking-tight">
              {reportLoading ? <Skeleton className="h-9 w-32" /> : <AnimatedNumber value={summary?.total_collected ?? 0} prefix="₹" />}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{monthYearLabel(Number(filterMonth), Number(filterYear))}</p>
          </div>
        </div>

        {/* Pending */}
        <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-card p-6 shadow-sm transition-all duration-300 hover:shadow-lg group">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-400 to-amber-600" />
          <div className="absolute -top-10 -right-10 w-28 h-28 bg-amber-500/5 rounded-full transition-transform duration-500 group-hover:scale-150" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center">
                <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">Total Pending</p>
            </div>
            <p className="text-3xl font-black text-foreground tracking-tight">
              {reportLoading ? <Skeleton className="h-9 w-32" /> : <AnimatedNumber value={summary?.total_pending ?? 0} prefix="₹" />}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{monthYearLabel(Number(filterMonth), Number(filterYear))}</p>
          </div>
        </div>

        {/* Overdue */}
        <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-card p-6 shadow-sm transition-all duration-300 hover:shadow-lg group">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-400 to-red-600" />
          <div className="absolute -top-10 -right-10 w-28 h-28 bg-red-500/5 rounded-full transition-transform duration-500 group-hover:scale-150" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">Total Overdue</p>
            </div>
            <p className="text-3xl font-black text-foreground tracking-tight">
              {reportLoading ? <Skeleton className="h-9 w-32" /> : <AnimatedNumber value={summary?.total_overdue ?? 0} prefix="₹" />}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{monthYearLabel(Number(filterMonth), Number(filterYear))}</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-border/50 bg-card p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-medium text-muted-foreground">Filters</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Branch */}
          <Select value={filterBranch} onValueChange={(v) => { setFilterBranch(v); setPage(1); }}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Branch" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Branches</SelectItem>
              {branchList.map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Month */}
          <Select value={filterMonth} onValueChange={(v) => { setFilterMonth(v); setPage(1); }}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => (
                <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Year */}
          <Select value={filterYear} onValueChange={(v) => { setFilterYear(v); setPage(1); }}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[2024, 2025, 2026].map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Status */}
          <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
            </SelectContent>
          </Select>

          {/* Search */}
          <div className="relative col-span-2 sm:col-span-1 lg:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              placeholder="Search student..."
              className="pl-9 h-10"
            />
          </div>
        </div>
      </div>

      {/* Fee Records Table */}
      <div className="rounded-2xl border border-border/50 overflow-hidden bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="font-semibold">Student</TableHead>
              <TableHead className="font-semibold hidden sm:table-cell">Branch</TableHead>
              <TableHead className="font-semibold hidden md:table-cell">Batch</TableHead>
              <TableHead className="font-semibold">Month/Year</TableHead>
              <TableHead className="font-semibold text-right">Due</TableHead>
              <TableHead className="font-semibold text-right hidden sm:table-cell">Paid</TableHead>
              <TableHead className="font-semibold">Status</TableHead>
              <TableHead className="font-semibold hidden lg:table-cell">Due Date</TableHead>
              <TableHead className="font-semibold text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recordsLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 9 }).map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : feeRecords.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                  No fee records found for the selected filters.
                </TableCell>
              </TableRow>
            ) : (
              feeRecords.map((rec) => (
                <TableRow key={rec.id} className="group hover:bg-muted/20 transition-colors">
                  <TableCell className="font-medium">{rec.student_name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground hidden sm:table-cell">{rec.branch_name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground hidden md:table-cell">{rec.batch_name ?? "—"}</TableCell>
                  <TableCell className="text-sm">{monthYearLabel(rec.month, rec.year)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatINR(rec.amount_due)}</TableCell>
                  <TableCell className="text-right hidden sm:table-cell">{formatINR(rec.amount_paid ?? 0)}</TableCell>
                  <TableCell>{getStatusBadge(rec.status)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground hidden lg:table-cell">{rec.due_date ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    {rec.status !== "paid" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => {
                          setMarkingFee(rec);
                          setPaidAmount(String(rec.amount_due));
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Paid
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        {feeRecordsTotal > limit && (
          <div className="flex items-center justify-between p-4 border-t border-border/50">
            <p className="text-sm text-muted-foreground">
              Showing {(page - 1) * limit + 1}–{Math.min(page * limit, feeRecordsTotal)} of {feeRecordsTotal}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm font-medium">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Mark as Paid Dialog */}
      <Dialog open={!!markingFee} onOpenChange={(o) => { if (!o) setMarkingFee(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              Mark Fee as Paid
            </DialogTitle>
            <DialogDescription>
              {markingFee
                ? `Mark payment for ${markingFee.student_name} — ${monthYearLabel(markingFee.month, markingFee.year)}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Amount Paid (₹)</Label>
              <Input
                type="number"
                min={0}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="space-y-2">
              <Label>Payment Date</Label>
              <Input
                type="date"
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                className="h-11"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMarkingFee(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => void handleMarkPaid()}
              disabled={markingSubmitting || !paidAmount}
              className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {markingSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Confirm Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Fee Plan Dialog */}
      <Dialog open={showAssign} onOpenChange={setShowAssign}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-primary" />
              Assign Fee Plan to Student
            </DialogTitle>
            <DialogDescription>
              Select a student and fee plan to generate fee records.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Student search */}
            <div className="space-y-2">
              <Label>Student</Label>
              <Input
                placeholder="Search student by name..."
                value={assignStudentSearch}
                onChange={(e) => setAssignStudentSearch(e.target.value)}
                className="mb-2"
              />
              {studentsLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <Select value={assignStudentId || "pick_student"} onValueChange={(v) => setAssignStudentId(v === "pick_student" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder="Select Student" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pick_student" disabled>Select Student</SelectItem>
                    {assignStudents.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name} ({s.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Fee Plan */}
            <div className="space-y-2">
              <Label>Fee Plan</Label>
              <Select value={assignPlanId || "pick_plan"} onValueChange={(v) => setAssignPlanId(v === "pick_plan" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select Fee Plan" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pick_plan" disabled>Select Fee Plan</SelectItem>
                  {feePlans.filter((p) => p.isActive).map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name} — {formatINR(p.amount)} ({p.planType})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Start Month/Year */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Start Month</Label>
                <Select value={assignStartMonth} onValueChange={setAssignStartMonth}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m, i) => (
                      <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Start Year</Label>
                <Select value={assignStartYear} onValueChange={setAssignStartYear}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[2024, 2025, 2026].map((y) => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssign(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => void handleAssign()}
              disabled={assignSubmitting || !assignStudentId || !assignPlanId}
              className="gap-2"
            >
              {assignSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Assign Plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
