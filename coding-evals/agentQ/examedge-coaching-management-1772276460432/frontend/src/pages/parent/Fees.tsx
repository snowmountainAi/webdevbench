import { useEffect, useState } from "react";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  CalendarDays,
  Heart,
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
import { api } from "@/api";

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

interface LinkedChild {
  id: number;
  name: string;
}

export default function ParentFees() {
  const { t } = useTranslation();
  const parentFeeData = useFeeStore((s) => s.parentFeeData);
  const loading = useFeeStore((s) => s.parentFeeLoading);
  const fetchParentFees = useFeeStore((s) => s.fetchParentFees);

  const [children, setChildren] = useState<LinkedChild[]>([]);
  const [childrenLoading, setChildrenLoading] = useState(true);
  const [selectedChild, setSelectedChild] = useState<number | null>(null);

  // Fetch linked children
  useEffect(() => {
    let cancelled = false;
    async function loadChildren() {
      setChildrenLoading(true);
      try {
        const data = await api<{ children?: LinkedChild[]; linkedStudents?: { studentId: number; studentName: string }[] }>("/profile/me");
        if (!cancelled) {
          const kids = data?.children ?? [];
          setChildren(kids);
          if (kids.length > 0) {
            setSelectedChild(kids[0].id);
          }
        }
      } catch {
        if (!cancelled) setChildren([]);
      } finally {
        if (!cancelled) setChildrenLoading(false);
      }
    }
    void loadChildren();
    return () => { cancelled = true; };
  }, []);

  // Fetch fees when child is selected
  useEffect(() => {
    if (selectedChild) {
      void fetchParentFees(selectedChild);
    }
  }, [selectedChild, fetchParentFees]);

  const feePlan = parentFeeData?.fee_plan ?? null;
  const fees = parentFeeData?.fees ?? [];

  // Summary calculations
  const totalPaid = fees.filter((f) => f.status === "paid").reduce((s, f) => s + (f.amount_paid ?? 0), 0);
  const totalPending = fees.filter((f) => f.status === "pending").reduce((s, f) => s + f.amount_due, 0);
  const totalOverdue = fees.filter((f) => f.status === "overdue").reduce((s, f) => s + f.amount_due, 0);

  const childName = children.find((c) => c.id === selectedChild)?.name ?? "Your Child";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Heart className="w-5 h-5 text-white" />
          </div>
          <span className="bg-gradient-to-r from-purple-500 to-pink-600 bg-clip-text text-transparent">
            Your Child&apos;s Fees
          </span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1 ml-12">
          Track fee payments and overdue status
        </p>
      </div>

      {/* Loading */}
      {(childrenLoading || loading) && (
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

      {/* No children linked */}
      {!childrenLoading && children.length === 0 && (
        <div className="rounded-2xl border border-border/50 bg-card p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
            <CreditCard className="w-8 h-8 text-muted-foreground/50" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No Children Linked</h3>
          <p className="text-sm text-muted-foreground">
            No children are linked to your account. Contact the administrator for assistance.
          </p>
        </div>
      )}

      {!childrenLoading && !loading && selectedChild && (
        <>
          {/* Child selector (if multiple children) */}
          {children.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {children.map((child) => (
                <button
                  key={child.id}
                  onClick={() => setSelectedChild(child.id)}
                  className={`
                    px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300
                    ${selectedChild === child.id
                      ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                      : "bg-muted/50 text-muted-foreground hover:bg-muted"
                    }
                  `}
                >
                  {child.name}
                </button>
              ))}
            </div>
          )}

          {/* Fee Plan Info Card */}
          {feePlan ? (
            <div className="relative overflow-hidden rounded-2xl border border-purple-200/50 dark:border-purple-800/30 bg-gradient-to-br from-purple-50 via-pink-50 to-purple-50 dark:from-purple-950/30 dark:via-pink-950/20 dark:to-purple-950/30 p-6 shadow-lg">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-purple-400 via-pink-400 to-purple-500" />
              <div className="absolute -top-16 -right-16 w-40 h-40 bg-purple-500/5 rounded-full" />

              <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-purple-500" />
                    <p className="text-sm font-medium text-purple-600 dark:text-purple-400">{childName}&apos;s Fee Plan</p>
                  </div>
                  <h2 className="text-2xl font-black text-foreground mb-2">{feePlan.name}</h2>
                  <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300 border-0 capitalize">
                    {feePlan.plan_type}
                  </Badge>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground mb-1">Monthly Amount</p>
                  <p className="text-4xl font-black text-purple-600 dark:text-purple-400 tracking-tight">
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
                Contact the admin to get a fee plan assigned for {childName}.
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

          {/* Overdue Warning */}
          {totalOverdue > 0 && (
            <div className="rounded-xl border border-red-300/50 bg-red-50/50 dark:bg-red-950/20 dark:border-red-800/30 p-4 flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0" />
              <p className="text-sm font-medium text-red-700 dark:text-red-300">
                {childName} has overdue fees totaling {formatINR(totalOverdue)}. Please contact the admin for payment.
              </p>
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
          ) : feePlan ? (
            <div className="rounded-2xl border border-border/50 bg-card p-8 text-center">
              <p className="text-muted-foreground">No fee records yet for {childName}.</p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
