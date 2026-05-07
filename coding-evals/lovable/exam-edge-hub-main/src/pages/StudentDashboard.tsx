import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const StudentDashboard = () => {
  const { t } = useLanguage();
  const { profile, user } = useAuth();

  // Check fee due status
  const { data: feeDue } = useQuery({
    queryKey: ["fee-due", user?.id],
    queryFn: async () => {
      const now = new Date();
      const { data } = await supabase
        .from("fee_payments")
        .select("status")
        .eq("student_id", user!.id)
        .eq("month", now.getMonth() + 1)
        .eq("year", now.getFullYear())
        .single();
      // Show banner if no payment record or status is pending/overdue and day >= 20
      if (!data || (data.status !== "paid" && now.getDate() >= 20)) return true;
      return false;
    },
    enabled: !!user,
  });

  return (
    <div className="space-y-6">
      {feeDue && (
        <Alert className="border-[hsl(var(--warning))] bg-[hsl(var(--warning)/0.1)] text-[hsl(var(--warning-foreground))]">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{t("fee_due_banner")}</AlertDescription>
        </Alert>
      )}

      <h1 className="text-2xl font-bold">{t("welcome")}, {profile?.full_name ?? "Student"}</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("attendance")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">View your attendance history.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("assignments")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">View and submit assignments.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("tests")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">View your test scores.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("leaderboard")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Top 10 across all branches.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StudentDashboard;
