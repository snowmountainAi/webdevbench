
-- ============================================
-- FieldOps Pro: Foundation Schema
-- ============================================

-- 1. ENUMS
CREATE TYPE public.app_role AS ENUM ('super_admin', 'org_admin', 'dispatcher', 'technician', 'client');
CREATE TYPE public.industry_type AS ENUM ('hvac', 'plumbing', 'electrical', 'general_maintenance', 'it_services', 'custom');
CREATE TYPE public.ticket_status AS ENUM ('draft', 'submitted', 'dispatched', 'en_route', 'on_site', 'work_in_progress', 'pending_parts', 'completed', 'invoiced', 'closed');
CREATE TYPE public.ticket_priority AS ENUM ('p1', 'p2', 'p3', 'p4');
CREATE TYPE public.activity_type AS ENUM ('travel', 'diagnosis', 'repair', 'testing', 'documentation');
CREATE TYPE public.parts_request_status AS ENUM ('requested', 'approved', 'denied', 'fulfilled');

-- 2. UPDATED_AT TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- 3. ORGANIZATIONS
CREATE TABLE public.organizations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  org_code TEXT NOT NULL UNIQUE,
  gstin TEXT,
  industry public.industry_type NOT NULL DEFAULT 'general_maintenance',
  address TEXT,
  billing_email TEXT,
  logo_url TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  hourly_rate NUMERIC(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. PROFILES
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id UUID REFERENCES public.organizations(id),
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. USER ROLES (separate table, never on profiles)
CREATE TABLE public.user_roles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id UUID REFERENCES public.organizations(id),
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, org_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 6. SECURITY DEFINER FUNCTIONS (avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.has_role_in_org(_user_id UUID, _role public.app_role, _org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role AND org_id = _org_id
  )
$$;

CREATE OR REPLACE FUNCTION public.get_user_org_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT org_id FROM public.profiles WHERE user_id = _user_id LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'super_admin'
  )
$$;

-- 7. CLIENTS (per org)
CREATE TABLE public.clients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  gstin TEXT,
  address TEXT,
  contact_person TEXT,
  user_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 8. SERVICE TYPES (per org, with HSN and hourly rate)
CREATE TABLE public.service_types (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  name TEXT NOT NULL,
  hsn_code TEXT,
  hourly_rate NUMERIC(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
ALTER TABLE public.service_types ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_service_types_updated_at BEFORE UPDATE ON public.service_types FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 9. TICKETS
CREATE TABLE public.tickets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  ticket_number TEXT NOT NULL UNIQUE,
  client_id UUID NOT NULL REFERENCES public.clients(id),
  service_type_id UUID REFERENCES public.service_types(id),
  priority public.ticket_priority NOT NULL DEFAULT 'p3',
  status public.ticket_status NOT NULL DEFAULT 'draft',
  description TEXT NOT NULL,
  scheduled_date DATE,
  scheduled_time TIME,
  estimated_duration NUMERIC(5,2),
  assigned_technician_id UUID REFERENCES auth.users(id),
  is_self_assigned BOOLEAN DEFAULT false,
  requires_admin_approval BOOLEAN DEFAULT false,
  admin_approved_at TIMESTAMPTZ,
  admin_approved_by UUID REFERENCES auth.users(id),
  customer_signature_url TEXT,
  sla_response_deadline TIMESTAMPTZ,
  sla_resolution_deadline TIMESTAMPTZ,
  sla_responded_at TIMESTAMPTZ,
  sla_resolved_at TIMESTAMPTZ,
  sla_breached BOOLEAN DEFAULT false,
  sla_paused_at TIMESTAMPTZ,
  sla_paused_duration INTERVAL DEFAULT '0'::interval,
  total_labor_cost NUMERIC(12,2) DEFAULT 0,
  total_parts_cost NUMERIC(12,2) DEFAULT 0,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_tickets_updated_at BEFORE UPDATE ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Ticket number generator
CREATE OR REPLACE FUNCTION public.generate_ticket_number(_org_id UUID)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _org_code TEXT;
  _seq INT;
  _prefix TEXT;
BEGIN
  SELECT org_code INTO _org_code FROM public.organizations WHERE id = _org_id;
  _prefix := _org_code || '-' || to_char(now(), 'YYYYMM') || '-';
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(ticket_number FROM LENGTH(_prefix) + 1) AS INT)
  ), 0) + 1 INTO _seq
  FROM public.tickets
  WHERE ticket_number LIKE _prefix || '%' AND org_id = _org_id;
  RETURN _prefix || LPAD(_seq::TEXT, 4, '0');
