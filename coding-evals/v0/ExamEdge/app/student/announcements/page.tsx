"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth/auth-context"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useTranslations } from "@/lib/i18n/use-translations"
import { formatDateDDMMYYYY } from "@/lib/utils/date"
import { Megaphone, Calendar } from "lucide-react"

interface Announcement {
  id: string
  title: string
  content: string
  target_role: string
  created_at: string
  created_by_profile: { full_name: string } | null
}

export default function StudentAnnouncementsPage() {
  const { profile } = useAuth()
  const { t } = useTranslations()
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (profile) {
      fetchAnnouncements()
    }
  }, [profile])

  async function fetchAnnouncements() {
    const supabase = createClient()
    
    try {
      const { data } = await supabase
        .from("announcements")
        .select(`
          *,
          created_by_profile:profiles!announcements_created_by_fkey(full_name)
        `)
        .eq("branch_id", profile!.branch_id)
        .in("target_role", ["all", "student"])
        .order("created_at", { ascending: false })

      setAnnouncements(data as any || [])
    } catch (error) {
      console.error("Error fetching announcements:", error)
    } finally {
      setLoading(false)
    }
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
        <h1 className="text-3xl font-bold text-foreground">{t("announcements")}</h1>
        <p className="text-muted-foreground mt-1">
          Stay updated with the latest news and announcements
        </p>
      </div>

      {announcements.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">
              No announcements yet
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {announcements.map((announcement) => (
            <Card key={announcement.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Megaphone className="h-5 w-5" />
                    {announcement.title}
                  </CardTitle>
                  <Badge
                    variant={
                      announcement.target_role === "all"
                        ? "default"
                        : "secondary"
                    }
                  >
                    {announcement.target_role === "all"
                      ? "Everyone"
                      : "Students"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-foreground whitespace-pre-wrap mb-4">
                  {announcement.content}
                </p>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    {formatDateDDMMYYYY(announcement.created_at)}
                  </span>
                  {announcement.created_by_profile && (
                    <span>By: {announcement.created_by_profile.full_name}</span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
