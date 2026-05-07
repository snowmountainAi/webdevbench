"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth/auth-context"
import { DashboardLayout } from "@/components/dashboard/layout"
import {
  LayoutDashboard,
  Users,
  Calendar,
  FileText,
  ClipboardList,
  HelpCircle,
  Megaphone,
} from "lucide-react"

const teacherNavItems = [
  { href: "/teacher", label: "Dashboard", icon: LayoutDashboard },
  { href: "/teacher/batches", label: "My Batches", icon: Users },
  { href: "/teacher/attendance", label: "Attendance", icon: Calendar },
  { href: "/teacher/assignments", label: "Assignments", icon: FileText },
  { href: "/teacher/tests", label: "Tests & Scores", icon: ClipboardList },
  { href: "/teacher/doubts", label: "Doubts", icon: HelpCircle },
  { href: "/teacher/announcements", label: "Announcements", icon: Megaphone },
]

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { profile, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && (!profile || profile.role !== "teacher")) {
      router.push("/login")
    }
  }, [profile, loading, router])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  if (!profile || profile.role !== "teacher") {
    return null
  }

  return (
    <DashboardLayout navItems={teacherNavItems} role="teacher">
      {children}
    </DashboardLayout>
  )
}
