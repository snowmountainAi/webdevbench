'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth/auth-context'
import { useTranslations } from '@/lib/i18n/use-translations'
import { createClient } from '@/lib/supabase/client'
import { DashboardHeader } from '@/components/dashboard/header'
import { StatsCard } from '@/components/dashboard/stats-card'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils/date'
import { formatCurrency } from '@/lib/utils/currency'
import {
  Users,
  UserCheck,
  BookOpen,
  Calendar,
  IndianRupee,
  HelpCircle,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react'

interface DashboardStats {
  totalStudents: number
  totalTeachers: number
  totalBatches: number
  attendanceRate: number
  pendingFees: number
  openDoubts: number
}

interface RecentActivity {
  id: string
  type: 'attendance' | 'fee' | 'doubt' | 'test'
  message: string
  timestamp: string
}

export default function AdminDashboard() {
  const { profile } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()
  
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    totalTeachers: 0,
    totalBatches: 0,
    attendanceRate: 0,
    pendingFees: 0,
    openDoubts: 0,
  })
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        // Fetch counts
        const [studentsRes, teachersRes, batchesRes, doubtsRes, feesRes] = await Promise.all([
          supabase.from('students').select('id', { count: 'exact', head: true }).eq('is_active', true),
          supabase.from('teachers').select('id', { count: 'exact', head: true }),
          supabase.from('batches').select('id', { count: 'exact', head: true }),
          supabase.from('doubts').select('id', { count: 'exact', head: true }).eq('status', 'open'),
          supabase.from('fee_payments').select('amount_due, amount_paid').in('status', ['pending', 'partial', 'overdue']),
        ])

        // Calculate pending fees
        const pendingFees = feesRes.data?.reduce((sum, f) => sum + (f.amount_due - f.amount_paid), 0) || 0

        // Calculate attendance rate (last 7 days)
        const sevenDaysAgo = new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
        const { data: attendanceData } = await supabase
          .from('attendance')
          .select('status')
          .gte('date', sevenDaysAgo.toISOString().split('T')[0])
        
        const totalAttendance = attendanceData?.length || 0
        const presentCount = attendanceData?.filter(a => a.status === 'present').length || 0
        const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0

        setStats({
          totalStudents: studentsRes.count || 0,
          totalTeachers: teachersRes.count || 0,
          totalBatches: batchesRes.count || 0,
          attendanceRate,
          pendingFees,
          openDoubts: doubtsRes.count || 0,
        })

        // Fetch recent activity (announcements, tests, etc.)
        const { data: announcements } = await supabase
          .from('announcements')
          .select('id, title, created_at')
          .order('created_at', { ascending: false })
          .limit(5)

        const activity: RecentActivity[] = (announcements || []).map(a => ({
          id: a.id,
          type: 'test' as const,
          message: `New announcement: ${a.title}`,
          timestamp: a.created_at,
        }))

        setRecentActivity(activity)
      } catch (error) {
        console.error('[v0] Error fetching dashboard data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchDashboardData()
  }, [supabase])

  if (loading) {
    return (
      <>
        <DashboardHeader title={t('nav.dashboard')} />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <div className="h-20 bg-muted rounded" />
                </CardContent>
              </Card>
            ))}
          </div>
        </main>
      </>
    )
  }

  return (
    <>
      <DashboardHeader title={t('nav.dashboard')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6">
          {/* Welcome Message */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                {t('dashboard.welcome')}, {profile?.full_name?.split(' ')[0]}!
              </h2>
              <p className="text-muted-foreground">{formatDate(new Date())}</p>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatsCard
              title={t('dashboard.totalStudents')}
              value={stats.totalStudents}
              icon={<Users className="h-5 w-5" />}
            />
            <StatsCard
              title={t('dashboard.totalTeachers')}
              value={stats.totalTeachers}
              icon={<UserCheck className="h-5 w-5" />}
            />
            <StatsCard
              title={t('dashboard.totalBatches')}
              value={stats.totalBatches}
              icon={<BookOpen className="h-5 w-5" />}
            />
            <StatsCard
              title={t('dashboard.attendanceRate')}
              value={`${stats.attendanceRate}%`}
              icon={<Calendar className="h-5 w-5" />}
              description="Last 7 days"
            />
            <StatsCard
              title={t('dashboard.pendingFees')}
              value={formatCurrency(stats.pendingFees)}
              icon={<IndianRupee className="h-5 w-5" />}
              className={stats.pendingFees > 0 ? 'border-warning' : ''}
            />
            <StatsCard
              title={t('dashboard.openDoubts')}
              value={stats.openDoubts}
              icon={<HelpCircle className="h-5 w-5" />}
            />
          </div>

          {/* Quick Actions and Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Quick Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Quick Overview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <span className="text-sm">Active Students</span>
                    <Badge variant="secondary">{stats.totalStudents}</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <span className="text-sm">Teachers</span>
                    <Badge variant="secondary">{stats.totalTeachers}</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <span className="text-sm">Running Batches</span>
                    <Badge variant="secondary">{stats.totalBatches}</Badge>
                  </div>
                  {stats.openDoubts > 0 && (
                    <div className="flex items-center justify-between p-3 bg-warning/10 rounded-lg">
                      <span className="text-sm flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-warning" />
                        Unanswered Doubts
                      </span>
                      <Badge variant="outline" className="border-warning text-warning">
                        {stats.openDoubts}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle>{t('dashboard.recentActivity')}</CardTitle>
              </CardHeader>
              <CardContent>
                {recentActivity.length > 0 ? (
                  <div className="space-y-3">
                    {recentActivity.map((activity) => (
                      <div
                        key={activity.id}
                        className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg"
                      >
                        <div className="flex-1">
                          <p className="text-sm">{activity.message}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(activity.timestamp)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No recent activity
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </>
  )
}
