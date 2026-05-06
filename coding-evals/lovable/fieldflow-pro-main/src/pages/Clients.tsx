import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus } from "lucide-react";

export default function ClientsPage() {
  return (
    <AppLayout title="Clients">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Clients</h2>
            <p className="text-muted-foreground">Manage your client directory.</p>
          </div>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Client
          </Button>
        </div>
        <Card>
          <CardContent className="py-10">
            <p className="text-center text-muted-foreground">No clients yet. Add your first client to get started.</p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
