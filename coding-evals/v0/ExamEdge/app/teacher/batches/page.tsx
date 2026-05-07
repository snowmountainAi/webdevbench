"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useTranslations } from "@/lib/i18n/use-translations"
import { Users, Clock, BookOpen } from "lucide-react"

interface Batch {
  id: string
  name: string
  schedule: Record<string, { start_time: string; end_time: string }> | null
  student_count: number
}

export default function TeacherBatchesPage() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile) {
      fetchBatches()
    }
  }, [profile])

  async function fetchBatches() {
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
        .select("id, name, schedule")
        .eq("teacher_id", teacher.id)
        .eq("is_active", true)
        .order("name")

      // Get student counts for each batch
      const batchesWithCounts = await Promise.all(
        (batchData || []).map(async (batch) => {
          const { count } = await supabase
            .from("students")
            .select("id", { count: "exact", head: true })
            .eq("batch_id", batch.id)
            .eq("is_active", true)

          return {
            ...batch,
            student_count: count || 0,
          }
        })
      )

      setBatches(batchesWithCounts)
    } catch (error) {
      console.error("Error fetching batches:", error)
    } finally {
      setLoading(false)
    }
  }

  const dayNames = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
  const dayLabels: Record<string, string> = {
    monday: "Mon",
    tuesday: "Tue",
    wednesday: "Wed",
    thursday: "Thu",
    friday: "Fri",
    saturday: "Sat",
    sunday: "Sun",
  }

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
        <h1 className="text-3xl font-bold text-foreground">{t("myBatches")}</h1>
        <p className="text-muted-foreground mt-1">
          View your assigned batches and schedules
        </p>
      </div>

      {batches.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">
              No batches assigned to you yet
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {batches.map((batch) => (
            <Card key={batch.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5" />
                    {batch.name}
                  </span>
                  <Badge variant="secondary" className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {batch.student_count} students
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Schedule
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {dayNames.map((day) => {
                      const schedule = batch.schedule?.[day]
                      return (
                        <div
                          key={day}
                          className={`p-2 rounded-md text-sm ${
                            schedule
                              ? "bg-primary/10 border border-primary/20"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <span className="font-medium">{dayLabels[day]}</span>
                          {schedule && (
                            <span className="ml-2 text-xs">
                              {schedule.start_time} - {schedule.end_time}
                            </span>
                          )}
                          {!schedule && <span className="ml-2 text-xs">Off</span>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
