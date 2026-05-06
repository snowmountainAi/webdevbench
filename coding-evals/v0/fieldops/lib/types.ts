// Database types for FieldOps Pro

export type UserRole = 'org_admin' | 'dispatcher' | 'technician'

export type TicketStatus = 'open' | 'in_progress' | 'on_hold' | 'resolved' | 'closed'

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled'

export interface Organization {
  id: string
  name: string
  slug: string
  logo_url: string | null
  settings: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface Profile {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  phone: string | null
  created_at: string
  updated_at: string
}

export interface OrgMember {
  id: string
  org_id: string
  user_id: string
  role: UserRole
  is_active: boolean
  hired_at: string | null
  hourly_rate: number | null
  skills: string[] | null
  certifications: string[] | null
  created_at: string
  updated_at: string
  // Joined fields
  profile?: Profile
}

export interface Client {
  id: string
  org_id: string
  company_name: string
  contact_name: string | null
  email: string | null
  phone: string | null
  address_line1: string | null
  address_line2: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface SLATier {
  id: string
  org_id: string
  name: string
  response_hours: number
  resolution_hours: number
  priority: number
  is_default: boolean
  created_at: string
}

export interface Ticket {
  id: string
  org_id: string
  ticket_number: string
  client_id: string | null
  sla_tier_id: string | null
  title: string
  description: string | null
  status: TicketStatus
  priority: TicketPriority
  category: string | null
  location_address: string | null
  location_lat: number | null
  location_lng: number | null
  scheduled_start: string | null
  scheduled_end: string | null
  actual_start: string | null
  actual_end: string | null
  sla_response_due: string | null
  sla_resolution_due: string | null
  sla_response_met: boolean | null
  sla_resolution_met: boolean | null
  created_by: string | null
  assigned_to: string | null
  created_at: string
  updated_at: string
  // Joined fields
  client?: Client
  sla_tier?: SLATier
  assigned_member?: OrgMember
}

export interface TicketComment {
  id: string
  ticket_id: string
  author_id: string
  content: string
  is_internal: boolean
  created_at: string
  // Joined fields
  author?: Profile
}

export interface TicketAttachment {
  id: string
  ticket_id: string
  uploaded_by: string
  file_name: string
  file_url: string
  file_size: number | null
  mime_type: string | null
  created_at: string
}

export interface TicketRating {
  id: string
  ticket_id: string
  rating: number
  feedback: string | null
  rated_by: string | null
  created_at: string
}

export interface Part {
  id: string
  org_id: string
  sku: string
  name: string
  description: string | null
  category: string | null
  unit_cost: number
  unit_price: number
  quantity_on_hand: number
  reorder_point: number
  reorder_quantity: number
  location: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface TicketPart {
  id: string
  ticket_id: string
  part_id: string
  quantity: number
  unit_price: number
  added_by: string | null
  created_at: string
  // Joined fields
  part?: Part
}

export interface Invoice {
  id: string
  org_id: string
  invoice_number: string
  ticket_id: string | null
  client_id: string | null
  status: InvoiceStatus
  subtotal: number
  tax_rate: number
  tax_amount: number
  total: number
  due_date: string | null
  paid_date: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  // Joined fields
  client?: Client
  ticket?: Ticket
  line_items?: InvoiceLineItem[]
}

export interface InvoiceLineItem {
  id: string
  invoice_id: string
  description: string
  quantity: number
  unit_price: number
  total: number
  part_id: string | null
  created_at: string
}

export interface ScheduledJob {
  id: string
  org_id: string
  client_id: string | null
  title: string
  description: string | null
  recurrence_rule: string | null
  next_run_date: string | null
  last_run_date: string | null
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  // Joined fields
  client?: Client
}

export interface AuditLog {
  id: string
  org_id: string
  user_id: string | null
  action: string
  entity_type: string
  entity_id: string | null
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  ip_address: string | null
  created_at: string
  // Joined fields
  user?: Profile
}

// Auth context types
export interface AuthUser {
  id: string
  email: string
  profile: Profile | null
  memberships: OrgMemberWithOrg[]
  currentOrg: Organization | null
  currentMembership: OrgMember | null
}

export interface OrgMemberWithOrg extends OrgMember {
  organization: Organization
}

// Permission helpers
export const ROLE_PERMISSIONS = {
  org_admin: ['manage_org', 'manage_members', 'manage_clients', 'manage_tickets', 'manage_inventory', 'manage_invoices', 'view_audit_logs', 'view_ratings', 'manage_sla'],
  dispatcher: ['manage_clients', 'manage_tickets', 'manage_inventory', 'manage_invoices', 'view_ratings'],
  technician: ['view_tickets', 'update_assigned_tickets', 'add_parts', 'view_inventory'],
} as const

export type Permission = typeof ROLE_PERMISSIONS[UserRole][number]

export function hasPermission(role: UserRole | undefined, permission: Permission): boolean {
  if (!role) return false
  return (ROLE_PERMISSIONS[role] as readonly string[]).includes(permission)
}

export function canManageTickets(role: UserRole | undefined): boolean {
  return role === 'org_admin' || role === 'dispatcher'
}

export function canViewRatings(role: UserRole | undefined): boolean {
  return role === 'org_admin' || role === 'dispatcher'
}
