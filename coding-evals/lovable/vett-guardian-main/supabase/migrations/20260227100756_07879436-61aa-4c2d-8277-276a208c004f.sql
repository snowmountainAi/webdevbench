
-- =============================================
-- VettAI Phase 1: Foundation Schema
-- =============================================

-- 1. Create role enum
CREATE TYPE public.app_role AS ENUM (
  'firm_admin',
  'lead_analyst',
  'junior_analyst',
  'compliance_officer',
  'viewer'
);

-- 2. Profiles table (linked to auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 3. Workspaces table
CREATE TABLE public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  sebi_registration_number TEXT NOT NULL,
  primary_contact TEXT NOT NULL,
  compliance_officer_email TEXT,
  logo_url TEXT,
  credit_balance INTEGER NOT NULL DEFAULT 100,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT valid_sebi_number CHECK (sebi_registration_number ~ '^INZ[0-9]{9}$')
);
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;

-- 4. Workspace members (role assignment)
CREATE TABLE public.workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'viewer',
  invited_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(workspace_id, user_id)
);
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;

-- 5. Workspace invitations
CREATE TABLE public.workspace_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role public.app_role NOT NULL DEFAULT 'viewer',
  invited_by UUID NOT NULL REFERENCES auth.users(id),
  token TEXT NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;

-- =============================================
-- SECURITY DEFINER HELPER FUNCTIONS
-- =============================================

-- Check if user is a member of a workspace
CREATE OR REPLACE FUNCTION public.is_workspace_member(_user_id UUID, _workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE user_id = _user_id AND workspace_id = _workspace_id
  )
$$;

-- Get user's role in a workspace
CREATE OR REPLACE FUNCTION public.get_workspace_role(_user_id UUID, _workspace_id UUID)
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.workspace_members
  WHERE user_id = _user_id AND workspace_id = _workspace_id
  LIMIT 1
$$;

-- Check if user is firm admin
CREATE OR REPLACE FUNCTION public.is_firm_admin(_user_id UUID, _workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE user_id = _user_id AND workspace_id = _workspace_id AND role = 'firm_admin'
  )
$$;

-- =============================================
-- RLS POLICIES
-- =============================================

-- Profiles: users can read/update their own
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Workspaces: members can read, firm_admin can manage
CREATE POLICY "Members can read workspace"
  ON public.workspaces FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(auth.uid(), id));

CREATE POLICY "Authenticated users can create workspace"
  ON public.workspaces FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Firm admin can update workspace"
  ON public.workspaces FOR UPDATE
  TO authenticated
  USING (public.is_firm_admin(auth.uid(), id));

CREATE POLICY "Firm admin can delete workspace"
  ON public.workspaces FOR DELETE
  TO authenticated
  USING (public.is_firm_admin(auth.uid(), id));

-- Workspace members: members can read, firm_admin can manage
CREATE POLICY "Members can read workspace members"
  ON public.workspace_members FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(auth.uid(), workspace_id));

CREATE POLICY "Firm admin can insert members"
  ON public.workspace_members FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_firm_admin(auth.uid(), workspace_id)
    OR auth.uid() = user_id -- allow self-insert during workspace creation
  );

CREATE POLICY "Firm admin can update members"
  ON public.workspace_members FOR UPDATE
  TO authenticated
  USING (public.is_firm_admin(auth.uid(), workspace_id));

CREATE POLICY "Firm admin can delete members"
  ON public.workspace_members FOR DELETE
  TO authenticated
  USING (public.is_firm_admin(auth.uid(), workspace_id));

-- Workspace invitations: firm admin manages, invited user can read their own
CREATE POLICY "Firm admin can manage invitations"
  ON public.workspace_invitations FOR ALL
  TO authenticated
  USING (public.is_firm_admin(auth.uid(), workspace_id));

CREATE POLICY "Users can read own invitations"
  ON public.workspace_invitations FOR SELECT
  TO authenticated
  USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- =============================================
-- TRIGGERS
-- =============================================

-- Auto-create profile on signup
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
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_workspaces_updated_at
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
