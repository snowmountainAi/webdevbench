
import { useState, useEffect, useRef } from "react";

/**
 * Custom hook that animates a number from 0 (or current value) to a target value
 * using requestAnimationFrame for smooth 60fps animation.
 *
 * @param targetValue - The final number to animate towards
 * @param duration - Animation duration in milliseconds (default: 1200)
 * @returns The current animated number value
 */
export function useAnimatedCounter(targetValue: number, duration = 1200): number {
  const [value, setValue] = useState(0);
  const prevTarget = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startValue = prevTarget.current;
    const diff = targetValue - startValue;

    if (Math.abs(diff) < 0.01) {
      setValue(targetValue);
      prevTarget.current = targetValue;
      return;
    }

    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic for smooth deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + diff * eased;

      setValue(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setValue(targetValue);
        prevTarget.current = targetValue;
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [targetValue, duration]);

  return value;
}
