import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

interface Workspace {
  id: string;
  name: string;
  sebi_registration_number: string;
  primary_contact: string;
  compliance_officer_email: string | null;
  logo_url: string | null;
  credit_balance: number;
}

type AppRole = "firm_admin" | "lead_analyst" | "junior_analyst" | "compliance_officer" | "viewer";

interface WorkspaceContextType {
  workspace: Workspace | null;
  role: AppRole | null;
  loading: boolean;
  refetch: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextType>({
  workspace: null,
  role: null,
  loading: true,
  refetch: async () => {},
});

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchWorkspace = async () => {
    if (!user) {
      setWorkspace(null);
      setRole(null);
      setLoading(false);
      return;
    }

    try {
      const { data: members, error } = await supabase
        .from("workspace_members")
        .select("workspace_id, role")
        .eq("user_id", user.id)
        .limit(1)
        .single();

      if (error || !members) {
        setWorkspace(null);
        setRole(null);
        setLoading(false);
        return;
      }

      setRole(members.role as AppRole);

      const { data: ws } = await supabase
        .from("workspaces")
        .select("*")
        .eq("id", members.workspace_id)
        .single();

      setWorkspace(ws as Workspace | null);
    } catch {
      setWorkspace(null);
      setRole(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkspace();
  }, [user]);

  return (
    <WorkspaceContext.Provider value={{ workspace, role, loading, refetch: fetchWorkspace }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export const useWorkspace = () => useContext(WorkspaceContext);
