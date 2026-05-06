
// ═══════════════════════════════════════════════════════════════════════════════
// INR CURRENCY FORMATTING UTILITIES
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Format a number in Indian Rupee shorthand notation.
 *
 * - >= 1 Crore (10,000,000): ₹X.XCr
 * - >= 1 Lakh (100,000):     ₹X.XL
 * - >= 1,000:                 ₹X.XK
 * - < 1,000:                  ₹XXX
 *
 * @param value - The numeric value to format
 * @returns Formatted INR string
 */
export function formatINR(value: number | null | undefined): string {
  if (value === null || value === undefined) return "₹0";
  const num = Number(value);
  if (isNaN(num)) return "₹0";

  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";

  if (abs >= 1_00_00_000) {
    // Crores (1 crore = 10,000,000)
    const crores = abs / 1_00_00_000;
    return `${sign}₹${crores.toFixed(1)}Cr`;
  }

  if (abs >= 1_00_000) {
    // Lakhs (1 lakh = 100,000)
    const lakhs = abs / 1_00_000;
    return `${sign}₹${lakhs.toFixed(1)}L`;
  }

  if (abs >= 1_000) {
    // Thousands
    const thousands = abs / 1_000;
    return `${sign}₹${thousands.toFixed(1)}K`;
  }

  // Below 1,000
  return `${sign}₹${abs.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

/**
 * Format a number as a compact INR value for chart axis ticks.
 * Shorter format with no decimal for cleaner axis labels.
 */
export function formatINRAxis(value: number | null | undefined): string {
  if (value === null || value === undefined) return "₹0";
  const num = Number(value);
  if (isNaN(num)) return "₹0";

  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";

  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(0)}Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(0)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(0)}K`;
  }
  return `${sign}₹${Math.round(abs)}`;
}
