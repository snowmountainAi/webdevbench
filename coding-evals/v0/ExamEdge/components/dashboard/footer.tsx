"use client"

import { useTranslations } from "@/lib/i18n/use-translations"

export function DashboardFooter() {
  const { t } = useTranslations()
  const currentYear = new Date().getFullYear()
  
  return (
    <footer className="border-t border-border bg-card py-4 px-6">
      <div className="flex flex-col items-center justify-center gap-1 text-center">
        <p className="text-sm text-muted-foreground">
          {t("poweredBy")}
        </p>
        <p className="text-xs text-muted-foreground">
          {currentYear} ExamEdge Academy. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
