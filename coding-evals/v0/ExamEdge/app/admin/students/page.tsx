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
import { formatDate } from '@/lib/utils/date'
import { Users, Plus, Loader2, Search } from 'lucide-react'
import { toast } from 'sonner'

interface StudentWithDetails {
  id: string
  enrollment_date: string
  is_active: boolean
  profiles: {
    full_name: string
    email: string | null
    phone: string | null
  }
  batches: {
    name: string
    exam_type: string
    branches: { name: string }
  }
  parent_profile: {
    full_name: string
    phone: string | null
  } | null
}

export default function StudentsPage() {
  const { profile } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()

  const [students, setStudents] = useState<StudentWithDetails[]>([])
  const [batches, setBatches] = useState<(Batch & { branches: { name: string } })[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Form state
  const [studentName, setStudentName] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [studentPhone, setStudentPhone] = useState('')
  const [batchId, setBatchId] = useState('')
  const [parentName, setParentName] = useState('')
  const [parentPhone, setParentPhone] = useState('')

  const fetchData = async () => {
    const [studentsRes, batchesRes] = await Promise.all([
      supabase
        .from('students')
        .select(`
          id,
          enrollment_date,
          is_active,
          profiles!students_profile_id_fkey(full_name, email, phone),
          batches(name, exam_type, branches(name)),
          parent_profile:profiles!students_parent_profile_id_fkey(full_name, phone)
        `)
        .order('created_at', { ascending: false }),
      supabase
        .from('batches')
        .select('*, branches(name)')
        .order('name'),
    ])

    if (studentsRes.error) {
      console.error('[v0] Error fetching students:', studentsRes.error)
    } else {
      setStudents(studentsRes.data as unknown as StudentWithDetails[] || [])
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

    try {
      // Create student profile using auth.admin or manual insert
      const studentPassword = Math.random().toString(36).slice(-8) + 'A1!'
      
      // Get the branch_id from the selected batch
      const selectedBatch = batches.find(b => b.id === batchId)
      if (!selectedBatch) {
        toast.error('Please select a batch')
        setSaving(false)
        return
      }

      // Create student auth user
      const { data: studentAuth, error: studentAuthError } = await supabase.auth.signUp({
        email: studentEmail,
        password: studentPassword,
        options: {
          data: {
            full_name: studentName,
            role: 'student',
          },
        },
      })

      if (studentAuthError || !studentAuth.user) {
        toast.error('Failed to create student account: ' + studentAuthError?.message)
        setSaving(false)
        return
      }

      // Create student profile
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: studentAuth.user.id,
          email: studentEmail,
          phone: studentPhone || null,
          full_name: studentName,
          role: 'student',
          branch_id: selectedBatch.branch_id,
        })

      if (profileError) {
        console.error('[v0] Profile creation error:', profileError)
        toast.error('Failed to create student profile')
        setSaving(false)
        return
      }

      // Create parent if provided
      let parentProfileId = null
      if (parentName && parentPhone) {
        const parentPassword = Math.random().toString(36).slice(-8) + 'A1!'
        const parentEmail = `parent_${studentPhone || Date.now()}@examedge.local`

        const { data: parentAuth, error: parentAuthError } = await supabase.auth.signUp({
          email: parentEmail,
          password: parentPassword,
          options: {
            data: {
              full_name: parentName,
              role: 'parent',
            },
          },
        })

        if (!parentAuthError && parentAuth.user) {
          await supabase
            .from('profiles')
            .insert({
              id: parentAuth.user.id,
              email: parentEmail,
              phone: parentPhone,
              full_name: parentName,
              role: 'parent',
              branch_id: selectedBatch.branch_id,
            })
          parentProfileId = parentAuth.user.id
        }
      }

      // Create student record
      const { error: studentError } = await supabase
        .from('students')
        .insert({
          profile_id: studentAuth.user.id,
          batch_id: batchId,
          parent_profile_id: parentProfileId,
          enrollment_date: new Date().toISOString().split('T')[0],
          is_active: true,
        })

      if (studentError) {
        console.error('[v0] Student creation error:', studentError)
        toast.error('Failed to create student record')
        setSaving(false)
        return
      }

      toast.success('Student added successfully')
      setStudentName('')
      setStudentEmail('')
      setStudentPhone('')
      setBatchId('')
      setParentName('')
      setParentPhone('')
      setDialogOpen(false)
      fetchData()
    } catch (error) {
      console.error('[v0] Error adding student:', error)
      toast.error('An error occurred')
    }

    setSaving(false)
  }

  const filteredStudents = students.filter(student =>
    student.profiles?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.profiles?.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.batches?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <>
      <DashboardHeader title={t('nav.students')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold">{t('students.title')}</h2>
                <p className="text-sm text-muted-foreground">
                  Manage student enrollments
                </p>
              </div>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  {t('students.addStudent')}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>{t('students.addStudent')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="studentName">Student Name *</Label>
                    <Input
                      id="studentName"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="Enter full name"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="studentEmail">Email *</Label>
                    <Input
                      id="studentEmail"
                      type="email"
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      placeholder="student@example.com"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="studentPhone">Phone (Optional)</Label>
                    <Input
                      id="studentPhone"
                      value={studentPhone}
                      onChange={(e) => setStudentPhone(e.target.value)}
                      placeholder="9876543210"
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
                  
                  <div className="border-t pt-4">
                    <p className="text-sm font-medium mb-3">{t('students.parentInfo')}</p>
                    <div className="space-y-3">
                      <div className="space-y-2">
                        <Label htmlFor="parentName">Parent Name</Label>
                        <Input
                          id="parentName"
                          value={parentName}
                          onChange={(e) => setParentName(e.target.value)}
                          placeholder="Parent's full name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="parentPhone">Parent Phone</Label>
                        <Input
                          id="parentPhone"
                          value={parentPhone}
                          onChange={(e) => setParentPhone(e.target.value)}
                          placeholder="9876543210"
                        />
                      </div>
                    </div>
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

          {/* Search */}
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search students..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Students Table */}
          <Card>
            <CardHeader>
              <CardTitle>All Students ({filteredStudents.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {searchQuery ? 'No students found matching your search.' : 'No students found. Add your first student to get started.'}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('common.name')}</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>{t('students.batch')}</TableHead>
                      <TableHead>{t('students.branch')}</TableHead>
                      <TableHead>Parent</TableHead>
                      <TableHead>{t('common.status')}</TableHead>
                      <TableHead>Enrolled</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStudents.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell className="font-medium">
                          {student.profiles?.full_name}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {student.profiles?.email && (
                              <div className="text-muted-foreground">{student.profiles.email}</div>
                            )}
                            {student.profiles?.phone && (
                              <div className="text-muted-foreground">{student.profiles.phone}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {student.batches?.name}
                          </Badge>
                        </TableCell>
                        <TableCell>{student.batches?.branches?.name}</TableCell>
                        <TableCell>
                          {student.parent_profile ? (
                            <div className="text-sm">
                              <div>{student.parent_profile.full_name}</div>
                              <div className="text-muted-foreground">{student.parent_profile.phone}</div>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={student.is_active ? 'default' : 'secondary'}>
                            {student.is_active ? t('students.active') : t('students.inactive')}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(student.enrollment_date)}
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
