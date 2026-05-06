import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent } from "@/components/ui/card";

export default function Invoices() {
  return (
    <AppLayout title="Invoices">
      <div className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tight">Invoices</h2>
        <Card>
          <CardContent className="py-10">
            <p className="text-center text-muted-foreground">No invoices generated yet. Complete a ticket to generate an invoice.</p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
