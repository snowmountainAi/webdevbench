"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth/auth-context"
import { DashboardLayout } from "@/components/dashboard/layout"
import {
  LayoutDashboard,
  Calendar,
  FileText,
  ClipboardList,
  HelpCircle,
  Megaphone,
  Trophy,
  CreditCard,
} from "lucide-react"

const studentNavItems = [
  { href: "/student", label: "Dashboard", icon: LayoutDashboard },
  { href: "/student/attendance", label: "Attendance", icon: Calendar },
  { href: "/student/assignments", label: "Assignments", icon: FileText },
  { href: "/student/tests", label: "Test Scores", icon: ClipboardList },
  { href: "/student/doubts", label: "Ask Doubts", icon: HelpCircle },
  { href: "/student/fees", label: "Fees", icon: CreditCard },
  { href: "/student/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/student/announcements", label: "Announcements", icon: Megaphone },
]

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { profile, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && (!profile || profile.role !== "student")) {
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

  if (!profile || profile.role !== "student") {
    return null
  }

  return (
    <DashboardLayout navItems={studentNavItems} role="student">
      {children}
    </DashboardLayout>
  )
}
