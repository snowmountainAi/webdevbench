// ═══════════════════════════════════════════════════════════════════════════════
// CREDITS MANAGEMENT PAGE
// Full credit management: balance overview, packages, purchase requests, ledger
// ═══════════════════════════════════════════════════════════════════════════════

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Coins,
  Wallet,
  AlertTriangle,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpCircle,
  ArrowDownCircle,
  Undo2,
  Sparkles,
  Eye,
  Zap,
  ShieldAlert,
  CreditCard,
  Gift,
  Star,
  TrendingUp,
  Crown,
  Loader2,
} from "lucide-react";
import { api } from "@/api";
import { useError } from "@/contexts/ErrorContext";
import { formatINR } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface BalanceData {
  balance: number;
  low_credit_warning: boolean;
}

interface CreditPackage {
  name: string;
  credits: number;
  price_inr: number;
}

interface PurchaseRequest {
  id: string;
  workspaceId: string;
  requestedBy: string;
  packageName: string;
  creditsAmount: number;
  priceInr: number;
  status: "pending" | "approved" | "rejected";
  rejectionReason?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  paymentProofS3Key?: string | null;
  createdAt: string;
  updatedAt?: string;
}

interface LedgerEntry {
  id: string;
  workspaceId: string;
  userId: string;
  changeAmount: number;
  balanceAfter: number;
  actionType: string;
  description: string;
  triggeredBy?: string;
  caseId?: string | null;
  isRefund: boolean;
  createdAt: string;
}

