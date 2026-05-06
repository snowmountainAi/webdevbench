-- FieldOps Pro Row Level Security Policies
-- Enforces multi-tenant isolation at the database level

-- =============================================================================
-- HELPER FUNCTIONS
-- =============================================================================

-- Get user's organization IDs
CREATE OR REPLACE FUNCTION public.get_user_org_ids()
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    array_agg(org_id),
    ARRAY[]::UUID[]
  )
  FROM org_members
  WHERE user_id = auth.uid() AND is_active = TRUE;
$$;

-- Check if user is super admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_super_admin FROM profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

-- Check if user has a specific role in an org
CREATE OR REPLACE FUNCTION public.has_org_role(target_org_id UUID, required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = auth.uid()
    AND org_id = target_org_id
    AND role = required_role
    AND is_active = TRUE
  ) OR public.is_super_admin();
$$;

-- Check if user has any role in an org
CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = auth.uid()
    AND org_id = target_org_id
    AND is_active = TRUE
  ) OR public.is_super_admin();
$$;

-- Check if user is org admin or dispatcher
CREATE OR REPLACE FUNCTION public.is_org_admin_or_dispatcher(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = auth.uid()
    AND org_id = target_org_id
    AND role IN ('org_admin', 'dispatcher')
    AND is_active = TRUE
  ) OR public.is_super_admin();
$$;

-- Check if client has portal access
CREATE OR REPLACE FUNCTION public.is_client_portal_user(target_client_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM clients
    WHERE id = target_client_id
    AND portal_user_id = auth.uid()
    AND portal_enabled = TRUE
  );
$$;

-- =============================================================================
-- ENABLE RLS ON ALL TABLES
-- =============================================================================

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sla_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_transitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_note_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_photos ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- PROFILES POLICIES
-- =============================================================================

-- Users can read their own profile
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_super_admin());

-- Users can update their own profile
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid());

-- Users can insert their own profile (for signup)
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- =============================================================================
-- ORGANIZATIONS POLICIES
-- =============================================================================

-- Members can view their orgs, super admin can see all
CREATE POLICY "organizations_select" ON public.organizations
  FOR SELECT USING (
    id = ANY(public.get_user_org_ids()) OR public.is_super_admin()
  );

-- Only org admins can update their org
CREATE POLICY "organizations_update" ON public.organizations
  FOR UPDATE USING (
    public.has_org_role(id, 'org_admin')
  );

-- Only super admin can create orgs
CREATE POLICY "organizations_insert" ON public.organizations
  FOR INSERT WITH CHECK (public.is_super_admin());

-- =============================================================================
-- ORG MEMBERS POLICIES
-- =============================================================================

-- Members can see other members in their org
CREATE POLICY "org_members_select" ON public.org_members
  FOR SELECT USING (
    org_id = ANY(public.get_user_org_ids()) OR public.is_super_admin()
  );

-- Only org admins can manage members
CREATE POLICY "org_members_insert" ON public.org_members
  FOR INSERT WITH CHECK (
    public.has_org_role(org_id, 'org_admin')
  );

CREATE POLICY "org_members_update" ON public.org_members
  FOR UPDATE USING (
    public.has_org_role(org_id, 'org_admin')
  );

CREATE POLICY "org_members_delete" ON public.org_members
  FOR DELETE USING (
    public.has_org_role(org_id, 'org_admin')
  );

-- =============================================================================
-- CLIENTS POLICIES
-- =============================================================================

-- Org members can view clients, clients can view themselves
CREATE POLICY "clients_select" ON public.clients
  FOR SELECT USING (
    org_id = ANY(public.get_user_org_ids()) OR
    portal_user_id = auth.uid() OR
    public.is_super_admin()
  );

-- Only org admin and dispatcher can create/update clients
CREATE POLICY "clients_insert" ON public.clients
  FOR INSERT WITH CHECK (
    public.is_org_admin_or_dispatcher(org_id)
  );

CREATE POLICY "clients_update" ON public.clients
  FOR UPDATE USING (
    public.is_org_admin_or_dispatcher(org_id)
  );

-- =============================================================================
-- SLA CONFIGS POLICIES
-- =============================================================================

-- Org members can view SLA configs
CREATE POLICY "sla_configs_select" ON public.sla_configs
  FOR SELECT USING (
    org_id = ANY(public.get_user_org_ids()) OR public.is_super_admin()
  );

