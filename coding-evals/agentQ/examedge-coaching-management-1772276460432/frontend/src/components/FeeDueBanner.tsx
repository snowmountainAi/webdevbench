import { useState, useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n";
import { useAuth } from "@/auth";
import { api } from "@/api";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

interface FeeOverdueStatus {
  has_overdue: boolean;
  overdue_months: { month: number; year: number; amount_due: number }[];
}

interface ParentFeeRecord {
  id: number;
  month: number;
  year: number;
  status: string;
  amount_due: number;
}

interface ParentFeeResponse {
  fees: ParentFeeRecord[];
}

interface LinkedChild {
  id: number;
  name: string;
}

interface ProfileWithChildren {
  children?: LinkedChild[];
  linkedStudents?: { studentId: number; studentName: string; studentEmail: string }[];
}

export function FeeDueBanner() {
  const { t } = useTranslation();
  const { authState } = useAuth();
  const role = authState.user?.role ?? "";

  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem("fee_banner_dismissed") === "true";
    } catch {
      return false;
    }
  });

  const [hasOverdue, setHasOverdue] = useState(false);
  const [overdueMonth, setOverdueMonth] = useState("");
  const [isParent, setIsParent] = useState(false);

  useEffect(() => {
    if (dismissed) return;

    let cancelled = false;

    async function checkOverdue() {
      try {
        if (role === "student") {
          const data = await api<FeeOverdueStatus>("/student/fees/status");
          if (!cancelled && data?.has_overdue) {
            setHasOverdue(true);
            const first = data.overdue_months?.[0];
            if (first) {
              setOverdueMonth(`${MONTHS[first.month - 1] ?? ""} ${first.year}`);
            }
          }
        } else if (role === "parent") {
          setIsParent(true);
          // Get linked children
          try {
            const profile = await api<ProfileWithChildren>("/profile/me");
            const kids = profile?.children ?? [];
            if (kids.length > 0 && !cancelled) {
              const feesData = await api<ParentFeeResponse>(`/parent/fees/${kids[0].id}`);
              const overdueFees = (feesData?.fees ?? []).filter((f) => f.status === "overdue");
              if (overdueFees.length > 0 && !cancelled) {
                setHasOverdue(true);
                const first = overdueFees[0];
                setOverdueMonth(`${MONTHS[first.month - 1] ?? ""} ${first.year}`);
              }
            }
          } catch {
            // silently fail
          }
        }
      } catch {
        // silently fail
      }
    }

    void checkOverdue();
    return () => { cancelled = true; };
  }, [role, dismissed]);

  if (dismissed || !hasOverdue) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem("fee_banner_dismissed", "true");
    } catch {
      // silently fail
    }
  };

  const message = isParent
    ? `⚠️ Your child's fee for ${overdueMonth} is overdue. Please contact the admin.`
    : t("student.feeOverdueMessage", { month: overdueMonth || "this month" });

  return (
    <div className="animate-in slide-in-from-top-2 duration-500 mb-4 relative overflow-hidden rounded-xl border border-amber-300/50 bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 dark:from-amber-950/30 dark:via-yellow-950/20 dark:to-amber-950/30 dark:border-amber-700/40 p-4 shadow-lg">
      {/* Decorative glow */}
      <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-400" />
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
        </div>
        <p className="flex-1 text-sm font-medium text-amber-800 dark:text-amber-200">
          {message}
        </p>
        <Button
          variant="ghost"
          size="icon"
          className="flex-shrink-0 h-8 w-8 text-amber-600 hover:text-amber-800 hover:bg-amber-100 dark:text-amber-400 dark:hover:text-amber-200 dark:hover:bg-amber-900/50"
          onClick={handleDismiss}
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