interface LedgerResponse {
  data: LedgerEntry[];
  total: number;
  page: number;
  limit: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const ACTION_TYPES = [
  { value: "all", label: "All Types" },
  { value: "entity_extraction", label: "Entity Extraction" },
  { value: "vision_analysis", label: "Vision Analysis" },
  { value: "contradiction_detection", label: "Contradiction Detection" },
  { value: "risk_scoring", label: "Risk Scoring" },
  { value: "purchase", label: "Purchase" },
  { value: "admin_grant", label: "Admin Grant" },
  { value: "refund", label: "Refund" },
] as const;

const DEFAULT_PACKAGES: CreditPackage[] = [
  { name: "Starter", credits: 500, price_inr: 25000 },
  { name: "Professional", credits: 2000, price_inr: 90000 },
  { name: "Enterprise", credits: 5000, price_inr: 200000 },
];

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";
    const day = String(d.getDate()).padStart(2, "0");
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    const month = months[d.getMonth()] ?? "";
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${day} ${month} ${year}, ${hours}:${minutes}`;
  } catch {
    return "—";
  }
}

function formatDateShort(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";
    const day = String(d.getDate()).padStart(2, "0");
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    const month = months[d.getMonth()] ?? "";
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return "—";
  }
}

function getActionTypeIcon(actionType: string): React.ReactNode {
  switch (actionType) {
    case "entity_extraction":
      return <Eye className="h-3.5 w-3.5" />;
    case "vision_analysis":
      return <Zap className="h-3.5 w-3.5" />;
    case "contradiction_detection":
      return <ShieldAlert className="h-3.5 w-3.5" />;
    case "risk_scoring":
      return <TrendingUp className="h-3.5 w-3.5" />;
    case "purchase":
      return <CreditCard className="h-3.5 w-3.5" />;
    case "admin_grant":
      return <Gift className="h-3.5 w-3.5" />;
    case "refund":
      return <Undo2 className="h-3.5 w-3.5" />;
    default:
      return <Coins className="h-3.5 w-3.5" />;
  }
}

function getActionTypeBadgeClass(actionType: string, isRefund: boolean): string {
  if (isRefund) return "border-emerald-500/30 text-emerald-400 bg-emerald-500/10";
  switch (actionType) {
    case "purchase":
    case "admin_grant":
      return "border-emerald-500/30 text-emerald-400 bg-emerald-500/10";
    case "entity_extraction":
    case "vision_analysis":
    case "contradiction_detection":
    case "risk_scoring":
      return "border-blue-500/30 text-blue-400 bg-blue-500/10";
    case "refund":
      return "border-emerald-500/30 text-emerald-400 bg-emerald-500/10";
    default:
      return "border-slate-500/30 text-slate-400 bg-slate-500/10";
  }
}

function getStatusBadge(status: string) {
  switch (status) {
    case "pending":
      return (
        <Badge variant="outline" className="border-amber-500/30 text-amber-400 bg-amber-500/10">
          Pending
        </Badge>
      );
    case "approved":
      return (
        <Badge variant="outline" className="border-emerald-500/30 text-emerald-400 bg-emerald-500/10">
          Approved
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="outline" className="border-red-500/30 text-red-400 bg-red-500/10">
          Rejected
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="border-slate-500/30 text-slate-400 bg-slate-500/10">
          {status ?? "Unknown"}
        </Badge>
      );
  }
}

function getPackageIcon(index: number) {
  switch (index) {
    case 0:
      return <Sparkles className="h-8 w-8" />;
    case 1:
      return <Crown className="h-8 w-8" />;
    case 2:
      return <Star className="h-8 w-8" />;
    default:
      return <Coins className="h-8 w-8" />;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 1: BALANCE OVERVIEW
// ═══════════════════════════════════════════════════════════════════════════════

function BalanceOverview() {
  const [balance, setBalance] = useState<BalanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const { showError } = useError();

  const fetchBalance = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api<BalanceData>("/data/credits/balance");
      setBalance(data);
    } catch (err) {
      showError(err, "GET /data/credits/balance — Failed to load credit balance");
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void fetchBalance();
  }, [fetchBalance]);

  if (loading) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-br from-slate-900/80 via-slate-800/50 to-slate-900/80 p-8 backdrop-blur-xl">
        <div className="flex items-center gap-6">
          <Skeleton className="h-16 w-16 rounded-2xl bg-white/5" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-32 bg-white/5" />
            <Skeleton className="h-12 w-48 bg-white/5" />
          </div>
        </div>
      </div>
    );
  }

  const isLow = balance?.low_credit_warning ?? false;
  const balanceValue = balance?.balance ?? 0;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border p-8 backdrop-blur-xl transition-all duration-500",
        isLow
          ? "border-amber-500/30 bg-gradient-to-br from-amber-950/30 via-slate-900/80 to-amber-950/20 shadow-lg shadow-amber-500/10"
          : "border-white/[0.06] bg-gradient-to-br from-slate-900/80 via-slate-800/50 to-slate-900/80"
      )}
    >
      {/* Background decoration */}
      <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gradient-to-br from-blue-500/[0.07] to-purple-500/[0.05] blur-3xl" />
      <div className="pointer-events-none absolute -left-8 -bottom-8 h-40 w-40 rounded-full bg-gradient-to-br from-cyan-500/[0.05] to-blue-500/[0.03] blur-2xl" />

      {/* Animated shimmer for low credits */}
      {isLow && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-amber-500/[0.03] to-transparent animate-shimmer" />
      )}

      <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-6">
        {/* Icon */}
        <div
          className={cn(
            "flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl shadow-lg transition-all duration-300",
            isLow
              ? "bg-gradient-to-br from-amber-500/20 to-amber-600/10 shadow-amber-500/20"
              : "bg-gradient-to-br from-blue-500/20 to-cyan-500/10 shadow-blue-500/20"
          )}
        >
          <Wallet
            className={cn(
              "h-8 w-8 transition-colors",
              isLow ? "text-amber-400" : "text-blue-400"
            )}
          />
        </div>

        {/* Balance info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <p className="text-sm font-medium text-slate-400">Current Balance</p>
            {isLow && (
              <Badge
                variant="outline"
                className="border-amber-500/40 text-amber-400 bg-amber-500/15 animate-pulse-subtle text-xs"
              >
                <AlertTriangle className="mr-1 h-3 w-3" />
                Low Credits
              </Badge>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span
              className={cn(
                "text-5xl font-bold tracking-tight transition-colors",
                isLow
                  ? "bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent"
                  : "bg-gradient-to-r from-blue-300 to-cyan-300 bg-clip-text text-transparent"
              )}
            >
              {balanceValue.toLocaleString("en-IN")}
            </span>
            <span className="text-lg text-slate-500 font-medium">credits</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            ≈ {formatINR(balanceValue * 50)} estimated value
          </p>
        </div>

        {/* Decorative coin stack */}
        <div className="hidden lg:flex items-center gap-1 opacity-20">
          {Array.from({ length: 5 }, (_, i) => i).map((i) => (
            <Coins
              key={i}
              className={cn(
                "h-6 w-6 transition-all",
                isLow ? "text-amber-500" : "text-blue-500"
              )}
              style={{ transform: `translateY(${i * -2}px)`, opacity: 1 - i * 0.15 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 2: CREDIT PACKAGES
// ═══════════════════════════════════════════════════════════════════════════════

function CreditPackages() {
  const [packages, setPackages] = useState<CreditPackage[]>(DEFAULT_PACKAGES);
  const [loading, setLoading] = useState(true);
  const [selectedPackage, setSelectedPackage] = useState<CreditPackage | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const { showError } = useError();

  const fetchPackages = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api<{ packages: CreditPackage[] }>("/data/credits/packages");
      if (data?.packages && data.packages.length > 0) {
        setPackages(data.packages);
      }
    } catch {
      // Use defaults silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPackages();
  }, [fetchPackages]);

  const handlePurchase = useCallback(async () => {
    if (!selectedPackage) return;
    try {
      setPurchasing(true);
      await api("/data/credits/purchase-request", undefined, {
        method: "POST",
        body: JSON.stringify({
          package_name: selectedPackage.name,
          credits_amount: selectedPackage.credits,
          price_inr: selectedPackage.price_inr,
        }),
      });
      toast.success("Purchase request submitted for approval");
      setSelectedPackage(null);
    } catch (err) {
      showError(err, `POST /data/credits/purchase-request — Failed to submit purchase for ${selectedPackage.name}`);
    } finally {
      setPurchasing(false);
    }
  }, [selectedPackage, showError]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-2xl border border-white/[0.06] bg-slate-900/50 p-6">
            <Skeleton className="h-8 w-8 rounded-xl bg-white/5 mb-4" />
            <Skeleton className="h-6 w-24 bg-white/5 mb-2" />
            <Skeleton className="h-10 w-32 bg-white/5 mb-4" />
            <Skeleton className="h-4 w-20 bg-white/5 mb-6" />
            <Skeleton className="h-10 w-full rounded-xl bg-white/5" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-slate-100">Credit Packages</h2>
        <p className="text-sm text-slate-500 mt-1">Choose a package to top up your credits</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {packages.map((pkg, index) => {
          const isFeatured = index === 1;
          const costPerCredit = pkg.credits > 0 ? pkg.price_inr / pkg.credits : 0;

          return (
            <div
              key={pkg.name}
              className={cn(
                "group relative overflow-hidden rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl",
                isFeatured
                  ? "border-blue-500/30 bg-gradient-to-br from-blue-950/40 via-slate-900/80 to-blue-950/30 shadow-lg shadow-blue-500/10 scale-[1.02]"
                  : "border-white/[0.06] bg-slate-900/50 hover:border-white/[0.12] hover:shadow-slate-500/5"
              )}
            >
              {/* Featured badge */}
              {isFeatured && (
                <div className="absolute -right-8 top-5 rotate-45 bg-gradient-to-r from-blue-500 to-cyan-400 px-10 py-1 text-xs font-bold text-white shadow-md">
                  Popular
                </div>
              )}

              {/* Background glow for featured */}
              {isFeatured && (
                <div className="pointer-events-none absolute -top-20 -right-20 h-40 w-40 rounded-full bg-blue-500/[0.08] blur-3xl" />
              )}

              <div className="relative z-10">
                {/* Icon */}
                <div
                  className={cn(
                    "mb-4 flex h-14 w-14 items-center justify-center rounded-2xl transition-all duration-300",
                    isFeatured
                      ? "bg-blue-500/20 text-blue-400 shadow-lg shadow-blue-500/10 group-hover:shadow-blue-500/20"
                      : "bg-white/5 text-slate-400 group-hover:bg-white/10 group-hover:text-slate-300"
                  )}
                >
                  {getPackageIcon(index)}
                </div>

                {/* Name */}
                <h3
                  className={cn(
                    "text-lg font-semibold mb-1",
                    isFeatured ? "text-blue-300" : "text-slate-200"
                  )}
                >
                  {pkg.name}
                </h3>

                {/* Credits */}
                <div className="flex items-baseline gap-1 mb-1">
                  <span
                    className={cn(
                      "text-3xl font-bold tracking-tight",
                      isFeatured
                        ? "bg-gradient-to-r from-blue-300 to-cyan-300 bg-clip-text text-transparent"
                        : "text-slate-100"
                    )}
                  >
                    {pkg.credits.toLocaleString("en-IN")}
                  </span>
                  <span className="text-sm text-slate-500">credits</span>
                </div>

                {/* Price */}
                <p
                  className={cn(
                    "text-xl font-bold mb-1",
                    isFeatured ? "text-blue-200" : "text-slate-300"
                  )}
                >
                  {formatINR(pkg.price_inr)}
                </p>

                {/* Cost per credit */}
                <p className="text-xs text-slate-500 mb-6">
                  ₹{Number(costPerCredit).toFixed(0)} per credit
                </p>

                {/* Purchase button */}
                <Button
                  onClick={() => setSelectedPackage(pkg)}
                  className={cn(
                    "w-full rounded-xl py-2.5 font-medium transition-all duration-300",
                    isFeatured
                      ? "bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:from-blue-400 hover:to-cyan-400"
                      : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-slate-100 border border-white/[0.06]"
                  )}
                >
                  Purchase
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Purchase Confirmation Dialog */}
      <AlertDialog
        open={selectedPackage !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedPackage(null);
        }}
      >
        <AlertDialogContent className="bg-slate-900 border-white/[0.08] text-slate-100">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-slate-100">
              Confirm Purchase Request
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              You are requesting{" "}
              <span className="text-blue-400 font-semibold">
                {selectedPackage?.credits?.toLocaleString("en-IN") ?? 0} credits
              </span>{" "}
              for{" "}
              <span className="text-blue-400 font-semibold">
                {formatINR(selectedPackage?.price_inr ?? 0)}
              </span>
              . This will be sent for admin approval.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              className="bg-white/[0.06] border-white/[0.08] text-slate-300 hover:bg-white/[0.12] hover:text-slate-100"
              disabled={purchasing}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handlePurchase()}
              disabled={purchasing}
              className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white hover:from-blue-400 hover:to-cyan-400"
            >
              {purchasing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Confirm Purchase"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 3: PURCHASE REQUESTS (Admin Only)
// ═══════════════════════════════════════════════════════════════════════════════

function PurchaseRequests() {
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(true);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const { showError } = useError();

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api<{ data: PurchaseRequest[] }>("/data/credits/purchase-requests");
      setRequests(data?.data ?? []);
      setVisible(true);
    } catch (err: unknown) {
      // Hide section if 403 (not admin)
      if (err instanceof Error && err.message?.includes("403")) {
        setVisible(false);
      } else {
        setVisible(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  const handleApprove = useCallback(
    async (id: string) => {
      try {
        setActionLoading(id);
        await api(`/data/credits/purchase-requests/${id}/approve`, undefined, {
          method: "POST",
        });
        toast.success("Purchase request approved! Credits added.");
        void fetchRequests();
      } catch (err) {
        showError(err, `POST /data/credits/purchase-requests/${id}/approve — Failed to approve`);
      } finally {
        setActionLoading(null);
      }
    },
    [fetchRequests, showError]
  );

  const handleReject = useCallback(async () => {
    if (!rejectTarget) return;
    try {
      setActionLoading(rejectTarget);
      await api(`/data/credits/purchase-requests/${rejectTarget}/reject`, undefined, {
        method: "POST",
        body: JSON.stringify({ reason: rejectReason || undefined }),
      });
      toast.success("Purchase request rejected.");
      setRejectDialogOpen(false);
      setRejectTarget(null);
      setRejectReason("");
      void fetchRequests();
    } catch (err) {
      showError(
        err,
        `POST /data/credits/purchase-requests/${rejectTarget}/reject — Failed to reject`
      );
    } finally {
      setActionLoading(null);
    }
  }, [rejectTarget, rejectReason, fetchRequests, showError]);

  if (!visible) return null;

  return (
    <div>
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-slate-100">Purchase Requests</h2>
        <p className="text-sm text-slate-500 mt-1">Manage credit purchase requests</p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-slate-900/50 backdrop-blur-xl">
        {loading ? (
          <div className="p-6 space-y-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-5 w-28 bg-white/5" />
                <Skeleton className="h-5 w-24 bg-white/5" />
                <Skeleton className="h-5 w-16 bg-white/5" />
                <Skeleton className="h-5 w-20 bg-white/5" />
                <Skeleton className="h-5 w-16 bg-white/5" />
                <Skeleton className="h-5 w-24 bg-white/5" />
              </div>
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500">
            <Coins className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm font-medium">No purchase requests</p>
            <p className="text-xs mt-1 text-slate-600">Requests will appear here when team members submit them.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/[0.06] hover:bg-transparent">
                <TableHead className="text-slate-400 font-medium text-xs">Requested By</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs">Package</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs text-right">Credits</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs text-right">Price</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs">Status</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs">Date</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((req) => (
                <TableRow
                  key={req.id}
                  className="border-white/[0.04] hover:bg-white/[0.02] transition-colors"
                >
                  <TableCell className="text-sm text-slate-300 font-medium">
                    {req.requestedBy?.slice(0, 8) ?? "—"}...
                  </TableCell>
                  <TableCell className="text-sm text-slate-300">
                    {req.packageName ?? "—"}
                  </TableCell>
                  <TableCell className="text-sm text-slate-300 text-right font-mono">
                    {Number(req.creditsAmount ?? 0).toLocaleString("en-IN")}
                  </TableCell>
                  <TableCell className="text-sm text-slate-300 text-right">
                    {formatINR(req.priceInr)}
                  </TableCell>
                  <TableCell>{getStatusBadge(req.status)}</TableCell>
                  <TableCell className="text-sm text-slate-500">
                    {formatDateShort(req.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    {req.status === "pending" ? (
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleApprove(req.id)}
                          disabled={actionLoading === req.id}
                          className="h-8 px-3 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                        >
                          {actionLoading === req.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          <span className="ml-1.5 text-xs">Approve</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setRejectTarget(req.id);
                            setRejectReason("");
                            setRejectDialogOpen(true);
                          }}
                          disabled={actionLoading === req.id}
                          className="h-8 px-3 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span className="ml-1.5 text-xs">Reject</span>
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-600">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Rejection Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="bg-slate-900 border-white/[0.08] text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-slate-100">Reject Purchase Request</DialogTitle>
            <DialogDescription className="text-slate-400">
              Provide a reason for rejecting this purchase request.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="reject-reason" className="text-slate-300 text-sm">
              Reason (optional)
            </Label>
            <Textarea
              id="reject-reason"
              placeholder="Enter reason for rejection..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="bg-white/[0.03] border-white/[0.08] text-slate-200 placeholder:text-slate-600 min-h-[100px]"
            />
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setRejectDialogOpen(false)}
              className="text-slate-400 hover:text-slate-200 hover:bg-white/5"
            >
              Cancel
            </Button>
            <Button
              onClick={() => void handleReject()}
              disabled={actionLoading !== null}
              className="bg-red-500/20 text-red-400 hover:bg-red-500/30 hover:text-red-300 border border-red-500/20"
            >
              {actionLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Rejecting...
                </>
              ) : (
                "Reject Request"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 4: TRANSACTION HISTORY / LEDGER
// ═══════════════════════════════════════════════════════════════════════════════

function TransactionHistory() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(true);
  const [actionTypeFilter, setActionTypeFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const limit = 20;
  const { showError } = useError();

  const fetchLedger = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));
      if (actionTypeFilter && actionTypeFilter !== "all") {
        params.set("action_type", actionTypeFilter);
      }
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);

      const data = await api<LedgerResponse>(`/data/credits/ledger?${params.toString()}`);
      setEntries(data?.data ?? []);
      setTotal(data?.total ?? 0);
      setVisible(true);
    } catch (err: unknown) {
      // Hide if 403
      if (err instanceof Error && err.message?.includes("403")) {
        setVisible(false);
      } else {
        showError(err, "GET /data/credits/ledger — Failed to load transaction history");
      }
    } finally {
      setLoading(false);
    }
  }, [page, actionTypeFilter, dateFrom, dateTo, showError]);

  useEffect(() => {
    void fetchLedger();
  }, [fetchLedger]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  if (!visible) return null;

  return (
    <div>
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-slate-100">Transaction History</h2>
        <p className="text-sm text-slate-500 mt-1">Complete credit ledger with all transactions</p>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="w-full sm:w-52">
          <Select value={actionTypeFilter} onValueChange={(v) => { setActionTypeFilter(v); setPage(1); }}>
            <SelectTrigger className="bg-white/[0.03] border-white/[0.08] text-slate-300 h-9 text-sm">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-white/[0.08]">
              {ACTION_TYPES.map((at) => (
                <SelectItem
                  key={at.value}
                  value={at.value}
                  className="text-slate-300 focus:bg-white/[0.06] focus:text-slate-100"
                >
                  {at.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            placeholder="From"
            className="bg-white/[0.03] border-white/[0.08] text-slate-300 h-9 text-sm w-36"
          />
          <span className="text-slate-600 text-sm">to</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            placeholder="To"
            className="bg-white/[0.03] border-white/[0.08] text-slate-300 h-9 text-sm w-36"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-slate-900/50 backdrop-blur-xl">
        {loading ? (
          <div className="p-6 space-y-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-5 w-32 bg-white/5" />
                <Skeleton className="h-5 w-20 bg-white/5" />
                <Skeleton className="h-5 w-24 bg-white/5" />
                <Skeleton className="h-5 flex-1 bg-white/5" />
                <Skeleton className="h-5 w-20 bg-white/5" />
                <Skeleton className="h-5 w-20 bg-white/5" />
              </div>
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500">
            <Coins className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm font-medium">No transactions found</p>
            <p className="text-xs mt-1 text-slate-600">
              {actionTypeFilter !== "all"
                ? "Try changing the filter criteria."
                : "Credit transactions will appear here."}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/[0.06] hover:bg-transparent">
                <TableHead className="text-slate-400 font-medium text-xs">Date</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs">User</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs">Action Type</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs">Description</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs text-right">Amount</TableHead>
                <TableHead className="text-slate-400 font-medium text-xs text-right">Balance After</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => {
                const isPositive = Number(entry.changeAmount) > 0;
                const isRefund = entry.isRefund;
                return (
                  <TableRow
                    key={entry.id}
                    className={cn(
                      "border-white/[0.04] transition-colors",
                      isRefund
                        ? "bg-emerald-500/[0.02] hover:bg-emerald-500/[0.05]"
                        : "hover:bg-white/[0.02]"
                    )}
                  >
                    <TableCell className="text-xs text-slate-400 whitespace-nowrap">
                      {formatDate(entry.createdAt)}
                    </TableCell>
                    <TableCell className="text-sm text-slate-300">
                      {entry.userId?.slice(0, 8) ?? "—"}...
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs gap-1",
                          getActionTypeBadgeClass(entry.actionType, isRefund)
                        )}
                      >
                        {getActionTypeIcon(entry.actionType)}
                        {entry.actionType?.replace(/_/g, " ") ?? "unknown"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-slate-400 max-w-[280px] truncate">
                      {entry.description ?? "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        {isRefund ? (
                          <Undo2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : isPositive ? (
                          <ArrowUpCircle className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <ArrowDownCircle className="h-3.5 w-3.5 text-red-400" />
                        )}
                        <span
                          className={cn(
                            "font-semibold",
                            isPositive || isRefund ? "text-emerald-400" : "text-red-400"
                          )}
                        >
                          {isPositive || isRefund ? "+" : ""}
                          {Number(entry.changeAmount ?? 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-sm text-slate-400 font-mono">
                      {Number(entry.balanceAfter ?? 0).toLocaleString("en-IN")}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {/* Pagination */}
        {!loading && entries.length > 0 && (
          <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-3">
            <p className="text-xs text-slate-500">
              Page {page} of {totalPages} · {total} total entries
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-8 px-3 text-slate-400 hover:text-slate-200 hover:bg-white/5 disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-8 px-3 text-slate-400 hover:text-slate-200 hover:bg-white/5 disabled:opacity-30"
              >
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════════════════════

export default function CreditsPage() {
  return (
    <div className="space-y-8 pb-10">
      {/* Page Header */}
      <div className="animate-fade-in-up">
        <h1 className="text-2xl font-bold text-slate-100">Credit Management</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your workspace credits, purchase packages, and track transactions
        </p>
      </div>

      {/* Section 1: Balance Overview */}
      <div className="animate-fade-in-up stagger-1">
        <BalanceOverview />
      </div>

      <Separator className="bg-white/[0.04]" />

      {/* Section 2: Credit Packages */}
      <div className="animate-fade-in-up stagger-2">
        <CreditPackages />
      </div>

      <Separator className="bg-white/[0.04]" />

      {/* Section 3: Purchase Requests (Admin Only) */}
      <div className="animate-fade-in-up stagger-3">
        <PurchaseRequests />
      </div>

      {/* Section 4: Transaction History */}
      <div className="animate-fade-in-up stagger-4">
        <TransactionHistory />
      </div>
    </div>
  );
}
