"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useTranslations } from "@/lib/i18n/use-translations"
import { formatDateDDMMYYYY } from "@/lib/utils/date"
import { Calendar, CheckCircle2, XCircle, Clock, User } from "lucide-react"

interface Child {
  id: string
  name: string
  roll_number: string
}

interface AttendanceRecord {
  id: string
  date: string
  status: "present" | "absent" | "late"
}

export default function ParentAttendancePage() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [children, setChildren] = useState<Child[]>([])
  const [selectedChild, setSelectedChild] = useState<string>("")
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([])
  const [stats, setStats] = useState({
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    percentage: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile) {
      fetchChildren()
    }
  }, [profile])

  useEffect(() => {
    if (selectedChild) {
      fetchAttendance()
    }
  }, [selectedChild])

  async function fetchChildren() {
    const supabase = createClient()
    
    try {
      const { data } = await supabase
        .from("students")
        .select("id, roll_number, profile:profiles(full_name)")
        .eq("parent_id", profile!.id)
        .eq("is_active", true)

      const childList = (data || []).map(c => ({
        id: c.id,
        name: (c.profile as any)?.full_name || "Unknown",
        roll_number: c.roll_number,
      }))

      setChildren(childList)
      if (childList.length > 0) {
        setSelectedChild(childList[0].id)
      }
    } catch (error) {
      console.error("Error fetching children:", error)
    } finally {
      setLoading(false)
    }
  }

  async function fetchAttendance() {
    const supabase = createClient()
    setLoading(true)
    
    try {
      const { data } = await supabase
        .from("attendance")
        .select("id, date, status")
        .eq("student_id", selectedChild)
        .order("date", { ascending: false })

      const records = data || []
      setAttendance(records)

      const total = records.length
      const present = records.filter(r => r.status === "present").length
      const late = records.filter(r => r.status === "late").length
      const absent = records.filter(r => r.status === "absent").length
      const percentage = total > 0 ? Math.round(((present + late) / total) * 100) : 0

      setStats({ total, present, absent, late, percentage })
    } catch (error) {
      console.error("Error fetching attendance:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t("attendance")}</h1>
        <p className="text-muted-foreground mt-1">
          View your child&apos;s attendance records
        </p>
      </div>

      {/* Child Selector */}
      {children.length > 1 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <User className="h-5 w-5 text-muted-foreground" />
              <Select value={selectedChild} onValueChange={setSelectedChild}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select child" />
                </SelectTrigger>
                <SelectContent>
                  {children.map((child) => (
                    <SelectItem key={child.id} value={child.id}>
                      {child.name} (Roll: {child.roll_number})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Calendar className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Days</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Present</p>
                <p className="text-2xl font-bold">{stats.present}</p>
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
                <p className="text-2xl font-bold">{stats.late}</p>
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
                <p className="text-2xl font-bold">{stats.absent}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Attendance Percentage */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Overall Attendance</h3>
            <Badge
              variant={stats.percentage < 75 ? "destructive" : "default"}
              className="text-lg px-3 py-1"
            >
              {stats.percentage}%
            </Badge>
          </div>
          <div className="w-full bg-muted rounded-full h-4">
            <div
              className={`h-4 rounded-full transition-all ${
                stats.percentage < 75 ? "bg-red-500" : "bg-green-500"
              }`}
              style={{ width: `${stats.percentage}%` }}
            />
          </div>
          {stats.percentage < 75 && (
            <p className="text-sm text-red-600 mt-2">
              Attendance is below 75%. Please ensure regular attendance.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Attendance Records */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance History</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : attendance.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No attendance records found
            </p>
          ) : (
            <div className="space-y-2">
              {attendance.map((record) => (
                <div
                  key={record.id}
                  className="flex items-center justify-between p-3 rounded-lg border"
                >
                  <span className="font-medium">
                    {formatDateDDMMYYYY(record.date)}
                  </span>
                  {record.status === "present" && (
                    <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Present
                    </Badge>
                  )}
                  {record.status === "late" && (
                    <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100">
                      <Clock className="h-3 w-3 mr-1" />
                      Late
                    </Badge>
                  )}
                  {record.status === "absent" && (
                    <Badge className="bg-red-100 text-red-700 hover:bg-red-100">
                      <XCircle className="h-3 w-3 mr-1" />
                      Absent
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
