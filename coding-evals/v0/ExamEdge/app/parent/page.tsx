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
  ClipboardList,
  CreditCard,
  TrendingUp,
  AlertTriangle,
  User,
} from "lucide-react"
import Link from "next/link"

interface ChildInfo {
  id: string
  name: string
  roll_number: string
  batch_name: string
  attendance_percentage: number
  average_score: number
  pending_fees: number
}

interface RecentScore {
  test_name: string
  subject: string
  score: number
  max_score: number
  date: string
}

export default function ParentDashboard() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [children, setChildren] = useState<ChildInfo[]>([])
  const [recentScores, setRecentScores] = useState<RecentScore[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile) {
      fetchParentData()
    }
  }, [profile])

  async function fetchParentData() {
    const supabase = createClient()
    
    try {
      // Get all children linked to this parent
      const { data: childrenData } = await supabase
        .from("students")
        .select(`
          id,
          roll_number,
          parent_id,
          profile:profiles(full_name),
          batch:batches(name)
        `)
        .eq("parent_id", profile!.id)
        .eq("is_active", true)

      if (!childrenData || childrenData.length === 0) {
        setLoading(false)
        return
      }

      const childInfo: ChildInfo[] = []
      const allScores: RecentScore[] = []

      for (const child of childrenData) {
        // Get attendance (last 30 days)
        const thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
        
        const { data: attendance } = await supabase
          .from("attendance")
          .select("status")
          .eq("student_id", child.id)
          .gte("date", thirtyDaysAgo.toISOString().split("T")[0])

        const totalDays = attendance?.length || 0
        const presentDays = attendance?.filter(a => a.status === "present" || a.status === "late").length || 0
        const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0

        // Get test scores
        const { data: scores } = await supabase
          .from("test_scores")
          .select("score, test:tests(name, subject, max_score, date)")
          .eq("student_id", child.id)
          .order("created_at", { ascending: false })

        const averageScore = scores && scores.length > 0
          ? Math.round(
              scores.reduce((acc, s) => {
                const test = s.test as any
                return acc + (s.score / test.max_score) * 100
              }, 0) / scores.length
            )
          : 0

        // Get pending fees
        const { data: feePlan } = await supabase
          .from("fee_plans")
          .select("amount")
          .eq("branch_id", profile!.branch_id)
          .single()

        const { data: payments } = await supabase
          .from("fee_payments")
          .select("amount")
          .eq("student_id", child.id)
          .eq("status", "paid")

        const totalPaid = payments?.reduce((acc, p) => acc + p.amount, 0) || 0
        const monthsEnrolled = 3 // Simplified calculation
        const expectedFees = (feePlan?.amount || 0) * monthsEnrolled
        const pendingFees = Math.max(0, expectedFees - totalPaid)

        childInfo.push({
          id: child.id,
          name: (child.profile as any)?.full_name || "Unknown",
          roll_number: child.roll_number,
          batch_name: (child.batch as any)?.name || "Unknown",
          attendance_percentage: attendancePercentage,
          average_score: averageScore,
          pending_fees: pendingFees,
        })

        // Add recent scores
        scores?.slice(0, 3).forEach(s => {
          const test = s.test as any
          allScores.push({
            test_name: test.name,
            subject: test.subject,
            score: s.score,
            max_score: test.max_score,
            date: test.date,
          })
        })
      }

      setChildren(childInfo)
      setRecentScores(allScores.slice(0, 5))
    } catch (error) {
      console.error("Error fetching parent data:", error)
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
        <h1 className="text-3xl font-bold text-foreground">{t("parentDashboard")}</h1>
        <p className="text-muted-foreground mt-1">
          Welcome back, {profile?.full_name}
        </p>
      </div>

      {children.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <div className="text-center">
              <User className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">
                No children linked to your account yet. Please contact the administration.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Children Cards */}
          {children.map((child) => (
            <Card key={child.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5" />
                    {child.name}
                  </CardTitle>
                  <Badge variant="outline">
                    Roll: {child.roll_number} | {child.batch_name}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {/* Fee Warning */}
                {child.pending_fees > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-red-500" />
                      <div>
                        <p className="font-medium text-red-700">Fee Payment Due</p>
                        <p className="text-sm text-red-600">
                          Pending: {formatCurrency(child.pending_fees)}
                        </p>
                      </div>
                    </div>
                    <Button variant="destructive" size="sm" asChild>
                      <Link href="/parent/fees">View Details</Link>
                    </Button>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="p-4 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-2 mb-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">{t("attendance")}</span>
                    </div>
                    <p className={`text-2xl font-bold ${
                      child.attendance_percentage < 75 ? "text-red-600" : "text-foreground"
                    }`}>
                      {child.attendance_percentage}%
                    </p>
                    {child.attendance_percentage < 75 && (
                      <p className="text-xs text-red-500 mt-1">Below 75%</p>
                    )}
                  </div>
                  <div className="p-4 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Average Score</span>
                    </div>
                    <p className={`text-2xl font-bold ${
                      child.average_score < 40 ? "text-red-600" : "text-foreground"
                    }`}>
                      {child.average_score}%
                    </p>
                    {child.average_score < 40 && (
                      <p className="text-xs text-red-500 mt-1">Needs improvement</p>
                    )}
                  </div>
                  <div className="p-4 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-2 mb-2">
                      <CreditCard className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Pending Fees</span>
                    </div>
                    <p className={`text-2xl font-bold ${
                      child.pending_fees > 0 ? "text-red-600" : "text-green-600"
                    }`}>
                      {formatCurrency(child.pending_fees)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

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
                <p className="text-center text-muted-foreground py-4">
                  No test scores yet
                </p>
              ) : (
                <div className="space-y-3">
                  {recentScores.map((score, index) => {
                    const percentage = (score.score / score.max_score) * 100
                    const isBelowThreshold = percentage < 40

                    return (
                      <div
                        key={index}
                        className={`flex items-center justify-between p-3 rounded-lg border ${
                          isBelowThreshold ? "bg-red-50 border-red-200" : ""
                        }`}
                      >
                        <div>
                          <p className="font-medium flex items-center gap-2">
                            {score.test_name}
                            {isBelowThreshold && (
                              <AlertTriangle className="h-4 w-4 text-red-500" />
                            )}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className="text-xs">
                              {score.subject}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {formatDateDDMMYYYY(score.date)}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold ${
                            isBelowThreshold ? "text-red-600" : ""
                          }`}>
                            {score.score}/{score.max_score}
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
                <Link href="/parent/tests">View All Scores</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Quick Links */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/parent/attendance" className="flex flex-col items-center gap-2">
                <Calendar className="h-6 w-6" />
                <span>View Attendance</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/parent/tests" className="flex flex-col items-center gap-2">
                <ClipboardList className="h-6 w-6" />
                <span>View Test Scores</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto py-4" asChild>
              <Link href="/parent/fees" className="flex flex-col items-center gap-2">
                <CreditCard className="h-6 w-6" />
                <span>Fee Details</span>
              </Link>
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
