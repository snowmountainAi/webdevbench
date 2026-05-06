'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth-context'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import Link from 'next/link'
import {
  Ticket,
  Clock,
  AlertTriangle,
  CheckCircle,
  Users,
  TrendingUp,
  ArrowRight,
  Calendar,
} from 'lucide-react'
import type { Ticket as TicketType, TicketStatus } from '@/lib/types'

interface DashboardStats {
  openTickets: number
  inProgressTickets: number
  overdueTickets: number
  resolvedToday: number
  totalTechnicians: number
  scheduledToday: number
}

interface RecentTicket extends TicketType {
  client?: { company_name: string }
  assigned_member?: { profile?: { full_name: string } }
}

export default function DashboardPage() {
  const { currentOrg, currentMembership, isLoading: authLoading } = useAuth()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recentTickets, setRecentTickets] = useState<RecentTicket[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    if (!currentOrg) return

    const fetchDashboardData = async () => {
      setIsLoading(true)

      // Fetch ticket stats
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const [
        { count: openCount },
        { count: inProgressCount },
        { count: overdueCount },
        { count: resolvedTodayCount },
        { count: technicianCount },
        { count: scheduledTodayCount },
      ] = await Promise.all([
        supabase.from('tickets').select('*', { count: 'exact', head: true }).eq('org_id', currentOrg.id).eq('status', 'open'),
        supabase.from('tickets').select('*', { count: 'exact', head: true }).eq('org_id', currentOrg.id).eq('status', 'in_progress'),
        supabase.from('tickets').select('*', { count: 'exact', head: true }).eq('org_id', currentOrg.id).lt('sla_resolution_due', new Date().toISOString()).not('status', 'in', '("resolved","closed")'),
        supabase.from('tickets').select('*', { count: 'exact', head: true }).eq('org_id', currentOrg.id).eq('status', 'resolved').gte('updated_at', today.toISOString()),
        supabase.from('org_members').select('*', { count: 'exact', head: true }).eq('org_id', currentOrg.id).eq('role', 'technician').eq('is_active', true),
        supabase.from('tickets').select('*', { count: 'exact', head: true }).eq('org_id', currentOrg.id).gte('scheduled_start', today.toISOString()).lt('scheduled_start', new Date(today.getTime() + 24 * 60 * 60 * 1000).toISOString()),
      ])

      setStats({
        openTickets: openCount || 0,
        inProgressTickets: inProgressCount || 0,
        overdueTickets: overdueCount || 0,
        resolvedToday: resolvedTodayCount || 0,
        totalTechnicians: technicianCount || 0,
        scheduledToday: scheduledTodayCount || 0,
      })

      // Fetch recent tickets
      const { data: tickets } = await supabase
        .from('tickets')
        .select(`
          *,
          client:clients(company_name),
          assigned_member:org_members(
            profile:profiles(full_name)
          )
        `)
        .eq('org_id', currentOrg.id)
        .order('created_at', { ascending: false })
        .limit(5)

      setRecentTickets((tickets || []) as RecentTicket[])
      setIsLoading(false)
    }

    fetchDashboardData()
  }, [currentOrg, supabase])

  const getStatusColor = (status: TicketStatus) => {
    switch (status) {
      case 'open':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300'
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
      case 'on_hold':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
      case 'resolved':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
      case 'closed':
        return 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
      case 'high':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300'
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
      case 'low':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  if (authLoading || isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-4" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Welcome Section */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Welcome back{currentMembership?.role === 'technician' ? '' : ' to ' + currentOrg?.name}
        </h1>
        <p className="text-muted-foreground">
          {"Here's what's happening with your field operations today."}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Tickets</CardTitle>
            <Ticket className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.openTickets || 0}</div>
            <p className="text-xs text-muted-foreground">
              {stats?.inProgressTickets || 0} in progress
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{stats?.overdueTickets || 0}</div>
            <p className="text-xs text-muted-foreground">
              SLA breached
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Resolved Today</CardTitle>
            <CheckCircle className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.resolvedToday || 0}</div>
            <p className="text-xs text-muted-foreground">
              Tickets completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Scheduled Today</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.scheduledToday || 0}</div>
            <p className="text-xs text-muted-foreground">
              Jobs planned
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions & Recent Tickets */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common tasks and shortcuts</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Button asChild variant="outline" className="justify-start h-auto py-3">
              <Link href="/dashboard/tickets/new">
                <Ticket className="mr-2 h-4 w-4" />
                <div className="text-left">
                  <div className="font-medium">Create Ticket</div>
                  <div className="text-xs text-muted-foreground">Log a new service request</div>
                </div>
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start h-auto py-3">
              <Link href="/dashboard/schedule">
                <Clock className="mr-2 h-4 w-4" />
                <div className="text-left">
                  <div className="font-medium">View Schedule</div>
                  <div className="text-xs text-muted-foreground">{"See today's appointments"}</div>
                </div>
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start h-auto py-3">
              <Link href="/dashboard/clients">
                <Users className="mr-2 h-4 w-4" />
                <div className="text-left">
                  <div className="font-medium">Manage Clients</div>
                  <div className="text-xs text-muted-foreground">View and edit client information</div>
                </div>
              </Link>
            </Button>
          </CardContent>
        </Card>

        {/* Recent Tickets */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Tickets</CardTitle>
              <CardDescription>Latest service requests</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/tickets">
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentTickets.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Ticket className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No tickets yet</p>
                <Button asChild size="sm" className="mt-2">
                  <Link href="/dashboard/tickets/new">Create your first ticket</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {recentTickets.map((ticket) => (
                  <Link
                    key={ticket.id}
                    href={`/dashboard/tickets/${ticket.id}`}
                    className="block p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground font-mono">
                            #{ticket.ticket_number}
                          </span>
                          <Badge variant="secondary" className={getPriorityColor(ticket.priority)}>
                            {ticket.priority}
                          </Badge>
                        </div>
                        <p className="font-medium truncate mt-1">{ticket.title}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {ticket.client?.company_name || 'No client'}
                        </p>
                      </div>
                      <Badge variant="secondary" className={getStatusColor(ticket.status)}>
                        {ticket.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Team Overview (Admin/Dispatcher only) */}
      {(currentMembership?.role === 'org_admin' || currentMembership?.role === 'dispatcher') && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Team Overview</CardTitle>
              <CardDescription>Active technicians and workload</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/team">
                Manage team
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-2xl font-bold">{stats?.totalTechnicians || 0}</p>
                  <p className="text-xs text-muted-foreground">Active Technicians</p>
                </div>
              </div>
              <div className="h-12 w-px bg-border" />
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-accent" />
                <div>
                  <p className="text-2xl font-bold">
                    {stats?.totalTechnicians ? Math.round((stats.inProgressTickets || 0) / stats.totalTechnicians * 10) / 10 : 0}
                  </p>
                  <p className="text-xs text-muted-foreground">Avg. tickets per tech</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
