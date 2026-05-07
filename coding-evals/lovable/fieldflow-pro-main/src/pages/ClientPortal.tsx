import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Wrench } from "lucide-react";
import { Link } from "react-router-dom";

export default function ClientPortal() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl fieldops-gradient">
            <Wrench className="h-6 w-6 text-primary-foreground" />
          </div>
          <CardTitle className="text-2xl font-bold">Client Portal</CardTitle>
          <CardDescription>Submit and track your service requests.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-center text-muted-foreground text-sm">
            Client portal with service request submission, status tracking, and service rating. Coming soon.
          </p>
          <div className="text-center">
            <Link to="/login">
              <Button variant="outline" size="sm">Internal Login →</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
