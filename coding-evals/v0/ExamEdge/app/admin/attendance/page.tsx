'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth/auth-context'
import { useTranslations } from '@/lib/i18n/use-translations'
import { createClient } from '@/lib/supabase/client'
import { DashboardHeader } from '@/components/dashboard/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Batch } from '@/lib/types/database'
import { formatDate, formatDateForDB } from '@/lib/utils/date'
import { cn } from '@/lib/utils'
import {
  Calendar as CalendarIcon,
  Check,
  X,
  Clock,
  Loader2,
  Save,
} from 'lucide-react'
import { toast } from 'sonner'

interface StudentForAttendance {
  id: string
  profiles: {
    full_name: string
  }
}

interface AttendanceRecord {
  student_id: string
  status: 'present' | 'absent' | 'late'
}

export default function AttendancePage() {
  const { profile, user } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const supabase = createClient()

  const [batches, setBatches] = useState<(Batch & { branches: { name: string } })[]>([])
  const [students, setStudents] = useState<StudentForAttendance[]>([])
  const [selectedBatch, setSelectedBatch] = useState('')
  const [selectedDate, setSelectedDate] = useState<Date>(new Date())
  const [attendance, setAttendance] = useState<Map<string, 'present' | 'absent' | 'late'>>(new Map())
  const [existingAttendance, setExistingAttendance] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Fetch batches on mount
  useEffect(() => {
    async function fetchBatches() {
      const { data, error } = await supabase
        .from('batches')
        .select('*, branches(name)')
        .order('name')

      if (error) {
        console.error('[v0] Error fetching batches:', error)
      } else {
        setBatches(data || [])
      }
      setLoading(false)
    }

    fetchBatches()
  }, [supabase])

  // Fetch students when batch changes
  useEffect(() => {
    async function fetchStudents() {
      if (!selectedBatch) {
        setStudents([])
        return
      }

      setLoading(true)
      const { data, error } = await supabase
        .from('students')
        .select('id, profiles!students_profile_id_fkey(full_name)')
        .eq('batch_id', selectedBatch)
        .eq('is_active', true)
        .order('created_at')

      if (error) {
        console.error('[v0] Error fetching students:', error)
      } else {
        setStudents(data as unknown as StudentForAttendance[] || [])
      }
      setLoading(false)
    }

    fetchStudents()
  }, [selectedBatch, supabase])

  // Fetch existing attendance when batch or date changes
  useEffect(() => {
    async function fetchAttendance() {
      if (!selectedBatch || !selectedDate) return

      const dateStr = formatDateForDB(selectedDate)
      const { data, error } = await supabase
        .from('attendance')
        .select('student_id, status')
        .eq('batch_id', selectedBatch)
        .eq('date', dateStr)

      if (error) {
        console.error('[v0] Error fetching attendance:', error)
      } else {
        setExistingAttendance(data || [])
        const attendanceMap = new Map<string, 'present' | 'absent' | 'late'>()
        data?.forEach(a => {
          attendanceMap.set(a.student_id, a.status)
        })
        setAttendance(attendanceMap)
      }
    }

    fetchAttendance()
  }, [selectedBatch, selectedDate, supabase])

  const handleStatusChange = (studentId: string, status: 'present' | 'absent' | 'late') => {
    setAttendance(prev => {
      const newMap = new Map(prev)
      newMap.set(studentId, status)
      return newMap
    })
  }

  const handleSave = async () => {
    if (!selectedBatch || !user) return

    setSaving(true)
    const dateStr = formatDateForDB(selectedDate)

    try {
      // Delete existing attendance for this batch and date
      await supabase
        .from('attendance')
        .delete()
        .eq('batch_id', selectedBatch)
        .eq('date', dateStr)

      // Insert new attendance records
      const records = Array.from(attendance.entries()).map(([studentId, status]) => ({
        student_id: studentId,
        batch_id: selectedBatch,
        date: dateStr,
        status,
        marked_by: user.id,
      }))

      if (records.length > 0) {
        const { error } = await supabase.from('attendance').insert(records)

        if (error) {
          console.error('[v0] Error saving attendance:', error)
          toast.error('Failed to save attendance')
        } else {
          toast.success(t('attendance.attendanceMarked'))
        }
      }
    } catch (error) {
      console.error('[v0] Error saving attendance:', error)
      toast.error('An error occurred')
    }

    setSaving(false)
  }

  const getStatusBadge = (status: 'present' | 'absent' | 'late' | undefined) => {
    switch (status) {
      case 'present':
        return <Badge className="bg-success text-success-foreground">{t('attendance.present')}</Badge>
      case 'absent':
        return <Badge variant="destructive">{t('attendance.absent')}</Badge>
      case 'late':
        return <Badge className="bg-warning text-warning-foreground">{t('attendance.late')}</Badge>
      default:
        return <Badge variant="outline">Not Marked</Badge>
    }
  }

  return (
    <>
      <DashboardHeader title={t('nav.attendance')} />
      <main className="flex-1 overflow-y-auto p-6">
        <div className="space-y-6">
          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle>{t('attendance.markAttendance')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t('attendance.selectBatch')}</label>
                  <Select value={selectedBatch} onValueChange={setSelectedBatch}>
                    <SelectTrigger className="w-[250px]">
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
                  <label className="text-sm font-medium">{t('attendance.selectDate')}</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          'w-[200px] justify-start text-left font-normal',
                          !selectedDate && 'text-muted-foreground'
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {selectedDate ? formatDate(selectedDate) : 'Pick a date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(date) => date && setSelectedDate(date)}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Attendance Table */}
          {selectedBatch && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>
                  Attendance for {formatDate(selectedDate)}
                </CardTitle>
                <Button onClick={handleSave} disabled={saving || students.length === 0}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      {t('common.save')}
                    </>
                  )}
                </Button>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : students.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No students found in this batch.
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student Name</TableHead>
                        <TableHead>Current Status</TableHead>
                        <TableHead>{t('common.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {students.map((student) => {
                        const status = attendance.get(student.id)
                        return (
                          <TableRow key={student.id}>
                            <TableCell className="font-medium">
                              {student.profiles?.full_name}
                            </TableCell>
                            <TableCell>{getStatusBadge(status)}</TableCell>
                            <TableCell>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant={status === 'present' ? 'default' : 'outline'}
                                  onClick={() => handleStatusChange(student.id, 'present')}
                                  className={cn(
                                    status === 'present' && 'bg-success hover:bg-success/90'
                                  )}
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant={status === 'absent' ? 'destructive' : 'outline'}
                                  onClick={() => handleStatusChange(student.id, 'absent')}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant={status === 'late' ? 'default' : 'outline'}
                                  onClick={() => handleStatusChange(student.id, 'late')}
                                  className={cn(
                                    status === 'late' && 'bg-warning hover:bg-warning/90 text-warning-foreground'
                                  )}
                                >
                                  <Clock className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </>
  )
}
