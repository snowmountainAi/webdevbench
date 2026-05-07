'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useAuth } from '@/lib/auth/auth-context'
import { useTranslations } from '@/lib/i18n/use-translations'
import { Role } from '@/lib/types/database'
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  UserCheck,
  BookOpen,
  Calendar,
  FileText,
  ClipboardList,
  HelpCircle,
  IndianRupee,
  Megaphone,
  BarChart3,
  Trophy,
  Building2,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useState } from 'react'

interface NavItem {
  href: string
  label: string
  icon: React.ElementType
  roles: Role[]
}

const navItems: NavItem[] = [
  { href: '/admin', label: 'nav.dashboard', icon: LayoutDashboard, roles: ['admin'] },
  { href: '/admin/branches', label: 'nav.branches', icon: Building2, roles: ['admin'] },
  { href: '/admin/students', label: 'nav.students', icon: Users, roles: ['admin'] },
  { href: '/admin/teachers', label: 'nav.teachers', icon: UserCheck, roles: ['admin'] },
  { href: '/admin/batches', label: 'nav.batches', icon: BookOpen, roles: ['admin'] },
  { href: '/admin/attendance', label: 'nav.attendance', icon: Calendar, roles: ['admin'] },
  { href: '/admin/assignments', label: 'nav.assignments', icon: FileText, roles: ['admin'] },
  { href: '/admin/tests', label: 'nav.tests', icon: ClipboardList, roles: ['admin'] },
  { href: '/admin/doubts', label: 'nav.doubts', icon: HelpCircle, roles: ['admin'] },
  { href: '/admin/fees', label: 'nav.fees', icon: IndianRupee, roles: ['admin'] },
  { href: '/admin/announcements', label: 'nav.announcements', icon: Megaphone, roles: ['admin'] },
  { href: '/admin/reports', label: 'nav.reports', icon: BarChart3, roles: ['admin'] },
  { href: '/admin/leaderboard', label: 'nav.leaderboard', icon: Trophy, roles: ['admin'] },
  
  { href: '/teacher', label: 'nav.dashboard', icon: LayoutDashboard, roles: ['teacher'] },
  { href: '/teacher/attendance', label: 'nav.attendance', icon: Calendar, roles: ['teacher'] },
  { href: '/teacher/assignments', label: 'nav.assignments', icon: FileText, roles: ['teacher'] },
  { href: '/teacher/tests', label: 'nav.tests', icon: ClipboardList, roles: ['teacher'] },
  { href: '/teacher/doubts', label: 'nav.doubts', icon: HelpCircle, roles: ['teacher'] },
  { href: '/teacher/announcements', label: 'nav.announcements', icon: Megaphone, roles: ['teacher'] },
  
  { href: '/student', label: 'nav.dashboard', icon: LayoutDashboard, roles: ['student'] },
  { href: '/student/attendance', label: 'nav.attendance', icon: Calendar, roles: ['student'] },
  { href: '/student/assignments', label: 'nav.assignments', icon: FileText, roles: ['student'] },
  { href: '/student/tests', label: 'nav.tests', icon: ClipboardList, roles: ['student'] },
  { href: '/student/doubts', label: 'nav.doubts', icon: HelpCircle, roles: ['student'] },
  { href: '/student/fees', label: 'nav.fees', icon: IndianRupee, roles: ['student'] },
  { href: '/student/leaderboard', label: 'nav.leaderboard', icon: Trophy, roles: ['student'] },
  
  { href: '/parent', label: 'nav.dashboard', icon: LayoutDashboard, roles: ['parent'] },
  { href: '/parent/attendance', label: 'nav.attendance', icon: Calendar, roles: ['parent'] },
  { href: '/parent/tests', label: 'nav.tests', icon: ClipboardList, roles: ['parent'] },
  { href: '/parent/fees', label: 'nav.fees', icon: IndianRupee, roles: ['parent'] },
  { href: '/parent/announcements', label: 'nav.announcements', icon: Megaphone, roles: ['parent'] },
]

export function DashboardSidebar() {
  const pathname = usePathname()
  const { profile, signOut } = useAuth()
  const { t } = useTranslations(profile?.preferred_language || 'en')
  const [collapsed, setCollapsed] = useState(false)

  const filteredItems = navItems.filter(item => 
    profile && item.roles.includes(profile.role)
  )

  const handleSignOut = async () => {
    await signOut()
    window.location.href = '/login'
  }

  return (
    <aside
      className={cn(
        'flex flex-col h-screen bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 p-4 border-b border-sidebar-border">
        <div className="p-2 rounded-lg bg-sidebar-primary shrink-0">
          <GraduationCap className="h-5 w-5 text-sidebar-primary-foreground" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <h1 className="font-bold text-sm text-sidebar-foreground truncate">ExamEdge Academy</h1>
            <p className="text-xs text-sidebar-foreground/60 capitalize">{profile?.role}</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-2">
        <ul className="space-y-1">
          {filteredItems.map((item) => {
            const isActive = pathname === item.href
            const Icon = item.icon
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{t(item.label as never)}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-sidebar-border">
        <Link
          href={`/${profile?.role}/settings`}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
            'text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
          )}
        >
          <Settings className="h-4 w-4 shrink-0" />
          {!collapsed && <span>{t('nav.settings')}</span>}
        </Link>
        <button
          onClick={handleSignOut}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors w-full text-left',
            'text-sidebar-foreground/80 hover:bg-destructive/20 hover:text-destructive'
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>{t('auth.logout')}</span>}
        </button>
        
        {/* Collapse toggle */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCollapsed(!collapsed)}
          className="w-full mt-2 justify-center text-sidebar-foreground/60 hover:text-sidebar-foreground"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>
    </aside>
  )
}
