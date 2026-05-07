import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useWorkspace } from "@/hooks/use-workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Shield, Building2 } from "lucide-react";

export default function CreateWorkspace() {
  const { user } = useAuth();
  const { refetch } = useWorkspace();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    sebi_registration_number: "",
    primary_contact: "",
    compliance_officer_email: "",
  });

  const sebiValid = /^INZ\d{9}$/.test(form.sebi_registration_number);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!sebiValid) {
      toast({ title: "Invalid SEBI Number", description: "Must be INZ followed by 9 digits (e.g., INZ000123456)", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const { data: ws, error: wsError } = await supabase
        .from("workspaces")
        .insert({
          name: form.name,
          sebi_registration_number: form.sebi_registration_number,
          primary_contact: form.primary_contact,
          compliance_officer_email: form.compliance_officer_email || null,
          created_by: user.id,
        })
        .select()
        .single();

      if (wsError) throw wsError;

      const { error: memberError } = await supabase
        .from("workspace_members")
        .insert({
          workspace_id: ws.id,
          user_id: user.id,
          role: "firm_admin" as any,
        });

      if (memberError) throw memberError;

      await refetch();
      toast({ title: "Workspace created", description: `${form.name} is ready to go.` });
      navigate("/");
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
              <Building2 className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <CardTitle>Create Your Workspace</CardTitle>
              <CardDescription>Set up your firm on VettAI</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Firm Name *</Label>
              <Input
                id="name"
                placeholder="Acme Capital Advisors"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sebi">SEBI Registration Number *</Label>
              <Input
                id="sebi"
                placeholder="INZ000123456"
                value={form.sebi_registration_number}
                onChange={(e) => setForm({ ...form, sebi_registration_number: e.target.value.toUpperCase() })}
                required
                className={form.sebi_registration_number && !sebiValid ? "border-destructive" : ""}
              />
              {form.sebi_registration_number && !sebiValid && (
                <p className="text-sm text-destructive">Must be INZ followed by 9 digits</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact">Primary Contact *</Label>
              <Input
                id="contact"
                placeholder="+91 98765 43210"
                value={form.primary_contact}
                onChange={(e) => setForm({ ...form, primary_contact: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="compliance">Compliance Officer Email</Label>
              <Input
                id="compliance"
                type="email"
                placeholder="compliance@firm.com"
                value={form.compliance_officer_email}
                onChange={(e) => setForm({ ...form, compliance_officer_email: e.target.value })}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
              ) : (
                "Create Workspace"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
