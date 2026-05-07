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
import { Textarea } from '@/components/ui/textarea'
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
import { FileText, Plus, Loader2, Users } from 'lucide-react'
import { toast } from 'sonner'

interface AssignmentWithDetails {
  id: string
  title: string
  description: string | null
  due_date: string
  created_at: string
  batches: {
    name: string
    branches: { name: string }
  }
  teachers: {
    profiles: { full_name: string }
  }
  _count?: { submissions: number }
}

export default function AssignmentsPage() {
  const { profile, user } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()

  const [assignments, setAssignments] = useState<AssignmentWithDetails[]>([])
  const [batches, setBatches] = useState<(Batch & { branches: { name: string } })[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  // Form state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [batchId, setBatchId] = useState('')
  const [dueDate, setDueDate] = useState('')

  const fetchData = async () => {
    const [assignmentsRes, batchesRes] = await Promise.all([
      supabase
        .from('assignments')
        .select(`
          id, title, description, due_date, created_at,
          batches(name, branches(name)),
          teachers(profiles(full_name))
        `)
        .order('due_date', { ascending: false }),
      supabase
        .from('batches')
        .select('*, branches(name)')
        .order('name'),
    ])

    if (assignmentsRes.error) {
      console.error('[v0] Error fetching assignments:', assignmentsRes.error)
    } else {
      // Fetch submission counts
      const assignmentsWithCounts = await Promise.all(
        (assignmentsRes.data || []).map(async (assignment) => {
          const { count } = await supabase
            .from('submissions')
            .select('id', { count: 'exact', head: true })
            .eq('assignment_id', assignment.id)
          return { ...assignment, _count: { submissions: count || 0 } }
        })
      )
      setAssignments(assignmentsWithCounts as unknown as AssignmentWithDetails[])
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
    if (!user) return

    setSaving(true)

    // Get teacher_id for current user or first teacher
    let teacherId: string | null = null
    
    const { data: teacherData } = await supabase
      .from('teachers')
      .select('id')
      .eq('profile_id', user.id)
      .single()

    if (teacherData) {
      teacherId = teacherData.id
    } else {
      // For admin, get first teacher
      const { data: anyTeacher } = await supabase
        .from('teachers')
        .select('id')
        .limit(1)
        .single()
      
      if (anyTeacher) {
        teacherId = anyTeacher.id
      }
    }

    if (!teacherId) {
      toast.error('No teachers available')
      setSaving(false)
      return
    }

    const { error } = await supabase
      .from('assignments')
      .insert({
        title,
        description: description || null,
        batch_id: batchId,
        teacher_id: teacherId,
        due_date: dueDate,
      })

    if (error) {
      toast.error('Failed to create assignment')
      console.error('[v0] Error creating assignment:', error)
    } else {
      toast.success('Assignment created successfully')
      setTitle('')
      setDescription('')
      setBatchId('')
      setDueDate('')
      setDialogOpen(false)
      fetchData()
    }

    setSaving(false)
  }

  const isOverdue = (dueDate: string) => {
    return new Date(dueDate) < new Date()
  }

  return (
    <>
      <DashboardHeader title={t('nav.assignments')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold">{t('assignments.title')}</h2>
                <p className="text-sm text-muted-foreground">
                  Create and manage assignments
                </p>
              </div>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  {t('assignments.createAssignment')}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t('assignments.createAssignment')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Title *</Label>
                    <Input
                      id="title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Chapter 5 Problems"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">{t('common.description')}</Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Assignment instructions..."
                      rows={3}
                    />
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
                    <Label htmlFor="dueDate">{t('assignments.dueDate')} *</Label>
                    <Input
                      id="dueDate"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      min={formatDateForDB(new Date())}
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
                    <Button type="submit" disabled={saving || !batchId}>
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        'Create'
                      )}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Assignments Table */}
          <Card>
            <CardHeader>
              <CardTitle>All Assignments</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : assignments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No assignments found. Create your first assignment to get started.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Batch</TableHead>
                      <TableHead>{t('assignments.dueDate')}</TableHead>
                      <TableHead>{t('assignments.submissions')}</TableHead>
                      <TableHead>{t('common.status')}</TableHead>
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
                          {assignment.batches?.name}
                          <span className="text-muted-foreground text-xs block">
                            {assignment.batches?.branches?.name}
                          </span>
                        </TableCell>
                        <TableCell>{formatDate(assignment.due_date)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Users className="h-4 w-4 text-muted-foreground" />
                            {assignment._count?.submissions || 0}
                          </div>
                        </TableCell>
                        <TableCell>
                          {isOverdue(assignment.due_date) ? (
                            <Badge variant="secondary">Closed</Badge>
                          ) : (
                            <Badge className="bg-success text-success-foreground">Active</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  )
}
