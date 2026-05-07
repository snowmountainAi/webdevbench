import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus } from "lucide-react";

export default function Inventory() {
  return (
    <AppLayout title="Inventory">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Parts Inventory</h2>
            <p className="text-muted-foreground">Manage parts catalog and stock levels.</p>
          </div>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Part
          </Button>
        </div>
        <Card>
          <CardContent className="py-10">
            <p className="text-center text-muted-foreground">No parts in inventory. Add your first part.</p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
