'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth/auth-context'
import { useTranslations } from '@/lib/i18n/use-translations'
import { createClient } from '@/lib/supabase/client'
import { DashboardHeader } from '@/components/dashboard/header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Trophy, Medal, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface LeaderboardEntry {
  studentId: string
  studentName: string
  branchName: string
  batchName: string
  averageScore: number
  rank: number
}

export default function LeaderboardPage() {
  const { profile } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchLeaderboard() {
      // Fetch all test scores with student details
      const { data: scoresData, error } = await supabase
        .from('test_scores')
        .select(`
          score,
          tests(max_score),
          students(
            id,
            profiles!students_profile_id_fkey(full_name),
            batches(name, branches(name))
          )
        `)

      if (error) {
        console.error('[v0] Error fetching leaderboard:', error)
        setLoading(false)
        return
      }

      // Calculate average percentage for each student
      const studentScores = new Map<string, {
        totalPercent: number
        count: number
        studentName: string
        branchName: string
        batchName: string
      }>()

      scoresData?.forEach((score: {
        score: number
        tests: { max_score: number } | null
        students: {
          id: string
          profiles: { full_name: string }
          batches: { name: string; branches: { name: string } }
        } | null
      }) => {
        if (!score.students || !score.tests) return

        const studentId = score.students.id
        const percentage = (score.score / score.tests.max_score) * 100

        if (studentScores.has(studentId)) {
          const existing = studentScores.get(studentId)!
          existing.totalPercent += percentage
          existing.count += 1
        } else {
          studentScores.set(studentId, {
            totalPercent: percentage,
            count: 1,
            studentName: score.students.profiles?.full_name || 'Unknown',
            branchName: score.students.batches?.branches?.name || 'Unknown',
            batchName: score.students.batches?.name || 'Unknown',
          })
        }
      })

      // Convert to array and calculate averages
      const entries: LeaderboardEntry[] = Array.from(studentScores.entries())
        .map(([studentId, data]) => ({
          studentId,
          studentName: data.studentName,
          branchName: data.branchName,
          batchName: data.batchName,
          averageScore: Math.round(data.totalPercent / data.count),
          rank: 0,
        }))
        .sort((a, b) => b.averageScore - a.averageScore)
        .slice(0, 10)
        .map((entry, index) => ({
          ...entry,
          rank: index + 1,
        }))

      setLeaderboard(entries)
      setLoading(false)
    }

    fetchLeaderboard()
  }, [supabase])

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Trophy className="h-6 w-6 text-yellow-500" />
      case 2:
        return <Medal className="h-6 w-6 text-gray-400" />
      case 3:
        return <Medal className="h-6 w-6 text-amber-600" />
      default:
        return <span className="w-6 h-6 flex items-center justify-center text-muted-foreground font-bold">{rank}</span>
    }
  }

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-yellow-50 border-yellow-200 dark:bg-yellow-950/20 dark:border-yellow-800'
      case 2:
        return 'bg-gray-50 border-gray-200 dark:bg-gray-900/20 dark:border-gray-700'
      case 3:
        return 'bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800'
      default:
        return ''
    }
  }

  return (
    <>
      <DashboardHeader title={t('nav.leaderboard')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6 max-w-3xl mx-auto">
          {/* Header */}
          <div className="text-center">
            <div className="inline-flex items-center justify-center p-3 rounded-full bg-primary/10 mb-4">
              <Trophy className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-2xl font-bold">{t('leaderboard.topPerformers')}</h2>
            <p className="text-muted-foreground mt-1">{t('leaderboard.crossBranch')}</p>
          </div>

          {/* Leaderboard */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-primary" />
                Top 10 Students
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No test scores available yet. The leaderboard will populate as tests are conducted.
                </div>
              ) : (
                <div className="space-y-3">
                  {leaderboard.map((entry) => (
                    <div
                      key={entry.studentId}
                      className={cn(
                        'flex items-center gap-4 p-4 rounded-lg border transition-colors',
                        getRankStyle(entry.rank),
                        entry.rank > 3 && 'hover:bg-muted/50'
                      )}
                    >
                      {/* Rank */}
                      <div className="flex-shrink-0">
                        {getRankIcon(entry.rank)}
                      </div>

                      {/* Student Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground truncate">
                          {entry.studentName}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {entry.batchName}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {entry.branchName}
                          </span>
                        </div>
                      </div>

                      {/* Score */}
                      <div className="flex-shrink-0 text-right">
                        <p className={cn(
                          'text-xl font-bold',
                          entry.rank === 1 && 'text-yellow-600 dark:text-yellow-500',
                          entry.rank === 2 && 'text-gray-600 dark:text-gray-400',
                          entry.rank === 3 && 'text-amber-600 dark:text-amber-500',
                          entry.rank > 3 && 'text-foreground'
                        )}>
                          {entry.averageScore}%
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t('leaderboard.avgScore')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  )
}
