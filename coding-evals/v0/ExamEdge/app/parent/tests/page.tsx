"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useTranslations } from "@/lib/i18n/use-translations"
import { formatDateDDMMYYYY } from "@/lib/utils/date"
import { ClipboardList, TrendingUp, AlertTriangle, User } from "lucide-react"

interface Child {
  id: string
  name: string
  roll_number: string
}

interface TestScore {
  id: string
  score: number
  test: {
    name: string
    subject: string
    max_score: number
    date: string
  }
}

export default function ParentTestsPage() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [children, setChildren] = useState<Child[]>([])
  const [selectedChild, setSelectedChild] = useState<string>("")
  const [scores, setScores] = useState<TestScore[]>([])
  const [averageScore, setAverageScore] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile) {
      fetchChildren()
    }
  }, [profile])

  useEffect(() => {
    if (selectedChild) {
      fetchScores()
    }
  }, [selectedChild])

  async function fetchChildren() {
    const supabase = createClient()
    
    try {
      const { data } = await supabase
        .from("students")
        .select("id, roll_number, profile:profiles(full_name)")
        .eq("parent_id", profile!.id)
        .eq("is_active", true)

      const childList = (data || []).map(c => ({
        id: c.id,
        name: (c.profile as any)?.full_name || "Unknown",
        roll_number: c.roll_number,
      }))

      setChildren(childList)
      if (childList.length > 0) {
        setSelectedChild(childList[0].id)
      }
    } catch (error) {
      console.error("Error fetching children:", error)
    } finally {
      setLoading(false)
    }
  }

  async function fetchScores() {
    const supabase = createClient()
    setLoading(true)
    
    try {
      const { data } = await supabase
        .from("test_scores")
        .select(`
          id,
          score,
          test:tests(name, subject, max_score, date)
        `)
        .eq("student_id", selectedChild)
        .order("created_at", { ascending: false })

      const scoreData = data as TestScore[] || []
      setScores(scoreData)

      if (scoreData.length > 0) {
        const avg = scoreData.reduce((acc, s) => {
          return acc + (s.score / s.test.max_score) * 100
        }, 0) / scoreData.length
        setAverageScore(Math.round(avg))
      } else {
        setAverageScore(0)
      }
    } catch (error) {
      console.error("Error fetching scores:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t("testScores")}</h1>
        <p className="text-muted-foreground mt-1">
          View your child&apos;s test performance
        </p>
      </div>

      {/* Child Selector */}
      {children.length > 1 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <User className="h-5 w-5 text-muted-foreground" />
              <Select value={selectedChild} onValueChange={setSelectedChild}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select child" />
                </SelectTrigger>
                <SelectContent>
                  {children.map((child) => (
                    <SelectItem key={child.id} value={child.id}>
                      {child.name} (Roll: {child.roll_number})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Average Score */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Overall Average</p>
                <p className="text-3xl font-bold">{averageScore}%</p>
              </div>
            </div>
            {averageScore < 40 && averageScore > 0 && (
              <Badge variant="destructive" className="flex items-center gap-1">
                <AlertTriangle className="h-4 w-4" />
                Needs Improvement
              </Badge>
            )}
          </div>
          <div className="w-full bg-muted rounded-full h-3 mt-4">
            <div
              className={`h-3 rounded-full transition-all ${
                averageScore < 40 ? "bg-red-500" : averageScore < 60 ? "bg-yellow-500" : "bg-green-500"
              }`}
              style={{ width: `${averageScore}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Test Scores List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Test History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : scores.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No test scores yet
            </p>
          ) : (
            <div className="space-y-3">
              {scores.map((score) => {
                const percentage = (score.score / score.test.max_score) * 100
                const isBelowThreshold = percentage < 40

                return (
                  <div
                    key={score.id}
                    className={`flex items-center justify-between p-4 rounded-lg border ${
                      isBelowThreshold ? "bg-red-50 border-red-200" : "bg-card"
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{score.test.name}</p>
                        {isBelowThreshold && (
                          <AlertTriangle className="h-4 w-4 text-red-500" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          {score.test.subject}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatDateDDMMYYYY(score.test.date)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p
                        className={`text-xl font-bold ${
                          isBelowThreshold ? "text-red-600" : "text-foreground"
                        }`}
                      >
                        {score.score}/{score.test.max_score}
                      </p>
                      <p
                        className={`text-sm ${
                          isBelowThreshold ? "text-red-500" : "text-muted-foreground"
                        }`}
                      >
                        {percentage.toFixed(0)}%
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
