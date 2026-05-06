"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
import { ClipboardList, Plus, AlertTriangle, CheckCircle2 } from "lucide-react"

interface Batch {
  id: string
  name: string
}

interface Test {
  id: string
  name: string
  subject: string
  max_score: number
  date: string
  batch: { name: string }
  scores_entered?: boolean
}

interface Student {
  id: string
  roll_number: string
  profile: { full_name: string }
  score?: number | null
  score_id?: string | null
}

export default function TeacherTestsPage() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useTranslations()
  const [batches, setBatches] = useState<Batch[]>([])
  const [tests, setTests] = useState<Test[]>([])
  const [selectedBatch, setSelectedBatch] = useState<string>("all")
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [scoresDialogOpen, setScoresDialogOpen] = useState(false)
  const [selectedTest, setSelectedTest] = useState<Test | null>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [scoresLoading, setScoresLoading] = useState(false)
  const [teacherSubject, setTeacherSubject] = useState("")

  // Form state
  const [formData, setFormData] = useState({
    batch_id: "",
    name: "",
    subject: "",
    max_score: 100,
    date: "",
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
        .select("id, subject")
        .eq("profile_id", profile!.id)
        .single()

      if (!teacher) return
      setTeacherSubject(teacher.subject)

      const { data: batchData } = await supabase
        .from("batches")
        .select("id, name")
        .eq("teacher_id", teacher.id)
        .eq("is_active", true)
        .order("name")

      setBatches(batchData || [])

      // Get tests
      let query = supabase
        .from("tests")
        .select("*, batch:batches(name)")
        .in("batch_id", batchData?.map(b => b.id) || [])
        .order("date", { ascending: false })

      if (selectedBatch !== "all") {
        query = query.eq("batch_id", selectedBatch)
      }

      const { data: testData } = await query

      // Check if scores are entered for each test
      const testsWithScoreStatus = await Promise.all(
        (testData || []).map(async (test) => {
          const { count } = await supabase
            .from("test_scores")
            .select("id", { count: "exact", head: true })
            .eq("test_id", test.id)

          return {
            ...test,
            scores_entered: (count || 0) > 0,
          }
        })
      )

      setTests(testsWithScoreStatus)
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
      const { error } = await supabase.from("tests").insert({
        batch_id: formData.batch_id,
        name: formData.name,
        subject: formData.subject || teacherSubject,
        max_score: formData.max_score,
        date: formData.date,
        created_by: profile!.id,
      })

      if (error) throw error

      toast({
        title: t("success"),
        description: "Test created successfully",
      })

      setDialogOpen(false)
      setFormData({
        batch_id: "",
        name: "",
        subject: "",
        max_score: 100,
        date: "",
      })
      fetchData()
    } catch (error) {
      console.error("Error creating test:", error)
      toast({
        title: t("error"),
        description: "Failed to create test",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  async function openScoresDialog(test: Test) {
    setSelectedTest(test)
    setScoresDialogOpen(true)
    setScoresLoading(true)

    const supabase = createClient()

    try {
      // Get all students in the batch
      const { data: studentData } = await supabase
        .from("students")
        .select("id, roll_number, profile:profiles(full_name)")
        .eq("batch_id", test.batch_id)
        .eq("is_active", true)
        .order("roll_number")

      // Get existing scores
      const { data: scoresData } = await supabase
        .from("test_scores")
        .select("id, student_id, score")
        .eq("test_id", test.id)

      const scoresMap = new Map(
        scoresData?.map(s => [s.student_id, { score: s.score, score_id: s.id }]) || []
      )

      const studentsWithScores = (studentData || []).map(s => ({
        ...s,
        profile: s.profile as { full_name: string },
        score: scoresMap.get(s.id)?.score ?? null,
        score_id: scoresMap.get(s.id)?.score_id ?? null,
      }))

      setStudents(studentsWithScores)
    } catch (error) {
      console.error("Error fetching students:", error)
    } finally {
      setScoresLoading(false)
    }
  }

  function updateStudentScore(studentId: string, score: number | null) {
    setStudents(prev =>
      prev.map(s =>
        s.id === studentId ? { ...s, score } : s
      )
    )
  }

  async function saveScores() {
    if (!selectedTest) return
    setSaving(true)

    const supabase = createClient()

    try {
      // Prepare upsert data
      const scoresToSave = students
        .filter(s => s.score !== null && s.score !== undefined)
        .map(s => ({
          test_id: selectedTest.id,
          student_id: s.id,
          score: s.score!,
          entered_by: profile!.id,
        }))

      // Delete existing scores and insert new ones
      await supabase
        .from("test_scores")
        .delete()
        .eq("test_id", selectedTest.id)

      if (scoresToSave.length > 0) {
        const { error } = await supabase.from("test_scores").insert(scoresToSave)
        if (error) throw error
      }

      toast({
        title: t("success"),
        description: `Saved scores for ${scoresToSave.length} students`,
      })

      setScoresDialogOpen(false)
      fetchData()
    } catch (error) {
      console.error("Error saving scores:", error)
      toast({
        title: t("error"),
        description: "Failed to save scores",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const getScoreColor = (score: number, maxScore: number) => {
    const percentage = (score / maxScore) * 100
    if (percentage < 40) return "text-red-600 font-bold"
    if (percentage < 60) return "text-yellow-600"
    return "text-green-600"
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{t("tests")}</h1>
          <p className="text-muted-foreground mt-1">
            Create tests and enter student scores
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create Test
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Create New Test</DialogTitle>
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
                <Label htmlFor="name">Test Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Unit Test 1, Mid-term Exam"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  value={formData.subject || teacherSubject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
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
                <div className="space-y-2">
                  <Label htmlFor="date">Test Date</Label>
                  <Input
                    id="date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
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

      {/* Tests List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Tests ({tests.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : tests.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No tests found
            </p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Test Name</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Max Score</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tests.map((test) => (
                    <TableRow key={test.id}>
                      <TableCell className="font-medium">{test.name}</TableCell>
                      <TableCell>{test.subject}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{test.batch.name}</Badge>
                      </TableCell>
                      <TableCell>{formatDateDDMMYYYY(test.date)}</TableCell>
                      <TableCell>{test.max_score}</TableCell>
                      <TableCell className="text-center">
                        {test.scores_entered ? (
                          <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Scores Entered
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-yellow-600 border-yellow-300">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            Pending
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openScoresDialog(test)}
                        >
                          {test.scores_entered ? "Edit Scores" : "Enter Scores"}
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

      {/* Scores Dialog */}
      <Dialog open={scoresDialogOpen} onOpenChange={setScoresDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Enter Scores - {selectedTest?.name}
              <p className="text-sm font-normal text-muted-foreground mt-1">
                Max Score: {selectedTest?.max_score} | Below 40% will be highlighted in red
              </p>
            </DialogTitle>
          </DialogHeader>
          {scoresLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : (
            <>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24">Roll No.</TableHead>
                      <TableHead>Student Name</TableHead>
                      <TableHead className="w-32 text-right">Score</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student) => {
                      const scorePercentage = student.score !== null 
                        ? (student.score / (selectedTest?.max_score || 100)) * 100 
                        : null
                      const isBelowThreshold = scorePercentage !== null && scorePercentage < 40

                      return (
                        <TableRow key={student.id} className={isBelowThreshold ? "bg-red-50" : ""}>
                          <TableCell className="font-medium">
                            {student.roll_number}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {student.profile.full_name}
                              {isBelowThreshold && (
                                <AlertTriangle className="h-4 w-4 text-red-500" />
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Input
                                type="number"
                                value={student.score ?? ""}
                                onChange={(e) => {
                                  const value = e.target.value === "" ? null : parseInt(e.target.value)
                                  updateStudentScore(student.id, value)
                                }}
                                min={0}
                                max={selectedTest?.max_score}
                                className={`w-20 text-right ${
                                  isBelowThreshold ? "border-red-300 text-red-600 font-bold" : ""
                                }`}
                              />
                              <span className="text-sm text-muted-foreground w-8">
                                /{selectedTest?.max_score}
                              </span>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <Button variant="outline" onClick={() => setScoresDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={saveScores} disabled={saving}>
                  {saving ? "Saving..." : "Save Scores"}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
