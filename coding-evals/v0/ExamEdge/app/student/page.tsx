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
import { formatCurrency } from "@/lib/utils/currency"
import {
  Calendar,
  FileText,
  ClipboardList,
  CreditCard,
  TrendingUp,
  Clock,
  AlertTriangle,
} from "lucide-react"
import Link from "next/link"

interface StudentStats {
  attendancePercentage: number
  averageScore: number
  pendingAssignments: number
  pendingFees: number
}

interface UpcomingItem {
  id: string
  type: "assignment" | "test"
  title: string
  due_date: string
}

export default function StudentDashboard() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [stats, setStats] = useState<StudentStats>({
    attendancePercentage: 0,
    averageScore: 0,
    pendingAssignments: 0,
    pendingFees: 0,
  })
  const [upcomingItems, setUpcomingItems] = useState<UpcomingItem[]>([])
  const [recentScores, setRecentScores] = useState<any[]>([])
  const [studentData, setStudentData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile) {
      fetchStudentData()
    }
  }, [profile])

  async function fetchStudentData() {
    const supabase = createClient()
    
    try {
      // Get student record
      const { data: student } = await supabase
        .from("students")
        .select("*, batch:batches(name)")
        .eq("profile_id", profile!.id)
        .single()

      if (!student) return
      setStudentData(student)

      // Get attendance stats (last 30 days)
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
      
      const { data: attendance } = await supabase
        .from("attendance")
        .select("status")
        .eq("student_id", student.id)
        .gte("date", thirtyDaysAgo.toISOString().split("T")[0])

      const totalDays = attendance?.length || 0
      const presentDays = attendance?.filter(a => a.status === "present" || a.status === "late").length || 0
      const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0

      // Get test scores
      const { data: scores } = await supabase
        .from("test_scores")
        .select("score, test:tests(name, max_score, date)")
        .eq("student_id", student.id)
        .order("created_at", { ascending: false })

      const averageScore = scores && scores.length > 0
        ? Math.round(
            scores.reduce((acc, s) => {
              const test = s.test as any
              return acc + (s.score / test.max_score) * 100
            }, 0) / scores.length
          )
        : 0

      // Get pending assignments
      const { count: pendingAssignments } = await supabase
        .from("assignments")
        .select("id", { count: "exact", head: true })
        .eq("batch_id", student.batch_id)
        .gte("due_date", new Date().toISOString())
        .not(
          "id",
          "in",
          `(${(
            await supabase
              .from("assignment_submissions")
              .select("assignment_id")
              .eq("student_id", student.id)
          ).data?.map(s => s.assignment_id).join(",") || "00000000-0000-0000-0000-000000000000"})`
        )

      // Get pending fees
      const { data: feePlan } = await supabase
        .from("fee_plans")
        .select("amount")
        .eq("branch_id", profile!.branch_id)
        .single()

      const { data: payments } = await supabase
        .from("fee_payments")
        .select("amount")
        .eq("student_id", student.id)
        .eq("status", "paid")

      const totalPaid = payments?.reduce((acc, p) => acc + p.amount, 0) || 0
      const monthsEnrolled = Math.ceil(
        (Date.now() - new Date(student.created_at).getTime()) / (30 * 24 * 60 * 60 * 1000)
      ) || 1
      const expectedFees = (feePlan?.amount || 0) * monthsEnrolled
      const pendingFees = Math.max(0, expectedFees - totalPaid)

      // Get upcoming assignments
      const { data: upcomingAssignments } = await supabase
        .from("assignments")
        .select("id, title, due_date")
        .eq("batch_id", student.batch_id)
        .gte("due_date", new Date().toISOString())
        .order("due_date")
        .limit(3)

      const upcoming: UpcomingItem[] = (upcomingAssignments || []).map(a => ({
        id: a.id,
        type: "assignment",
        title: a.title,
        due_date: a.due_date,
      }))

      setStats({
        attendancePercentage,
        averageScore,
        pendingAssignments: pendingAssignments || 0,
        pendingFees,
      })
      setUpcomingItems(upcoming)
      setRecentScores((scores || []).slice(0, 5))
    } catch (error) {
      console.error("Error fetching student data:", error)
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
        <h1 className="text-3xl font-bold text-foreground">{t("studentDashboard")}</h1>
        <p className="text-muted-foreground mt-1">
          Welcome back, {profile?.full_name}
          {studentData?.batch && (
            <Badge variant="outline" className="ml-2">
              {studentData.batch.name}
            </Badge>
          )}
        </p>
      </div>

      {/* Fee Warning Banner */}
      {stats.pendingFees > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                <div>
                  <p className="font-medium text-red-700">Fee Payment Due</p>
                  <p className="text-sm text-red-600">
                    You have pending fees of {formatCurrency(stats.pendingFees)}
                  </p>
                </div>
              </div>
              <Button variant="destructive" size="sm" asChild>
                <Link href="/student/fees">Pay Now</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title={t("attendance")}
          value={`${stats.attendancePercentage}%`}
          icon={Calendar}
          description="Last 30 days"
          variant={stats.attendancePercentage < 75 ? "warning" : "default"}
        />
        <StatsCard
          title="Average Score"
          value={`${stats.averageScore}%`}
          icon={TrendingUp}
          description="Across all tests"
          variant={stats.averageScore < 40 ? "destructive" : "default"}
        />
        <StatsCard
          title="Pending Assignments"
          value={stats.pendingAssignments}
          icon={FileText}
          description="Due soon"
        />
        <StatsCard
          title="Pending Fees"
          value={formatCurrency(stats.pendingFees)}
          icon={CreditCard}
          description="To be paid"
          variant={stats.pendingFees > 0 ? "destructive" : "default"}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Upcoming Assignments */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Upcoming Assignments
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingItems.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                No upcoming assignments
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingItems.map((item) => {
                  const daysLeft = Math.ceil(
                    (new Date(item.due_date).getTime() - Date.now()) / (24 * 60 * 60 * 1000)
                  )
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-3 rounded-lg border bg-card"
                    >
                      <div>
                        <p className="font-medium">{item.title}</p>
                        <p className="text-sm text-muted-foreground">
                          Due: {formatDateDDMMYYYY(item.due_date)}
                        </p>
                      </div>
                      <Badge
                        variant={daysLeft <= 2 ? "destructive" : "outline"}
                      >
                        {daysLeft} days left
                      </Badge>
                    </div>
                  )
                })}
              </div>
            )}
            <Button variant="outline" className="w-full mt-4" asChild>
              <Link href="/student/assignments">View All Assignments</Link>
            </Button>
          </CardContent>
        </Card>

        {/* Recent Test Scores */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              Recent Test Scores
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentScores.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                No test scores yet
              </p>
            ) : (
              <div className="space-y-3">
                {recentScores.map((score, index) => {
                  const test = score.test as any
                  const percentage = (score.score / test.max_score) * 100
                  const isBelowThreshold = percentage < 40

                  return (
                    <div
                      key={index}
                      className={`flex items-center justify-between p-3 rounded-lg border ${
                        isBelowThreshold ? "bg-red-50 border-red-200" : "bg-card"
                      }`}
                    >
                      <div>
                        <p className="font-medium">{test.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatDateDDMMYYYY(test.date)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className={`font-bold ${
                            isBelowThreshold ? "text-red-600" : "text-foreground"
                          }`}
                        >
                          {score.score}/{test.max_score}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {percentage.toFixed(0)}%
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            <Button variant="outline" className="w-full mt-4" asChild>
              <Link href="/student/tests">View All Scores</Link>
            </Button>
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
              <Link href="/student/doubts" className="flex flex-col items-center gap-2">
                <FileText className="h-6 w-6" />
                <span>Ask a Doubt</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/student/assignments" className="flex flex-col items-center gap-2">
                <FileText className="h-6 w-6" />
                <span>Submit Assignment</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/student/leaderboard" className="flex flex-col items-center gap-2">
                <TrendingUp className="h-6 w-6" />
                <span>View Leaderboard</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/student/fees" className="flex flex-col items-center gap-2">
                <CreditCard className="h-6 w-6" />
                <span>View Fees</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
