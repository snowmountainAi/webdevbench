// ═══════════════════════════════════════════════════════════════════════════════
// CURRENCY & NUMBER FORMATTERS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Format a number in Indian Rupee notation
 * - Below 1 lakh (100,000): ₹XX,XXX
 * - 1 lakh to 1 crore: ₹X.XX L
 * - Above 1 crore: ₹X.XX Cr
 */
export function formatINR(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined) return "₹0";
  const num = Number(amount);
  if (isNaN(num)) return "₹0";

  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";

  if (abs >= 1_00_00_000) {
    // Crores (1 crore = 10,000,000)
    const crores = abs / 1_00_00_000;
    return `${sign}₹${crores.toFixed(2)} Cr`;
  }

  if (abs >= 1_00_000) {
    // Lakhs (1 lakh = 100,000)
    const lakhs = abs / 1_00_000;
    return `${sign}₹${lakhs.toFixed(2)} L`;
  }

  // Below 1 lakh — use Indian number system formatting
  return `${sign}₹${abs.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

/**
 * Format a confidence score with color class
 */
export function getConfidenceColor(score: number | null | undefined): string {
  const val = Number(score ?? 0);
  if (val >= 80) return "text-emerald-400";
  if (val >= 60) return "text-amber-400";
  return "text-red-400";
}

export function getConfidenceBgColor(score: number | null | undefined): string {
  const val = Number(score ?? 0);
  if (val >= 80) return "bg-emerald-500";
  if (val >= 60) return "bg-amber-500";
  return "bg-red-500";
}

export function getConfidenceLabel(score: number | null | undefined): string {
  const val = Number(score ?? 0);
  if (val >= 80) return "High";
  if (val >= 60) return "Medium";
  return "Low";
}

/**
 * Get risk score color based on 1-10 scale
 */
export function getRiskColor(score: number | null | undefined): {
  text: string;
  bg: string;
  glow: string;
  label: string;
} {
  const val = Number(score ?? 0);
  if (val >= 7) {
    return {
      text: "text-red-400",
      bg: "bg-red-500/20",
      glow: "shadow-red-500/30",
      label: "High Risk",
    };
  }
  if (val >= 4) {
    return {
      text: "text-amber-400",
      bg: "bg-amber-500/20",
      glow: "shadow-amber-500/30",
      label: "Moderate Risk",
    };
  }
  return {
    text: "text-emerald-400",
    bg: "bg-emerald-500/20",
    glow: "shadow-emerald-500/30",
    label: "Low Risk",
  };
}
