import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";

export default function Notifications() {
  return (
    <AppLayout title="Notifications">
      <div className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tight">Notifications</h2>
        <Card>
          <CardContent className="py-10">
            <p className="text-center text-muted-foreground">No notifications yet.</p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
