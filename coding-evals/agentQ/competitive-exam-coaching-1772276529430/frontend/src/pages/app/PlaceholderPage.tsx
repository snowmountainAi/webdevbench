// src/pages/app/PlaceholderPage.tsx
//
// Beautiful placeholder for pages under development.

import { motion } from "framer-motion";
import { Construction } from "lucide-react";
import { cn } from "@/lib/utils";

interface PlaceholderPageProps {
  title: string;
  icon?: React.ElementType;
}

export function PlaceholderPage({ title, icon: Icon = Construction }: PlaceholderPageProps) {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="text-center"
      >
        <div className="relative mx-auto mb-6">
          {/* Animated ring */}
          <motion.div
            className="absolute inset-0 rounded-full bg-gradient-to-r from-indigo-500/20 to-purple-500/20"
            animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.2, 0.5] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            style={{ width: 96, height: 96, margin: "0 auto" }}
          />
          <div className="relative h-24 w-24 mx-auto rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-border/50 backdrop-blur-xl flex items-center justify-center">
            <Icon className="h-10 w-10 text-primary/60" />
          </div>
        </div>

        <h2 className="text-2xl font-bold text-foreground mb-2">{title}</h2>
        <p className="text-muted-foreground max-w-sm mx-auto">
          This feature is under development. Check back soon for updates!
        </p>

        <motion.div
          className="flex justify-center gap-1.5 mt-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-primary/40"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.3 }}
            />
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}

export default PlaceholderPage;
