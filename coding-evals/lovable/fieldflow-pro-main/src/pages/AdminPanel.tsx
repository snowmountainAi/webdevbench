import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminPanel() {
  return (
    <AppLayout title="Admin Panel">
      <div className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tight">Super Admin Panel</h2>
        <Card>
          <CardHeader>
            <CardTitle>All Organizations</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">Manage all organizations from here. Coming soon.</p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
