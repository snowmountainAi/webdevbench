import { useEffect } from "react";
import {
  CreditCard,
  IndianRupee,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  CalendarDays,
} from "lucide-react";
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
import { useTranslation } from "@/i18n";
import { useFeeStore } from "@/stores/feeStore";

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
      return <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border-0 shadow-sm">Paid</Badge>;
    case "overdue":
      return <Badge className="bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 border-0 shadow-sm animate-pulse">Overdue</Badge>;
    default:
      return <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 border-0 shadow-sm">Pending</Badge>;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main Page
// ═══════════════════════════════════════════════════════════════════════════════

export default function StudentFees() {
  const { t } = useTranslation();
  const studentFeeData = useFeeStore((s) => s.studentFeeData);
  const loading = useFeeStore((s) => s.studentFeeLoading);
  const fetchStudentFees = useFeeStore((s) => s.fetchStudentFees);

  useEffect(() => {
    void fetchStudentFees();
  }, [fetchStudentFees]);

  const feePlan = studentFeeData?.fee_plan ?? null;
  const fees = studentFeeData?.fees ?? [];

  // Summary calculations
  const totalPaid = fees.filter((f) => f.status === "paid").reduce((s, f) => s + (f.amount_paid ?? 0), 0);
  const totalPending = fees.filter((f) => f.status === "pending").reduce((s, f) => s + f.amount_due, 0);
  const totalOverdue = fees.filter((f) => f.status === "overdue").reduce((s, f) => s + f.amount_due, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <CreditCard className="w-5 h-5 text-white" />
          </div>
          <span className="bg-gradient-to-r from-blue-500 to-cyan-600 bg-clip-text text-transparent">
            My Fees
          </span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1 ml-12">
          View your fee plan and payment history
        </p>
      </div>

      {/* Loading */}
      {loading && (
        <div className="space-y-4">
          <Skeleton className="h-36 rounded-2xl" />
          <div className="grid grid-cols-3 gap-4">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      )}

      {!loading && (
        <>
          {/* Fee Plan Info Card */}
          {feePlan ? (
            <div className="relative overflow-hidden rounded-2xl border border-blue-200/50 dark:border-blue-800/30 bg-gradient-to-br from-blue-50 via-cyan-50 to-blue-50 dark:from-blue-950/30 dark:via-cyan-950/20 dark:to-blue-950/30 p-6 shadow-lg">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-blue-400 via-cyan-400 to-blue-500" />
              <div className="absolute -top-16 -right-16 w-40 h-40 bg-blue-500/5 rounded-full" />
              <div className="absolute -bottom-8 -left-8 w-24 h-24 bg-cyan-500/5 rounded-full" />

              <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-blue-500" />
                    <p className="text-sm font-medium text-blue-600 dark:text-blue-400">Your Fee Plan</p>
                  </div>
                  <h2 className="text-2xl font-black text-foreground mb-2">{feePlan.name}</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 border-0 capitalize">
                      {feePlan.plan_type}
                    </Badge>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground mb-1">Monthly Amount</p>
                  <p className="text-4xl font-black text-blue-600 dark:text-blue-400 tracking-tight">
                    {formatINR(feePlan.amount)}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-border/50 bg-card p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
                <CreditCard className="w-8 h-8 text-muted-foreground/50" />
              </div>
              <h3 className="text-lg font-semibold mb-1">No Fee Plan Assigned</h3>
              <p className="text-sm text-muted-foreground">
                Contact your admin to get a fee plan assigned to your account.
              </p>
            </div>
          )}

          {/* Summary Cards */}
          {fees.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-emerald-200/50 dark:border-emerald-800/30 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/20 dark:to-emerald-900/10 p-5 shadow-sm">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Total Paid</span>
                </div>
                <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400">{formatINR(totalPaid)}</p>
              </div>
              <div className="rounded-2xl border border-amber-200/50 dark:border-amber-800/30 bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-950/20 dark:to-amber-900/10 p-5 shadow-sm">
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Total Pending</span>
                </div>
                <p className="text-2xl font-black text-amber-700 dark:text-amber-400">{formatINR(totalPending)}</p>
              </div>
              <div className="rounded-2xl border border-red-200/50 dark:border-red-800/30 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/20 dark:to-red-900/10 p-5 shadow-sm">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
                  <span className="text-xs font-medium text-red-700 dark:text-red-300">Total Overdue</span>
                </div>
                <p className="text-2xl font-black text-red-700 dark:text-red-400">{formatINR(totalOverdue)}</p>
              </div>
            </div>
          )}

          {/* Fee History Table */}
          {fees.length > 0 ? (
            <div className="rounded-2xl border border-border/50 overflow-hidden bg-card shadow-sm">
              <div className="p-5 border-b border-border/50 flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-muted-foreground" />
                <h2 className="text-lg font-semibold">{t("fees.paymentHistory")}</h2>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="font-semibold">Month / Year</TableHead>
                    <TableHead className="font-semibold text-right">Amount Due</TableHead>
                    <TableHead className="font-semibold text-right">Amount Paid</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="font-semibold hidden sm:table-cell">Due Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fees.map((fee) => (
                    <TableRow
                      key={fee.id}
                      className={`transition-colors ${
                        fee.status === "paid"
                          ? "border-l-2 border-l-emerald-500 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/10"
                          : fee.status === "overdue"
                            ? "border-l-2 border-l-red-500 bg-red-50/20 dark:bg-red-950/5 hover:bg-red-50/40 dark:hover:bg-red-950/10"
                            : "hover:bg-muted/20"
                      }`}
                    >
                      <TableCell className="font-medium">{monthYearLabel(fee.month, fee.year)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatINR(fee.amount_due)}</TableCell>
                      <TableCell className="text-right">{formatINR(fee.amount_paid ?? 0)}</TableCell>
                      <TableCell>{getStatusBadge(fee.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground hidden sm:table-cell">{fee.due_date ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            !feePlan && null
          )}

          {fees.length === 0 && feePlan && (
            <div className="rounded-2xl border border-border/50 bg-card p-8 text-center">
              <p className="text-muted-foreground">No fee records yet. Your fees will appear here once generated.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
