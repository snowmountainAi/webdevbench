/**
 * Format a number in Indian numbering system (lakhs/crores)
 * e.g. 1245000 → ₹12,45,000
 */
export function formatINR(amount: number): string {
  const isNegative = amount < 0;
  const abs = Math.abs(amount);
  const [intPart, decPart] = abs.toFixed(2).split(".");

  let formatted = "";
  if (intPart.length <= 3) {
    formatted = intPart;
  } else {
    const last3 = intPart.slice(-3);
    const remaining = intPart.slice(0, -3);
    const pairs = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    formatted = pairs + "," + last3;
  }

  return `${isNegative ? "-" : ""}₹${formatted}.${decPart}`;
}

/**
 * Format a date in DD/MM/YYYY format
 */
export function formatDateIN(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Format a datetime in DD/MM/YYYY HH:mm format
 */
export function formatDateTimeIN(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

/**
 * Validate GSTIN format
 */
export function validateGSTIN(gstin: string): boolean {
  return /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}\d{1}Z[A-Z\d]{1}$/.test(gstin);
}

/**
 * Validate org code format (3-8 uppercase alphanumeric)
 */
export function validateOrgCode(code: string): boolean {
  return /^[A-Z0-9]{3,8}$/.test(code);
}
