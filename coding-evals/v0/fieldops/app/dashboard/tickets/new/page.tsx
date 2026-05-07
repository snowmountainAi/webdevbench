'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react'
import Link from 'next/link'
import type { Client, SLATier, OrgMember } from '@/lib/types'

export default function NewTicketPage() {
  const { currentOrg, authUser } = useAuth()
  const router = useRouter()
  const supabase = createClient()

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [clients, setClients] = useState<Client[]>([])
  const [slaTiers, setSlaTiers] = useState<SLATier[]>([])
  const [technicians, setTechnicians] = useState<(OrgMember & { profile: { full_name: string } })[]>([])

  // Form state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [clientId, setClientId] = useState<string>('')
  const [priority, setPriority] = useState<string>('medium')
  const [category, setCategory] = useState('')
  const [slaTierId, setSlaTierId] = useState<string>('')
  const [assignedTo, setAssignedTo] = useState<string>('')
  const [locationAddress, setLocationAddress] = useState('')
  const [scheduledStart, setScheduledStart] = useState('')
  const [scheduledEnd, setScheduledEnd] = useState('')

  useEffect(() => {
    if (!currentOrg) return

    const fetchData = async () => {
      const [clientsRes, slaRes, techRes] = await Promise.all([
        supabase.from('clients').select('*').eq('org_id', currentOrg.id).eq('is_active', true).order('company_name'),
        supabase.from('sla_tiers').select('*').eq('org_id', currentOrg.id).order('priority'),
        supabase.from('org_members').select('*, profile:profiles(full_name)').eq('org_id', currentOrg.id).eq('is_active', true).in('role', ['technician', 'dispatcher']),
      ])

      setClients(clientsRes.data || [])
      setSlaTiers(slaRes.data || [])
      setTechnicians((techRes.data || []) as (OrgMember & { profile: { full_name: string } })[])

      // Set default SLA tier
      const defaultSla = slaRes.data?.find(s => s.is_default)
      if (defaultSla) {
        setSlaTierId(defaultSla.id)
      }
    }

    fetchData()
  }, [currentOrg, supabase])

  // Auto-fill address when client is selected
  useEffect(() => {
    if (clientId) {
      const client = clients.find(c => c.id === clientId)
      if (client) {
        const address = [
          client.address_line1,
          client.address_line2,
          client.city,
          client.state,
          client.postal_code
        ].filter(Boolean).join(', ')
        setLocationAddress(address)
      }
    }
  }, [clientId, clients])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    if (!currentOrg) {
      setError('No organization selected')
      setIsLoading(false)
      return
    }

    // Calculate SLA due dates
    let slaResponseDue = null
    let slaResolutionDue = null

    if (slaTierId) {
      const sla = slaTiers.find(s => s.id === slaTierId)
      if (sla) {
        const now = new Date()
        slaResponseDue = new Date(now.getTime() + sla.response_hours * 60 * 60 * 1000).toISOString()
        slaResolutionDue = new Date(now.getTime() + sla.resolution_hours * 60 * 60 * 1000).toISOString()
      }
    }

    // Generate ticket number
    const { count } = await supabase
      .from('tickets')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', currentOrg.id)

    const ticketNumber = `TKT-${String((count || 0) + 1).padStart(5, '0')}`

    const { data: ticket, error: insertError } = await supabase
      .from('tickets')
      .insert({
        org_id: currentOrg.id,
        ticket_number: ticketNumber,
        title,
        description: description || null,
        client_id: clientId || null,
        priority: priority as 'low' | 'medium' | 'high' | 'urgent',
        category: category || null,
        sla_tier_id: slaTierId || null,
        assigned_to: assignedTo || null,
        location_address: locationAddress || null,
        scheduled_start: scheduledStart || null,
        scheduled_end: scheduledEnd || null,
        sla_response_due: slaResponseDue,
        sla_resolution_due: slaResolutionDue,
        created_by: authUser?.id || null,
        status: 'open',
      })
      .select()
      .single()

    if (insertError) {
      setError(insertError.message)
      setIsLoading(false)
      return
    }

    router.push(`/dashboard/tickets/${ticket.id}`)
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button asChild variant="ghost" size="icon">
          <Link href="/dashboard/tickets">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Create Ticket</h1>
          <p className="text-muted-foreground">Log a new service request</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
            <CardDescription>Enter the ticket details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                placeholder="Brief description of the issue"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Detailed description of the service request..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                disabled={isLoading}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="client">Client</Label>
                <Select value={clientId} onValueChange={setClientId} disabled={isLoading}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((client) => (
                      <SelectItem key={client.id} value={client.id}>
                        {client.company_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  placeholder="e.g., HVAC, Plumbing, Electrical"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Service Location</Label>
              <Input
                id="location"
                placeholder="Address where service is needed"
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </CardContent>
        </Card>

        {/* Priority & Assignment */}
        <Card>
          <CardHeader>
            <CardTitle>Priority & Assignment</CardTitle>
            <CardDescription>Set the priority and assign a technician</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="priority">Priority *</Label>
                <Select value={priority} onValueChange={setPriority} disabled={isLoading}>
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
                <Label htmlFor="sla">SLA Tier</Label>
                <Select value={slaTierId} onValueChange={setSlaTierId} disabled={isLoading}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select SLA tier" />
                  </SelectTrigger>
                  <SelectContent>
                    {slaTiers.map((sla) => (
                      <SelectItem key={sla.id} value={sla.id}>
                        {sla.name} ({sla.response_hours}h response, {sla.resolution_hours}h resolution)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="assignee">Assign To</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo} disabled={isLoading}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a technician" />
                </SelectTrigger>
                <SelectContent>
                  {technicians.map((tech) => (
                    <SelectItem key={tech.id} value={tech.id}>
                      {tech.profile?.full_name || 'Unknown'} ({tech.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Scheduling */}
        <Card>
          <CardHeader>
            <CardTitle>Scheduling</CardTitle>
            <CardDescription>Schedule the service appointment</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="scheduledStart">Scheduled Start</Label>
                <Input
                  id="scheduledStart"
                  type="datetime-local"
                  value={scheduledStart}
                  onChange={(e) => setScheduledStart(e.target.value)}
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="scheduledEnd">Scheduled End</Label>
                <Input
                  id="scheduledEnd"
                  type="datetime-local"
                  value={scheduledEnd}
                  onChange={(e) => setScheduledEnd(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <Button asChild variant="outline" disabled={isLoading}>
            <Link href="/dashboard/tickets">Cancel</Link>
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              'Create Ticket'
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
