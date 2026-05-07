'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth/auth-context'
import { useTranslations } from '@/lib/i18n/use-translations'
import { createClient } from '@/lib/supabase/client'
import { DashboardHeader } from '@/components/dashboard/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Batch } from '@/lib/types/database'
import { formatDate, formatDateForDB } from '@/lib/utils/date'
import { calculatePercentage, isBelowThreshold } from '@/lib/utils/currency'
import { ClipboardList, Plus, Loader2, AlertTriangle, TrendingUp } from 'lucide-react'
import { toast } from 'sonner'

interface TestWithDetails {
  id: string
  title: string
  subject: string
  max_score: number
  test_date: string
  batches: {
    name: string
    branches: { name: string }
  }
  teachers: {
    profiles: { full_name: string }
  }
}

interface TestScore {
  id: string
  score: number
  students: {
    profiles: { full_name: string }
  }
}

const SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology']

export default function TestsPage() {
  const { profile, user } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()

  const [tests, setTests] = useState<TestWithDetails[]>([])
  const [batches, setBatches] = useState<(Batch & { branches: { name: string } })[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [scoresDialogOpen, setScoresDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [selectedTest, setSelectedTest] = useState<TestWithDetails | null>(null)
  const [testScores, setTestScores] = useState<TestScore[]>([])
  const [students, setStudents] = useState<{ id: string; profiles: { full_name: string } }[]>([])
  const [newScores, setNewScores] = useState<Map<string, number>>(new Map())

  // Form state
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [batchId, setBatchId] = useState('')
  const [maxScore, setMaxScore] = useState(100)
  const [testDate, setTestDate] = useState(formatDateForDB(new Date()))

  const fetchData = async () => {
    const [testsRes, batchesRes] = await Promise.all([
      supabase
        .from('tests')
        .select(`
          id, title, subject, max_score, test_date,
          batches(name, branches(name)),
          teachers(profiles(full_name))
        `)
        .order('test_date', { ascending: false }),
      supabase
        .from('batches')
        .select('*, branches(name)')
        .order('name'),
    ])

    if (testsRes.error) {
      console.error('[v0] Error fetching tests:', testsRes.error)
    } else {
      setTests(testsRes.data as unknown as TestWithDetails[] || [])
    }

    if (!batchesRes.error) {
      setBatches(batchesRes.data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    // Get teacher_id for current user
    const { data: teacherData } = await supabase
      .from('teachers')
      .select('id')
      .eq('profile_id', user?.id)
      .single()

    if (!teacherData) {
      // For admin, just use a placeholder or first teacher
      const { data: anyTeacher } = await supabase
        .from('teachers')
        .select('id')
        .limit(1)
        .single()

      if (!anyTeacher) {
        toast.error('No teachers available')
        setSaving(false)
        return
      }
    }

    const { error } = await supabase
      .from('tests')
      .insert({
        title,
        subject,
        batch_id: batchId,
        teacher_id: teacherData?.id || (await supabase.from('teachers').select('id').limit(1).single()).data?.id,
        max_score: maxScore,
        test_date: testDate,
      })

    if (error) {
      toast.error('Failed to create test')
      console.error('[v0] Error creating test:', error)
    } else {
      toast.success('Test created successfully')
      setTitle('')
      setSubject('')
      setBatchId('')
      setDialogOpen(false)
      fetchData()
    }

    setSaving(false)
  }

  const openScoresDialog = async (test: TestWithDetails) => {
    setSelectedTest(test)
    setScoresDialogOpen(true)

    // Fetch students in this batch
    const { data: studentsData } = await supabase
      .from('students')
      .select('id, profiles!students_profile_id_fkey(full_name)')
      .eq('batch_id', test.batches ? (await supabase.from('batches').select('id').eq('name', test.batches.name).single()).data?.id : '')
      .eq('is_active', true)

    // Fetch existing scores
    const { data: scoresData } = await supabase
      .from('test_scores')
      .select('id, score, students(profiles(full_name))')
      .eq('test_id', test.id)

    setStudents(studentsData as unknown as typeof students || [])
    setTestScores(scoresData as unknown as TestScore[] || [])

    // Initialize scores map
    const scoresMap = new Map<string, number>()
    scoresData?.forEach(s => {
      // Match by student name
    })
    setNewScores(scoresMap)
  }

  const saveScores = async () => {
    if (!selectedTest) return
    setSaving(true)

    try {
      // Delete existing scores
      await supabase
        .from('test_scores')
        .delete()
        .eq('test_id', selectedTest.id)

      // Insert new scores
      const records = Array.from(newScores.entries())
        .filter(([, score]) => score !== undefined && score !== null)
        .map(([studentId, score]) => ({
          test_id: selectedTest.id,
          student_id: studentId,
          score,
        }))

      if (records.length > 0) {
        const { error } = await supabase.from('test_scores').insert(records)
        if (error) {
          toast.error('Failed to save scores')
        } else {
          toast.success('Scores saved successfully')
          setScoresDialogOpen(false)
        }
      }
    } catch (error) {
      console.error('[v0] Error saving scores:', error)
      toast.error('An error occurred')
    }

    setSaving(false)
  }

  return (
    <>
      <DashboardHeader title={t('nav.tests')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <ClipboardList className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold">{t('tests.title')}</h2>
                <p className="text-sm text-muted-foreground">
                  Manage tests and scores
                </p>
              </div>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  {t('tests.createTest')}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t('tests.createTest')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Test Title *</Label>
                    <Input
                      id="title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Unit Test 1 - Mechanics"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="subject">{t('tests.subject')} *</Label>
                      <Select value={subject} onValueChange={setSubject} required>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {SUBJECTS.map((subj) => (
                            <SelectItem key={subj} value={subj}>
                              {subj}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="maxScore">{t('tests.maxScore')} *</Label>
                      <Input
                        id="maxScore"
                        type="number"
                        value={maxScore}
                        onChange={(e) => setMaxScore(parseInt(e.target.value))}
                        min={1}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="batch">Batch *</Label>
                    <Select value={batchId} onValueChange={setBatchId} required>
                      <SelectTrigger>
                        <SelectValue placeholder="Select batch" />
                      </SelectTrigger>
                      <SelectContent>
                        {batches.map((batch) => (
                          <SelectItem key={batch.id} value={batch.id}>
                            {batch.name} ({batch.branches?.name})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="testDate">{t('tests.testDate')} *</Label>
                    <Input
                      id="testDate"
                      type="date"
                      value={testDate}
                      onChange={(e) => setTestDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDialogOpen(false)}
                    >
                      {t('common.cancel')}
                    </Button>
                    <Button type="submit" disabled={saving || !batchId || !subject}>
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        t('common.save')
                      )}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Tests Table */}
          <Card>
            <CardHeader>
              <CardTitle>All Tests</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : tests.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No tests found. Create your first test to get started.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Test Title</TableHead>
                      <TableHead>{t('tests.subject')}</TableHead>
                      <TableHead>Batch</TableHead>
                      <TableHead>{t('tests.maxScore')}</TableHead>
                      <TableHead>{t('common.date')}</TableHead>
                      <TableHead>{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tests.map((test) => (
                      <TableRow key={test.id}>
                        <TableCell className="font-medium">{test.title}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{test.subject}</Badge>
                        </TableCell>
                        <TableCell>
                          {test.batches?.name}
                          <span className="text-muted-foreground text-xs block">
                            {test.batches?.branches?.name}
                          </span>
                        </TableCell>
                        <TableCell>{test.max_score}</TableCell>
                        <TableCell>{formatDate(test.test_date)}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openScoresDialog(test)}
                          >
                            <TrendingUp className="h-4 w-4 mr-1" />
                            {t('tests.enterScores')}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Scores Dialog */}
          <Dialog open={scoresDialogOpen} onOpenChange={setScoresDialogOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>
                  {t('tests.enterScores')} - {selectedTest?.title}
                </DialogTitle>
              </DialogHeader>
              <div className="max-h-96 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>{t('tests.score')} (Max: {selectedTest?.max_score})</TableHead>
                      <TableHead>{t('tests.percentage')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student) => {
                      const score = newScores.get(student.id) ?? 0
                      const percentage = selectedTest ? calculatePercentage(score, selectedTest.max_score) : 0
                      const isLow = selectedTest ? isBelowThreshold(score, selectedTest.max_score) : false

                      return (
                        <TableRow key={student.id}>
                          <TableCell className="font-medium">
                            {student.profiles?.full_name}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={score || ''}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0
                                setNewScores(prev => {
                                  const newMap = new Map(prev)
                                  newMap.set(student.id, Math.min(val, selectedTest?.max_score || 100))
                                  return newMap
                                })
                              }}
                              min={0}
                              max={selectedTest?.max_score}
                              className="w-24"
                            />
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className={isLow ? 'text-destructive font-medium' : ''}>
                                {percentage}%
                              </span>
                              {isLow && (
                                <AlertTriangle className="h-4 w-4 text-destructive" />
                              )}
                            </div>
                            {isLow && (
                              <span className="text-xs text-destructive">
                                {t('tests.belowThreshold')}
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <Button
                  variant="outline"
                  onClick={() => setScoresDialogOpen(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button onClick={saveScores} disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    t('common.save')
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </main>
    </>
  )
}
