import { memo } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtitle?: string;
  color?: "default" | "success" | "warning" | "danger";
  onClick?: () => void;
  className?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Color mapping
// ═══════════════════════════════════════════════════════════════════════════════

const colorConfig = {
  default: {
    iconBg: "bg-primary/10",
    iconText: "text-primary",
    border: "border-l-primary",
  },
  success: {
    iconBg: "bg-emerald-500/10",
    iconText: "text-emerald-600 dark:text-emerald-400",
    border: "border-l-emerald-500",
  },
  warning: {
    iconBg: "bg-amber-500/10",
    iconText: "text-amber-600 dark:text-amber-400",
    border: "border-l-amber-500",
  },
  danger: {
    iconBg: "bg-red-500/10",
    iconText: "text-red-600 dark:text-red-400",
    border: "border-l-red-500",
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export const StatCard = memo(function StatCard({
  icon,
  label,
  value,
  subtitle,
  color = "default",
  onClick,
  className,
}: StatCardProps) {
  const cfg = colorConfig[color];

  return (
    <motion.div
      whileHover={{ y: -4, boxShadow: "0 20px 40px -12px rgba(0,0,0,0.15)" }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      onClick={onClick}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border/50 bg-card p-6 border-l-4 transition-all duration-300",
        cfg.border,
        onClick && "cursor-pointer hover:border-border",
        className
      )}
    >
      {/* Decorative corner */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-primary/5 to-transparent rounded-bl-full" />

      <div className="relative flex items-start gap-4">
        {/* Icon circle */}
        <div
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
            cfg.iconBg,
            cfg.iconText
          )}
        >
          {icon}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-3xl font-bold text-foreground tabular-nums">
            {value}
          </p>
          <p className="text-sm text-muted-foreground mt-0.5">{label}</p>
          {subtitle && (
            <p className="text-xs text-muted-foreground/70 mt-1">{subtitle}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
});

export default StatCard;
