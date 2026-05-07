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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"
import { useTranslations } from "@/lib/i18n/use-translations"
import { formatDateDDMMYYYY } from "@/lib/utils/date"
import { FileText, Plus, Users, Clock, CheckCircle2, Eye } from "lucide-react"

interface Batch {
  id: string
  name: string
}

interface Assignment {
  id: string
  title: string
  description: string | null
  due_date: string
  file_url: string | null
  max_score: number
  batch: { name: string }
  created_at: string
  submissions_count?: number
  total_students?: number
}

interface Submission {
  id: string
  student: {
    roll_number: string
    profile: { full_name: string }
  }
  file_url: string | null
  submitted_at: string
  score: number | null
  feedback: string | null
}

export default function TeacherAssignmentsPage() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useTranslations()
  const [batches, setBatches] = useState<Batch[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [selectedBatch, setSelectedBatch] = useState<string>("all")
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [submissionsDialogOpen, setSubmissionsDialogOpen] = useState(false)
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [submissionsLoading, setSubmissionsLoading] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    batch_id: "",
    title: "",
    description: "",
    due_date: "",
    max_score: 100,
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (profile) {
      fetchData()
    }
  }, [profile, selectedBatch])

  async function fetchData() {
    const supabase = createClient()
    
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

      // Get assignments
      let query = supabase
        .from("assignments")
        .select("*, batch:batches(name)")
        .in("batch_id", batchData?.map(b => b.id) || [])
        .order("due_date", { ascending: false })

      if (selectedBatch !== "all") {
        query = query.eq("batch_id", selectedBatch)
      }

      const { data: assignmentData } = await query

      // Get submission counts for each assignment
      const assignmentsWithCounts = await Promise.all(
        (assignmentData || []).map(async (assignment) => {
          const { count: submissionsCount } = await supabase
            .from("assignment_submissions")
            .select("id", { count: "exact", head: true })
            .eq("assignment_id", assignment.id)

          const { count: totalStudents } = await supabase
            .from("students")
            .select("id", { count: "exact", head: true })
            .eq("batch_id", assignment.batch_id)
            .eq("is_active", true)

          return {
            ...assignment,
            submissions_count: submissionsCount || 0,
            total_students: totalStudents || 0,
          }
        })
      )

      setAssignments(assignmentsWithCounts)
    } catch (error) {
      console.error("Error fetching data:", error)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)

    const supabase = createClient()

    try {
      const { error } = await supabase.from("assignments").insert({
        batch_id: formData.batch_id,
        title: formData.title,
        description: formData.description || null,
        due_date: formData.due_date,
        max_score: formData.max_score,
        created_by: profile!.id,
      })

      if (error) throw error

      toast({
        title: t("success"),
        description: "Assignment created successfully",
      })

      setDialogOpen(false)
      setFormData({
        batch_id: "",
        title: "",
        description: "",
        due_date: "",
        max_score: 100,
      })
      fetchData()
    } catch (error) {
      console.error("Error creating assignment:", error)
      toast({
        title: t("error"),
        description: "Failed to create assignment",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  async function viewSubmissions(assignment: Assignment) {
    setSelectedAssignment(assignment)
    setSubmissionsDialogOpen(true)
    setSubmissionsLoading(true)

    const supabase = createClient()

    try {
      const { data } = await supabase
        .from("assignment_submissions")
        .select(`
          id,
          file_url,
          submitted_at,
          score,
          feedback,
          student:students(
            roll_number,
            profile:profiles(full_name)
          )
        `)
        .eq("assignment_id", assignment.id)
        .order("submitted_at", { ascending: false })

      setSubmissions(data as any || [])
    } catch (error) {
      console.error("Error fetching submissions:", error)
    } finally {
      setSubmissionsLoading(false)
    }
  }

  async function gradeSubmission(submissionId: string, score: number, feedback: string) {
    const supabase = createClient()

    try {
      const { error } = await supabase
        .from("assignment_submissions")
        .update({ score, feedback, graded_by: profile!.id, graded_at: new Date().toISOString() })
        .eq("id", submissionId)

      if (error) throw error

      toast({
        title: t("success"),
        description: "Grade saved successfully",
      })

      // Refresh submissions
      if (selectedAssignment) {
        viewSubmissions(selectedAssignment)
      }
    } catch (error) {
      console.error("Error grading submission:", error)
      toast({
        title: t("error"),
        description: "Failed to save grade",
        variant: "destructive",
      })
    }
  }

  const isOverdue = (dueDate: string) => new Date(dueDate) < new Date()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{t("assignments")}</h1>
          <p className="text-muted-foreground mt-1">
            Create and manage assignments for your batches
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create Assignment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Create New Assignment</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="batch">Batch</Label>
                <Select
                  value={formData.batch_id}
                  onValueChange={(value) => setFormData({ ...formData, batch_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select batch" />
                  </SelectTrigger>
                  <SelectContent>
                    {batches.map((batch) => (
                      <SelectItem key={batch.id} value={batch.id}>
                        {batch.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="due_date">Due Date</Label>
                  <Input
                    id="due_date"
                    type="date"
                    value={formData.due_date}
                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                    min={new Date().toISOString().split("T")[0]}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="max_score">Max Score</Label>
                  <Input
                    id="max_score"
                    type="number"
                    value={formData.max_score}
                    onChange={(e) => setFormData({ ...formData, max_score: parseInt(e.target.value) })}
                    min={1}
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating..." : "Create"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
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

      {/* Assignments List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Assignments ({assignments.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : assignments.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No assignments found
            </p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Max Score</TableHead>
                    <TableHead className="text-center">Submissions</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignments.map((assignment) => (
                    <TableRow key={assignment.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{assignment.title}</p>
                          {assignment.description && (
                            <p className="text-sm text-muted-foreground truncate max-w-xs">
                              {assignment.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{assignment.batch.name}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {isOverdue(assignment.due_date) ? (
                            <Badge variant="destructive" className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Overdue
                            </Badge>
                          ) : (
                            <span>{formatDateDDMMYYYY(assignment.due_date)}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{assignment.max_score}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          <span>
                            {assignment.submissions_count}/{assignment.total_students}
                          </span>
                          {assignment.submissions_count === assignment.total_students && (
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => viewSubmissions(assignment)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Submissions Dialog */}
      <Dialog open={submissionsDialogOpen} onOpenChange={setSubmissionsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Submissions - {selectedAssignment?.title}
            </DialogTitle>
          </DialogHeader>
          {submissionsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : submissions.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No submissions yet
            </p>
          ) : (
            <div className="space-y-4">
              {submissions.map((submission) => (
                <Card key={submission.id}>
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium">
                          {submission.student.profile.full_name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Roll: {submission.student.roll_number} | Submitted: {formatDateDDMMYYYY(submission.submitted_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        {submission.file_url && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={submission.file_url} target="_blank" rel="noopener noreferrer">
                              View File
                            </a>
                          </Button>
                        )}
                        {submission.score !== null ? (
                          <Badge className="bg-green-100 text-green-700">
                            Score: {submission.score}/{selectedAssignment?.max_score}
                          </Badge>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              placeholder="Score"
                              className="w-20"
                              min={0}
                              max={selectedAssignment?.max_score}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  const input = e.target as HTMLInputElement
                                  gradeSubmission(submission.id, parseInt(input.value), "")
                                }
                              }}
                            />
                            <span className="text-sm text-muted-foreground">
                              /{selectedAssignment?.max_score}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
