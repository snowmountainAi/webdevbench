'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth-context'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import Link from 'next/link'
import {
  ArrowLeft,
  Clock,
  MapPin,
  Building2,
  User,
  Send,
  AlertTriangle,
  CheckCircle,
  Play,
  Pause,
  Loader2,
} from 'lucide-react'
import type { Ticket, TicketComment, TicketStatus, TicketPriority, OrgMember, Client, SLATier, Profile, canManageTickets } from '@/lib/types'

interface TicketWithRelations extends Ticket {
  client: Client | null
  sla_tier: SLATier | null
  assigned_member: (OrgMember & { profile: Profile | null }) | null
}

interface CommentWithAuthor extends TicketComment {
  author: Profile | null
}

export default function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const { currentOrg, currentMembership, authUser } = useAuth()
  const router = useRouter()
  const supabase = createClient()

  const [ticket, setTicket] = useState<TicketWithRelations | null>(null)
  const [comments, setComments] = useState<CommentWithAuthor[]>([])
  const [technicians, setTechnicians] = useState<(OrgMember & { profile: Profile | null })[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  // Comment form
  const [newComment, setNewComment] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const canManage = currentMembership?.role === 'org_admin' || currentMembership?.role === 'dispatcher'
  const isAssigned = ticket?.assigned_to === currentMembership?.id

  useEffect(() => {
    if (!currentOrg) return

    const fetchData = async () => {
      setIsLoading(true)

      const [ticketRes, commentsRes, techRes] = await Promise.all([
        supabase
          .from('tickets')
          .select(`
            *,
            client:clients(*),
            sla_tier:sla_tiers(*),
            assigned_member:org_members(*, profile:profiles(*))
          `)
          .eq('id', resolvedParams.id)
          .single(),
        supabase
          .from('ticket_comments')
          .select('*, author:profiles(*)')
          .eq('ticket_id', resolvedParams.id)
          .order('created_at', { ascending: true }),
        supabase
          .from('org_members')
          .select('*, profile:profiles(*)')
          .eq('org_id', currentOrg.id)
          .eq('is_active', true)
          .in('role', ['technician', 'dispatcher']),
      ])

      if (ticketRes.data) {
        setTicket(ticketRes.data as TicketWithRelations)
      }
      setComments((commentsRes.data || []) as CommentWithAuthor[])
      setTechnicians((techRes.data || []) as (OrgMember & { profile: Profile | null })[])
      setIsLoading(false)
    }

    fetchData()
  }, [currentOrg, resolvedParams.id, supabase])

  const updateTicket = async (updates: Partial<Ticket>) => {
    if (!ticket) return
    setIsSaving(true)

    const { error } = await supabase
      .from('tickets')
      .update(updates)
      .eq('id', ticket.id)

    if (!error) {
      setTicket({ ...ticket, ...updates })
    }
    setIsSaving(false)
  }

  const handleStatusChange = async (status: TicketStatus) => {
    const updates: Partial<Ticket> = { status }

    if (status === 'in_progress' && !ticket?.actual_start) {
      updates.actual_start = new Date().toISOString()
    }

    if (status === 'resolved' || status === 'closed') {
      updates.actual_end = new Date().toISOString()
      if (ticket?.sla_resolution_due) {
        updates.sla_resolution_met = new Date() <= new Date(ticket.sla_resolution_due)
      }
    }

    await updateTicket(updates)
  }

  const handleAssigneeChange = async (memberId: string) => {
    await updateTicket({ assigned_to: memberId || null })
    // Refresh ticket to get updated assigned_member
    const { data } = await supabase
      .from('tickets')
      .select('*, client:clients(*), sla_tier:sla_tiers(*), assigned_member:org_members(*, profile:profiles(*))')
      .eq('id', ticket!.id)
      .single()
    if (data) {
      setTicket(data as TicketWithRelations)
    }
  }

  const handlePriorityChange = async (priority: TicketPriority) => {
    await updateTicket({ priority })
  }

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim() || !authUser) return
    setIsSubmitting(true)

    const { data, error } = await supabase
      .from('ticket_comments')
      .insert({
        ticket_id: resolvedParams.id,
        author_id: authUser.id,
        content: newComment.trim(),
        is_internal: isInternal,
      })
      .select('*, author:profiles(*)')
      .single()

    if (!error && data) {
      setComments([...comments, data as CommentWithAuthor])
      setNewComment('')
      setIsInternal(false)
    }
    setIsSubmitting(false)
  }

  const getStatusColor = (status: TicketStatus) => {
    switch (status) {
      case 'open': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300'
      case 'in_progress': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
      case 'on_hold': return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
      case 'resolved': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
      case 'closed': return 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getPriorityColor = (priority: TicketPriority) => {
    switch (priority) {
      case 'urgent': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
      case 'high': return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300'
      case 'medium': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
      case 'low': return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const isOverdue = ticket && ticket.sla_resolution_due && 
    new Date(ticket.sla_resolution_due) < new Date() && 
    !['resolved', 'closed'].includes(ticket.status)

  const formatDate = (date: string | null) => {
    if (!date) return '-'
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  const getInitials = (name: string | null | undefined) => {
    if (!name) return '?'
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Skeleton className="h-64 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    )
  }

  if (!ticket) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Ticket not found</p>
        <Button asChild className="mt-4">
          <Link href="/dashboard/tickets">Back to tickets</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
        <div className="flex items-center gap-4">
          <Button asChild variant="ghost" size="icon">
            <Link href="/dashboard/tickets">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-foreground">{ticket.title}</h1>
              {isSaving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </div>
            <p className="text-muted-foreground font-mono">#{ticket.ticket_number}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className={getPriorityColor(ticket.priority)}>
            {ticket.priority}
          </Badge>
          <Badge variant="secondary" className={getStatusColor(ticket.status)}>
            {ticket.status.replace('_', ' ')}
          </Badge>
        </div>
      </div>

      {/* SLA Warning */}
      {isOverdue && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-lg border border-destructive/20">
          <AlertTriangle className="h-5 w-5" />
          <span className="font-medium">SLA Breached - Resolution was due {formatDate(ticket.sla_resolution_due)}</span>
        </div>
      )}

      {/* Main Content */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Column - Details & Comments */}
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              {ticket.description ? (
                <p className="whitespace-pre-wrap">{ticket.description}</p>
              ) : (
                <p className="text-muted-foreground">No description provided</p>
              )}
            </CardContent>
          </Card>

          {/* Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
              <CardDescription>Comments and updates</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="comments">
                <TabsList>
                  <TabsTrigger value="comments">Comments</TabsTrigger>
                  <TabsTrigger value="history">History</TabsTrigger>
                </TabsList>

                <TabsContent value="comments" className="space-y-4 pt-4">
                  {/* Comment List */}
                  {comments.length === 0 ? (
                    <p className="text-center text-muted-foreground py-4">No comments yet</p>
                  ) : (
                    <div className="space-y-4">
                      {comments.map((comment) => (
                        <div key={comment.id} className={`flex gap-3 ${comment.is_internal ? 'bg-yellow-50 dark:bg-yellow-900/10 p-3 rounded-lg' : ''}`}>
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={comment.author?.avatar_url || undefined} />
                            <AvatarFallback className="text-xs">
                              {getInitials(comment.author?.full_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm">
                                {comment.author?.full_name || 'Unknown'}
                              </span>
                              {comment.is_internal && (
                                <Badge variant="outline" className="text-xs">Internal</Badge>
                              )}
                              <span className="text-xs text-muted-foreground">
                                {formatDate(comment.created_at)}
                              </span>
                            </div>
                            <p className="mt-1 text-sm whitespace-pre-wrap">{comment.content}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <Separator />

                  {/* Add Comment Form */}
                  <form onSubmit={addComment} className="space-y-3">
                    <Textarea
                      placeholder="Add a comment..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      rows={3}
                      disabled={isSubmitting}
                    />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Checkbox 
                          id="internal" 
                          checked={isInternal}
                          onCheckedChange={(checked) => setIsInternal(checked as boolean)}
                          disabled={isSubmitting}
                        />
                        <Label htmlFor="internal" className="text-sm text-muted-foreground">
                          Internal note (not visible to client)
                        </Label>
                      </div>
                      <Button type="submit" size="sm" disabled={!newComment.trim() || isSubmitting}>
                        {isSubmitting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <Send className="h-4 w-4 mr-1" />
                            Send
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </TabsContent>

                <TabsContent value="history" className="pt-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 text-sm">
                      <div className="h-2 w-2 rounded-full bg-primary" />
                      <span>Created {formatDate(ticket.created_at)}</span>
                    </div>
                    {ticket.actual_start && (
                      <div className="flex items-center gap-3 text-sm">
                        <div className="h-2 w-2 rounded-full bg-yellow-500" />
                        <span>Work started {formatDate(ticket.actual_start)}</span>
                      </div>
                    )}
                    {ticket.actual_end && (
                      <div className="flex items-center gap-3 text-sm">
                        <div className="h-2 w-2 rounded-full bg-green-500" />
                        <span>Completed {formatDate(ticket.actual_end)}</span>
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Sidebar */}
        <div className="space-y-6">
          {/* Quick Actions */}
          {(canManage || isAssigned) && (
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {ticket.status === 'open' && (
                  <Button className="w-full" onClick={() => handleStatusChange('in_progress')}>
                    <Play className="mr-2 h-4 w-4" />
                    Start Work
                  </Button>
                )}
                {ticket.status === 'in_progress' && (
                  <>
                    <Button className="w-full" variant="outline" onClick={() => handleStatusChange('on_hold')}>
                      <Pause className="mr-2 h-4 w-4" />
                      Put On Hold
                    </Button>
                    <Button className="w-full" onClick={() => handleStatusChange('resolved')}>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Mark Resolved
                    </Button>
                  </>
                )}
                {ticket.status === 'on_hold' && (
                  <Button className="w-full" onClick={() => handleStatusChange('in_progress')}>
                    <Play className="mr-2 h-4 w-4" />
                    Resume Work
                  </Button>
                )}
                {ticket.status === 'resolved' && canManage && (
                  <Button className="w-full" variant="outline" onClick={() => handleStatusChange('closed')}>
                    Close Ticket
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Details */}
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {canManage && (
                <>
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs uppercase">Status</Label>
                    <Select value={ticket.status} onValueChange={(v) => handleStatusChange(v as TicketStatus)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="on_hold">On Hold</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs uppercase">Priority</Label>
                    <Select value={ticket.priority} onValueChange={(v) => handlePriorityChange(v as TicketPriority)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs uppercase">Assigned To</Label>
                    <Select value={ticket.assigned_to || ''} onValueChange={handleAssigneeChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Unassigned" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Unassigned</SelectItem>
                        {technicians.map((tech) => (
                          <SelectItem key={tech.id} value={tech.id}>
                            {tech.profile?.full_name || 'Unknown'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              <Separator />

              {/* Client Info */}
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs uppercase flex items-center gap-1">
                  <Building2 className="h-3 w-3" />
                  Client
                </Label>
                {ticket.client ? (
                  <p className="font-medium">{ticket.client.company_name}</p>
                ) : (
                  <p className="text-muted-foreground">No client</p>
                )}
              </div>

              {/* Location */}
              {ticket.location_address && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground text-xs uppercase flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    Location
                  </Label>
                  <p className="text-sm">{ticket.location_address}</p>
                </div>
              )}

              {/* SLA */}
              {ticket.sla_tier && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground text-xs uppercase flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    SLA
                  </Label>
                  <p className="font-medium">{ticket.sla_tier.name}</p>
                  {ticket.sla_resolution_due && (
                    <p className={`text-sm ${isOverdue ? 'text-destructive' : 'text-muted-foreground'}`}>
                      Due: {formatDate(ticket.sla_resolution_due)}
                    </p>
                  )}
                </div>
              )}

              {/* Schedule */}
              {ticket.scheduled_start && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground text-xs uppercase">Scheduled</Label>
                  <p className="text-sm">
                    {formatDate(ticket.scheduled_start)}
                    {ticket.scheduled_end && ` - ${formatDate(ticket.scheduled_end)}`}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
