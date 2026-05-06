import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  Plus,
  CreditCard,
  Edit3,
  Loader2,
  Sparkles,
  IndianRupee,
  Percent,
  Tag,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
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
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { useTranslation } from "@/i18n";
import { useFeeStore } from "@/stores/feeStore";
import type { FeePlan } from "@/stores/feeStore";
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

const COURSE_COLORS: Record<string, { border: string; bg: string; text: string; badge: string }> = {
  JEE: { border: "border-l-blue-500", bg: "from-blue-500/5 to-blue-600/0", text: "text-blue-700 dark:text-blue-400", badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300" },
  NEET: { border: "border-l-emerald-500", bg: "from-emerald-500/5 to-emerald-600/0", text: "text-emerald-700 dark:text-emerald-400", badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300" },
  CET: { border: "border-l-purple-500", bg: "from-purple-500/5 to-purple-600/0", text: "text-purple-700 dark:text-purple-400", badge: "bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300" },
  Other: { border: "border-l-gray-400", bg: "from-gray-500/5 to-gray-600/0", text: "text-gray-700 dark:text-gray-400", badge: "bg-gray-100 text-gray-700 dark:bg-gray-800/50 dark:text-gray-300" },
};

function getCourseStyle(ct: string | null) {
  return COURSE_COLORS[ct ?? ""] ?? COURSE_COLORS.Other;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Fee Plan Form
// ═══════════════════════════════════════════════════════════════════════════════

interface PlanFormProps {
  plan?: FeePlan | null;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
  isEdit?: boolean;
}

function PlanForm({ plan, onSubmit, onCancel, isEdit }: PlanFormProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(plan?.name ?? "");
  const [courseType, setCourseType] = useState(plan?.courseType ?? "JEE");
  const [planType, setPlanType] = useState(plan?.planType ?? "monthly");
  const [amount, setAmount] = useState(plan?.amount ? String(plan.amount) : "");
  const [discount, setDiscount] = useState(plan?.discountPercentage ?? 0);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !amount || Number(amount) <= 0) return;
    setSubmitting(true);
    void onSubmit({
      name: name.trim(),
      course_type: courseType,
      plan_type: planType,
      amount: Number(amount),
      discount_percentage: discount,
    }).finally(() => setSubmitting(false));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Name */}
      <div className="space-y-2">
        <Label className="flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5" />
          {t("fees.planName") !== "fees.planName" ? t("fees.planName") : "Plan Name"}
        </Label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. JEE Monthly Premium"
          required
          className="h-11"
        />
      </div>

      {/* Course Type */}
      <div className="space-y-2">
        <Label className="flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" />
          Course Type
        </Label>
        <Select value={courseType} onValueChange={setCourseType}>
          <SelectTrigger className="h-11">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="JEE">JEE</SelectItem>
            <SelectItem value="NEET">NEET</SelectItem>
            <SelectItem value="CET">CET</SelectItem>
            <SelectItem value="Other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Plan Type */}
      <div className="space-y-2">
        <Label>Plan Type</Label>
        <RadioGroup value={planType} onValueChange={setPlanType} className="flex gap-4">
          <div className="flex items-center gap-2">
            <RadioGroupItem value="monthly" id="monthly" />
            <Label htmlFor="monthly" className="cursor-pointer font-normal">Monthly</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="yearly" id="yearly" />
            <Label htmlFor="yearly" className="cursor-pointer font-normal">Yearly</Label>
          </div>
        </RadioGroup>
      </div>

      {/* Amount */}
      <div className="space-y-2">
        <Label className="flex items-center gap-1.5">
          <IndianRupee className="w-3.5 h-3.5" />
          Amount (₹)
        </Label>
        <Input
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="e.g. 5000"
          required
          className="h-11"
        />
      </div>

      {/* Discount */}
      <div className="space-y-3">
        <Label className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Percent className="w-3.5 h-3.5" />
            Discount
          </span>
          <span className="text-sm font-semibold text-primary">{discount}%</span>
        </Label>
        <Slider
          value={[discount]}
          onValueChange={(v) => setDiscount(v[0])}
          min={0}
          max={100}
          step={1}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>0%</span>
          <span>50%</span>
          <span>100%</span>
        </div>
      </div>

      {/* Effective Price Preview */}
      {amount && Number(amount) > 0 && (
        <div className="rounded-xl bg-gradient-to-r from-primary/5 to-primary/10 border border-primary/20 p-4">
          <p className="text-xs text-muted-foreground mb-1">Effective Price After Discount</p>
          <p className="text-2xl font-bold text-primary">
            {formatINR(Math.round(Number(amount) * (100 - discount) / 100))}
          </p>
        </div>
      )}

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={submitting} className="gap-2">
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {isEdit ? t("common.save") : t("common.create")}
        </Button>
      </DialogFooter>
    </form>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main Page
// ═══════════════════════════════════════════════════════════════════════════════

export default function FeePlans() {
  const { t } = useTranslation();
  const { showError } = useError();
  const feePlans = useFeeStore((s) => s.feePlans);
  const loading = useFeeStore((s) => s.feePlansLoading);
  const fetchFeePlans = useFeeStore((s) => s.fetchFeePlans);
  const createFeePlan = useFeeStore((s) => s.createFeePlan);
  const updateFeePlan = useFeeStore((s) => s.updateFeePlan);

  const [showCreate, setShowCreate] = useState(false);
  const [editPlan, setEditPlan] = useState<FeePlan | null>(null);

  useEffect(() => {
    void fetchFeePlans();
  }, [fetchFeePlans]);

  const handleCreate = useCallback(
    async (data: Record<string, unknown>) => {
      try {
        await createFeePlan(data);
        toast.success("Fee plan created successfully!");
        setShowCreate(false);
      } catch (err) {
        showError(err, "POST /admin/fee-plans");
      }
    },
    [createFeePlan, showError],
  );

  const handleEdit = useCallback(
    async (data: Record<string, unknown>) => {
      if (!editPlan) return;
      try {
        await updateFeePlan(editPlan.id, data);
        toast.success("Fee plan updated successfully!");
        setEditPlan(null);
      } catch (err) {
        showError(err, `PUT /admin/fee-plans/${editPlan.id}`);
      }
    },
    [editPlan, updateFeePlan, showError],
  );

  const handleToggleActive = useCallback(
    async (plan: FeePlan, active: boolean) => {
      try {
        await updateFeePlan(plan.id, { is_active: active });
        toast.success(active ? "Plan activated" : "Plan deactivated");
      } catch (err) {
        showError(err, `PUT /admin/fee-plans/${plan.id}`);
      }
    },
    [updateFeePlan, showError],
  );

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
              Fee Plans
            </span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1 ml-12">
            Create and manage fee plans for different courses
          </p>
        </div>
        <Button
          onClick={() => setShowCreate(true)}
          className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white shadow-lg shadow-indigo-500/25 transition-all duration-300 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5"
        >
          <Plus className="w-4 h-4" />
          Create Fee Plan
        </Button>
      </div>

      {/* Card Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border/50 bg-card p-6 space-y-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-8 w-28" />
              <div className="flex gap-2">
                <Skeleton className="h-6 w-16 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <Skeleton className="h-4 w-32" />
            </div>
          ))}
        </div>
      ) : feePlans.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-600/10 flex items-center justify-center mb-4">
            <Sparkles className="w-10 h-10 text-indigo-500/50" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-1">No Fee Plans Yet</h3>
          <p className="text-sm text-muted-foreground mb-4 max-w-sm">
            Create your first fee plan to start managing student fees across courses.
          </p>
          <Button onClick={() => setShowCreate(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Create Your First Plan
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {feePlans.map((plan, idx) => {
            const style = getCourseStyle(plan.courseType);
            const effectivePrice = Math.round(plan.amount * (100 - (plan.discountPercentage ?? 0)) / 100);
            return (
              <div
                key={plan.id}
                className={`
                  group relative overflow-hidden rounded-2xl border-l-4 ${style.border}
                  border border-border/50 bg-gradient-to-br ${style.bg} bg-card
                  p-6 shadow-sm transition-all duration-500 hover:shadow-xl hover:-translate-y-1
                  hover:border-border
                `}
                style={{ animationDelay: `${idx * 80}ms`, animation: "fadeInUp 0.5s ease-out both" }}
              >
                {/* Decorative circle */}
                <div className="absolute -top-8 -right-8 w-24 h-24 bg-primary/[0.03] rounded-full transition-transform duration-500 group-hover:scale-150" />

                {/* Header */}
                <div className="relative flex items-start justify-between mb-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-bold text-foreground truncate">{plan.name}</h3>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <Badge className={`${style.badge} text-xs px-2.5 py-0.5 font-semibold border-0`}>
                        {plan.courseType ?? "Other"}
                      </Badge>
                      <Badge variant="outline" className="text-xs px-2.5 py-0.5 capitalize">
                        {plan.planType}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => setEditPlan(plan)}
                  >
                    <Edit3 className="w-4 h-4" />
                  </Button>
                </div>

                {/* Price */}
                <div className="mb-4">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-foreground tracking-tight">
                      {formatINR(effectivePrice)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      /{plan.planType === "yearly" ? "yr" : "mo"}
                    </span>
                  </div>
                  {(plan.discountPercentage ?? 0) > 0 && (
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-sm text-muted-foreground line-through">
                        {formatINR(plan.amount)}
                      </span>
                      <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300 border-0">
                        {plan.discountPercentage}% OFF
                      </Badge>
                    </div>
                  )}
                </div>

                {/* Active Toggle */}
                <div className="flex items-center justify-between pt-3 border-t border-border/50">
                  <Label htmlFor={`active-${plan.id}`} className="text-xs text-muted-foreground cursor-pointer">
                    {plan.isActive ? "Active" : "Inactive"}
                  </Label>
                  <Switch
                    id={`active-${plan.id}`}
                    checked={plan.isActive ?? false}
                    onCheckedChange={(checked) => void handleToggleActive(plan, checked)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-primary" />
              Create Fee Plan
            </DialogTitle>
            <DialogDescription>
              Define a new fee plan with pricing and discount details.
            </DialogDescription>
          </DialogHeader>
          <PlanForm onSubmit={handleCreate} onCancel={() => setShowCreate(false)} />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editPlan} onOpenChange={(o) => { if (!o) setEditPlan(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-primary" />
              Edit Fee Plan
            </DialogTitle>
            <DialogDescription>
              Update the fee plan details.
            </DialogDescription>
          </DialogHeader>
          {editPlan && (
            <PlanForm plan={editPlan} onSubmit={handleEdit} onCancel={() => setEditPlan(null)} isEdit />
          )}
        </DialogContent>
      </Dialog>

      {/* Animations */}
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
