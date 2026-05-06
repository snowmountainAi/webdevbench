import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/auth";
import { api } from "@/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import {
  IndianRupee,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Search,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Receipt,
  Loader2,
  FileText,
  Users as UsersIcon,
} from "lucide-react";

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface FeeSummary {
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  totalOverdue: number;
}

interface FeeRecord {
  id: string;
  studentId: string;
  studentName?: string | null;
  branchId?: string | null;
  branchName?: string | null;
  amount: string | number;
  dueDate: string;
  month: number;
  year: number;
  status: "pending" | "paid" | "overdue" | "partially_paid";
  paidAt?: string | null;
  paidAmount?: number | null;
  markedBy?: string | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface Branch {
  id: string;
  name: string;
}

interface Student {
  id: string;
  fullName?: string;
  name?: string;
  email?: string;
  branchId?: string;
}

interface PaymentInfo {
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  upiId?: string;
  accountHolderName?: string;
}

interface PaginatedFees {
  data: FeeRecord[];
  total: number;
  page: number;
  limit: number;
}

interface StudentSummary {
  totalDue: string;
  totalPaid: string;
  outstandingBalance: string;
  fees: FeeRecord[];
}

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const MONTHS = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: 4 }, (_, i) => ({
  value: String(currentYear - 2 + i),
  label: String(currentYear - 2 + i),
}));

const PAGE_LIMIT = 20;

// ─── UTILITY FUNCTIONS ───────────────────────────────────────────────────────

const formatCurrency = (amount: number | string | undefined | null): string => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
};

const formatDate = (dateStr: string | undefined | null): string => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-GB");
  } catch {
    return "—";
  }
};

const getMonthLabel = (month: number): string => {
  return MONTHS.find((m) => m.value === String(month))?.label ?? String(month);
};

const getStudentDisplayName = (s: Student): string => {
  return s.fullName ?? s.name ?? s.email ?? "Unknown";
};

// ─── ANIMATED COUNTER HOOK ──────────────────────────────────────────────────

function useAnimatedCounter(target: number, duration = 1200): number {
  const [value, setValue] = useState(0);
  const prevTarget = useRef(0);

  useEffect(() => {
    if (target === prevTarget.current) return;
    const startVal = prevTarget.current;
    prevTarget.current = target;

    const startTime = performance.now();
    let frameId: number;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(startVal + (target - startVal) * eased));

      if (progress < 1) {
        frameId = requestAnimationFrame(animate);
      }
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  return value;
}

// ─── ANIMATED STAT CARD ─────────────────────────────────────────────────────

function StatCard({
  title,
  value,
  icon: Icon,
  gradient,
  shadowColor,
  loading,
}: {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  gradient: string;
  shadowColor: string;
  loading?: boolean;
}) {
  const animatedValue = useAnimatedCounter(value);

  if (loading) {
    return (
      <div className="rounded-2xl p-6 bg-muted animate-pulse h-[130px]">
        <Skeleton className="h-4 w-24 mb-3 bg-muted-foreground/10" />
        <Skeleton className="h-9 w-32 bg-muted-foreground/10" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl p-6 text-white transition-all duration-300 hover:scale-[1.02] cursor-default",
        gradient,
        shadowColor
      )}
    >
      <div className="absolute top-0 right-0 translate-x-4 -translate-y-4">
        <Icon className="h-24 w-24 opacity-[0.15]" />
      </div>
      <div className="relative z-10">
        <p className="text-sm font-medium text-white/80 tracking-wide uppercase">
          {title}
        </p>
        <p className="text-3xl font-bold mt-1 tabular-nums">
          {formatCurrency(animatedValue)}
        </p>
      </div>
    </div>
  );
}

// ─── STATUS BADGE ───────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { classes: string; label: string }> = {
    paid: {
      classes:
        "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800",
      label: "Paid",
    },
    pending: {
      classes:
        "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800",
      label: "Pending",
    },
    overdue: {
      classes:
        "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800",
      label: "Overdue",
    },
    partially_paid: {
      classes:
        "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800",
      label: "Partial",
    },
  };

  const c = config[status] ?? config.pending;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider",
        c.classes
      )}
    >
      {c.label}
    </span>
  );
}

// ─── COPY BUTTON ────────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <Button variant="ghost" size="sm" onClick={handleCopy} className="h-7 w-7 p-0 shrink-0">
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-500" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-muted-foreground" />
      )}
    </Button>
  );
}

// ─── ERROR DISPLAY MODAL ────────────────────────────────────────────────────

