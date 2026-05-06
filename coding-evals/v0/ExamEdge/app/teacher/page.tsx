"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { StatsCard } from "@/components/dashboard/stats-card"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useTranslations } from "@/lib/i18n/use-translations"
import { formatDateDDMMYYYY } from "@/lib/utils/date"
import {
  Users,
  Calendar,
  FileText,
  HelpCircle,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react"
import Link from "next/link"

interface TeacherStats {
  totalBatches: number
  totalStudents: number
  pendingAssignments: number
  unansweredDoubts: number
}

interface RecentActivity {
  id: string
  type: "assignment" | "test" | "doubt"
  title: string
  batch_name: string
  created_at: string
}

export default function TeacherDashboard() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [stats, setStats] = useState<TeacherStats>({
    totalBatches: 0,
    totalStudents: 0,
    pendingAssignments: 0,
    unansweredDoubts: 0,
  })
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([])
  const [todayBatches, setTodayBatches] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile) {
      fetchTeacherData()
    }
  }, [profile])

  async function fetchTeacherData() {
    const supabase = createClient()
    
    try {
      // Get teacher record
      const { data: teacher } = await supabase
        .from("teachers")
        .select("id, subject")
        .eq("profile_id", profile!.id)
        .single()

      if (!teacher) return

      // Get batches for this teacher
      const { data: batches } = await supabase
        .from("batches")
        .select("id, name, schedule")
        .eq("teacher_id", teacher.id)
        .eq("is_active", true)

      const batchIds = batches?.map(b => b.id) || []

      // Get total students in these batches
      const { count: studentCount } = await supabase
        .from("students")
        .select("id", { count: "exact", head: true })
        .in("batch_id", batchIds)
        .eq("is_active", true)

      // Get pending assignment submissions (not yet submitted)
      const { data: assignments } = await supabase
        .from("assignments")
        .select("id")
        .in("batch_id", batchIds)
        .gte("due_date", new Date().toISOString())

      // Get unanswered doubts
      const { count: doubtCount } = await supabase
        .from("doubts")
        .select("id", { count: "exact", head: true })
        .in("batch_id", batchIds)
        .is("answer", null)

      // Get today's day for schedule
      const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
      const today = days[new Date().getDay()]
      
      const todaySchedule = batches?.filter(b => {
        const schedule = b.schedule as any
        return schedule && schedule[today]
      }) || []

      // Get recent activity
      const { data: recentAssignments } = await supabase
        .from("assignments")
        .select("id, title, batch:batches(name), created_at")
        .in("batch_id", batchIds)
        .order("created_at", { ascending: false })
        .limit(3)

      const { data: recentDoubts } = await supabase
        .from("doubts")
        .select("id, question, batch:batches(name), created_at")
        .in("batch_id", batchIds)
        .is("answer", null)
        .order("created_at", { ascending: false })
        .limit(3)

      const activity: RecentActivity[] = [
        ...(recentAssignments?.map(a => ({
          id: a.id,
          type: "assignment" as const,
          title: a.title,
          batch_name: (a.batch as any)?.name || "Unknown",
          created_at: a.created_at,
        })) || []),
        ...(recentDoubts?.map(d => ({
          id: d.id,
          type: "doubt" as const,
          title: d.question.substring(0, 50) + (d.question.length > 50 ? "..." : ""),
          batch_name: (d.batch as any)?.name || "Unknown",
          created_at: d.created_at,
        })) || []),
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5)

      setStats({
        totalBatches: batches?.length || 0,
        totalStudents: studentCount || 0,
        pendingAssignments: assignments?.length || 0,
        unansweredDoubts: doubtCount || 0,
      })
      setTodayBatches(todaySchedule)
      setRecentActivity(activity)
    } catch (error) {
      console.error("Error fetching teacher data:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t("teacherDashboard")}</h1>
        <p className="text-muted-foreground mt-1">
          Welcome back, {profile?.full_name}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title={t("myBatches")}
          value={stats.totalBatches}
          icon={Users}
          description="Active batches assigned"
        />
        <StatsCard
          title={t("totalStudents")}
          value={stats.totalStudents}
          icon={Calendar}
          description="Across all batches"
        />
        <StatsCard
          title="Active Assignments"
          value={stats.pendingAssignments}
          icon={FileText}
          description="With upcoming deadlines"
        />
        <StatsCard
          title={t("pendingDoubts")}
          value={stats.unansweredDoubts}
          icon={HelpCircle}
          description="Awaiting your response"
          variant={stats.unansweredDoubts > 0 ? "warning" : "default"}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Today's Schedule */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Today&apos;s Schedule
            </CardTitle>
          </CardHeader>
          <CardContent>
            {todayBatches.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                No classes scheduled for today
              </p>
            ) : (
              <div className="space-y-3">
                {todayBatches.map((batch) => {
                  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
                  const today = days[new Date().getDay()]
                  const schedule = batch.schedule?.[today]
                  
                  return (
                    <div
                      key={batch.id}
                      className="flex items-center justify-between p-3 rounded-lg border bg-card"
                    >
                      <div>
                        <p className="font-medium">{batch.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {schedule?.start_time} - {schedule?.end_time}
                        </p>
                      </div>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/teacher/attendance?batch=${batch.id}`}>
                          Mark Attendance
                        </Link>
                      </Button>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentActivity.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                No recent activity
              </p>
            ) : (
              <div className="space-y-3">
                {recentActivity.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-start gap-3 p-3 rounded-lg border bg-card"
                  >
                    {activity.type === "assignment" ? (
                      <FileText className="h-5 w-5 text-primary mt-0.5" />
                    ) : (
                      <HelpCircle className="h-5 w-5 text-warning mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{activity.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          {activity.batch_name}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatDateDDMMYYYY(activity.created_at)}
                        </span>
                      </div>
                    </div>
                    {activity.type === "doubt" && (
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/teacher/doubts?id=${activity.id}`}>
                          Answer
                        </Link>
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/teacher/attendance" className="flex flex-col items-center gap-2">
                <Calendar className="h-6 w-6" />
                <span>Mark Attendance</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/teacher/assignments" className="flex flex-col items-center gap-2">
                <FileText className="h-6 w-6" />
                <span>Create Assignment</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/teacher/tests" className="flex flex-col items-center gap-2">
                <CheckCircle2 className="h-6 w-6" />
                <span>Enter Test Scores</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/teacher/doubts" className="flex flex-col items-center gap-2">
                <HelpCircle className="h-6 w-6" />
                <span>Answer Doubts</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