-- Only org admin can manage SLA configs
CREATE POLICY "sla_configs_insert" ON public.sla_configs
  FOR INSERT WITH CHECK (
    public.has_org_role(org_id, 'org_admin')
  );

CREATE POLICY "sla_configs_update" ON public.sla_configs
  FOR UPDATE USING (
    public.has_org_role(org_id, 'org_admin')
  );

-- =============================================================================
-- SERVICE TYPES POLICIES
-- =============================================================================

CREATE POLICY "service_types_select" ON public.service_types
  FOR SELECT USING (
    org_id = ANY(public.get_user_org_ids()) OR public.is_super_admin()
  );

CREATE POLICY "service_types_insert" ON public.service_types
  FOR INSERT WITH CHECK (
    public.has_org_role(org_id, 'org_admin')
  );

CREATE POLICY "service_types_update" ON public.service_types
  FOR UPDATE USING (
    public.has_org_role(org_id, 'org_admin')
  );

-- =============================================================================
-- TICKETS POLICIES
-- =============================================================================

-- Org admin/dispatcher can see all tickets, technicians only their own
CREATE POLICY "tickets_select" ON public.tickets
  FOR SELECT USING (
    (org_id = ANY(public.get_user_org_ids()) AND (
      public.is_org_admin_or_dispatcher(org_id) OR
      assigned_technician_id = auth.uid()
    )) OR
    -- Client portal users can see their tickets
    EXISTS (
      SELECT 1 FROM clients c
      WHERE c.id = client_id
      AND c.portal_user_id = auth.uid()
    ) OR
    public.is_super_admin()
  );

-- Only dispatcher or admin can create tickets
CREATE POLICY "tickets_insert" ON public.tickets
  FOR INSERT WITH CHECK (
    public.is_org_admin_or_dispatcher(org_id)
  );

-- Technicians can update assigned tickets, admin/dispatcher can update all
CREATE POLICY "tickets_update" ON public.tickets
  FOR UPDATE USING (
    (org_id = ANY(public.get_user_org_ids()) AND (
      public.is_org_admin_or_dispatcher(org_id) OR
      assigned_technician_id = auth.uid()
    )) OR
    public.is_super_admin()
  );

-- =============================================================================
-- TICKET TRANSITIONS POLICIES
-- =============================================================================

CREATE POLICY "ticket_transitions_select" ON public.ticket_transitions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM tickets t
      WHERE t.id = ticket_id
      AND t.org_id = ANY(public.get_user_org_ids())
    ) OR public.is_super_admin()
  );

CREATE POLICY "ticket_transitions_insert" ON public.ticket_transitions
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM tickets t
      WHERE t.id = ticket_id
      AND t.org_id = ANY(public.get_user_org_ids())
    )
  );

-- =============================================================================
-- TIME ENTRIES POLICIES
-- =============================================================================

-- Org admin/dispatcher can see all, technicians only their own
CREATE POLICY "time_entries_select" ON public.time_entries
  FOR SELECT USING (
    (org_id = ANY(public.get_user_org_ids()) AND (
      public.is_org_admin_or_dispatcher(org_id) OR
      technician_id = auth.uid()
    )) OR
    public.is_super_admin()
  );

-- Technicians can create their own time entries
CREATE POLICY "time_entries_insert" ON public.time_entries
  FOR INSERT WITH CHECK (
    technician_id = auth.uid() AND
    org_id = ANY(public.get_user_org_ids())
  );

CREATE POLICY "time_entries_update" ON public.time_entries
  FOR UPDATE USING (
    technician_id = auth.uid() AND
    org_id = ANY(public.get_user_org_ids())
  );

-- =============================================================================
-- FIELD NOTES POLICIES
-- =============================================================================

CREATE POLICY "field_notes_select" ON public.field_notes
  FOR SELECT USING (
    (org_id = ANY(public.get_user_org_ids()) AND (
      public.is_org_admin_or_dispatcher(org_id) OR
      technician_id = auth.uid()
    )) OR
    public.is_super_admin()
  );

CREATE POLICY "field_notes_insert" ON public.field_notes
  FOR INSERT WITH CHECK (
    technician_id = auth.uid() AND
    org_id = ANY(public.get_user_org_ids())
  );

