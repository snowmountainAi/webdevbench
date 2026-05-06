"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { useTranslations } from "@/lib/i18n/use-translations"
import { formatDateDDMMYYYY } from "@/lib/utils/date"
import { HelpCircle, MessageCircle, CheckCircle2, Clock, Send } from "lucide-react"

interface Batch {
  id: string
  name: string
}

interface Doubt {
  id: string
  question: string
  subject: string
  answer: string | null
  answered_at: string | null
  created_at: string
  batch: { name: string }
  student: {
    roll_number: string
    profile: { full_name: string }
  }
}

export default function TeacherDoubtsPage() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useTranslations()
  const [batches, setBatches] = useState<Batch[]>([])
  const [doubts, setDoubts] = useState<Doubt[]>([])
  const [selectedBatch, setSelectedBatch] = useState<string>("all")
  const [activeTab, setActiveTab] = useState<string>("pending")
  const [loading, setLoading] = useState(true)
  const [answerText, setAnswerText] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState<string | null>(null)

  useEffect(() => {
    if (profile) {
      fetchData()
    }
  }, [profile, selectedBatch, activeTab])

  async function fetchData() {
    const supabase = createClient()
    setLoading(true)
    
    try {
      const { data: teacher } = await supabase
        .from("teachers")
        .select("id")
        .eq("profile_id", profile!.id)
        .single()

      if (!teacher) return

      const { data: batchData } = await supabase
        .from("batches")
        .select("id, name")
        .eq("teacher_id", teacher.id)
        .eq("is_active", true)
        .order("name")

      setBatches(batchData || [])

      // Get doubts
      let query = supabase
        .from("doubts")
        .select(`
          *,
          batch:batches(name),
          student:students(
            roll_number,
            profile:profiles(full_name)
          )
        `)
        .in("batch_id", batchData?.map(b => b.id) || [])
        .order("created_at", { ascending: false })

      if (selectedBatch !== "all") {
        query = query.eq("batch_id", selectedBatch)
      }

      if (activeTab === "pending") {
        query = query.is("answer", null)
      } else {
        query = query.not("answer", "is", null)
      }

      const { data: doubtData } = await query

      setDoubts(doubtData as any || [])
    } catch (error) {
      console.error("Error fetching data:", error)
    } finally {
      setLoading(false)
    }
  }

  async function submitAnswer(doubtId: string) {
    const answer = answerText[doubtId]
    if (!answer?.trim()) {
      toast({
        title: "Error",
        description: "Please enter an answer",
        variant: "destructive",
      })
      return
    }

    setSubmitting(doubtId)
    const supabase = createClient()

    try {
      const { error } = await supabase
        .from("doubts")
        .update({
          answer: answer.trim(),
          answered_by: profile!.id,
          answered_at: new Date().toISOString(),
        })
        .eq("id", doubtId)

      if (error) throw error

      toast({
        title: t("success"),
        description: "Answer submitted successfully",
      })

      setAnswerText(prev => ({ ...prev, [doubtId]: "" }))
      fetchData()
    } catch (error) {
      console.error("Error submitting answer:", error)
      toast({
        title: t("error"),
        description: "Failed to submit answer",
        variant: "destructive",
      })
    } finally {
      setSubmitting(null)
    }
  }

  const pendingCount = doubts.length
  const answeredCount = doubts.length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t("doubts")}</h1>
        <p className="text-muted-foreground mt-1">
          Answer student doubts and questions
        </p>
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="w-64">
              <Select value={selectedBatch} onValueChange={setSelectedBatch}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by batch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Batches</SelectItem>
                  {batches.map((batch) => (
                    <SelectItem key={batch.id} value={batch.id}>
                      {batch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending" className="gap-2">
            <Clock className="h-4 w-4" />
            Pending
          </TabsTrigger>
          <TabsTrigger value="answered" className="gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Answered
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5" />
                Pending Doubts
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                </div>
              ) : doubts.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    No pending doubts! Great job keeping up.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {doubts.map((doubt) => (
                    <Card key={doubt.id} className="border-l-4 border-l-yellow-500">
                      <CardContent className="pt-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">{doubt.batch.name}</Badge>
                              <Badge variant="secondary">{doubt.subject}</Badge>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                              {doubt.student.profile.full_name} (Roll: {doubt.student.roll_number})
                            </p>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {formatDateDDMMYYYY(doubt.created_at)}
                          </span>
                        </div>
                        <div className="bg-muted/50 p-3 rounded-lg mb-4">
                          <p className="text-sm font-medium mb-1">Question:</p>
                          <p className="text-foreground">{doubt.question}</p>
                        </div>
                        <div className="space-y-2">
                          <Textarea
                            placeholder="Type your answer here..."
                            value={answerText[doubt.id] || ""}
                            onChange={(e) =>
                              setAnswerText(prev => ({ ...prev, [doubt.id]: e.target.value }))
                            }
                            rows={3}
                          />
                          <div className="flex justify-end">
                            <Button
                              onClick={() => submitAnswer(doubt.id)}
                              disabled={submitting === doubt.id}
                            >
                              {submitting === doubt.id ? (
                                "Submitting..."
                              ) : (
                                <>
                                  <Send className="h-4 w-4 mr-2" />
                                  Submit Answer
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="answered" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5" />
                Answered Doubts
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                </div>
              ) : doubts.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No answered doubts yet
                </p>
              ) : (
                <div className="space-y-4">
                  {doubts.map((doubt) => (
                    <Card key={doubt.id} className="border-l-4 border-l-green-500">
                      <CardContent className="pt-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">{doubt.batch.name}</Badge>
                              <Badge variant="secondary">{doubt.subject}</Badge>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                              {doubt.student.profile.full_name} (Roll: {doubt.student.roll_number})
                            </p>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            Asked: {formatDateDDMMYYYY(doubt.created_at)}
                          </span>
                        </div>
                        <div className="bg-muted/50 p-3 rounded-lg mb-3">
                          <p className="text-sm font-medium mb-1">Question:</p>
                          <p className="text-foreground">{doubt.question}</p>
                        </div>
                        <div className="bg-green-50 p-3 rounded-lg border border-green-200">
                          <p className="text-sm font-medium mb-1 text-green-700">Your Answer:</p>
                          <p className="text-foreground">{doubt.answer}</p>
                          <p className="text-xs text-muted-foreground mt-2">
                            Answered on {formatDateDDMMYYYY(doubt.answered_at!)}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
