// src/components/ui/progress-ring.tsx
//
// SVG-based circular progress ring component with framer-motion animation.

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ProgressRingProps {
  /** Percentage 0-100 */
  value: number;
  /** Diameter in px (default 120) */
  size?: number;
  /** Stroke width (default 8) */
  strokeWidth?: number;
  /** Override color (CSS color string) */
  color?: string;
  /** Show percentage text in center (default true) */
  showValue?: boolean;
  /** Optional label below the percentage */
  label?: string;
  /** Animate the fill (default true) */
  animated?: boolean;
  /** className for wrapper */
  className?: string;
  /** Class for the center text */
  valueClassName?: string;
}

function getAutoColor(value: number): string {
  if (value >= 80) return "#10b981"; // emerald-500
  if (value >= 60) return "#f59e0b"; // amber-500
  return "#f43f5e"; // rose-500
}

export function ProgressRing({
  value,
  size = 120,
  strokeWidth = 8,
  color,
  showValue = true,
  label,
  animated = true,
  className,
  valueClassName,
}: ProgressRingProps) {
  const safeValue = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (safeValue / 100) * circumference;
  const resolvedColor = color ?? getAutoColor(safeValue);

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        className="-rotate-90"
        viewBox={`0 0 ${size} ${size}`}
      >
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted/30"
        />
        {/* Foreground progress arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={resolvedColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={animated ? { strokeDashoffset: circumference } : { strokeDashoffset }}
          animate={{ strokeDashoffset }}
          transition={animated ? { duration: 1.2, ease: "easeOut" } : { duration: 0 }}
        />
      </svg>
      {/* Center text */}
      {showValue && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={cn(
              "font-bold tabular-nums",
              size >= 140 ? "text-2xl" : size >= 100 ? "text-xl" : "text-base",
              valueClassName,
            )}
            style={{ color: resolvedColor }}
          >
            {Math.round(safeValue)}%
          </span>
          {label && (
            <span className="text-xs text-muted-foreground mt-0.5 max-w-[80%] text-center leading-tight">
              {label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default ProgressRing;
