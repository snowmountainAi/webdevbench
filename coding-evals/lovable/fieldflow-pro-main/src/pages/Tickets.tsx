import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus } from "lucide-react";

export default function Tickets() {
  return (
    <AppLayout title="Tickets">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Service Tickets</h2>
            <p className="text-muted-foreground">Manage and track all service tickets.</p>
          </div>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Ticket
          </Button>
        </div>
        <Card>
          <CardContent className="py-10">
            <p className="text-center text-muted-foreground">No tickets found. Create your first service ticket.</p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
