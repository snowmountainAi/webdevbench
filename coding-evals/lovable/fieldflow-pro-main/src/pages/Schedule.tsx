import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";

export default function Schedule() {
  return (
    <AppLayout title="Schedule">
      <div className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tight">Schedule</h2>
        <Card>
          <CardContent className="py-10">
            <p className="text-center text-muted-foreground">Calendar view coming soon. Assign and view technician schedules here.</p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