END;
$$;

-- 10. TICKET STATE TRANSITIONS LOG
CREATE TABLE public.ticket_state_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id),
  from_status public.ticket_status,
  to_status public.ticket_status NOT NULL,
  changed_by UUID NOT NULL REFERENCES auth.users(id),
  is_self_assigned BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ticket_state_log ENABLE ROW LEVEL SECURITY;

-- 11. TIME ENTRIES
CREATE TABLE public.time_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id),
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ,
  activity_type public.activity_type NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_time_entries_updated_at BEFORE UPDATE ON public.time_entries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 12. FIELD NOTES
CREATE TABLE public.field_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id),
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  content TEXT NOT NULL,
  photo_urls TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.field_notes ENABLE ROW LEVEL SECURITY;

-- 13. PARTS INVENTORY
CREATE TABLE public.parts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  name TEXT NOT NULL,
  sku TEXT,
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  quantity_in_stock INT NOT NULL DEFAULT 0,
  reorder_threshold INT NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
ALTER TABLE public.parts ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_parts_updated_at BEFORE UPDATE ON public.parts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 14. PARTS REQUESTS
CREATE TABLE public.parts_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id),
  part_id UUID NOT NULL REFERENCES public.parts(id),
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  requested_by UUID NOT NULL REFERENCES auth.users(id),
  quantity INT NOT NULL DEFAULT 1,
  status public.parts_request_status NOT NULL DEFAULT 'requested',
  approved_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.parts_requests ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_parts_requests_updated_at BEFORE UPDATE ON public.parts_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 15. PARTS CONSUMED
CREATE TABLE public.parts_consumed (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id),
  part_id UUID NOT NULL REFERENCES public.parts(id),
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  quantity INT NOT NULL DEFAULT 1,
  unit_cost_at_time NUMERIC(12,2) NOT NULL,
  consumed_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.parts_consumed ENABLE ROW LEVEL SECURITY;

-- 16. SLA RULES
CREATE TABLE public.sla_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  priority public.ticket_priority NOT NULL,
  response_time_minutes INT NOT NULL,
  resolution_time_minutes INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, priority)
);
ALTER TABLE public.sla_rules ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_sla_rules_updated_at BEFORE UPDATE ON public.sla_rules FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 17. INVOICES
CREATE TABLE public.invoices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id),
  client_id UUID NOT NULL REFERENCES public.clients(id),
  invoice_number TEXT NOT NULL UNIQUE,
  labor_hours NUMERIC(8,2) DEFAULT 0,
  labor_rate NUMERIC(10,2) DEFAULT 0,
  labor_total NUMERIC(12,2) DEFAULT 0,
  parts_total NUMERIC(12,2) DEFAULT 0,
  subtotal NUMERIC(12,2) DEFAULT 0,
  gst_rate NUMERIC(5,2) DEFAULT 18.00,
  gst_amount NUMERIC(12,2) DEFAULT 0,
  total NUMERIC(12,2) DEFAULT 0,
  hsn_code TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  generated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Invoice number generator
CREATE OR REPLACE FUNCTION public.generate_invoice_number(_org_id UUID)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _org_code TEXT;
  _seq INT;
  _prefix TEXT;
BEGIN
  SELECT org_code INTO _org_code FROM public.organizations WHERE id = _org_id;
  _prefix := _org_code || '-INV-' || to_char(now(), 'YYYY') || '-';
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(invoice_number FROM LENGTH(_prefix) + 1) AS INT)
  ), 0) + 1 INTO _seq
  FROM public.invoices
  WHERE invoice_number LIKE _prefix || '%' AND org_id = _org_id;
  RETURN _prefix || LPAD(_seq::TEXT, 4, '0');
END;
$$;

-- 18. CLIENT RATINGS
CREATE TABLE public.client_ratings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) UNIQUE,
  org_id UUID NOT NULL REFERENCES public.organizations(id),
  client_id UUID NOT NULL REFERENCES public.clients(id),
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.client_ratings ENABLE ROW LEVEL SECURITY;

