"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import { useTranslations } from "@/lib/i18n/use-translations"
import { formatDateDDMMYYYY } from "@/lib/utils/date"
import { HelpCircle, Plus, Clock, CheckCircle2, MessageCircle } from "lucide-react"

interface Doubt {
  id: string
  question: string
  subject: string
  answer: string | null
  answered_at: string | null
  created_at: string
  answered_by_profile?: { full_name: string } | null
}

export default function StudentDoubtsPage() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useTranslations()
  const [doubts, setDoubts] = useState<Doubt[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [studentId, setStudentId] = useState<string | null>(null)
  const [batchId, setBatchId] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    subject: "",
    question: "",
  })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (profile) {
      fetchDoubts()
    }
  }, [profile])

  async function fetchDoubts() {
    const supabase = createClient()
    
    try {
      const { data: student } = await supabase
        .from("students")
        .select("id, batch_id")
        .eq("profile_id", profile!.id)
        .single()

      if (!student) return
      setStudentId(student.id)
      setBatchId(student.batch_id)

      const { data } = await supabase
        .from("doubts")
        .select(`
          *,
          answered_by_profile:profiles!doubts_answered_by_fkey(full_name)
        `)
        .eq("student_id", student.id)
        .order("created_at", { ascending: false })

      setDoubts(data as any || [])
    } catch (error) {
      console.error("Error fetching doubts:", error)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!studentId || !batchId) return
    setSubmitting(true)

    const supabase = createClient()

    try {
      const { error } = await supabase.from("doubts").insert({
        student_id: studentId,
        batch_id: batchId,
        subject: formData.subject,
        question: formData.question,
      })

      if (error) throw error

      toast({
        title: t("success"),
        description: "Your doubt has been submitted",
      })

      setDialogOpen(false)
      setFormData({ subject: "", question: "" })
      fetchDoubts()
    } catch (error) {
      console.error("Error submitting doubt:", error)
      toast({
        title: t("error"),
        description: "Failed to submit doubt",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  const pendingDoubts = doubts.filter(d => !d.answer)
  const answeredDoubts = doubts.filter(d => d.answer)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{t("askDoubt")}</h1>
          <p className="text-muted-foreground mt-1">
            Ask questions and get answers from your teachers
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Ask New Doubt
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ask a Doubt</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  placeholder="e.g., Physics, Chemistry, Mathematics"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="question">Your Question</Label>
                <Textarea
                  id="question"
                  value={formData.question}
                  onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                  placeholder="Describe your doubt in detail..."
                  rows={4}
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Pending Doubts */}
      {pendingDoubts.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Clock className="h-5 w-5 text-yellow-500" />
            Pending Doubts ({pendingDoubts.length})
          </h2>
          {pendingDoubts.map((doubt) => (
            <Card key={doubt.id} className="border-l-4 border-l-yellow-500">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <Badge variant="secondary">{doubt.subject}</Badge>
                    <p className="text-sm text-muted-foreground mt-1">
                      Asked on {formatDateDDMMYYYY(doubt.created_at)}
                    </p>
                  </div>
                  <Badge variant="outline" className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Awaiting Answer
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-foreground">{doubt.question}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Answered Doubts */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-green-500" />
          Answered Doubts ({answeredDoubts.length})
        </h2>
        {answeredDoubts.length === 0 ? (
          <Card>
            <CardContent className="py-8">
              <p className="text-center text-muted-foreground">
                No answered doubts yet
              </p>
            </CardContent>
          </Card>
        ) : (
          answeredDoubts.map((doubt) => (
            <Card key={doubt.id} className="border-l-4 border-l-green-500">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <Badge variant="secondary">{doubt.subject}</Badge>
                    <p className="text-sm text-muted-foreground mt-1">
                      Asked on {formatDateDDMMYYYY(doubt.created_at)}
                    </p>
                  </div>
                  <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Answered
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-sm font-medium mb-1 flex items-center gap-1">
                    <HelpCircle className="h-4 w-4" />
                    Your Question:
                  </p>
                  <p className="text-foreground">{doubt.question}</p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg border border-green-200">
                  <p className="text-sm font-medium mb-1 text-green-700 flex items-center gap-1">
                    <MessageCircle className="h-4 w-4" />
                    Answer:
                  </p>
                  <p className="text-foreground">{doubt.answer}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Answered by {doubt.answered_by_profile?.full_name || "Teacher"} on{" "}
                    {formatDateDDMMYYYY(doubt.answered_at!)}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
