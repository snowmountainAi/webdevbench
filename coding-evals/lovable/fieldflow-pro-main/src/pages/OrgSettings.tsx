import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function OrgSettings() {
  return (
    <AppLayout title="Settings">
      <div className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tight">Organization Settings</h2>
        <Card>
          <CardHeader>
            <CardTitle>Organization Details</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">Organization settings and configuration coming soon.</p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
