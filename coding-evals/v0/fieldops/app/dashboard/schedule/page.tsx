'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth-context'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import Link from 'next/link'
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  User,
  MapPin,
} from 'lucide-react'
import type { Ticket, TicketStatus, OrgMember, Profile } from '@/lib/types'

interface ScheduledTicket extends Ticket {
  client: { company_name: string } | null
  assigned_member: (OrgMember & { profile: Profile | null }) | null
}

const HOURS = Array.from({ length: 12 }, (_, i) => i + 7) // 7 AM to 6 PM

export default function SchedulePage() {
  const { currentOrg, currentMembership } = useAuth()
  const [tickets, setTickets] = useState<ScheduledTicket[]>([])
  const [technicians, setTechnicians] = useState<(OrgMember & { profile: Profile | null })[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [currentDate, setCurrentDate] = useState(new Date())
  const [viewMode, setViewMode] = useState<'day' | 'week'>('week')
  const [selectedTechnician, setSelectedTechnician] = useState<string>('all')
  const supabase = createClient()

  // Get start and end of the current week
  const weekDates = useMemo(() => {
    const start = new Date(currentDate)
    start.setDate(start.getDate() - start.getDay())
    start.setHours(0, 0, 0, 0)

    const dates = []
    for (let i = 0; i < 7; i++) {
      const date = new Date(start)
      date.setDate(start.getDate() + i)
      dates.push(date)
    }
    return dates
  }, [currentDate])

  useEffect(() => {
    if (!currentOrg) return

    const fetchData = async () => {
      setIsLoading(true)

      const startDate = weekDates[0].toISOString()
      const endDate = new Date(weekDates[6])
      endDate.setHours(23, 59, 59, 999)

      let ticketQuery = supabase
        .from('tickets')
        .select(`
          *,
          client:clients(company_name),
          assigned_member:org_members(*, profile:profiles(*))
        `)
        .eq('org_id', currentOrg.id)
        .not('scheduled_start', 'is', null)
        .gte('scheduled_start', startDate)
        .lte('scheduled_start', endDate.toISOString())
        .order('scheduled_start')

      // For technicians, only show their assigned tickets
      if (currentMembership?.role === 'technician') {
        ticketQuery = ticketQuery.eq('assigned_to', currentMembership.id)
      } else if (selectedTechnician !== 'all') {
        ticketQuery = ticketQuery.eq('assigned_to', selectedTechnician)
      }

      const [ticketRes, techRes] = await Promise.all([
        ticketQuery,
        supabase
          .from('org_members')
          .select('*, profile:profiles(*)')
          .eq('org_id', currentOrg.id)
          .eq('is_active', true)
          .in('role', ['technician', 'dispatcher']),
      ])

      setTickets((ticketRes.data || []) as ScheduledTicket[])
      setTechnicians((techRes.data || []) as (OrgMember & { profile: Profile | null })[])
      setIsLoading(false)
    }

    fetchData()
  }, [currentOrg, currentMembership, supabase, weekDates, selectedTechnician])

  const navigateWeek = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate)
    newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7))
    setCurrentDate(newDate)
  }

  const goToToday = () => {
    setCurrentDate(new Date())
  }

  const getTicketsForDay = (date: Date) => {
    return tickets.filter((ticket) => {
      if (!ticket.scheduled_start) return false
      const ticketDate = new Date(ticket.scheduled_start)
      return (
        ticketDate.getDate() === date.getDate() &&
        ticketDate.getMonth() === date.getMonth() &&
        ticketDate.getFullYear() === date.getFullYear()
      )
    })
  }

  const getStatusColor = (status: TicketStatus) => {
    switch (status) {
      case 'open': return 'bg-blue-500'
      case 'in_progress': return 'bg-yellow-500'
      case 'on_hold': return 'bg-gray-400'
      case 'resolved': return 'bg-green-500'
      case 'closed': return 'bg-gray-300'
      default: return 'bg-gray-400'
    }
  }

  const formatTime = (date: string) => {
    return new Date(date).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  const isToday = (date: Date) => {
    const today = new Date()
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    )
  }

  const formatDateHeader = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Schedule</h1>
          <p className="text-muted-foreground">View and manage scheduled service appointments</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigateWeek('prev')}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigateWeek('next')}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <Select value={viewMode} onValueChange={(v) => setViewMode(v as 'day' | 'week')}>
          <SelectTrigger className="w-[150px]">
            <CalendarIcon className="mr-2 h-4 w-4" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Week View</SelectItem>
            <SelectItem value="day">Day View</SelectItem>
          </SelectContent>
        </Select>

        {currentMembership?.role !== 'technician' && (
          <Select value={selectedTechnician} onValueChange={setSelectedTechnician}>
            <SelectTrigger className="w-[200px]">
              <User className="mr-2 h-4 w-4" />
              <SelectValue placeholder="All Technicians" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Technicians</SelectItem>
              {technicians.map((tech) => (
                <SelectItem key={tech.id} value={tech.id}>
                  {tech.profile?.full_name || 'Unknown'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Calendar Grid */}
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      ) : viewMode === 'week' ? (
        <Card>
          <CardContent className="p-0">
            {/* Header Row */}
            <div className="grid grid-cols-7 border-b">
              {weekDates.map((date, index) => (
                <div
                  key={index}
                  className={`p-3 text-center border-r last:border-r-0 ${
                    isToday(date) ? 'bg-primary/5' : ''
                  }`}
                >
                  <div className={`text-sm font-medium ${isToday(date) ? 'text-primary' : 'text-muted-foreground'}`}>
                    {date.toLocaleDateString('en-US', { weekday: 'short' })}
                  </div>
                  <div className={`text-2xl font-bold ${isToday(date) ? 'text-primary' : ''}`}>
                    {date.getDate()}
                  </div>
                </div>
              ))}
            </div>

            {/* Appointments Grid */}
            <div className="grid grid-cols-7 min-h-[500px]">
              {weekDates.map((date, dayIndex) => {
                const dayTickets = getTicketsForDay(date)
                return (
                  <div
                    key={dayIndex}
                    className={`border-r last:border-r-0 p-2 space-y-2 ${
                      isToday(date) ? 'bg-primary/5' : ''
                    }`}
                  >
                    {dayTickets.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">No appointments</p>
                    ) : (
                      dayTickets.map((ticket) => (
                        <Link
                          key={ticket.id}
                          href={`/dashboard/tickets/${ticket.id}`}
                          className="block"
                        >
                          <div
                            className={`p-2 rounded-lg border text-xs hover:shadow-md transition-shadow ${
                              getStatusColor(ticket.status)
                            } bg-opacity-10 border-opacity-30`}
                            style={{
                              backgroundColor: `var(--${getStatusColor(ticket.status).replace('bg-', '')}-50)`,
                            }}
                          >
                            <div className="flex items-center gap-1 mb-1">
                              <div className={`w-2 h-2 rounded-full ${getStatusColor(ticket.status)}`} />
                              <span className="font-medium truncate">{ticket.title}</span>
                            </div>
                            {ticket.scheduled_start && (
                              <div className="flex items-center gap-1 text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                {formatTime(ticket.scheduled_start)}
                              </div>
                            )}
                            {ticket.client && (
                              <div className="truncate text-muted-foreground mt-1">
                                {ticket.client.company_name}
                              </div>
                            )}
                            {ticket.assigned_member && (
                              <div className="flex items-center gap-1 mt-1 text-muted-foreground">
                                <User className="h-3 w-3" />
                                <span className="truncate">
                                  {ticket.assigned_member.profile?.full_name}
                                </span>
                              </div>
                            )}
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Day View */
        <Card>
          <CardHeader>
            <CardTitle>{formatDateHeader(currentDate)}</CardTitle>
          </CardHeader>
          <CardContent>
            {getTicketsForDay(currentDate).length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <CalendarIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No appointments scheduled for this day</p>
              </div>
            ) : (
              <div className="space-y-4">
                {getTicketsForDay(currentDate).map((ticket) => (
                  <Link
                    key={ticket.id}
                    href={`/dashboard/tickets/${ticket.id}`}
                    className="block"
                  >
                    <div className="flex gap-4 p-4 rounded-lg border hover:bg-muted/50 transition-colors">
                      <div className={`w-1 rounded-full ${getStatusColor(ticket.status)}`} />
                      <div className="flex-1 space-y-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-medium">{ticket.title}</h3>
                            <p className="text-sm text-muted-foreground font-mono">
                              #{ticket.ticket_number}
                            </p>
                          </div>
                          <Badge variant="secondary" className="capitalize">
                            {ticket.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                          {ticket.scheduled_start && (
                            <div className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              {formatTime(ticket.scheduled_start)}
                              {ticket.scheduled_end && ` - ${formatTime(ticket.scheduled_end)}`}
                            </div>
                          )}
                          {ticket.client && (
                            <div className="flex items-center gap-1">
                              <MapPin className="h-4 w-4" />
                              {ticket.client.company_name}
                            </div>
                          )}
                          {ticket.assigned_member && (
                            <div className="flex items-center gap-1">
                              <User className="h-4 w-4" />
                              {ticket.assigned_member.profile?.full_name}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-blue-500" />
          <span>Open</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-yellow-500" />
          <span>In Progress</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gray-400" />
          <span>On Hold</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <span>Resolved</span>
        </div>
      </div>
    </div>
  )
}
