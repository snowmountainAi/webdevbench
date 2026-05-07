'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth, hasRole } from '@/lib/auth/auth-context'
import { DashboardSidebar } from '@/components/dashboard/sidebar'
import { Loader2, GraduationCap } from 'lucide-react'

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const { user, profile, loading } = useAuth()

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push('/login')
      } else if (profile && !hasRole(profile, ['admin'])) {
        router.push('/login')
      }
    }
  }, [user, profile, loading, router])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="p-4 rounded-2xl bg-primary">
            <GraduationCap className="h-12 w-12 text-primary-foreground" />
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading...</span>
          </div>
        </div>
      </div>
    )
  }

  if (!user || !profile || !hasRole(profile, ['admin'])) {
    return null
  }

  return (
    <div className="flex h-screen bg-background">
      <DashboardSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        {children}
        <footer className="flex items-center justify-center h-10 border-t border-border bg-card">
          <p className="text-xs text-muted-foreground">Powered by ExamEdge Academy</p>
        </footer>
      </div>
    </div>
  )
}
