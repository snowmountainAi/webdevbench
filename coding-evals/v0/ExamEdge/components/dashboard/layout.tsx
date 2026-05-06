'use client'

import { ReactNode, useEffect, useState } from 'react'
import { DashboardSidebar } from './sidebar'
import { DashboardHeader } from './header'
import { DashboardFooter } from './footer'
import { useAuth } from '@/lib/auth/auth-context'
import { createClient } from '@/lib/supabase/client'
import { AlertTriangle } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import { useTranslations } from '@/lib/i18n/use-translations'

interface DashboardLayoutProps {
  children: ReactNode
  title: string
}

export function DashboardLayout({ children, title }: DashboardLayoutProps) {
  const { profile } = useAuth()

  return (
    <div className="flex h-screen bg-background">
      <DashboardSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title={title} />
        <main className="flex-1 overflow-y-auto p-6">
          {/* Fee Warning Banner for Students and Parents */}
          {(profile?.role === 'student' || profile?.role === 'parent') && (
            <FeeWarningBanner />
          )}
          {children}
        </main>
        <DashboardFooter />
      </div>
    </div>
  )
}

function FeeWarningBanner() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [pendingFees, setPendingFees] = useState<number>(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchPendingFees() {
      if (!profile) return

      const supabase = createClient()
      
      // Get student_id based on role
      let studentId = profile.role === 'student' ? profile.id : null
      
      if (profile.role === 'parent') {
        // Get linked student
        const { data: students } = await supabase
          .from('students')
          .select('id')
          .eq('parent_id', profile.id)
          .limit(1)
          .single()
        
        studentId = students?.id || null
      }

      if (!studentId) {
        setLoading(false)
        return
      }

      // Get pending fees
      const { data: payments } = await supabase
        .from('fee_payments')
        .select('amount_due, amount_paid')
        .eq('student_id', studentId)
        .in('status', ['pending', 'partial'])

      if (payments) {
        const total = payments.reduce((sum, p) => sum + (p.amount_due - p.amount_paid), 0)
        setPendingFees(total)
      }

      setLoading(false)
    }

    fetchPendingFees()
  }, [profile])

  if (loading || pendingFees <= 0) return null

  return (
    <div className="mb-4 flex items-center gap-3 rounded-lg bg-destructive/10 border border-destructive/20 p-4 text-destructive">
      <AlertTriangle className="h-5 w-5 flex-shrink-0" />
      <div className="flex-1">
        <p className="font-medium">{t("fees.feesPending")}</p>
        <p className="text-sm opacity-90">
          {t("fees.amountDue")}: {formatCurrency(pendingFees)}
        </p>
      </div>
    </div>
  )
}
