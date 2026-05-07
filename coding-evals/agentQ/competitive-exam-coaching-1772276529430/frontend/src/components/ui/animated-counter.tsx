// src/components/ui/animated-counter.tsx
//
// Reusable animated counter component with smooth 60fps animation.

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface AnimatedCounterProps {
  /** The target number to count up to */
  target: number;
  /** Optional prefix like "₹" */
  prefix?: string;
  /** Optional suffix like "%", "+" */
  suffix?: string;
  /** Animation duration in ms (default 2000) */
  duration?: number;
  /** When true, start counting. When false, show 0 until trigger becomes true (default true) */
  trigger?: boolean;
  /** For styling the number text */
  className?: string;
  /** Decimal places (default 0) */
  decimals?: number;
}

function formatNumber(value: number, decimals: number, prefix?: string): string {
  const fixed = value.toFixed(decimals);
  // Use Indian number formatting for ₹ prefix
  if (prefix === "₹") {
    const parts = fixed.split(".");
    const intPart = parts[0] ?? "0";
    const decPart = parts[1];
    // Indian format: last 3 digits, then groups of 2
    const formatted = Number(intPart).toLocaleString("en-IN");
    return decPart !== undefined && decimals > 0 ? `${formatted}.${decPart}` : formatted;
  }
  // Default: toLocaleString with decimals
  return Number(fixed).toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function AnimatedCounter({
  target,
  prefix = "",
  suffix = "",
  duration = 2000,
  trigger = true,
  className,
  decimals = 0,
}: AnimatedCounterProps) {
  const [displayValue, setDisplayValue] = useState(0);
  const rafRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const prevTriggerRef = useRef<boolean>(trigger);

  useEffect(() => {
    // If trigger is false, reset to 0
    if (!trigger) {
      setDisplayValue(0);
      prevTriggerRef.current = false;
      return;
    }

    // Start animation when trigger becomes true or target changes
    const startAnimation = () => {
      cancelAnimationFrame(rafRef.current);
      startTimeRef.current = 0;

      const animate = (timestamp: number) => {
        if (!startTimeRef.current) {
          startTimeRef.current = timestamp;
        }
        const elapsed = timestamp - startTimeRef.current;
        const progress = Math.min(elapsed / duration, 1);

        // easeOutCubic: 1 - Math.pow(1 - progress, 3)
        const eased = 1 - Math.pow(1 - progress, 3);
        const currentValue = eased * target;

        setDisplayValue(currentValue);

        if (progress < 1) {
          rafRef.current = requestAnimationFrame(animate);
        } else {
          setDisplayValue(target);
        }
      };

      rafRef.current = requestAnimationFrame(animate);
    };

    startAnimation();
    prevTriggerRef.current = true;

    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [trigger, target, duration]);

  const formatted = formatNumber(displayValue, decimals, prefix);

  return (
    <span className={cn("tabular-nums", className)}>
      {prefix}{formatted}{suffix}
    </span>
  );
}

export default AnimatedCounter;