function ErrorModal({
  open,
  onClose,
  error,
}: {
  open: boolean;
  onClose: () => void;
  error: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(error);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            API Error
          </DialogTitle>
          <DialogDescription>
            To fix this error, please copy and paste this error in the coding agent chat.
          </DialogDescription>
        </DialogHeader>
        <Textarea readOnly value={error} className="min-h-[200px] font-mono text-xs" />
        <DialogFooter>
          <Button variant="outline" onClick={handleCopy}>
            {copied ? (
              <><Check className="h-4 w-4 mr-2" /> Copied</>
            ) : (
              <><Copy className="h-4 w-4 mr-2" /> Copy Error</>
            )}
          </Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── EMPTY STATE ────────────────────────────────────────────────────────────

function EmptyState({ message, description }: { message: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="rounded-full bg-muted p-6 mb-4">
        <Receipt className="h-10 w-10 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold text-foreground">{message}</h3>
      {description && (
        <p className="text-sm text-muted-foreground mt-1 max-w-sm">{description}</p>
      )}
    </div>
  );
}

// ─── SAFE API WRAPPER ───────────────────────────────────────────────────────

async function safeApi<T>(
  path: string,
  opts?: RequestInit
): Promise<{ data?: T; error?: string }> {
  try {
    const result = await api<T>(path, undefined, opts ?? {});
    return { data: result };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { error: `${opts?.method ?? "GET"} ${path}\nError: ${message}` };
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN FEE VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function AdminFeeView() {
  const [summary, setSummary] = useState<FeeSummary>({
    totalBilled: 0,
    totalCollected: 0,
    totalPending: 0,
    totalOverdue: 0,
  });
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo>({});
  const [totalFees, setTotalFees] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Filters
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  // Loading
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingFees, setLoadingFees] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Dialogs
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedFee, setSelectedFee] = useState<FeeRecord | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Search debounce
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch branches once
  useEffect(() => {
    (async () => {
      const { data } = await safeApi<{ data: Branch[] }>("/api/branches");
      if (data) setBranches(data?.data ?? []);
    })();
  }, []);

  // Fetch payment info once
  useEffect(() => {
    (async () => {
      const { data } = await safeApi<PaymentInfo>("/api/fees/payment-info");
      if (data) setPaymentInfo(data);
    })();
  }, []);

  // Fetch summary
  const fetchSummary = useCallback(async () => {
    setLoadingSummary(true);
    const params = new URLSearchParams();
    if (branchFilter !== "all") params.set("branch_id", branchFilter);
    if (monthFilter !== "all") params.set("month", monthFilter);
    if (yearFilter !== "all") params.set("year", yearFilter);
    const url = `/api/fees/summary${params.toString() ? `?${params}` : ""}`;
    const { data } = await safeApi<Record<string, unknown>>(url);
    if (data) {
      setSummary({
        totalBilled: Number(data.totalBilled) || 0,
        totalCollected: Number(data.totalCollected) || 0,
        totalPending: Number(data.totalPending) || 0,
        totalOverdue: Number(data.totalOverdue) || 0,
      });
    }
    setLoadingSummary(false);
  }, [branchFilter, monthFilter, yearFilter]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  // Fetch fees list
  const fetchFees = useCallback(async () => {
    setLoadingFees(true);
    const params = new URLSearchParams();
    if (branchFilter !== "all") params.set("branch_id", branchFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (monthFilter !== "all") params.set("month", monthFilter);
    if (yearFilter !== "all") params.set("year", yearFilter);
    if (debouncedSearch) params.set("search", debouncedSearch);
    params.set("page", String(page));
    params.set("limit", String(PAGE_LIMIT));

    const { data, error } = await safeApi<PaginatedFees>(`/api/fees?${params}`);
    if (error) {
      setFees([]);
    } else if (data) {
      setFees(data.data ?? []);
      setTotalFees(Number(data.total) || 0);
      setTotalPages(Math.max(1, Math.ceil((Number(data.total) || 0) / PAGE_LIMIT)));
    }
    setLoadingFees(false);
  }, [branchFilter, statusFilter, monthFilter, yearFilter, debouncedSearch, page]);

  useEffect(() => {
    fetchFees();
  }, [fetchFees]);

  // Reset page on filter change
  useEffect(() => {
    setPage(1);
  }, [branchFilter, statusFilter, monthFilter, yearFilter, debouncedSearch]);

  // Fetch students by branch
  const fetchStudentsByBranch = useCallback(async (branchId?: string) => {
    setLoadingStudents(true);
    const params = new URLSearchParams({ role: "student" });
    if (branchId && branchId !== "all") params.set("branch_id", branchId);
    const { data } = await safeApi<{ data: Student[] }>(`/api/users?${params}`);
    if (data) setStudents(data?.data ?? []);
    setLoadingStudents(false);
  }, []);

  // Check overdue
  const handleCheckOverdue = async () => {
    setSubmitting(true);
    const { data, error } = await safeApi<{ updatedCount?: number }>(
      "/api/fees/check-overdue",
      { method: "POST" }
    );
    if (error) {
      setApiError(error);
    } else {
      toast.success(`${data?.updatedCount ?? 0} fee(s) marked as overdue`);
      fetchFees();
      fetchSummary();
    }
    setSubmitting(false);
  };

  // Delete fee
  const handleDeleteFee = async () => {
    if (!selectedFee) return;
    setSubmitting(true);
    const { error } = await safeApi(`/api/fees/${selectedFee.id}`, { method: "DELETE" });
    if (error) {
      setApiError(error);
    } else {
      toast.success("Fee deleted successfully");
      fetchFees();
      fetchSummary();
    }
    setSubmitting(false);
    setShowDeleteDialog(false);
    setSelectedFee(null);
  };

  const refreshAll = () => {
    fetchFees();
    fetchSummary();
  };

  const startIdx = (page - 1) * PAGE_LIMIT + 1;
  const endIdx = Math.min(page * PAGE_LIMIT, totalFees);

  return (
    <div className="space-y-6">
      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <StatCard
          title="Total Billed"
          value={summary.totalBilled}
          icon={IndianRupee}
          gradient="bg-gradient-to-br from-blue-500 to-indigo-600"
          shadowColor="shadow-lg shadow-blue-500/25"
          loading={loadingSummary}
        />
        <StatCard
          title="Total Collected"
          value={summary.totalCollected}
          icon={CheckCircle2}
          gradient="bg-gradient-to-br from-emerald-500 to-green-600"
          shadowColor="shadow-lg shadow-emerald-500/25"
          loading={loadingSummary}
        />
        <StatCard
          title="Total Pending"
          value={summary.totalPending}
          icon={Clock}
          gradient="bg-gradient-to-br from-amber-500 to-orange-500"
          shadowColor="shadow-lg shadow-amber-500/25"
          loading={loadingSummary}
        />
        <StatCard
          title="Total Overdue"
          value={summary.totalOverdue}
          icon={AlertTriangle}
          gradient="bg-gradient-to-br from-red-500 to-rose-600"
          shadowColor="shadow-lg shadow-red-500/25"
          loading={loadingSummary}
        />
      </div>

      {/* Filters */}
      <Card className="border-border/50">
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-auto min-w-[160px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Branch</Label>
              <Select value={branchFilter} onValueChange={setBranchFilter}>
                <SelectTrigger className="h-9"><SelectValue placeholder="All Branches" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-full sm:w-auto min-w-[140px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9"><SelectValue placeholder="All Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                  <SelectItem value="partially_paid">Partially Paid</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="w-full sm:w-auto min-w-[130px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Month</Label>
              <Select value={monthFilter} onValueChange={setMonthFilter}>
                <SelectTrigger className="h-9"><SelectValue placeholder="All Months" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Months</SelectItem>
                  {MONTHS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-full sm:w-auto min-w-[110px]">
              <Label className="text-xs text-muted-foreground mb-1 block">Year</Label>
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger className="h-9"><SelectValue placeholder="All Years" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Years</SelectItem>
                  {YEARS.map((y) => (
                    <SelectItem key={y.value} value={y.value}>{y.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-full sm:w-auto min-w-[200px] flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">Search</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search student name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>
            </div>

            <div className="flex gap-2 ml-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCheckOverdue}
                disabled={submitting}
                className="border-destructive/30 text-destructive hover:bg-destructive/10"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 mr-1.5" />
                )}
                Check Overdue
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setShowCreateDialog(true);
                  fetchStudentsByBranch(branchFilter !== "all" ? branchFilter : undefined);
                }}
                className="bg-gradient-to-r from-primary to-primary/80 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Create Fee
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fees Table */}
      <Card className="border-border/50 overflow-hidden">
        <CardContent className="p-0">
          {loadingFees ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : fees.length === 0 ? (
            <EmptyState message="No fees found" description="Try adjusting your filters or create a new fee record." />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="font-semibold">Student</TableHead>
                      <TableHead className="font-semibold">Period</TableHead>
                      <TableHead className="font-semibold text-right">Amount</TableHead>
                      <TableHead className="font-semibold">Due Date</TableHead>
                      <TableHead className="font-semibold">Status</TableHead>
                      <TableHead className="font-semibold">Paid Date</TableHead>
                      <TableHead className="font-semibold text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fees.map((fee) => (
                      <TableRow key={fee.id} className="hover:bg-muted/50 transition-colors">
                        <TableCell className="font-medium">{fee.studentName ?? "—"}</TableCell>
                        <TableCell>{getMonthLabel(fee.month)} {fee.year}</TableCell>
                        <TableCell className="text-right font-semibold">{formatCurrency(fee.amount)}</TableCell>
                        <TableCell>{formatDate(fee.dueDate)}</TableCell>
                        <TableCell><StatusBadge status={fee.status} /></TableCell>
                        <TableCell>{formatDate(fee.paidAt)}</TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-1">
                            {fee.status !== "paid" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                                onClick={() => { setSelectedFee(fee); setShowPaymentDialog(true); }}
                                title="Mark Payment"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                              onClick={() => { setSelectedFee(fee); setShowEditDialog(true); }}
                              title="Edit Fee"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            {fee.status === "pending" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-red-500 hover:text-red-600 hover:bg-red-50"
                                onClick={() => { setSelectedFee(fee); setShowDeleteDialog(true); }}
                                title="Delete Fee"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden p-4 space-y-3">
                {fees.map((fee) => (
                  <Card key={fee.id} className="border-border/50 hover:border-border transition-colors">
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">{fee.studentName ?? "—"}</span>
                        <StatusBadge status={fee.status} />
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-sm text-muted-foreground">
                        <span>Period: {getMonthLabel(fee.month)} {fee.year}</span>
                        <span>Amount: {formatCurrency(fee.amount)}</span>
                        <span>Due: {formatDate(fee.dueDate)}</span>
                        {fee.paidAt ? <span>Paid on: {formatDate(fee.paidAt)}</span> : null}
                      </div>
                      <Separator />
                      <div className="flex justify-end gap-1">
                        {fee.status !== "paid" && (
                          <Button variant="ghost" size="sm" className="text-emerald-600" onClick={() => { setSelectedFee(fee); setShowPaymentDialog(true); }}>
                            <CheckCircle2 className="h-4 w-4 mr-1" /> Pay
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="text-blue-600" onClick={() => { setSelectedFee(fee); setShowEditDialog(true); }}>
                          <Pencil className="h-4 w-4 mr-1" /> Edit
                        </Button>
                        {fee.status === "pending" && (
                          <Button variant="ghost" size="sm" className="text-red-500" onClick={() => { setSelectedFee(fee); setShowDeleteDialog(true); }}>
                            <Trash2 className="h-4 w-4 mr-1" /> Delete
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between px-6 py-4 border-t border-border/50 bg-muted/20">
                <p className="text-sm text-muted-foreground">
                  Showing {totalFees > 0 ? startIdx : 0}–{endIdx} of {totalFees}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                  </Button>
                  <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Fee Dialog */}
      <CreateFeeDialog
        open={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        branches={branches}
        students={students}
        loadingStudents={loadingStudents}
        fetchStudentsByBranch={fetchStudentsByBranch}
        onSuccess={refreshAll}
        setApiError={setApiError}
      />

      {/* Mark Payment Dialog */}
      <MarkPaymentDialog
        open={showPaymentDialog}
        onClose={() => { setShowPaymentDialog(false); setSelectedFee(null); }}
        fee={selectedFee}
        paymentInfo={paymentInfo}
        onSuccess={refreshAll}
        setApiError={setApiError}
      />

      {/* Edit Fee Dialog */}
      <EditFeeDialog
        open={showEditDialog}
        onClose={() => { setShowEditDialog(false); setSelectedFee(null); }}
        fee={selectedFee}
        onSuccess={refreshAll}
        setApiError={setApiError}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" /> Delete Fee Record
            </DialogTitle>
            <DialogDescription>This action cannot be undone. Are you sure?</DialogDescription>
          </DialogHeader>
          {selectedFee && (
            <div className="rounded-lg bg-muted/50 p-4 space-y-1 text-sm">
              <p><span className="text-muted-foreground">Student:</span> <strong>{selectedFee.studentName ?? "—"}</strong></p>
              <p><span className="text-muted-foreground">Amount:</span> <strong>{formatCurrency(selectedFee.amount)}</strong></p>
              <p><span className="text-muted-foreground">Period:</span> {getMonthLabel(selectedFee.month)} {selectedFee.year}</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowDeleteDialog(false); setSelectedFee(null); }}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteFee} disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ErrorModal open={!!apiError} onClose={() => setApiError(null)} error={apiError ?? ""} />
    </div>
  );
}

// ─── CREATE FEE DIALOG ──────────────────────────────────────────────────────

function CreateFeeDialog({
  open, onClose, branches, students, loadingStudents, fetchStudentsByBranch, onSuccess, setApiError,
}: {
  open: boolean;
  onClose: () => void;
  branches: Branch[];
  students: Student[];
  loadingStudents: boolean;
  fetchStudentsByBranch: (branchId?: string) => Promise<void>;
  onSuccess: () => void;
  setApiError: (e: string | null) => void;
}) {
  const [tab, setTab] = useState("single");
  const [submitting, setSubmitting] = useState(false);

  // Single form
  const [singleBranch, setSingleBranch] = useState("none");
  const [singleStudent, setSingleStudent] = useState("none");
  const [singleAmount, setSingleAmount] = useState("");
  const [singleDueDate, setSingleDueDate] = useState("");
  const [singleMonth, setSingleMonth] = useState("none");
  const [singleYear, setSingleYear] = useState("none");
  const [singleNotes, setSingleNotes] = useState("");

  // Bulk form
  const [bulkBranch, setBulkBranch] = useState("none");
  const [bulkSelectedStudents, setBulkSelectedStudents] = useState<string[]>([]);
  const [bulkAmount, setBulkAmount] = useState("");
  const [bulkDueDate, setBulkDueDate] = useState("");
  const [bulkMonth, setBulkMonth] = useState("none");
  const [bulkYear, setBulkYear] = useState("none");
  const [bulkNotes, setBulkNotes] = useState("");

  const resetForm = () => {
    setSingleBranch("none"); setSingleStudent("none"); setSingleAmount(""); setSingleDueDate("");
    setSingleMonth("none"); setSingleYear("none"); setSingleNotes("");
    setBulkBranch("none"); setBulkSelectedStudents([]); setBulkAmount(""); setBulkDueDate("");
    setBulkMonth("none"); setBulkYear("none"); setBulkNotes(""); setTab("single");
  };

  const handleClose = () => { resetForm(); onClose(); };

  useEffect(() => {
    if (singleBranch && singleBranch !== "none") fetchStudentsByBranch(singleBranch);
  }, [singleBranch, fetchStudentsByBranch]);

  useEffect(() => {
    if (bulkBranch && bulkBranch !== "none") {
      fetchStudentsByBranch(bulkBranch);
      setBulkSelectedStudents([]);
    }
  }, [bulkBranch, fetchStudentsByBranch]);

  const toggleStudent = (id: string) => {
    setBulkSelectedStudents((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleSingleSubmit = async () => {
    if (singleStudent === "none" || !singleAmount || singleMonth === "none" || singleYear === "none" || singleBranch === "none" || !singleDueDate) {
      toast.error("Please fill all required fields");
      return;
    }
    if (Number(singleAmount) <= 0) { toast.error("Amount must be greater than 0"); return; }
    setSubmitting(true);
    const { error } = await safeApi("/api/fees", {
      method: "POST",
      body: JSON.stringify({
        student_id: singleStudent,
        branch_id: singleBranch,
        amount: Number(singleAmount),
        due_date: singleDueDate,
        month: Number(singleMonth),
        year: Number(singleYear),
        notes: singleNotes || undefined,
      }),
    });
    if (error) { setApiError(error); } else { toast.success("Fee created successfully"); onSuccess(); handleClose(); }
    setSubmitting(false);
  };

  const handleBulkSubmit = async () => {
    if (bulkSelectedStudents.length === 0 || !bulkAmount || bulkMonth === "none" || bulkYear === "none" || bulkBranch === "none" || !bulkDueDate) {
      toast.error("Please select students and fill all required fields");
      return;
    }
    if (Number(bulkAmount) <= 0) { toast.error("Amount must be greater than 0"); return; }
    setSubmitting(true);
    const { error } = await safeApi("/api/fees/bulk", {
      method: "POST",
      body: JSON.stringify({
        student_ids: bulkSelectedStudents,
        branch_id: bulkBranch,
        amount: Number(bulkAmount),
        due_date: bulkDueDate,
        month: Number(bulkMonth),
        year: Number(bulkYear),
        notes: bulkNotes || undefined,
      }),
    });
    if (error) { setApiError(error); } else { toast.success(`Fees created for ${bulkSelectedStudents.length} student(s)`); onSuccess(); handleClose(); }
    setSubmitting(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5 text-primary" /> Create Fee
          </DialogTitle>
          <DialogDescription>Create fee records for individual or multiple students.</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="single">Single Fee</TabsTrigger>
            <TabsTrigger value="bulk">Bulk Create</TabsTrigger>
          </TabsList>

          <TabsContent value="single" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm">Branch <span className="text-destructive">*</span></Label>
                <Select value={singleBranch} onValueChange={setSingleBranch}>
                  <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select branch</SelectItem>
                    {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Student <span className="text-destructive">*</span></Label>
                <Select value={singleStudent} onValueChange={setSingleStudent} disabled={singleBranch === "none" || loadingStudents}>
                  <SelectTrigger><SelectValue placeholder={loadingStudents ? "Loading..." : "Select student"} /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select student</SelectItem>
                    {students.map((s) => <SelectItem key={s.id} value={s.id}>{getStudentDisplayName(s)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm">Amount (₹) <span className="text-destructive">*</span></Label>
                <Input type="number" min="1" placeholder="e.g. 5000" value={singleAmount} onChange={(e) => setSingleAmount(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Due Date <span className="text-destructive">*</span></Label>
                <Input type="date" value={singleDueDate} onChange={(e) => setSingleDueDate(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm">Month <span className="text-destructive">*</span></Label>
                <Select value={singleMonth} onValueChange={setSingleMonth}>
                  <SelectTrigger><SelectValue placeholder="Select month" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select month</SelectItem>
                    {MONTHS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Year <span className="text-destructive">*</span></Label>
                <Select value={singleYear} onValueChange={setSingleYear}>
                  <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select year</SelectItem>
                    {YEARS.map((y) => <SelectItem key={y.value} value={y.value}>{y.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Notes (optional)</Label>
              <Textarea placeholder="Any additional notes..." value={singleNotes} onChange={(e) => setSingleNotes(e.target.value)} rows={2} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button onClick={handleSingleSubmit} disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Create Fee
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="bulk" className="space-y-4 mt-4">
            <div className="space-y-1.5">
              <Label className="text-sm">Branch <span className="text-destructive">*</span></Label>
              <Select value={bulkBranch} onValueChange={setBulkBranch}>
                <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select branch</SelectItem>
                  {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {bulkBranch !== "none" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Select Students <span className="text-destructive">*</span></Label>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="select-all"
                      checked={students.length > 0 && bulkSelectedStudents.length === students.length}
                      onCheckedChange={(checked) =>
                        checked === true
                          ? setBulkSelectedStudents(students.map((s) => s.id))
                          : setBulkSelectedStudents([])
                      }
                    />
                    <Label htmlFor="select-all" className="text-xs cursor-pointer">Select All ({students.length})</Label>
                  </div>
                </div>
                {loadingStudents ? (
                  <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
                ) : students.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No students found in this branch.</p>
                ) : (
                  <div className="max-h-[180px] overflow-y-auto border rounded-lg p-2 space-y-1">
                    {students.map((s) => (
                      <div key={s.id} className="flex items-center gap-2 p-1.5 rounded hover:bg-muted/50 transition-colors">
                        <Checkbox id={`student-${s.id}`} checked={bulkSelectedStudents.includes(s.id)} onCheckedChange={() => toggleStudent(s.id)} />
                        <Label htmlFor={`student-${s.id}`} className="text-sm cursor-pointer flex-1">{getStudentDisplayName(s)}</Label>
                      </div>
                    ))}
                  </div>
                )}
                {bulkSelectedStudents.length > 0 && (
                  <p className="text-xs text-primary font-medium">{bulkSelectedStudents.length} student(s) selected</p>
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm">Amount (₹) <span className="text-destructive">*</span></Label>
                <Input type="number" min="1" placeholder="e.g. 5000" value={bulkAmount} onChange={(e) => setBulkAmount(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Due Date <span className="text-destructive">*</span></Label>
                <Input type="date" value={bulkDueDate} onChange={(e) => setBulkDueDate(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm">Month <span className="text-destructive">*</span></Label>
                <Select value={bulkMonth} onValueChange={setBulkMonth}>
                  <SelectTrigger><SelectValue placeholder="Select month" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select month</SelectItem>
                    {MONTHS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Year <span className="text-destructive">*</span></Label>
                <Select value={bulkYear} onValueChange={setBulkYear}>
                  <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select year</SelectItem>
                    {YEARS.map((y) => <SelectItem key={y.value} value={y.value}>{y.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Notes (optional)</Label>
              <Textarea placeholder="Any additional notes..." value={bulkNotes} onChange={(e) => setBulkNotes(e.target.value)} rows={2} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button onClick={handleBulkSubmit} disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Create for {bulkSelectedStudents.length} Student(s)
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

// ─── MARK PAYMENT DIALOG ────────────────────────────────────────────────────

function MarkPaymentDialog({
  open, onClose, fee, paymentInfo, onSuccess, setApiError,
}: {
  open: boolean;
  onClose: () => void;
  fee: FeeRecord | null;
  paymentInfo: PaymentInfo;
  onSuccess: () => void;
  setApiError: (e: string | null) => void;
}) {
  const [paymentType, setPaymentType] = useState("full");
  const [partialAmount, setPartialAmount] = useState("");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setPaymentType("full"); setPartialAmount("");
      setPaidAt(new Date().toISOString().split("T")[0]); setNotes("");
    }
  }, [open]);

  if (!fee) return null;

  const feeAmount = Number(fee.amount) || 0;

  const handleSubmit = async () => {
    setSubmitting(true);
    if (paymentType === "full") {
      const { error } = await safeApi(`/api/fees/${fee.id}/mark-paid`, {
        method: "PUT",
        body: JSON.stringify({ paid_at: paidAt || undefined, notes: notes || undefined }),
      });
      if (error) { setApiError(error); } else { toast.success("Payment marked as complete"); onSuccess(); onClose(); }
    } else {
      const amt = Number(partialAmount);
      if (!amt || amt <= 0) { toast.error("Enter a valid amount"); setSubmitting(false); return; }
      if (amt >= feeAmount) { toast.error("Partial amount must be less than total fee"); setSubmitting(false); return; }
      const { error } = await safeApi(`/api/fees/${fee.id}/mark-partial`, {
        method: "PUT",
        body: JSON.stringify({ amount_paid: amt, paid_at: paidAt || undefined, notes: notes || undefined }),
      });
      if (error) { setApiError(error); } else { toast.success("Partial payment recorded"); onSuccess(); onClose(); }
    }
    setSubmitting(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Record Payment
          </DialogTitle>
          <DialogDescription>Record payment for {fee.studentName ?? "student"}'s fee.</DialogDescription>
        </DialogHeader>

        <div className="rounded-lg bg-muted/50 p-4 space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Student</span><span className="font-medium">{fee.studentName ?? "—"}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Period</span><span>{getMonthLabel(fee.month)} {fee.year}</span></div>
          <Separator className="my-2" />
          <div className="flex justify-between text-base font-semibold"><span>Amount</span><span className="text-primary">{formatCurrency(fee.amount)}</span></div>
        </div>

        <div className="space-y-3">
          <Label className="text-sm font-medium">Payment Type</Label>
          <RadioGroup value={paymentType} onValueChange={setPaymentType} className="flex gap-4">
            <div className="flex items-center gap-2">
              <RadioGroupItem value="full" id="pay-full" />
              <Label htmlFor="pay-full" className="cursor-pointer">Full Payment</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="partial" id="pay-partial" />
              <Label htmlFor="pay-partial" className="cursor-pointer">Partial Payment</Label>
            </div>
          </RadioGroup>
        </div>

        {paymentType === "partial" && (
          <div className="space-y-1.5">
            <Label className="text-sm">Amount Paid (₹) <span className="text-destructive">*</span></Label>
            <Input type="number" min="1" max={feeAmount - 1} placeholder={`Max: ${feeAmount - 1}`} value={partialAmount} onChange={(e) => setPartialAmount(e.target.value)} />
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-sm">Payment Date</Label>
            <Input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm">Notes</Label>
            <Input placeholder="e.g. cash, online..." value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>

        {(paymentInfo.bankName || paymentInfo.upiId) && (
          <div className="rounded-lg border border-border/60 p-4 space-y-2 bg-card">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment Details</p>
            {paymentInfo.bankName && <InfoRow label="Bank" value={paymentInfo.bankName} />}
            {paymentInfo.accountNumber && <InfoRow label="Account No" value={paymentInfo.accountNumber} mono />}
            {paymentInfo.ifscCode && <InfoRow label="IFSC" value={paymentInfo.ifscCode} mono />}
            {paymentInfo.upiId && <InfoRow label="UPI ID" value={paymentInfo.upiId} mono />}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700 text-white">
            {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Confirm Payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── EDIT FEE DIALOG ────────────────────────────────────────────────────────

function EditFeeDialog({
  open, onClose, fee, onSuccess, setApiError,
}: {
  open: boolean;
  onClose: () => void;
  fee: FeeRecord | null;
  onSuccess: () => void;
  setApiError: (e: string | null) => void;
}) {
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [month, setMonth] = useState("none");
  const [year, setYear] = useState("none");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (fee && open) {
      setAmount(String(fee.amount ?? ""));
      setDueDate(fee.dueDate ? fee.dueDate.split("T")[0] : "");
      setMonth(String(fee.month ?? "none"));
      setYear(String(fee.year ?? "none"));
      setNotes(fee.notes ?? "");
    }
  }, [fee, open]);

  if (!fee) return null;

  const handleSubmit = async () => {
    if (!amount || Number(amount) <= 0) { toast.error("Amount must be greater than 0"); return; }
    setSubmitting(true);
    const body: Record<string, unknown> = { amount: Number(amount) };
    if (dueDate) body.due_date = dueDate;
    if (month !== "none") body.month = Number(month);
    if (year !== "none") body.year = Number(year);
    if (notes) body.notes = notes;

    const { error } = await safeApi(`/api/fees/${fee.id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    if (error) { setApiError(error); } else { toast.success("Fee updated successfully"); onSuccess(); onClose(); }
    setSubmitting(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5 text-blue-500" /> Edit Fee
          </DialogTitle>
          <DialogDescription>Update fee details for {fee.studentName ?? "student"}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-sm">Amount (₹) <span className="text-destructive">*</span></Label>
            <Input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm">Due Date</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-sm">Month</Label>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select month</SelectItem>
                  {MONTHS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Year</Label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select year</SelectItem>
                  {YEARS.map((y) => <SelectItem key={y.value} value={y.value}>{y.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm">Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Optional notes..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Update Fee
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PARENT FEE VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function ParentFeeView() {
  const { authState } = useAuth();
  const user = authState?.user;

  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo>({});
  const [outstandingBalance, setOutstandingBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [feesRes, piRes] = await Promise.all([
        safeApi<PaginatedFees>("/api/fees"),
        safeApi<PaymentInfo>("/api/fees/payment-info"),
      ]);
      if (feesRes.data) {
        const list = feesRes.data?.data ?? [];
        setFees(list);
        // Calculate outstanding from fees
        const pending = list.filter((f) => f.status === "pending" || f.status === "overdue" || f.status === "partially_paid");
        const total = pending.reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
        setOutstandingBalance(total);
      }
      if (piRes.data) setPaymentInfo(piRes.data);
      setLoading(false);
    })();
  }, []);

  const overdueCount = fees.filter((f) => f.status === "overdue").length;

  return (
    <div className="space-y-6">
      {overdueCount > 0 && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-red-500 to-rose-600 p-5 text-white shadow-lg shadow-red-500/25">
          <div className="absolute top-0 right-0 translate-x-6 -translate-y-6">
            <AlertTriangle className="h-28 w-28 opacity-10" />
          </div>
          <div className="relative flex items-center gap-3">
            <div className="rounded-full bg-white/20 p-2 animate-pulse">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <p className="font-bold text-lg">{overdueCount} Overdue Fee{overdueCount > 1 ? "s" : ""}</p>
              <p className="text-white/80 text-sm">Please clear your overdue fees immediately to avoid penalties.</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BalanceCard totalOutstanding={outstandingBalance} loading={loading} />
        <PaymentInfoCard paymentInfo={paymentInfo} />
      </div>

      <FeeHistoryTable fees={fees} loading={loading} title="Children's Fee History" />

      <ErrorModal open={!!apiError} onClose={() => setApiError(null)} error={apiError ?? ""} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// STUDENT FEE VIEW
// ═══════════════════════════════════════════════════════════════════════════════

function StudentFeeView() {
  const { authState } = useAuth();
  const user = authState?.user;
  const studentId = user?.id;

  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo>({});
  const [outstandingBalance, setOutstandingBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) return;
    (async () => {
      setLoading(true);
      const [sumRes, piRes] = await Promise.all([
        safeApi<StudentSummary>(`/api/fees/student/${studentId}/summary`),
        safeApi<PaymentInfo>("/api/fees/payment-info"),
      ]);
      if (sumRes.data) {
        setFees(sumRes.data?.fees ?? []);
        setOutstandingBalance(Number(sumRes.data?.outstandingBalance) || 0);
      }
      if (piRes.data) setPaymentInfo(piRes.data);
      setLoading(false);
    })();
  }, [studentId]);

  const overdueCount = fees.filter((f) => f.status === "overdue").length;

  return (
    <div className="space-y-6">
      {overdueCount > 0 && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-red-500 to-rose-600 p-5 text-white shadow-lg shadow-red-500/25">
          <div className="absolute top-0 right-0 translate-x-6 -translate-y-6">
            <AlertTriangle className="h-28 w-28 opacity-10" />
          </div>
          <div className="relative flex items-center gap-3">
            <div className="rounded-full bg-white/20 p-2 animate-pulse">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <p className="font-bold text-lg">{overdueCount} Overdue Fee{overdueCount > 1 ? "s" : ""}</p>
              <p className="text-white/80 text-sm">Please clear your overdue fees immediately.</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BalanceCard totalOutstanding={outstandingBalance} loading={loading} />
        <PaymentInfoCard paymentInfo={paymentInfo} />
      </div>

      <FeeHistoryTable fees={fees} loading={loading} title="My Fee History" />

      <ErrorModal open={!!apiError} onClose={() => setApiError(null)} error={apiError ?? ""} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SHARED COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

function BalanceCard({ totalOutstanding, loading }: { totalOutstanding: number; loading: boolean }) {
  const animatedValue = useAnimatedCounter(totalOutstanding);
  if (loading) {
    return <div className="rounded-2xl p-6 bg-muted animate-pulse h-[140px]"><Skeleton className="h-6 w-40 mb-4" /><Skeleton className="h-10 w-48" /></div>;
  }
  const isCleared = totalOutstanding <= 0;
  return (
    <div className={cn(
      "relative overflow-hidden rounded-2xl p-6 text-white shadow-lg transition-all duration-300",
      isCleared ? "bg-gradient-to-br from-emerald-500 to-green-600 shadow-emerald-500/25" : "bg-gradient-to-br from-red-500 to-rose-600 shadow-red-500/25"
    )}>
      <div className="absolute top-0 right-0 translate-x-6 -translate-y-6">
        {isCleared ? <CheckCircle2 className="h-32 w-32 opacity-10" /> : <IndianRupee className="h-32 w-32 opacity-10" />}
      </div>
      <div className="relative z-10">
        <p className="text-sm font-medium text-white/80 uppercase tracking-wider mb-1">{isCleared ? "Outstanding Balance" : "Amount Due"}</p>
        {isCleared ? (
          <div>
            <p className="text-3xl font-bold">All Clear! 🎉</p>
            <p className="text-white/70 text-sm mt-1">You have no pending fees.</p>
          </div>
        ) : (
          <p className="text-4xl font-bold tabular-nums">{formatCurrency(animatedValue)}</p>
        )}
      </div>
    </div>
  );
}

function PaymentInfoCard({ paymentInfo }: { paymentInfo: PaymentInfo }) {
  const hasInfo = paymentInfo.bankName || paymentInfo.accountNumber || paymentInfo.upiId;
  if (!hasInfo) return null;
  return (
    <Card className="border-border/50">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <IndianRupee className="h-5 w-5 text-primary" /> Payment Instructions
        </CardTitle>
        <CardDescription>Use the details below to make your payment.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {paymentInfo.accountHolderName && <InfoRow label="Account Holder" value={paymentInfo.accountHolderName} />}
        {paymentInfo.bankName && <InfoRow label="Bank Name" value={paymentInfo.bankName} />}
        {paymentInfo.accountNumber && <InfoRow label="Account Number" value={paymentInfo.accountNumber} mono />}
        {paymentInfo.ifscCode && <InfoRow label="IFSC Code" value={paymentInfo.ifscCode} mono />}
        {paymentInfo.upiId && <InfoRow label="UPI ID" value={paymentInfo.upiId} mono />}
      </CardContent>
    </Card>
  );
}

function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1.5">
        <span className={cn("text-sm font-medium", mono && "font-mono")}>{value}</span>
        <CopyButton text={value} />
      </div>
    </div>
  );
}

function FeeHistoryTable({ fees, loading, title }: { fees: FeeRecord[]; loading: boolean; title: string }) {
  return (
    <Card className="border-border/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <FileText className="h-5 w-5 text-primary" /> {title}
        </CardTitle>
        <CardDescription>Complete record of all fee transactions.</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}</div>
        ) : fees.length === 0 ? (
          <EmptyState message="No fee records" description="No fees have been assigned yet." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="font-semibold">Period</TableHead>
                    <TableHead className="font-semibold text-right">Amount</TableHead>
                    <TableHead className="font-semibold">Due Date</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="font-semibold">Paid Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fees.map((fee) => (
                    <TableRow key={fee.id} className="hover:bg-muted/50 transition-colors">
                      <TableCell className="font-medium">{getMonthLabel(fee.month)} {fee.year}</TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(fee.amount)}</TableCell>
                      <TableCell>{formatDate(fee.dueDate)}</TableCell>
                      <TableCell><StatusBadge status={fee.status} /></TableCell>
                      <TableCell>{formatDate(fee.paidAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="md:hidden p-4 space-y-3">
              {fees.map((fee) => (
                <Card key={fee.id} className="border-border/50">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-sm">{getMonthLabel(fee.month)} {fee.year}</span>
                      <StatusBadge status={fee.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-sm text-muted-foreground">
                      <span>Amount: {formatCurrency(fee.amount)}</span>
                      <span>Due: {formatDate(fee.dueDate)}</span>
                      {fee.paidAt ? <span>Paid on: {formatDate(fee.paidAt)}</span> : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN FEES PAGE
// ═══════════════════════════════════════════════════════════════════════════════

export default function FeesPage() {
  const { authState } = useAuth();
  const user = authState?.user;
  const role = (user as Record<string, unknown>)?.role as string ?? "";

  const roleDescriptions: Record<string, string> = {
    superadmin: "Manage fees, track payments, and generate billing for all students across branches.",
    admin: "Manage fees, track payments, and generate billing for students in your branch.",
    parent: "View and track your children's fee payments and outstanding balances.",
    student: "View your fee payment history and outstanding balances.",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Fee Management</h1>
        <p className="text-muted-foreground mt-1">{roleDescriptions[role] ?? "Manage and track fee payments."}</p>
      </div>

      {role === "superadmin" || role === "admin" ? (
        <AdminFeeView />
      ) : role === "parent" ? (
        <ParentFeeView />
      ) : role === "student" ? (
        <StudentFeeView />
      ) : (
        <Card className="border-border/50">
          <CardContent className="p-12 text-center">
            <Receipt className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Your account does not have access to fee management.</p>
          </CardContent>
        </Card>
      )}

      <p className="text-center text-xs text-muted-foreground py-4">Powered by SmartCoach Academy</p>
    </div>
  );
}
