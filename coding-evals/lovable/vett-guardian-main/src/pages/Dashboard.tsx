import { useWorkspace } from "@/hooks/use-workspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FolderSearch, FileText, CreditCard, Shield } from "lucide-react";

export default function Dashboard() {
  const { workspace, role } = useWorkspace();

  const stats = [
    { label: "Active Cases", value: "0", icon: FolderSearch, color: "text-primary" },
    { label: "Documents", value: "0", icon: FileText, color: "text-success" },
    { label: "Credits", value: workspace?.credit_balance?.toString() ?? "0", icon: CreditCard, color: "text-warning" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          {role && (
            <Badge variant="secondary" className="capitalize">
              {role.replace("_", " ")}
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground">
          {workspace?.name} · {workspace?.sebi_registration_number}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Shield className="h-5 w-5 text-primary" />
            Getting Started
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>Welcome to VettAI! Here's how to get started:</p>
          <ol className="list-decimal list-inside space-y-2">
            <li><strong>Create a Case</strong> — Start a new investigation for a target entity</li>
            <li><strong>Upload Documents</strong> — Add financial statements, agreements, and reports</li>
            <li><strong>Run AI Analysis</strong> — Extract entities, detect contradictions, and score risk</li>
            <li><strong>Generate Reports</strong> — Create comprehensive due diligence reports</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
