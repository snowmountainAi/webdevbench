"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth/auth-context"
import { DashboardLayout } from "@/components/dashboard/layout"
import {
  LayoutDashboard,
  Calendar,
  ClipboardList,
  CreditCard,
  Megaphone,
} from "lucide-react"

const parentNavItems = [
  { href: "/parent", label: "Dashboard", icon: LayoutDashboard },
  { href: "/parent/attendance", label: "Attendance", icon: Calendar },
  { href: "/parent/tests", label: "Test Scores", icon: ClipboardList },
  { href: "/parent/fees", label: "Fees", icon: CreditCard },
  { href: "/parent/announcements", label: "Announcements", icon: Megaphone },
]

export default function ParentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { profile, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && (!profile || profile.role !== "parent")) {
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

  if (!profile || profile.role !== "parent") {
    return null
  }

  return (
    <DashboardLayout navItems={parentNavItems} role="parent">
      {children}
    </DashboardLayout>
  )
}