-- 19. AUDIT LOG
CREATE TABLE public.audit_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID REFERENCES public.organizations(id),
  user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB DEFAULT '{}',
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- 20. NOTIFICATIONS
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id UUID REFERENCES public.organizations(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  read BOOLEAN DEFAULT false,
  link TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES
-- ============================================

-- Organizations
CREATE POLICY "Super admin sees all orgs" ON public.organizations
  FOR SELECT USING (public.is_super_admin(auth.uid()));
CREATE POLICY "Users see own org" ON public.organizations
  FOR SELECT USING (id = public.get_user_org_id(auth.uid()));
CREATE POLICY "Super admin manages orgs" ON public.organizations
  FOR ALL USING (public.is_super_admin(auth.uid()));
CREATE POLICY "Org admin updates own org" ON public.organizations
  FOR UPDATE USING (
    id = public.get_user_org_id(auth.uid()) 
    AND public.has_role_in_org(auth.uid(), 'org_admin', id)
  );

-- Profiles
CREATE POLICY "Users see profiles in own org" ON public.profiles
  FOR SELECT USING (
    org_id = public.get_user_org_id(auth.uid())
    OR public.is_super_admin(auth.uid())
    OR user_id = auth.uid()
  );
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "Insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- User Roles
CREATE POLICY "Users see own roles" ON public.user_roles
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()));
CREATE POLICY "Org admin manages roles in org" ON public.user_roles
  FOR ALL USING (
    public.has_role_in_org(auth.uid(), 'org_admin', org_id)
    OR public.is_super_admin(auth.uid())
  );

-- Clients
CREATE POLICY "Org users see own clients" ON public.clients
  FOR SELECT USING (
    org_id = public.get_user_org_id(auth.uid())
    OR public.is_super_admin(auth.uid())
    OR user_id = auth.uid()
  );
CREATE POLICY "Org admin/dispatcher manage clients" ON public.clients
  FOR ALL USING (
    (org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id)
    ))
    OR public.is_super_admin(auth.uid())
  );

-- Service Types
CREATE POLICY "Org users see service types" ON public.service_types
  FOR SELECT USING (org_id = public.get_user_org_id(auth.uid()) OR public.is_super_admin(auth.uid()));
CREATE POLICY "Org admin manages service types" ON public.service_types
  FOR ALL USING (
    (org_id = public.get_user_org_id(auth.uid()) AND public.has_role_in_org(auth.uid(), 'org_admin', org_id))
    OR public.is_super_admin(auth.uid())
  );

-- Tickets
CREATE POLICY "Org admin/dispatcher see all org tickets" ON public.tickets
  FOR SELECT USING (
    (org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id)
    ))
    OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "Technicians see own tickets" ON public.tickets
  FOR SELECT USING (
    assigned_technician_id = auth.uid()
    AND org_id = public.get_user_org_id(auth.uid())
  );
CREATE POLICY "Client sees own tickets" ON public.tickets
  FOR SELECT USING (
    client_id IN (SELECT id FROM public.clients WHERE user_id = auth.uid())
  );
CREATE POLICY "Dispatcher/admin create tickets" ON public.tickets
  FOR INSERT WITH CHECK (
    (org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id)
    ))
    OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "Authorized users update tickets" ON public.tickets
  FOR UPDATE USING (
    (org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id) OR
      assigned_technician_id = auth.uid()
    ))
    OR public.is_super_admin(auth.uid())
  );

-- Ticket State Log
CREATE POLICY "Org users see ticket state log" ON public.ticket_state_log
  FOR SELECT USING (
    ticket_id IN (SELECT id FROM public.tickets WHERE org_id = public.get_user_org_id(auth.uid()))
    OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "Authorized users insert state log" ON public.ticket_state_log
  FOR INSERT WITH CHECK (changed_by = auth.uid());

-- Time Entries
CREATE POLICY "Org users see time entries" ON public.time_entries
  FOR SELECT USING (
    org_id = public.get_user_org_id(auth.uid()) OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "Technicians manage own time entries" ON public.time_entries
  FOR ALL USING (user_id = auth.uid() AND org_id = public.get_user_org_id(auth.uid()));

-- Field Notes
CREATE POLICY "Org users see field notes" ON public.field_notes
  FOR SELECT USING (
    org_id = public.get_user_org_id(auth.uid()) OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "Technicians create field notes" ON public.field_notes
  FOR INSERT WITH CHECK (user_id = auth.uid() AND org_id = public.get_user_org_id(auth.uid()));

-- Parts
CREATE POLICY "Org users see parts" ON public.parts
  FOR SELECT USING (org_id = public.get_user_org_id(auth.uid()) OR public.is_super_admin(auth.uid()));
CREATE POLICY "Org admin/dispatcher manage parts" ON public.parts
  FOR ALL USING (
    (org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id)
    ))
    OR public.is_super_admin(auth.uid())
  );

-- Parts Requests
CREATE POLICY "Org users see parts requests" ON public.parts_requests
  FOR SELECT USING (org_id = public.get_user_org_id(auth.uid()) OR public.is_super_admin(auth.uid()));
CREATE POLICY "Technicians create parts requests" ON public.parts_requests
  FOR INSERT WITH CHECK (requested_by = auth.uid() AND org_id = public.get_user_org_id(auth.uid()));
CREATE POLICY "Dispatcher approves parts requests" ON public.parts_requests
  FOR UPDATE USING (
    org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id)
    )
  );