CREATE POLICY "field_notes_update" ON public.field_notes
  FOR UPDATE USING (
    technician_id = auth.uid() AND
    org_id = ANY(public.get_user_org_ids())
  );

-- =============================================================================
-- FIELD NOTE PHOTOS POLICIES
-- =============================================================================

CREATE POLICY "field_note_photos_select" ON public.field_note_photos
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM field_notes fn
      WHERE fn.id = field_note_id
      AND fn.org_id = ANY(public.get_user_org_ids())
    ) OR public.is_super_admin()
  );

CREATE POLICY "field_note_photos_insert" ON public.field_note_photos
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM field_notes fn
      WHERE fn.id = field_note_id
      AND fn.technician_id = auth.uid()
    )
  );

-- =============================================================================
-- PARTS POLICIES
-- =============================================================================

CREATE POLICY "parts_select" ON public.parts
  FOR SELECT USING (
    org_id = ANY(public.get_user_org_ids()) OR public.is_super_admin()
  );

CREATE POLICY "parts_insert" ON public.parts
  FOR INSERT WITH CHECK (
    public.is_org_admin_or_dispatcher(org_id)
  );

CREATE POLICY "parts_update" ON public.parts
  FOR UPDATE USING (
    public.is_org_admin_or_dispatcher(org_id)
  );

-- =============================================================================
-- PARTS REQUESTS POLICIES
-- =============================================================================

CREATE POLICY "parts_requests_select" ON public.parts_requests
  FOR SELECT USING (
    (org_id = ANY(public.get_user_org_ids()) AND (
      public.is_org_admin_or_dispatcher(org_id) OR
      requested_by_id = auth.uid()
    )) OR
    public.is_super_admin()
  );

CREATE POLICY "parts_requests_insert" ON public.parts_requests
  FOR INSERT WITH CHECK (
    requested_by_id = auth.uid() AND
    org_id = ANY(public.get_user_org_ids())
  );

CREATE POLICY "parts_requests_update" ON public.parts_requests
  FOR UPDATE USING (
    public.is_org_admin_or_dispatcher(org_id)
  );

-- =============================================================================
-- TICKET PARTS POLICIES
-- =============================================================================

CREATE POLICY "ticket_parts_select" ON public.ticket_parts
  FOR SELECT USING (
    org_id = ANY(public.get_user_org_ids()) OR public.is_super_admin()
  );

CREATE POLICY "ticket_parts_insert" ON public.ticket_parts
  FOR INSERT WITH CHECK (
    public.is_org_admin_or_dispatcher(org_id)
  );

-- =============================================================================
-- INVOICES POLICIES (No technician access - financial data)
-- =============================================================================

CREATE POLICY "invoices_select" ON public.invoices
  FOR SELECT USING (
    (org_id = ANY(public.get_user_org_ids()) AND
      public.is_org_admin_or_dispatcher(org_id)
    ) OR
    -- Clients can view their invoices
    EXISTS (
      SELECT 1 FROM clients c
      WHERE c.id = client_id
      AND c.portal_user_id = auth.uid()
    ) OR
    public.is_super_admin()
  );

CREATE POLICY "invoices_insert" ON public.invoices
  FOR INSERT WITH CHECK (
    public.is_org_admin_or_dispatcher(org_id)
  );

CREATE POLICY "invoices_update" ON public.invoices
  FOR UPDATE USING (
    public.is_org_admin_or_dispatcher(org_id)
  );

-- =============================================================================
-- INVOICE ITEMS POLICIES
-- =============================================================================

CREATE POLICY "invoice_items_select" ON public.invoice_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM invoices i
      WHERE i.id = invoice_id
      AND (
        (i.org_id = ANY(public.get_user_org_ids()) AND
          public.is_org_admin_or_dispatcher(i.org_id)
        ) OR
        EXISTS (
          SELECT 1 FROM clients c
          WHERE c.id = i.client_id
          AND c.portal_user_id = auth.uid()
        )
      )
    ) OR public.is_super_admin()
  );

CREATE POLICY "invoice_items_insert" ON public.invoice_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM invoices i
      WHERE i.id = invoice_id
      AND public.is_org_admin_or_dispatcher(i.org_id)
    )
  );

