-- FieldOps Pro Triggers and Functions
-- Automated ticket numbering, SLA calculations, audit logging, etc.

-- =============================================================================
-- UPDATED_AT TRIGGER FUNCTION
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Apply to all tables with updated_at
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.org_members
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.sla_configs
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.service_types
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.time_entries
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.field_notes
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.parts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.parts_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- =============================================================================
-- AUTO-CREATE PROFILE ON USER SIGNUP
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NULL)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- GENERATE TICKET NUMBER
-- =============================================================================
CREATE OR REPLACE FUNCTION public.generate_ticket_number(p_org_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_code TEXT;
  v_year_month TEXT;
  v_seq INTEGER;
BEGIN
  -- Get org code
  SELECT org_code INTO v_org_code FROM organizations WHERE id = p_org_id;
  
  -- Get current year-month
  v_year_month := TO_CHAR(NOW(), 'YYYYMM');
  
  -- Get and increment sequence
  INSERT INTO ticket_sequences (org_id, year_month, last_sequence)
  VALUES (p_org_id, v_year_month, 1)
  ON CONFLICT (org_id, year_month) 
  DO UPDATE SET last_sequence = ticket_sequences.last_sequence + 1
  RETURNING last_sequence INTO v_seq;
  
  -- Return formatted ticket number: ACME-202603-0001
  RETURN v_org_code || '-' || v_year_month || '-' || LPAD(v_seq::TEXT, 4, '0');
END;
$$;

-- =============================================================================
-- GENERATE INVOICE NUMBER
-- =============================================================================
CREATE OR REPLACE FUNCTION public.generate_invoice_number(p_org_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_code TEXT;
  v_year INTEGER;
  v_seq INTEGER;
BEGIN
  -- Get org code
  SELECT org_code INTO v_org_code FROM organizations WHERE id = p_org_id;
  
  -- Get current year
  v_year := EXTRACT(YEAR FROM NOW())::INTEGER;
  
  -- Get and increment sequence
  INSERT INTO invoice_sequences (org_id, year, last_sequence)
  VALUES (p_org_id, v_year, 1)
  ON CONFLICT (org_id, year) 
  DO UPDATE SET last_sequence = invoice_sequences.last_sequence + 1
  RETURNING last_sequence INTO v_seq;
  
  -- Return formatted invoice number: ACME-INV-2026-0001
  RETURN v_org_code || '-INV-' || v_year || '-' || LPAD(v_seq::TEXT, 4, '0');
END;
$$;

-- =============================================================================
-- AUTO-GENERATE TICKET NUMBER ON INSERT
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_ticket()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Generate ticket number if not provided
  IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
    NEW.ticket_number := public.generate_ticket_number(NEW.org_id);
  END IF;
  
  -- Calculate SLA deadlines based on priority
  IF NEW.sla_response_due_at IS NULL THEN
    SELECT 
      NEW.created_at + (sc.response_hours || ' hours')::INTERVAL,
      NEW.created_at + (sc.resolution_hours || ' hours')::INTERVAL
    INTO NEW.sla_response_due_at, NEW.sla_resolution_due_at
    FROM sla_configs sc
    WHERE sc.org_id = NEW.org_id AND sc.priority = NEW.priority;
  END IF;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_ticket_insert ON public.tickets;
CREATE TRIGGER on_ticket_insert
  BEFORE INSERT ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_ticket();

-- =============================================================================
-- TRACK TICKET STATUS TRANSITIONS
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_ticket_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only track actual status changes
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO ticket_transitions (ticket_id, from_status, to_status, changed_by_id)
    VALUES (NEW.id, OLD.status, NEW.status, auth.uid());
    
    -- Pause SLA clock when pending parts
    IF NEW.status = 'pending_parts' AND OLD.status != 'pending_parts' THEN
      NEW.sla_paused_at := NOW();
    END IF;
    
    -- Resume SLA clock when no longer pending parts
    IF OLD.status = 'pending_parts' AND NEW.status != 'pending_parts' AND OLD.sla_paused_at IS NOT NULL THEN
      NEW.sla_pause_duration_minutes := COALESCE(OLD.sla_pause_duration_minutes, 0) + 
        EXTRACT(EPOCH FROM (NOW() - OLD.sla_paused_at))::INTEGER / 60;
      NEW.sla_paused_at := NULL;
      
      -- Adjust SLA deadlines by pause duration
      NEW.sla_response_due_at := NEW.sla_response_due_at + 
        (NEW.sla_pause_duration_minutes - COALESCE(OLD.sla_pause_duration_minutes, 0)) * INTERVAL '1 minute';
      NEW.sla_resolution_due_at := NEW.sla_resolution_due_at + 
        (NEW.sla_pause_duration_minutes - COALESCE(OLD.sla_pause_duration_minutes, 0)) * INTERVAL '1 minute';
    END IF;
    
    -- Set completed_at timestamp
    IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
      NEW.completed_at := NOW();
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_ticket_status_change ON public.tickets;
CREATE TRIGGER on_ticket_status_change
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_ticket_status_change();

-- =============================================================================
-- CHECK SELF-ASSIGNMENT COMPLIANCE
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_ticket_assignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if this is a self-assignment
  IF NEW.assigned_technician_id = auth.uid() AND NEW.assigned_by_id = auth.uid() THEN
    NEW.is_self_assigned := TRUE;
    NEW.requires_admin_approval := TRUE;
  END IF;
  
  -- Track who assigned the ticket
  IF NEW.assigned_technician_id IS DISTINCT FROM OLD.assigned_technician_id THEN
    NEW.assigned_by_id := auth.uid();
  END IF;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_ticket_assignment ON public.tickets;
CREATE TRIGGER on_ticket_assignment
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_ticket_assignment();

-- =============================================================================
-- VALIDATE TICKET STATE TRANSITIONS
-- =============================================================================
CREATE OR REPLACE FUNCTION public.validate_ticket_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  valid_transitions JSONB := '{
    "draft": ["submitted"],
    "submitted": ["dispatched"],
    "dispatched": ["en_route", "submitted"],
    "en_route": ["on_site", "dispatched"],
    "on_site": ["work_in_progress", "en_route"],
    "work_in_progress": ["pending_parts", "completed", "on_site"],
    "pending_parts": ["work_in_progress"],
    "completed": ["invoiced"],
    "invoiced": ["closed"],
    "closed": []
  }'::JSONB;
  allowed_statuses JSONB;
BEGIN
  -- Skip if status hasn't changed
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;
  
  -- Get allowed transitions for current status
  allowed_statuses := valid_transitions->OLD.status;
  
  -- Check if transition is valid
  IF NOT (allowed_statuses ? NEW.status) THEN
    RAISE EXCEPTION 'Invalid ticket status transition from % to %', OLD.status, NEW.status;
  END IF;
  
  -- Require signature for completion
  IF NEW.status = 'completed' AND NEW.customer_signature_url IS NULL THEN
    RAISE EXCEPTION 'Customer signature required to complete ticket';
  END IF;
  
  -- Check self-assigned closure requires admin approval
  IF NEW.status = 'completed' AND OLD.is_self_assigned = TRUE AND OLD.requires_admin_approval = TRUE 
     AND OLD.admin_approved_at IS NULL THEN
    RAISE EXCEPTION 'Self-assigned tickets require admin approval before closing';
  END IF;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_ticket_transition ON public.tickets;
CREATE TRIGGER validate_ticket_transition
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_ticket_transition();

-- =============================================================================
-- UPDATE TICKET TIME TOTALS FROM TIME ENTRIES
-- =============================================================================
CREATE OR REPLACE FUNCTION public.update_ticket_time_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_travel_minutes INTEGER;
  v_onsite_minutes INTEGER;
BEGIN
  -- Calculate totals from time entries
  SELECT 
    COALESCE(SUM(
      CASE WHEN activity_type = 'Travel' AND end_time IS NOT NULL 
        THEN EXTRACT(EPOCH FROM (end_time - start_time))::INTEGER / 60 
        ELSE 0 
      END
    ), 0),
    COALESCE(SUM(
      CASE WHEN activity_type != 'Travel' AND end_time IS NOT NULL 
        THEN EXTRACT(EPOCH FROM (end_time - start_time))::INTEGER / 60 
        ELSE 0 
      END
    ), 0)
  INTO v_travel_minutes, v_onsite_minutes
  FROM time_entries
  WHERE ticket_id = COALESCE(NEW.ticket_id, OLD.ticket_id);
  
  -- Update ticket
  UPDATE tickets
  SET 
    total_travel_time_minutes = v_travel_minutes,
    total_onsite_time_minutes = v_onsite_minutes,
    billable_hours = ROUND(v_onsite_minutes / 60.0, 2)
  WHERE id = COALESCE(NEW.ticket_id, OLD.ticket_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS on_time_entry_change ON public.time_entries;
CREATE TRIGGER on_time_entry_change
  AFTER INSERT OR UPDATE OR DELETE ON public.time_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.update_ticket_time_totals();

-- =============================================================================
-- AUTO-CREATE DEFAULT SLA CONFIGS FOR NEW ORG
-- =============================================================================
CREATE OR REPLACE FUNCTION public.create_default_sla_configs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert default SLA configurations
  INSERT INTO sla_configs (org_id, priority, response_hours, resolution_hours)
  VALUES 
    (NEW.id, 'P1', 2, 4),
    (NEW.id, 'P2', 4, 8),
    (NEW.id, 'P3', 24, 48),
    (NEW.id, 'P4', 48, 168);
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_org_created ON public.organizations;
CREATE TRIGGER on_org_created
  AFTER INSERT ON public.organizations
  FOR EACH ROW
  EXECUTE FUNCTION public.create_default_sla_configs();

-- =============================================================================
-- DEDUCT PARTS FROM INVENTORY WHEN USED ON TICKET
-- =============================================================================
CREATE OR REPLACE FUNCTION public.deduct_parts_inventory()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Deduct quantity from inventory
  UPDATE parts
  SET quantity_in_stock = quantity_in_stock - NEW.quantity
  WHERE id = NEW.part_id;
  
  -- Store the unit cost at time of use
  SELECT unit_cost INTO NEW.unit_cost_at_time
  FROM parts WHERE id = NEW.part_id;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_ticket_parts_insert ON public.ticket_parts;
CREATE TRIGGER on_ticket_parts_insert
  BEFORE INSERT ON public.ticket_parts
  FOR EACH ROW
  EXECUTE FUNCTION public.deduct_parts_inventory();

-- =============================================================================
-- GSTIN VALIDATION FUNCTION
-- =============================================================================
CREATE OR REPLACE FUNCTION public.validate_gstin(gstin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
  -- GSTIN format: 2 digits state code + 10 char PAN + 1 char entity + Z + 1 check digit
  -- Example: 27AAACM0001A1Z5
  IF gstin IS NULL THEN
    RETURN TRUE;
  END IF;
  RETURN gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$';
END;
$$;

-- =============================================================================
-- FORMAT CURRENCY IN INDIAN LAKHS NOTATION
-- =============================================================================
CREATE OR REPLACE FUNCTION public.format_inr(amount DECIMAL)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  formatted TEXT;
  integer_part BIGINT;
  decimal_part TEXT;
BEGIN
  IF amount IS NULL THEN
    RETURN NULL;
  END IF;
  
  integer_part := TRUNC(amount)::BIGINT;
  decimal_part := LPAD((ROUND((amount - TRUNC(amount)) * 100)::INTEGER)::TEXT, 2, '0');
  
  -- Indian number format: last 3 digits, then groups of 2
  IF integer_part < 1000 THEN
    formatted := integer_part::TEXT;
  ELSE
    formatted := SUBSTRING(integer_part::TEXT FROM LENGTH(integer_part::TEXT) - 2);
    integer_part := integer_part / 1000;
    
    WHILE integer_part > 0 LOOP
      IF integer_part < 100 THEN
        formatted := integer_part::TEXT || ',' || formatted;
        integer_part := 0;
      ELSE
        formatted := LPAD((integer_part % 100)::TEXT, 2, '0') || ',' || formatted;
        integer_part := integer_part / 100;
      END IF;
    END LOOP;
  END IF;
  
  RETURN '₹' || formatted || '.' || decimal_part;
END;
$$;
