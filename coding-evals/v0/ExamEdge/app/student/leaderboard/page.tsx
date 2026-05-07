"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTranslations } from "@/lib/i18n/use-translations"
import { Trophy, Medal, Award, Users } from "lucide-react"

interface LeaderboardEntry {
  rank: number
  student_id: string
  student_name: string
  branch_name: string
  average_score: number
  is_current_user: boolean
}

export default function StudentLeaderboardPage() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [globalLeaderboard, setGlobalLeaderboard] = useState<LeaderboardEntry[]>([])
  const [branchLeaderboard, setBranchLeaderboard] = useState<LeaderboardEntry[]>([])
  const [currentUserRank, setCurrentUserRank] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile) {
      fetchLeaderboard()
    }
  }, [profile])

  async function fetchLeaderboard() {
    const supabase = createClient()
    
    try {
      const { data: student } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profile!.id)
        .single()

      // Get all test scores with student and branch info
      const { data: scoresData } = await supabase
        .from("test_scores")
        .select(`
          score,
          student:students(
            id,
            profile:profiles(full_name, branch_id),
            batch:batches(branch:branches(name))
          ),
          test:tests(max_score)
        `)

      // Group scores by student and calculate average
      const studentScores = new Map<string, {
        student_id: string
        student_name: string
        branch_id: string
        branch_name: string
        total_percentage: number
        count: number
      }>()

      scoresData?.forEach(score => {
        const studentInfo = score.student as any
        const studentId = studentInfo.id
        const testInfo = score.test as any
        const percentage = (score.score / testInfo.max_score) * 100

        if (!studentScores.has(studentId)) {
          studentScores.set(studentId, {
            student_id: studentId,
            student_name: studentInfo.profile?.full_name || "Unknown",
            branch_id: studentInfo.profile?.branch_id || "",
            branch_name: studentInfo.batch?.branch?.name || "Unknown",
            total_percentage: 0,
            count: 0,
          })
        }

        const existing = studentScores.get(studentId)!
        existing.total_percentage += percentage
        existing.count += 1
      })

      // Calculate averages and sort
      const allStudents = Array.from(studentScores.values())
        .map(s => ({
          ...s,
          average_score: Math.round(s.total_percentage / s.count),
        }))
        .filter(s => s.count > 0)
        .sort((a, b) => b.average_score - a.average_score)

      // Global top 10
      const global = allStudents.slice(0, 10).map((s, index) => ({
        rank: index + 1,
        student_id: s.student_id,
        student_name: s.student_name,
        branch_name: s.branch_name,
        average_score: s.average_score,
        is_current_user: s.student_id === student?.id,
      }))

      // Branch top 10
      const branchStudents = allStudents
        .filter(s => s.branch_id === profile!.branch_id)
        .slice(0, 10)
        .map((s, index) => ({
          rank: index + 1,
          student_id: s.student_id,
          student_name: s.student_name,
          branch_name: s.branch_name,
          average_score: s.average_score,
          is_current_user: s.student_id === student?.id,
        }))

      // Find current user's rank
      const userRankIndex = allStudents.findIndex(s => s.student_id === student?.id)
      const userRank = userRankIndex >= 0 ? userRankIndex + 1 : null

      setGlobalLeaderboard(global)
      setBranchLeaderboard(branchStudents)
      setCurrentUserRank(userRank)
    } catch (error) {
      console.error("Error fetching leaderboard:", error)
    } finally {
      setLoading(false)
    }
  }

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Trophy className="h-5 w-5 text-yellow-500" />
      case 2:
        return <Medal className="h-5 w-5 text-gray-400" />
      case 3:
        return <Award className="h-5 w-5 text-amber-600" />
      default:
        return <span className="w-5 text-center font-bold text-muted-foreground">{rank}</span>
    }
  }

  const getRankBadge = (rank: number) => {
    switch (rank) {
      case 1:
        return "bg-yellow-100 text-yellow-700 border-yellow-300"
      case 2:
        return "bg-gray-100 text-gray-700 border-gray-300"
      case 3:
        return "bg-amber-100 text-amber-700 border-amber-300"
      default:
        return ""
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  const LeaderboardTable = ({ data }: { data: LeaderboardEntry[] }) => (
    <div className="space-y-2">
      {data.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">
          No data available yet
        </p>
      ) : (
        data.map((entry) => (
          <div
            key={entry.student_id}
            className={`flex items-center gap-4 p-3 rounded-lg border ${
              entry.is_current_user
                ? "bg-primary/10 border-primary"
                : entry.rank <= 3
                ? getRankBadge(entry.rank)
                : ""
            }`}
          >
            <div className="w-8 flex justify-center">
              {getRankIcon(entry.rank)}
            </div>
            <div className="flex-1">
              <p className={`font-medium ${entry.is_current_user ? "text-primary" : ""}`}>
                {entry.student_name}
                {entry.is_current_user && (
                  <Badge variant="outline" className="ml-2 text-xs">
                    You
                  </Badge>
                )}
              </p>
              <p className="text-sm text-muted-foreground">{entry.branch_name}</p>
            </div>
            <div className="text-right">
              <p className={`text-xl font-bold ${
                entry.is_current_user ? "text-primary" : ""
              }`}>
                {entry.average_score}%
              </p>
              <p className="text-xs text-muted-foreground">Average Score</p>
            </div>
          </div>
        ))
      )}
    </div>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t("leaderboard")}</h1>
        <p className="text-muted-foreground mt-1">
          See how you rank against other students
        </p>
      </div>

      {/* Current User Rank */}
      {currentUserRank && (
        <Card className="bg-primary/5 border-primary">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Trophy className="h-6 w-6 text-primary" />
                <div>
                  <p className="font-medium">Your Global Rank</p>
                  <p className="text-sm text-muted-foreground">
                    Keep improving to climb higher!
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-2xl font-bold px-4 py-2 border-primary text-primary">
                #{currentUserRank}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="global">
        <TabsList>
          <TabsTrigger value="global" className="gap-2">
            <Trophy className="h-4 w-4" />
            All Branches
          </TabsTrigger>
          <TabsTrigger value="branch" className="gap-2">
            <Users className="h-4 w-4" />
            My Branch
          </TabsTrigger>
        </TabsList>

        <TabsContent value="global" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-yellow-500" />
                Top 10 Students (All Branches)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <LeaderboardTable data={globalLeaderboard} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="branch" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Top 10 Students (My Branch)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <LeaderboardTable data={branchLeaderboard} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