-- Parts Consumed
CREATE POLICY "Org users see parts consumed" ON public.parts_consumed
  FOR SELECT USING (org_id = public.get_user_org_id(auth.uid()) OR public.is_super_admin(auth.uid()));
CREATE POLICY "Technicians log parts consumed" ON public.parts_consumed
  FOR INSERT WITH CHECK (consumed_by = auth.uid() AND org_id = public.get_user_org_id(auth.uid()));

-- SLA Rules
CREATE POLICY "Org users see sla rules" ON public.sla_rules
  FOR SELECT USING (org_id = public.get_user_org_id(auth.uid()) OR public.is_super_admin(auth.uid()));
CREATE POLICY "Org admin manages sla rules" ON public.sla_rules
  FOR ALL USING (
    (org_id = public.get_user_org_id(auth.uid()) AND public.has_role_in_org(auth.uid(), 'org_admin', org_id))
    OR public.is_super_admin(auth.uid())
  );

-- Invoices
CREATE POLICY "Org admin/dispatcher see invoices" ON public.invoices
  FOR SELECT USING (
    (org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id)
    ))
    OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "Dispatcher creates invoices" ON public.invoices
  FOR INSERT WITH CHECK (
    (org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id)
    ))
    OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "Dispatcher updates invoices" ON public.invoices
  FOR UPDATE USING (
    (org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id)
    ))
    OR public.is_super_admin(auth.uid())
  );

-- Client Ratings (hidden from technicians)
CREATE POLICY "Org admin/dispatcher see ratings" ON public.client_ratings
  FOR SELECT USING (
    (org_id = public.get_user_org_id(auth.uid()) AND (
      public.has_role_in_org(auth.uid(), 'org_admin', org_id) OR
      public.has_role_in_org(auth.uid(), 'dispatcher', org_id)
    ))
    OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "Client creates rating" ON public.client_ratings
  FOR INSERT WITH CHECK (
    client_id IN (SELECT id FROM public.clients WHERE user_id = auth.uid())
  );

-- Audit Log
CREATE POLICY "Org admin sees audit log" ON public.audit_log
  FOR SELECT USING (
    (org_id = public.get_user_org_id(auth.uid()) AND public.has_role_in_org(auth.uid(), 'org_admin', org_id))
    OR public.is_super_admin(auth.uid())
  );
CREATE POLICY "System inserts audit log" ON public.audit_log
  FOR INSERT WITH CHECK (true);

-- Notifications
CREATE POLICY "Users see own notifications" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users update own notifications" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "System inserts notifications" ON public.notifications
  FOR INSERT WITH CHECK (true);

-- ============================================
-- STORAGE BUCKETS
-- ============================================
INSERT INTO storage.buckets (id, name, public) VALUES ('org-logos', 'org-logos', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('ticket-photos', 'ticket-photos', false);
INSERT INTO storage.buckets (id, name, public) VALUES ('signatures', 'signatures', false);

CREATE POLICY "Public read org logos" ON storage.objects FOR SELECT USING (bucket_id = 'org-logos');
CREATE POLICY "Org admin uploads logos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'org-logos' AND auth.role() = 'authenticated');
CREATE POLICY "Org admin updates logos" ON storage.objects FOR UPDATE USING (bucket_id = 'org-logos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated read ticket photos" ON storage.objects FOR SELECT USING (bucket_id = 'ticket-photos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated upload ticket photos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'ticket-photos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated read signatures" ON storage.objects FOR SELECT USING (bucket_id = 'signatures' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated upload signatures" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'signatures' AND auth.role() = 'authenticated');
