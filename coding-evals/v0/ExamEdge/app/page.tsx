'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth, getRoleRedirect } from '@/lib/auth/auth-context'
import { GraduationCap, Loader2 } from 'lucide-react'

export default function HomePage() {
  const router = useRouter()
  const { user, profile, loading } = useAuth()

  useEffect(() => {
    if (!loading) {
      if (user && profile) {
        router.push(getRoleRedirect(profile.role))
      } else {
        router.push('/login')
      }
    }
  }, [user, profile, loading, router])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="p-4 rounded-2xl bg-primary">
          <GraduationCap className="h-12 w-12 text-primary-foreground" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">ExamEdge Academy</h1>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading...</span>
        </div>
      </div>
    </div>
  )
}
