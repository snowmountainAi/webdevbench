import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { AlertTriangle } from "lucide-react";
import type { FeeRecord } from "@shared/schema";

export function FeeBanner({ studentId }: { studentId?: string }) {
  const { t } = useLanguage();

  const { data: feeRecords } = useQuery<FeeRecord[]>({
    queryKey: ["/api/fees", studentId || "me"],
    enabled: true,
  });

  const overdueRecords = (feeRecords || []).filter(
    (record) => record.status === "overdue"
  );

  if (overdueRecords.length === 0) {
    return null;
  }

  const totalOverdue = overdueRecords.reduce(
    (sum, record) => sum + record.amount,
    0
  );

  return (
    <div
      className="flex items-center gap-3 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 flex-wrap"
      role="alert"
      data-testid="banner-fee-overdue"
    >
      <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
          {t("common.overdue")} - {overdueRecords.length}{" "}
          {overdueRecords.length === 1 ? "payment" : "payments"}
        </p>
        <p className="text-xs text-amber-700 dark:text-amber-300">
          {t("common.total")}: ₹{totalOverdue.toLocaleString("en-IN")}
        </p>
      </div>
    </div>
  );
}
