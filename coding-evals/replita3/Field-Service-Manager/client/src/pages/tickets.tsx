import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import {
  Plus,
  Search,
  Filter,
  Ticket,
  Clock,
  AlertTriangle,
} from "lucide-react";
import {
  TICKET_STATUS_LABELS,
  PRIORITY_LABELS,
  PRIORITIES,
  SERVICE_TYPES,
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

export default function TicketsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [showCreate, setShowCreate] = useState(false);

  const { data: tickets, isLoading } = useQuery<TicketType[]>({
    queryKey: ["/api/tickets"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
    enabled: user?.role !== "technician",
  });

  const { data: technicians } = useQuery<Omit<UserType, "password">[]>({
    queryKey: ["/api/technicians"],
    enabled: user?.role !== "technician",
  });

  const filtered = tickets?.filter((t) => {
    if (search && !t.ticketNumber.toLowerCase().includes(search.toLowerCase()) && !t.description.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    if (filterPriority !== "all" && t.priority !== filterPriority) return false;
    return true;
  }) || [];

  const canCreate = user?.role === "org_admin" || user?.role === "dispatcher";

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-tickets-title">Service Tickets</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage and track all service tickets
          </p>
        </div>
        {canCreate && (
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-ticket">
                <Plus className="w-4 h-4 mr-2" />
                New Ticket
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create Service Ticket</DialogTitle>
              </DialogHeader>
              <CreateTicketForm
                clients={clients || []}
                technicians={technicians || []}
                onSuccess={() => setShowCreate(false)}
              />
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search tickets..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-search-tickets"
          />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[160px]" data-testid="select-filter-status">
            <Filter className="w-3.5 h-3.5 mr-2" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.entries(TICKET_STATUS_LABELS).map(([val, label]) => (
              <SelectItem key={val} value={val}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterPriority} onValueChange={setFilterPriority}>
          <SelectTrigger className="w-[140px]" data-testid="select-filter-priority">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priorities</SelectItem>
            {PRIORITIES.map((p) => (
              <SelectItem key={p} value={p}>{p} - {PRIORITY_LABELS[p]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Ticket className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-40" />
            <h3 className="font-medium">No tickets found</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {search || filterStatus !== "all" || filterPriority !== "all"
                ? "Try adjusting your filters"
                : "Create your first service ticket to get started"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((ticket) => (
            <TicketRow key={ticket.id} ticket={ticket} clients={clients} technicians={technicians} />
          ))}
        </div>
      )}
    </div>
  );
}

function TicketRow({
  ticket,
  clients,
  technicians,
}: {
  ticket: TicketType;
  clients?: Client[];
  technicians?: Omit<UserType, "password">[];
}) {
  const client = clients?.find((c) => c.id === ticket.clientId);
  const tech = technicians?.find((t) => t.id === ticket.assignedTechId);

  return (
    <Link href={`/tickets/${ticket.id}`}>
      <Card className="hover-elevate cursor-pointer" data-testid={`card-ticket-${ticket.id}`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-sm font-medium">{ticket.ticketNumber}</span>
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-sm ${priorityColors[ticket.priority]}`}>
                  {ticket.priority} - {PRIORITY_LABELS[ticket.priority]}
                </span>
                {ticket.priority === "P1" && !["completed", "invoiced", "closed"].includes(ticket.status) && (
                  <AlertTriangle className="w-3.5 h-3.5 text-destructive" />
                )}
              </div>
              <p className="text-sm mt-1 truncate">{ticket.description}</p>
              <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground flex-wrap">
                {client && <span>{client.name}</span>}
                {tech && <span>Tech: {tech.fullName}</span>}
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {ticket.scheduledDate
                    ? new Date(ticket.scheduledDate).toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" })
                    : "Not scheduled"}
                </span>
              </div>
            </div>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-md whitespace-nowrap ${statusColors[ticket.status]}`}>
              {TICKET_STATUS_LABELS[ticket.status]}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function CreateTicketForm({
  clients,
  technicians,
  onSuccess,
}: {
  clients: Client[];
  technicians: Omit<UserType, "password">[];
  onSuccess: () => void;
}) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    clientId: "",
    serviceType: "",
    priority: "P3",
    description: "",
    scheduledDate: "",
    estimatedDuration: "",
    assignedTechId: "",
    status: "submitted",
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/tickets", {
        ...data,
        clientId: parseInt(data.clientId),
        assignedTechId: data.assignedTechId ? parseInt(data.assignedTechId) : null,
        scheduledDate: data.scheduledDate ? new Date(data.scheduledDate).toISOString() : null,
        estimatedDuration: data.estimatedDuration || null,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      toast({ title: "Ticket created successfully" });
      onSuccess();
    },
    onError: (err: Error) => {
      toast({ title: "Failed to create ticket", description: err.message, variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.clientId || !formData.serviceType || !formData.description) {
      toast({ title: "Please fill in required fields", variant: "destructive" });
      return;
    }
    createMutation.mutate(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Client *</Label>
          <Select value={formData.clientId} onValueChange={(v) => setFormData({ ...formData, clientId: v })}>
            <SelectTrigger data-testid="select-client">
              <SelectValue placeholder="Select client" />
            </SelectTrigger>
            <SelectContent>
              {clients.map((c) => (
                <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Service Type *</Label>
          <Select value={formData.serviceType} onValueChange={(v) => setFormData({ ...formData, serviceType: v })}>
            <SelectTrigger data-testid="select-service-type">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              {SERVICE_TYPES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Priority</Label>
          <Select value={formData.priority} onValueChange={(v) => setFormData({ ...formData, priority: v })}>
            <SelectTrigger data-testid="select-priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORITIES.map((p) => (
                <SelectItem key={p} value={p}>{p} - {PRIORITY_LABELS[p]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Assign Technician</Label>
          <Select value={formData.assignedTechId} onValueChange={(v) => setFormData({ ...formData, assignedTechId: v })}>
            <SelectTrigger data-testid="select-technician">
              <SelectValue placeholder="Unassigned" />
            </SelectTrigger>
            <SelectContent>
              {technicians.map((t) => (
                <SelectItem key={t.id} value={t.id.toString()}>{t.fullName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Scheduled Date</Label>
          <Input
            type="datetime-local"
            value={formData.scheduledDate}
            onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
            data-testid="input-scheduled-date"
          />
        </div>
        <div className="space-y-2">
          <Label>Est. Duration (hrs)</Label>
          <Input
            type="number"
            step="0.5"
            min="0.5"
            value={formData.estimatedDuration}
            onChange={(e) => setFormData({ ...formData, estimatedDuration: e.target.value })}
            placeholder="e.g. 2.5"
            data-testid="input-duration"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Description *</Label>
        <Textarea
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Describe the service required..."
          className="min-h-[80px]"
          data-testid="input-description"
        />
      </div>

      <Button type="submit" className="w-full" disabled={createMutation.isPending} data-testid="button-submit-ticket">
        {createMutation.isPending ? "Creating..." : "Create Ticket"}
      </Button>
    </form>
  );
}