-- =============================================================================
-- RATINGS POLICIES (visible to admin/dispatcher only, NOT technicians)
-- =============================================================================

CREATE POLICY "ratings_select" ON public.ratings
  FOR SELECT USING (
    (org_id = ANY(public.get_user_org_ids()) AND
      public.is_org_admin_or_dispatcher(org_id)
    ) OR
    -- Clients can see their own ratings
    client_id IN (
      SELECT id FROM clients WHERE portal_user_id = auth.uid()
    ) OR
    public.is_super_admin()
  );

CREATE POLICY "ratings_insert" ON public.ratings
  FOR INSERT WITH CHECK (
    -- Only clients can submit ratings
    client_id IN (
      SELECT id FROM clients WHERE portal_user_id = auth.uid()
    )
  );

-- =============================================================================
-- AUDIT LOGS POLICIES (read-only for org admins)
-- =============================================================================

CREATE POLICY "audit_logs_select" ON public.audit_logs
  FOR SELECT USING (
    (org_id = ANY(public.get_user_org_ids()) AND
      public.has_org_role(org_id, 'org_admin')
    ) OR
    public.is_super_admin()
  );

-- Insert allowed for all authenticated users (audit writes)
CREATE POLICY "audit_logs_insert" ON public.audit_logs
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
  );

-- =============================================================================
-- SEQUENCE TABLES POLICIES
-- =============================================================================

CREATE POLICY "invoice_sequences_select" ON public.invoice_sequences
  FOR SELECT USING (
    org_id = ANY(public.get_user_org_ids()) OR public.is_super_admin()
  );

CREATE POLICY "invoice_sequences_insert" ON public.invoice_sequences
  FOR INSERT WITH CHECK (
    public.is_org_admin_or_dispatcher(org_id)
  );

CREATE POLICY "invoice_sequences_update" ON public.invoice_sequences
  FOR UPDATE USING (
    public.is_org_admin_or_dispatcher(org_id)
  );

CREATE POLICY "ticket_sequences_select" ON public.ticket_sequences
  FOR SELECT USING (
    org_id = ANY(public.get_user_org_ids()) OR public.is_super_admin()
  );

CREATE POLICY "ticket_sequences_insert" ON public.ticket_sequences
  FOR INSERT WITH CHECK (
    public.is_org_admin_or_dispatcher(org_id)
  );

CREATE POLICY "ticket_sequences_update" ON public.ticket_sequences
  FOR UPDATE USING (
    public.is_org_admin_or_dispatcher(org_id)
  );

-- =============================================================================
-- SERVICE REQUESTS POLICIES (Client Portal)
-- =============================================================================

CREATE POLICY "service_requests_select" ON public.service_requests
  FOR SELECT USING (
    (org_id = ANY(public.get_user_org_ids()) AND
      public.is_org_admin_or_dispatcher(org_id)
    ) OR
    -- Clients can see their own requests
    client_id IN (
      SELECT id FROM clients WHERE portal_user_id = auth.uid()
    ) OR
    public.is_super_admin()
  );

CREATE POLICY "service_requests_insert" ON public.service_requests
  FOR INSERT WITH CHECK (
    -- Clients can create requests for themselves
    client_id IN (
      SELECT id FROM clients WHERE portal_user_id = auth.uid()
    ) OR
    public.is_org_admin_or_dispatcher(org_id)
  );

CREATE POLICY "service_requests_update" ON public.service_requests
  FOR UPDATE USING (
    public.is_org_admin_or_dispatcher(org_id)
  );

-- =============================================================================
-- SERVICE REQUEST PHOTOS POLICIES
-- =============================================================================

CREATE POLICY "service_request_photos_select" ON public.service_request_photos
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM service_requests sr
      WHERE sr.id = service_request_id
      AND (
        (sr.org_id = ANY(public.get_user_org_ids()) AND
          public.is_org_admin_or_dispatcher(sr.org_id)
        ) OR
        sr.client_id IN (
          SELECT id FROM clients WHERE portal_user_id = auth.uid()
        )
      )
    ) OR public.is_super_admin()
  );

CREATE POLICY "service_request_photos_insert" ON public.service_request_photos
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM service_requests sr
      WHERE sr.id = service_request_id
      AND sr.client_id IN (
        SELECT id FROM clients WHERE portal_user_id = auth.uid()
      )
    )
  );
