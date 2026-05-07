"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { Calendar, CheckCircle2, XCircle, Clock, Users } from "lucide-react"

interface Batch {
  id: string
  name: string
}

interface Student {
  id: string
  roll_number: string
  profile: {
    full_name: string
  }
  attendance_status?: "present" | "absent" | "late" | null
}

export default function TeacherAttendancePage() {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useTranslations()
  const [batches, setBatches] = useState<Batch[]>([])
  const [selectedBatch, setSelectedBatch] = useState<string>("")
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [attendanceMarked, setAttendanceMarked] = useState(false)

  useEffect(() => {
    if (profile) {
      fetchBatches()
    }
  }, [profile])

  useEffect(() => {
    if (selectedBatch && selectedDate) {
      fetchStudentsAndAttendance()
    }
  }, [selectedBatch, selectedDate])

  async function fetchBatches() {
    const supabase = createClient()
    
    try {
      const { data: teacher } = await supabase
        .from("teachers")
        .select("id")
        .eq("profile_id", profile!.id)
        .single()

      if (!teacher) return

      const { data } = await supabase
        .from("batches")
        .select("id, name")
        .eq("teacher_id", teacher.id)
        .eq("is_active", true)
        .order("name")

      setBatches(data || [])
      if (data && data.length > 0) {
        setSelectedBatch(data[0].id)
      }
    } catch (error) {
      console.error("Error fetching batches:", error)
    } finally {
      setLoading(false)
    }
  }

  async function fetchStudentsAndAttendance() {
    const supabase = createClient()
    setLoading(true)
    
    try {
      // Get students in the batch
      const { data: studentData } = await supabase
        .from("students")
        .select("id, roll_number, profile:profiles(full_name)")
        .eq("batch_id", selectedBatch)
        .eq("is_active", true)
        .order("roll_number")

      // Get existing attendance for the date
      const { data: attendanceData } = await supabase
        .from("attendance")
        .select("student_id, status")
        .eq("batch_id", selectedBatch)
        .eq("date", selectedDate)

      const attendanceMap = new Map(
        attendanceData?.map(a => [a.student_id, a.status]) || []
      )

      const studentsWithAttendance = (studentData || []).map(s => ({
        ...s,
        profile: s.profile as { full_name: string },
        attendance_status: attendanceMap.get(s.id) || null,
      }))

      setStudents(studentsWithAttendance)
      setAttendanceMarked(attendanceData && attendanceData.length > 0 ? true : false)
    } catch (error) {
      console.error("Error fetching students:", error)
    } finally {
      setLoading(false)
    }
  }

  function updateStudentStatus(studentId: string, status: "present" | "absent" | "late") {
    setStudents(prev =>
      prev.map(s =>
        s.id === studentId ? { ...s, attendance_status: status } : s
      )
    )
  }

  function markAllPresent() {
    setStudents(prev =>
      prev.map(s => ({ ...s, attendance_status: "present" as const }))
    )
  }

  function markAllAbsent() {
    setStudents(prev =>
      prev.map(s => ({ ...s, attendance_status: "absent" as const }))
    )
  }

  async function saveAttendance() {
    const supabase = createClient()
    setSaving(true)

    try {
      const unmarkedStudents = students.filter(s => !s.attendance_status)
      if (unmarkedStudents.length > 0) {
        toast({
          title: "Incomplete Attendance",
          description: `Please mark attendance for all ${unmarkedStudents.length} remaining students`,
          variant: "destructive",
        })
        setSaving(false)
        return
      }

      // Delete existing attendance for this batch and date
      await supabase
        .from("attendance")
        .delete()
        .eq("batch_id", selectedBatch)
        .eq("date", selectedDate)

      // Insert new attendance records
      const records = students.map(s => ({
        student_id: s.id,
        batch_id: selectedBatch,
        date: selectedDate,
        status: s.attendance_status!,
        marked_by: profile!.id,
      }))

      const { error } = await supabase.from("attendance").insert(records)

      if (error) throw error

      toast({
        title: t("success"),
        description: `Attendance saved for ${students.length} students`,
      })
      setAttendanceMarked(true)
    } catch (error) {
      console.error("Error saving attendance:", error)
      toast({
        title: t("error"),
        description: "Failed to save attendance",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const presentCount = students.filter(s => s.attendance_status === "present").length
  const absentCount = students.filter(s => s.attendance_status === "absent").length
  const lateCount = students.filter(s => s.attendance_status === "late").length
  const unmarkedCount = students.filter(s => !s.attendance_status).length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t("markAttendance")}</h1>
        <p className="text-muted-foreground mt-1">
          Mark daily attendance for your batches
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <label className="text-sm font-medium mb-2 block">Select Batch</label>
              <Select value={selectedBatch} onValueChange={setSelectedBatch}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a batch" />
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
            <div className="flex-1">
              <label className="text-sm font-medium mb-2 block">Select Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={new Date().toISOString().split("T")[0]}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Present</p>
                <p className="text-2xl font-bold">{presentCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Absent</p>
                <p className="text-2xl font-bold">{absentCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-yellow-100 flex items-center justify-center">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Late</p>
                <p className="text-2xl font-bold">{lateCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-gray-100 flex items-center justify-center">
                <Users className="h-5 w-5 text-gray-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Unmarked</p>
                <p className="text-2xl font-bold">{unmarkedCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Student List */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Attendance for {formatDateDDMMYYYY(selectedDate)}
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={markAllPresent}>
              Mark All Present
            </Button>
            <Button variant="outline" size="sm" onClick={markAllAbsent}>
              Mark All Absent
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : students.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No students found in this batch
            </p>
          ) : (
            <>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24">Roll No.</TableHead>
                      <TableHead>Student Name</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell className="font-medium">
                          {student.roll_number}
                        </TableCell>
                        <TableCell>{student.profile.full_name}</TableCell>
                        <TableCell className="text-center">
                          {student.attendance_status === "present" && (
                            <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                              Present
                            </Badge>
                          )}
                          {student.attendance_status === "absent" && (
                            <Badge className="bg-red-100 text-red-700 hover:bg-red-100">
                              Absent
                            </Badge>
                          )}
                          {student.attendance_status === "late" && (
                            <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100">
                              Late
                            </Badge>
                          )}
                          {!student.attendance_status && (
                            <Badge variant="outline">Not Marked</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant={student.attendance_status === "present" ? "default" : "outline"}
                              className="h-8 w-8 p-0"
                              onClick={() => updateStudentStatus(student.id, "present")}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant={student.attendance_status === "late" ? "default" : "outline"}
                              className="h-8 w-8 p-0"
                              onClick={() => updateStudentStatus(student.id, "late")}
                            >
                              <Clock className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant={student.attendance_status === "absent" ? "destructive" : "outline"}
                              className="h-8 w-8 p-0"
                              onClick={() => updateStudentStatus(student.id, "absent")}
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex justify-end mt-4">
                <Button onClick={saveAttendance} disabled={saving || unmarkedCount > 0}>
                  {saving ? "Saving..." : attendanceMarked ? "Update Attendance" : "Save Attendance"}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
