"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { useTranslations } from "@/lib/i18n/use-translations"
import { formatDateDDMMYYYY } from "@/lib/utils/date"
import { FileText, Clock, CheckCircle2, Upload, AlertTriangle } from "lucide-react"

interface Assignment {
  id: string
  title: string
  description: string | null
  due_date: string
  max_score: number
  created_at: string
  submission?: {
    id: string
    submitted_at: string
    score: number | null
    feedback: string | null
  } | null
}

export default function StudentAssignmentsPage() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useTranslations()
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("pending")
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false)
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)
  const [submissionText, setSubmissionText] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [studentId, setStudentId] = useState<string | null>(null)

  useEffect(() => {
    if (profile) {
      fetchAssignments()
    }
  }, [profile])

  async function fetchAssignments() {
    const supabase = createClient()
    
    try {
      const { data: student } = await supabase
        .from("students")
        .select("id, batch_id")
        .eq("profile_id", profile!.id)
        .single()

      if (!student) return
      setStudentId(student.id)

      // Get all assignments for the batch
      const { data: assignmentData } = await supabase
        .from("assignments")
        .select("*")
        .eq("batch_id", student.batch_id)
        .order("due_date", { ascending: false })

      // Get submissions for this student
      const { data: submissions } = await supabase
        .from("assignment_submissions")
        .select("id, assignment_id, submitted_at, score, feedback")
        .eq("student_id", student.id)

      const submissionsMap = new Map(
        submissions?.map(s => [s.assignment_id, s]) || []
      )

      const assignmentsWithSubmissions = (assignmentData || []).map(a => ({
        ...a,
        submission: submissionsMap.get(a.id) || null,
      }))

      setAssignments(assignmentsWithSubmissions)
    } catch (error) {
      console.error("Error fetching assignments:", error)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit() {
    if (!selectedAssignment || !studentId) return
    setSubmitting(true)

    const supabase = createClient()

    try {
      const { error } = await supabase.from("assignment_submissions").insert({
        assignment_id: selectedAssignment.id,
        student_id: studentId,
        content: submissionText || null,
      })

      if (error) throw error

      toast({
        title: t("success"),
        description: "Assignment submitted successfully",
      })

      setSubmitDialogOpen(false)
      setSubmissionText("")
      setSelectedAssignment(null)
      fetchAssignments()
    } catch (error) {
      console.error("Error submitting assignment:", error)
      toast({
        title: t("error"),
        description: "Failed to submit assignment",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  const pendingAssignments = assignments.filter(a => !a.submission)
  const submittedAssignments = assignments.filter(a => a.submission)

  const isOverdue = (dueDate: string) => new Date(dueDate) < new Date()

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
        <h1 className="text-3xl font-bold text-foreground">{t("assignments")}</h1>
        <p className="text-muted-foreground mt-1">
          View and submit your assignments
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending" className="gap-2">
            <Clock className="h-4 w-4" />
            Pending ({pendingAssignments.length})
          </TabsTrigger>
          <TabsTrigger value="submitted" className="gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Submitted ({submittedAssignments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4">
          {pendingAssignments.length === 0 ? (
            <Card>
              <CardContent className="py-8">
                <div className="text-center">
                  <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    No pending assignments! Great job keeping up.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {pendingAssignments.map((assignment) => (
                <Card
                  key={assignment.id}
                  className={isOverdue(assignment.due_date) ? "border-red-200" : ""}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5" />
                          {assignment.title}
                        </CardTitle>
                        {assignment.description && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {assignment.description}
                          </p>
                        )}
                      </div>
                      {isOverdue(assignment.due_date) ? (
                        <Badge variant="destructive" className="flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Overdue
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          Due: {formatDateDDMMYYYY(assignment.due_date)}
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-muted-foreground">
                        Max Score: {assignment.max_score}
                      </p>
                      <Button
                        onClick={() => {
                          setSelectedAssignment(assignment)
                          setSubmitDialogOpen(true)
                        }}
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        Submit
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="submitted" className="mt-4">
          {submittedAssignments.length === 0 ? (
            <Card>
              <CardContent className="py-8">
                <p className="text-center text-muted-foreground">
                  No submitted assignments yet
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {submittedAssignments.map((assignment) => (
                <Card key={assignment.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5" />
                          {assignment.title}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                          Submitted: {formatDateDDMMYYYY(assignment.submission!.submitted_at)}
                        </p>
                      </div>
                      {assignment.submission?.score !== null ? (
                        <Badge
                          className={
                            (assignment.submission.score / assignment.max_score) * 100 < 40
                              ? "bg-red-100 text-red-700 hover:bg-red-100"
                              : "bg-green-100 text-green-700 hover:bg-green-100"
                          }
                        >
                          Score: {assignment.submission.score}/{assignment.max_score}
                        </Badge>
                      ) : (
                        <Badge variant="outline">Pending Evaluation</Badge>
                      )}
                    </div>
                  </CardHeader>
                  {assignment.submission?.feedback && (
                    <CardContent>
                      <div className="bg-muted/50 p-3 rounded-lg">
                        <p className="text-sm font-medium mb-1">Feedback:</p>
                        <p className="text-sm text-foreground">
                          {assignment.submission.feedback}
                        </p>
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Submit Dialog */}
      <Dialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Assignment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="font-medium">{selectedAssignment?.title}</p>
              {selectedAssignment?.description && (
                <p className="text-sm text-muted-foreground mt-1">
                  {selectedAssignment.description}
                </p>
              )}
            </div>
            <div>
              <Textarea
                placeholder="Add any notes or comments about your submission..."
                value={submissionText}
                onChange={(e) => setSubmissionText(e.target.value)}
                rows={4}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSubmitDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? "Submitting..." : "Submit"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
