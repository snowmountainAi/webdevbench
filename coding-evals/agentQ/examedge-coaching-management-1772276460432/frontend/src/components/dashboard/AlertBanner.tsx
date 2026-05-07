import { memo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, AlertTriangle, AlertCircle, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface AlertBannerProps {
  type: "warning" | "danger" | "info";
  title: string;
  message: string;
  icon?: React.ReactNode;
  action?: { label: string; onClick: () => void };
  onDismiss?: () => void;
  className?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Color mapping
// ═══════════════════════════════════════════════════════════════════════════════

const typeConfig = {
  warning: {
    bg: "bg-amber-500/10",
    border: "border-l-amber-500",
    iconColor: "text-amber-600 dark:text-amber-400",
    iconBg: "bg-amber-500/15",
    titleColor: "text-amber-800 dark:text-amber-300",
    defaultIcon: <AlertTriangle className="w-5 h-5" />,
  },
  danger: {
    bg: "bg-red-500/10",
    border: "border-l-red-500",
    iconColor: "text-red-600 dark:text-red-400",
    iconBg: "bg-red-500/15",
    titleColor: "text-red-800 dark:text-red-300",
    defaultIcon: <AlertCircle className="w-5 h-5" />,
  },
  info: {
    bg: "bg-blue-500/10",
    border: "border-l-blue-500",
    iconColor: "text-blue-600 dark:text-blue-400",
    iconBg: "bg-blue-500/15",
    titleColor: "text-blue-800 dark:text-blue-300",
    defaultIcon: <Info className="w-5 h-5" />,
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════════

export const AlertBanner = memo(function AlertBanner({
  type,
  title,
  message,
  icon,
  action,
  onDismiss,
  className,
}: AlertBannerProps) {
  const [visible, setVisible] = useState(true);
  const cfg = typeConfig[type];

  const handleDismiss = () => {
    setVisible(false);
    onDismiss?.();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
          className={cn(
            "relative overflow-hidden rounded-xl border border-border/50 border-l-4 p-4",
            cfg.bg,
            cfg.border,
            className
          )}
        >
          <div className="flex items-start gap-3">
            {/* Icon */}
            <motion.div
              animate={
                type === "danger"
                  ? { scale: [1, 1.15, 1] }
                  : undefined
              }
              transition={
                type === "danger"
                  ? { repeat: Infinity, duration: 2, ease: "easeInOut" }
                  : undefined
              }
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                cfg.iconBg,
                cfg.iconColor
              )}
            >
              {icon ?? cfg.defaultIcon}
            </motion.div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <p className={cn("text-sm font-bold", cfg.titleColor)}>
                {title}
              </p>
              <p className="text-sm text-muted-foreground mt-0.5">{message}</p>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 shrink-0">
              {action && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={action.onClick}
                  className="text-xs h-8"
                >
                  {action.label}
                </Button>
              )}
              {onDismiss && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  onClick={handleDismiss}
                >
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

export default AlertBanner;
