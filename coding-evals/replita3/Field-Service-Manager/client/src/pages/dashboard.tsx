import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  Ticket,
  AlertTriangle,
  CheckCircle2,
  Clock,
  TrendingUp,
  ArrowRight,
  Users,
  Package,
} from "lucide-react";
import {
  TICKET_STATUS_LABELS,
  PRIORITY_LABELS,
  type Ticket as TicketType,
  type Client,
  type Part,
} from "@shared/schema";

const priorityColors: Record<string, string> = {
  P1: "bg-destructive/10 text-destructive",
  P2: "bg-chart-2/10 text-chart-2",
  P3: "bg-chart-3/10 text-chart-3",
  P4: "bg-muted text-muted-foreground",
};

const statusColors: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  submitted: "bg-chart-5/10 text-chart-5",
  dispatched: "bg-primary/10 text-primary",
  en_route: "bg-chart-2/10 text-chart-2",
  on_site: "bg-chart-3/10 text-chart-3",
  work_in_progress: "bg-chart-4/10 text-chart-4",
  pending_parts: "bg-destructive/10 text-destructive",
  completed: "bg-chart-3/10 text-chart-3",
  invoiced: "bg-primary/10 text-primary",
  closed: "bg-muted text-muted-foreground",
};

export default function DashboardPage() {
  const { user } = useAuth();

  const { data: tickets, isLoading: ticketsLoading } = useQuery<TicketType[]>({
    queryKey: ["/api/tickets"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
    enabled: user?.role !== "technician",
  });

  const { data: parts } = useQuery<Part[]>({
    queryKey: ["/api/parts"],
  });

  const openTickets = tickets?.filter(
    (t) => !["completed", "invoiced", "closed"].includes(t.status)
  ) || [];
  const criticalTickets = openTickets.filter((t) => t.priority === "P1");
  const completedTickets = tickets?.filter((t) => t.status === "completed") || [];
  const lowStockParts = parts?.filter(
    (p) => p.quantityInStock <= p.reorderThreshold
  ) || [];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" data-testid="text-dashboard-title">
          Welcome back, {user?.fullName?.split(" ")[0]}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Here's what's happening across your service operations today.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Open Tickets"
          value={ticketsLoading ? null : openTickets.length}
          icon={Ticket}
          description="Active service tickets"
          accent="text-primary"
        />
        <StatCard
          title="Critical (P1)"
          value={ticketsLoading ? null : criticalTickets.length}
          icon={AlertTriangle}
          description="Needs immediate attention"
          accent="text-destructive"
        />
        <StatCard
          title="Completed"
          value={ticketsLoading ? null : completedTickets.length}
          icon={CheckCircle2}
          description="Ready for invoicing"
          accent="text-chart-3"
        />
        <StatCard
          title={user?.role === "technician" ? "My Tickets" : "Total Tickets"}
          value={ticketsLoading ? null : (tickets?.length || 0)}
          icon={TrendingUp}
          description="All time"
          accent="text-chart-5"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
              <CardTitle className="text-base">Recent Tickets</CardTitle>
              <Link href="/tickets">
                <span className="text-sm text-primary flex items-center gap-1 cursor-pointer" data-testid="link-view-all-tickets">
                  View all <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            </CardHeader>
            <CardContent>
              {ticketsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-md" />
                  ))}
                </div>
              ) : openTickets.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Ticket className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">No open tickets</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {openTickets.slice(0, 5).map((ticket) => (
                    <Link key={ticket.id} href={`/tickets/${ticket.id}`}>
                      <div
                        className="flex items-center justify-between gap-3 p-3 rounded-md bg-background hover-elevate cursor-pointer"
                        data-testid={`card-ticket-${ticket.id}`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium font-mono">{ticket.ticketNumber}</span>
                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-sm ${priorityColors[ticket.priority]}`}>
                              {ticket.priority}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground truncate mt-0.5">{ticket.description}</p>
                        </div>
                        <span className={`text-[10px] font-medium px-2 py-1 rounded-sm whitespace-nowrap ${statusColors[ticket.status]}`}>
                          {TICKET_STATUS_LABELS[ticket.status]}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {user?.role !== "technician" && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
                <CardTitle className="text-base">Quick Stats</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    <Users className="w-4 h-4 text-muted-foreground" />
                    <span>Clients</span>
                  </div>
                  <span className="font-medium text-sm" data-testid="text-client-count">{clients?.length || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    <Package className="w-4 h-4 text-muted-foreground" />
                    <span>Parts in Catalog</span>
                  </div>
                  <span className="font-medium text-sm">{parts?.length || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <span>Avg. Tickets/Day</span>
                  </div>
                  <span className="font-medium text-sm">
                    {tickets && tickets.length > 0
                      ? Math.round(tickets.length / 7)
                      : 0}
                  </span>
                </div>
              </CardContent>
            </Card>
          )}

          {lowStockParts.length > 0 && (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-destructive" />
                  Low Stock Alert
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {lowStockParts.map((part) => (
                    <div
                      key={part.id}
                      className="flex items-center justify-between p-2 rounded-md bg-destructive/5"
                      data-testid={`alert-part-${part.id}`}
                    >
                      <div>
                        <p className="text-sm font-medium">{part.name}</p>
                        <p className="text-xs text-muted-foreground">{part.sku}</p>
                      </div>
                      <span className="text-sm font-medium text-destructive">
                        {part.quantityInStock} left
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  description,
  accent,
}: {
  title: string;
  value: number | null;
  icon: any;
  description: string;
  accent: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{title}</p>
            {value === null ? (
              <Skeleton className="h-8 w-16 mt-1" />
            ) : (
              <p className="text-3xl font-bold mt-1" data-testid={`stat-${title.toLowerCase().replace(/\s/g, "-")}`}>{value}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">{description}</p>
          </div>
          <div className={`p-2 rounded-md bg-muted ${accent}`}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
