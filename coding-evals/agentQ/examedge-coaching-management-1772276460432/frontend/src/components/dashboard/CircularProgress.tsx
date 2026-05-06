import { memo, useEffect, useState } from "react";
import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { cn } from "@/lib/utils";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface CircularProgressProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  className?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function getColor(pct: number): string {
  if (pct >= 75) return "hsl(142, 76%, 36%)"; // green
  if (pct >= 50) return "hsl(38, 92%, 50%)"; // amber
  return "hsl(0, 84%, 60%)"; // red
}

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export const CircularProgress = memo(function CircularProgress({
  percentage,
  size = 120,
  strokeWidth = 8,
  label,
  sublabel,
  className,
}: CircularProgressProps) {
  const safePct = Math.min(100, Math.max(0, Number(percentage) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const progress = useMotionValue(0);
  const dashOffset = useTransform(
    progress,
    (v: number) => circumference - (v / 100) * circumference
  );

  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const controls = animate(progress, safePct, {
      type: "spring",
      stiffness: 60,
      damping: 15,
      duration: 1.5,
      onUpdate: (v) => setDisplayValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [safePct, progress]);

  const color = getColor(safePct);

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="transform -rotate-90"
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
          {/* Animated progress arc */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            style={{ strokeDashoffset: dashOffset }}
          />
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="text-3xl font-bold text-foreground tabular-nums"
            style={{ color }}
          >
            {displayValue}%
          </span>
        </div>
      </div>
      {label && (
        <p className="text-sm font-medium text-foreground">{label}</p>
      )}
      {sublabel && (
        <p className="text-xs text-muted-foreground">{sublabel}</p>
      )}
    </div>
  );
});

export default CircularProgress;
