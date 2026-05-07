import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import {
  Briefcase,
  FileText,
  Brain,
  Coins,
  Clock,
  Plus,
  Play,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Circle,
  TrendingUp,
  Calendar,
  Activity,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";

function formatIndianNumber(num: number): string {
  if (num >= 10000000) {
    return `${(num / 10000000).toFixed(2)} Cr`;
  }
  if (num >= 100000) {
    return `${(num / 100000).toFixed(2)} L`;
  }
  return num.toLocaleString("en-IN");
}

function formatRelativeDate(date: string | Date): string {
  const now = new Date();
  const d = new Date(date);
  const diff = d.getTime() - now.getTime();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days <= 7) return `${days}d left`;
  return `${Math.ceil(days / 7)}w left`;
}

function formatTimestamp(ts: string | Date): string {
  const d = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

const priorityColors: Record<string, string> = {
  critical: "destructive",
  high: "destructive",
  standard: "secondary",
  low: "outline",
};

const statusLabels: Record<string, string> = {
  open: "Open",
  in_progress: "In Progress",
  review: "Review",
  closed: "Closed",
};

interface DashboardStats {
  activeCases: number;
  totalDocuments: number;
  analysesRun: number;
  creditBalance: number;
}

interface RiskDistribution {
  level: string;
  count: number;
}

interface CreditHistoryEntry {
  date: string;
  credits: number;
}

interface DeadlineCase {
  id: number;
  name: string;
  targetEntity: string;
  deadline: string | null;
  priority: string;
  status: string;
}

interface ActivityEntry {
  id: number;
  action: string;
  details: Record<string, any>;
  userId: number;
  timestamp: string;
  creditCost: number | null;
}

interface CasePipeline {
  id: number;
  name: string;
  targetEntity: string;
  priority: string;
  status: string;
  deadline: string | null;
  documentsCount: number;
  stages: {
    documents: boolean;
    extraction: boolean;
    contradictions: boolean;
    riskScore: boolean;
    report: boolean;
  };
}

const riskChartConfig: ChartConfig = {
  low: { label: "Low Risk", color: "hsl(var(--chart-2))" },
  medium: { label: "Medium Risk", color: "hsl(var(--chart-4))" },
  high: { label: "High Risk", color: "hsl(var(--chart-5))" },
  critical: { label: "Critical", color: "hsl(var(--destructive))" },
};

const riskColors: Record<string, string> = {
  low: "hsl(var(--chart-2))",
  medium: "hsl(var(--chart-4))",
  high: "hsl(var(--chart-5))",
  critical: "hsl(var(--destructive))",
};

const creditChartConfig: ChartConfig = {
  credits: { label: "Credits Used", color: "hsl(var(--chart-1))" },
};

function StatsCards({ data, isLoading }: { data?: DashboardStats; isLoading: boolean }) {
  const cards = [
    { label: "Active Cases", value: data?.activeCases, icon: Briefcase, color: "text-blue-600 dark:text-blue-400" },
    { label: "Total Documents", value: data?.totalDocuments, icon: FileText, color: "text-emerald-600 dark:text-emerald-400" },
    { label: "Analyses Run", value: data?.analysesRun, icon: Brain, color: "text-purple-600 dark:text-purple-400" },
    { label: "Credit Balance", value: data?.creditBalance, icon: Coins, color: "text-amber-600 dark:text-amber-400", format: true },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <Card key={card.label}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground" data-testid={`text-stat-label-${card.label.toLowerCase().replace(/\s/g, "-")}`}>
              {card.label}
            </CardTitle>
            <card.icon className={`w-4 h-4 ${card.color}`} />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-2xl font-bold" data-testid={`text-stat-value-${card.label.toLowerCase().replace(/\s/g, "-")}`}>
                {card.format ? formatIndianNumber(card.value ?? 0) : (card.value ?? 0)}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function RiskDistributionChart({ data, isLoading }: { data?: RiskDistribution[]; isLoading: boolean }) {
  const hasData = data && data.some(d => d.count > 0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base" data-testid="text-chart-risk-title">Risk Distribution</CardTitle>
        <CardDescription>Composite risk scores across cases</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <Skeleton className="h-36 w-36 rounded-full" />
          </div>
        ) : !hasData ? (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <TrendingUp className="w-8 h-8 mb-2 opacity-40" />
            <span className="text-sm">No risk scores yet</span>
          </div>
        ) : (
          <ChartContainer config={riskChartConfig} className="aspect-square max-h-[220px]">
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="level" />} />
              <Pie
                data={data}
                dataKey="count"
                nameKey="level"
                cx="50%"
                cy="50%"
                innerRadius={45}
                outerRadius={80}
                strokeWidth={2}
              >
                {data?.map((entry) => (
                  <Cell
                    key={entry.level}
                    fill={riskColors[entry.level] || "hsl(var(--muted))"}
                  />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
        )}
        {hasData && (
          <div className="flex items-center justify-center gap-4 flex-wrap mt-2">
            {data?.filter(d => d.count > 0).map(d => (
              <div key={d.level} className="flex items-center gap-1.5">
                <div
                  className="w-2.5 h-2.5 rounded-sm"
                  style={{ backgroundColor: riskColors[d.level] }}
                />
                <span className="text-xs text-muted-foreground capitalize">{d.level} ({d.count})</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function CreditConsumptionChart({ data, isLoading }: { data?: CreditHistoryEntry[]; isLoading: boolean }) {
  const hasData = data && data.length > 0;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base" data-testid="text-chart-credit-title">Credit Consumption</CardTitle>
        <CardDescription>Credits used over the last 30 days</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2 h-48">
            <Skeleton className="h-full w-full" />
          </div>
        ) : !hasData ? (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <Coins className="w-8 h-8 mb-2 opacity-40" />
            <span className="text-sm">No credit usage yet</span>
          </div>
        ) : (
          <ChartContainer config={creditChartConfig} className="aspect-[2/1] max-h-[220px]">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis
                dataKey="date"
                tickFormatter={(v) => {
                  const d = new Date(v);
                  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
                }}
                tick={{ fontSize: 11 }}
                className="text-muted-foreground"
              />
              <YAxis tick={{ fontSize: 11 }} className="text-muted-foreground" />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line
                type="monotone"
                dataKey="credits"
                stroke="hsl(var(--chart-1))"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

function UpcomingDeadlines({ data, isLoading }: { data?: DeadlineCase[]; isLoading: boolean }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <div>
          <CardTitle className="text-base" data-testid="text-deadlines-title">Upcoming Deadlines</CardTitle>
          <CardDescription>Cases with approaching deadlines</CardDescription>
        </div>
        <Calendar className="w-4 h-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Clock className="w-8 h-8 mb-2 opacity-40" />
            <span className="text-sm">No upcoming deadlines</span>
          </div>
        ) : (
          <div className="space-y-2">
            {data.map((c) => {
              const isOverdue = c.deadline && new Date(c.deadline) < new Date();
              return (
                <Link key={c.id} href={`/cases/${c.id}`}>
                  <div
                    className="flex items-center justify-between gap-2 p-2 rounded-md hover-elevate cursor-pointer"
                    data-testid={`link-deadline-case-${c.id}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{c.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{c.targetEntity}</div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                      <Badge
                        variant={priorityColors[c.priority] as any || "secondary"}
                        className="text-xs no-default-active-elevate"
                        data-testid={`badge-priority-${c.id}`}
                      >
                        {c.priority}
                      </Badge>
                      {c.deadline && (
                        <span className={`text-xs font-medium ${isOverdue ? "text-destructive" : "text-muted-foreground"}`}>
                          {formatRelativeDate(c.deadline)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RecentActivity({ data, isLoading }: { data?: ActivityEntry[]; isLoading: boolean }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <div>
          <CardTitle className="text-base" data-testid="text-activity-title">Recent Activity</CardTitle>
          <CardDescription>Latest actions in your workspace</CardDescription>
        </div>
        <Activity className="w-4 h-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Activity className="w-8 h-8 mb-2 opacity-40" />
            <span className="text-sm">No recent activity</span>
          </div>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {data.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-3 p-2 rounded-md"
                data-testid={`text-activity-${entry.id}`}
              >
                <div className="mt-0.5">
                  <Circle className="w-2 h-2 fill-current text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm">{entry.action.replace(/_/g, " ")}</div>
                  <div className="text-xs text-muted-foreground">
                    {formatTimestamp(entry.timestamp)}
                    {entry.creditCost ? ` \u00B7 ${entry.creditCost} credits` : ""}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const stageLabels = [
  { key: "documents", label: "Docs", icon: FileText },
  { key: "extraction", label: "Extract", icon: Brain },
  { key: "contradictions", label: "Contra", icon: AlertTriangle },
  { key: "riskScore", label: "Risk", icon: TrendingUp },
  { key: "report", label: "Report", icon: FileText },
];

function CasePipelineCards({ data, isLoading }: { data?: CasePipeline[]; isLoading: boolean }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <div>
          <CardTitle className="text-base" data-testid="text-pipeline-title">Case Pipeline</CardTitle>
          <CardDescription>AI analysis progress for active cases</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Briefcase className="w-8 h-8 mb-2 opacity-40" />
            <span className="text-sm">No active cases</span>
          </div>
        ) : (
          <div className="space-y-3">
            {data.map((c) => {
              const completedStages = Object.values(c.stages).filter(Boolean).length;
              const totalStages = Object.values(c.stages).length;

              return (
                <Link key={c.id} href={`/cases/${c.id}`}>
                  <div
                    className="p-3 rounded-md border hover-elevate cursor-pointer"
                    data-testid={`link-pipeline-case-${c.id}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium truncate block">{c.name}</span>
                        <span className="text-xs text-muted-foreground">{c.targetEntity}</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant={priorityColors[c.priority] as any || "secondary"}
                          className="text-xs no-default-active-elevate"
                        >
                          {c.priority}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {completedStages}/{totalStages}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {stageLabels.map((stage, idx) => {
                        const done = c.stages[stage.key as keyof typeof c.stages];
                        return (
                          <div key={stage.key} className="flex items-center gap-1 flex-1">
                            <div
                              className={`flex items-center justify-center gap-1 px-1.5 py-1 rounded-md text-xs flex-1 ${
                                done
                                  ? "bg-primary/10 text-foreground"
                                  : "bg-muted/50 text-muted-foreground"
                              }`}
                            >
                              {done ? (
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                              ) : (
                                <Circle className="w-3 h-3 flex-shrink-0 opacity-40" />
                              )}
                              <span className="hidden sm:inline">{stage.label}</span>
                            </div>
                            {idx < stageLabels.length - 1 && (
                              <ChevronRight className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();

  const statsQuery = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const riskQuery = useQuery<RiskDistribution[]>({
    queryKey: ["/api/dashboard/risk-distribution"],
  });

  const creditQuery = useQuery<CreditHistoryEntry[]>({
    queryKey: ["/api/dashboard/credit-history"],
  });

  const deadlineQuery = useQuery<DeadlineCase[]>({
    queryKey: ["/api/dashboard/deadlines"],
  });

  const activityQuery = useQuery<ActivityEntry[]>({
    queryKey: ["/api/dashboard/activity"],
  });

  const pipelineQuery = useQuery<CasePipeline[]>({
    queryKey: ["/api/dashboard/case-pipeline"],
  });

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Welcome back{user?.username ? `, ${user.username}` : ""}. Here's your workspace overview.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/cases">
            <Button data-testid="button-create-case">
              <Plus className="w-4 h-4 mr-1.5" />
              New Case
            </Button>
          </Link>
        </div>
      </div>

      <StatsCards data={statsQuery.data} isLoading={statsQuery.isLoading} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RiskDistributionChart data={riskQuery.data} isLoading={riskQuery.isLoading} />
        <CreditConsumptionChart data={creditQuery.data} isLoading={creditQuery.isLoading} />
      </div>

      <CasePipelineCards data={pipelineQuery.data} isLoading={pipelineQuery.isLoading} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <UpcomingDeadlines data={deadlineQuery.data} isLoading={deadlineQuery.isLoading} />
        <RecentActivity data={activityQuery.data} isLoading={activityQuery.isLoading} />
      </div>
    </div>
  );
}
