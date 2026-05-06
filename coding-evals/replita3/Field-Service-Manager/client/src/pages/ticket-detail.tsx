import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useRoute, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Clock,
  User,
  Building2,
  MapPin,
  Phone,
  Mail,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import {
  TICKET_STATUS_LABELS,
  PRIORITY_LABELS,
  VALID_TRANSITIONS,
  type Ticket as TicketType,
  type Client,
  type User as UserType,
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

export default function TicketDetailPage() {
  const [, params] = useRoute("/tickets/:id");
  const ticketId = params?.id;
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: ticket, isLoading } = useQuery<TicketType>({
    queryKey: ["/api/tickets", ticketId],
    enabled: !!ticketId,
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
    enabled: user?.role !== "technician",
  });

  const { data: technicians } = useQuery<Omit<UserType, "password">[]>({
    queryKey: ["/api/technicians"],
    enabled: user?.role !== "technician",
  });

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<TicketType>) => {
      const res = await apiRequest("PATCH", `/api/tickets/${ticketId}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets", ticketId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      toast({ title: "Ticket updated" });
    },
    onError: (err: Error) => {
      toast({ title: "Update failed", description: err.message, variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Ticket not found</p>
        <Link href="/tickets">
          <Button variant="secondary" className="mt-4">Back to Tickets</Button>
        </Link>
      </div>
    );
  }

  const client = clients?.find((c) => c.id === ticket.clientId);
  const tech = technicians?.find((t) => t.id === ticket.assignedTechId);
  const nextStatuses = VALID_TRANSITIONS[ticket.status] || [];
  const canTransition = user?.role === "org_admin" || user?.role === "dispatcher" || user?.role === "technician";
  const canAssign = user?.role === "org_admin" || user?.role === "dispatcher";

  const totalCost = parseFloat(ticket.totalLaborCost || "0") + parseFloat(ticket.totalPartsCost || "0");

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Link href="/tickets">
          <Button variant="secondary" size="icon" data-testid="button-back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold font-mono" data-testid="text-ticket-number">{ticket.ticketNumber}</h1>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-sm ${priorityColors[ticket.priority]}`}>
              {ticket.priority} - {PRIORITY_LABELS[ticket.priority]}
            </span>
            {ticket.isSelfAssigned && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-sm bg-chart-5/10 text-chart-5">
                Self-assigned
              </span>
            )}
          </div>
        </div>
        <span className={`text-sm font-medium px-3 py-1.5 rounded-md ${statusColors[ticket.status]}`}>
          {TICKET_STATUS_LABELS[ticket.status]}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed" data-testid="text-ticket-description">{ticket.description}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Ticket Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground block text-xs">Service Type</span>
                  <span className="font-medium">{ticket.serviceType}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">Est. Duration</span>
                  <span className="font-medium">{ticket.estimatedDuration ? `${ticket.estimatedDuration} hrs` : "Not set"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">Scheduled</span>
                  <span className="font-medium">
                    {ticket.scheduledDate
                      ? new Date(ticket.scheduledDate).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Not scheduled"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">Created</span>
                  <span className="font-medium">
                    {new Date(ticket.createdAt).toLocaleString("en-IN", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>

              {user?.role !== "technician" && (
                <>
                  <Separator />
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground block text-xs">Labor Cost</span>
                      <span className="font-medium">
                        {formatINR(parseFloat(ticket.totalLaborCost || "0"))}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-xs">Parts Cost</span>
                      <span className="font-medium">
                        {formatINR(parseFloat(ticket.totalPartsCost || "0"))}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {canTransition && nextStatuses.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Update Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm text-muted-foreground">Move to:</span>
                  {nextStatuses.map((status) => (
                    <Button
                      key={status}
                      variant="secondary"
                      size="sm"
                      onClick={() => updateMutation.mutate({ status } as any)}
                      disabled={updateMutation.isPending}
                      data-testid={`button-status-${status}`}
                    >
                      <ChevronRight className="w-3 h-3 mr-1" />
                      {TICKET_STATUS_LABELS[status]}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {client && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="w-4 h-4" />
                  Client
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="font-medium" data-testid="text-client-name">{client.name}</p>
                {client.contactPerson && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <User className="w-3.5 h-3.5" />
                    <span>{client.contactPerson}</span>
                  </div>
                )}
                {client.phone && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="w-3.5 h-3.5" />
                    <span>{client.phone}</span>
                  </div>
                )}
                {client.email && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="w-3.5 h-3.5" />
                    <span>{client.email}</span>
                  </div>
                )}
                {client.address && (
                  <div className="flex items-start gap-2 text-muted-foreground">
                    <MapPin className="w-3.5 h-3.5 mt-0.5" />
                    <span>{client.address}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-4 h-4" />
                Assigned Technician
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tech ? (
                <div className="space-y-2 text-sm">
                  <p className="font-medium" data-testid="text-tech-name">{tech.fullName}</p>
                  {tech.phone && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="w-3.5 h-3.5" />
                      <span>{tech.phone}</span>
                    </div>
                  )}
                  {tech.email && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="w-3.5 h-3.5" />
                      <span>{tech.email}</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Unassigned</p>
              )}
              {canAssign && (
                <div className="mt-3">
                  <Select
                    value={ticket.assignedTechId?.toString() || ""}
                    onValueChange={(v) => updateMutation.mutate({ assignedTechId: parseInt(v) } as any)}
                  >
                    <SelectTrigger className="w-full" data-testid="select-assign-tech">
                      <SelectValue placeholder="Reassign..." />
                    </SelectTrigger>
                    <SelectContent>
                      {technicians?.map((t) => (
                        <SelectItem key={t.id} value={t.id.toString()}>{t.fullName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </CardContent>
          </Card>

          {ticket.rating && user?.role !== "technician" && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Customer Rating</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-1 mb-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span
                      key={star}
                      className={`text-lg ${star <= ticket.rating! ? "text-chart-5" : "text-muted"}`}
                    >
                      *
                    </span>
                  ))}
                  <span className="text-sm font-medium ml-1">{ticket.rating}/5</span>
                </div>
                {ticket.ratingComment && (
                  <p className="text-sm text-muted-foreground mt-1">{ticket.ratingComment}</p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function formatINR(amount: number): string {
  if (amount === 0) return "\u20B90";
  const parts = amount.toFixed(2).split(".");
  let intPart = parts[0];
  const decPart = parts[1];
  const lastThree = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  const formatted = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + (rest ? "," : "") + lastThree;
  return `\u20B9${formatted}`;
}
