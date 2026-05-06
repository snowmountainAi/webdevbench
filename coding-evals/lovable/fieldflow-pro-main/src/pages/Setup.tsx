import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { validateOrgCode, validateGSTIN } from "@/lib/indian-format";
import { Wrench } from "lucide-react";

const INDUSTRIES = [
  { value: "hvac", label: "HVAC" },
  { value: "plumbing", label: "Plumbing" },
  { value: "electrical", label: "Electrical" },
  { value: "general_maintenance", label: "General Maintenance" },
  { value: "it_services", label: "IT Services" },
  { value: "custom", label: "Custom" },
];

export default function Setup() {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [orgCode, setOrgCode] = useState("");
  const [gstin, setGstin] = useState("");
  const [industry, setIndustry] = useState("general_maintenance");

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!validateOrgCode(orgCode)) {
      toast({ title: "Invalid org code", description: "Must be 3-8 uppercase alphanumeric characters.", variant: "destructive" });
      return;
    }
    if (gstin && !validateGSTIN(gstin)) {
      toast({ title: "Invalid GSTIN", description: "Must follow the format: 22AAAAA0000A1Z5", variant: "destructive" });
      return;
    }

    setLoading(true);

    // Create organization
    const { data: org, error: orgError } = await supabase
      .from("organizations")
      .insert({ name: orgName, org_code: orgCode, gstin: gstin || null, industry: industry as any })
      .select()
      .single();

    if (orgError) {
      toast({ title: "Error creating organization", description: orgError.message, variant: "destructive" });
      setLoading(false);
      return;
    }

    // Update profile with org_id
    await supabase.from("profiles").update({ org_id: org.id }).eq("user_id", user.id);

    // Assign org_admin role
    await supabase.from("user_roles").insert({ user_id: user.id, org_id: org.id, role: "org_admin" as any });

    // Insert default SLA rules
    const slaDefaults = [
      { org_id: org.id, priority: "p1" as any, response_time_minutes: 120, resolution_time_minutes: 240 },
      { org_id: org.id, priority: "p2" as any, response_time_minutes: 240, resolution_time_minutes: 480 },
      { org_id: org.id, priority: "p3" as any, response_time_minutes: 1440, resolution_time_minutes: 2880 },
      { org_id: org.id, priority: "p4" as any, response_time_minutes: 2880, resolution_time_minutes: 10080 },
    ];
    await supabase.from("sla_rules").insert(slaDefaults);

    await refreshProfile();
    toast({ title: "Organization created!", description: `${orgName} (${orgCode}) is ready.` });
    navigate("/dashboard");
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl fieldops-gradient">
            <Wrench className="h-6 w-6 text-primary-foreground" />
          </div>
          <CardTitle className="text-2xl font-bold">Set Up Your Organization</CardTitle>
          <CardDescription>Create your organization to start managing field operations.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSetup} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="orgName">Organization Name</Label>
              <Input id="orgName" value={orgName} onChange={(e) => setOrgName(e.target.value)} required placeholder="Acme Services" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="orgCode">Organization Code</Label>
              <Input id="orgCode" value={orgCode} onChange={(e) => setOrgCode(e.target.value.toUpperCase())} required placeholder="ACME" maxLength={8} />
              <p className="text-xs text-muted-foreground">3-8 uppercase alphanumeric characters. Used in ticket IDs.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="gstin">GSTIN (Optional)</Label>
              <Input id="gstin" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="22AAAAA0000A1Z5" maxLength={15} />
            </div>
            <div className="space-y-2">
              <Label>Industry</Label>
              <Select value={industry} onValueChange={setIndustry}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {INDUSTRIES.map((i) => (
                    <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating..." : "Create Organization"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
