import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Case } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Search,
  Briefcase,
  Calendar,
  ArrowUpDown,
  Filter,
} from "lucide-react";

const createCaseSchema = z.object({
  name: z.string().min(1, "Case name is required"),
  targetEntity: z.string().min(1, "Target entity is required"),
  entityType: z.string().min(1, "Entity type is required"),
  investigationType: z.string().min(1, "Investigation type is required"),
  priority: z.enum(["critical", "high", "standard", "low"]),
  deadline: z.string().optional(),
  notes: z.string().optional(),
});

type CreateCaseForm = z.infer<typeof createCaseSchema>;

const ENTITY_TYPES = [
  "Public Company",
  "Private Company",
  "Individual",
  "Fund",
  "Trust",
  "Partnership",
  "Government Entity",
  "NGO",
];

const INVESTIGATION_TYPES = [
  "Pre-Investment Due Diligence",
  "Compliance Review",
  "Fraud Investigation",
  "KYC/AML Check",
  "Regulatory Filing Review",
  "Financial Audit",
  "Background Verification",
  "Risk Assessment",
];

function getPriorityVariant(priority: string) {
  switch (priority) {
    case "critical":
      return "destructive";
    case "high":
      return "default";
    case "standard":
      return "secondary";
    case "low":
      return "outline";
    default:
      return "secondary";
  }
}

function getStatusColor(status: string) {
  switch (status) {
    case "open":
      return "bg-blue-500/10 text-blue-700 dark:text-blue-400";
    case "in_progress":
      return "bg-amber-500/10 text-amber-700 dark:text-amber-400";
    case "review":
      return "bg-purple-500/10 text-purple-700 dark:text-purple-400";
    case "closed":
      return "bg-green-500/10 text-green-700 dark:text-green-400";
    default:
      return "";
  }
}

function formatStatus(status: string) {
  return status
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function formatDeadline(deadline: string | Date | null) {
  if (!deadline) return "No deadline";
  const d = new Date(deadline);
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

  const formatted = d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (days < 0) return `${formatted} (Overdue)`;
  if (days === 0) return `${formatted} (Today)`;
  if (days <= 7) return `${formatted} (${days}d left)`;
  return formatted;
}

export default function CasesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<"name" | "createdAt" | "deadline" | "priority">("createdAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  const casesQuery = useQuery<Case[]>({
    queryKey: ["/api/cases"],
  });

  const form = useForm<CreateCaseForm>({
    resolver: zodResolver(createCaseSchema),
    defaultValues: {
      name: "",
      targetEntity: "",
      entityType: "",
      investigationType: "",
      priority: "standard",
      deadline: "",
      notes: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateCaseForm) => {
      const payload: Record<string, unknown> = {
        name: data.name,
        targetEntity: data.targetEntity,
        entityType: data.entityType,
        investigationType: data.investigationType,
        priority: data.priority,
        notes: data.notes || null,
        deadline: data.deadline ? new Date(data.deadline).toISOString() : null,
      };
      const res = await apiRequest("POST", "/api/cases", payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
      setDialogOpen(false);
      form.reset();
      toast({ title: "Case created", description: "New investigation case has been created." });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create case", description: error.message, variant: "destructive" });
    },
  });

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const priorityOrder: Record<string, number> = { critical: 0, high: 1, standard: 2, low: 3 };

  const filteredCases = useMemo(() => {
    if (!casesQuery.data) return [];
    let result = [...casesQuery.data];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.targetEntity.toLowerCase().includes(q) ||
          c.entityType.toLowerCase().includes(q)
      );
    }

    if (statusFilter !== "all") {
      result = result.filter((c) => c.status === statusFilter);
    }
    if (priorityFilter !== "all") {
      result = result.filter((c) => c.priority === priorityFilter);
    }

    result.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "createdAt":
          cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        case "deadline":
          cmp = (a.deadline ? new Date(a.deadline).getTime() : Infinity) - (b.deadline ? new Date(b.deadline).getTime() : Infinity);
          break;
        case "priority":
          cmp = (priorityOrder[a.priority] ?? 2) - (priorityOrder[b.priority] ?? 2);
          break;
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });

    return result;
  }, [casesQuery.data, searchQuery, statusFilter, priorityFilter, sortField, sortDirection]);

  const canCreateCase = user?.role !== "viewer";

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">
            Cases
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage investigation cases and due diligence workflows
          </p>
        </div>
        {canCreateCase && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-case">
                <Plus />
                New Case
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create New Case</DialogTitle>
                <DialogDescription>
                  Set up a new investigation case for due diligence analysis.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit((data) => createMutation.mutate(data))}
                  className="space-y-4"
                >
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Case Name</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Acme Corp Acquisition" data-testid="input-case-name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="targetEntity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Target Entity</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Acme Corp Ltd." data-testid="input-target-entity" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="entityType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Entity Type</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-entity-type">
                                <SelectValue placeholder="Select type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {ENTITY_TYPES.map((type) => (
                                <SelectItem key={type} value={type}>
                                  {type}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="investigationType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Investigation Type</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-investigation-type">
                                <SelectValue placeholder="Select type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {INVESTIGATION_TYPES.map((type) => (
                                <SelectItem key={type} value={type}>
                                  {type}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="priority"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Priority</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-priority">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="critical">Critical</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                              <SelectItem value="standard">Standard</SelectItem>
                              <SelectItem value="low">Low</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="deadline"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Deadline</FormLabel>
                          <FormControl>
                            <Input type="date" data-testid="input-deadline" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Additional context or instructions..."
                            data-testid="input-notes"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDialogOpen(false)}
                      data-testid="button-cancel-create"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={createMutation.isPending}
                      data-testid="button-submit-create"
                    >
                      {createMutation.isPending ? "Creating..." : "Create Case"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4">
          <CardTitle className="text-base font-medium">
            All Cases
          </CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search cases..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-48"
                data-testid="input-search-cases"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36" data-testid="select-filter-status">
                <Filter className="w-3.5 h-3.5 mr-1.5" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="review">Review</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-36" data-testid="select-filter-priority">
                <Filter className="w-3.5 h-3.5 mr-1.5" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priority</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="standard">Standard</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {casesQuery.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : casesQuery.isError ? (
            <div className="text-center py-12 text-muted-foreground" data-testid="text-error-cases">
              Failed to load cases. Please try again.
            </div>
          ) : filteredCases.length === 0 ? (
            <div className="text-center py-12" data-testid="text-empty-cases">
              <Briefcase className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">
                {casesQuery.data?.length === 0
                  ? "No cases yet. Create your first investigation case."
                  : "No cases match your filters."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <button
                      onClick={() => toggleSort("name")}
                      className="flex items-center gap-1 text-left"
                      data-testid="button-sort-name"
                    >
                      Case Name
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>Target Entity</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>
                    <button
                      onClick={() => toggleSort("priority")}
                      className="flex items-center gap-1 text-left"
                      data-testid="button-sort-priority"
                    >
                      Priority
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>
                    <button
                      onClick={() => toggleSort("deadline")}
                      className="flex items-center gap-1 text-left"
                      data-testid="button-sort-deadline"
                    >
                      Deadline
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      onClick={() => toggleSort("createdAt")}
                      className="flex items-center gap-1 text-left"
                      data-testid="button-sort-created"
                    >
                      Created
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCases.map((c) => (
                  <TableRow
                    key={c.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/cases/${c.id}`)}
                    data-testid={`row-case-${c.id}`}
                  >
                    <TableCell className="font-medium" data-testid={`text-case-name-${c.id}`}>
                      {c.name}
                    </TableCell>
                    <TableCell className="text-muted-foreground" data-testid={`text-case-entity-${c.id}`}>
                      {c.targetEntity}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs">
                      {c.investigationType}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={getPriorityVariant(c.priority)}
                        className="no-default-active-elevate"
                        data-testid={`badge-priority-${c.id}`}
                      >
                        {c.priority.charAt(0).toUpperCase() + c.priority.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${getStatusColor(c.status)}`}
                        data-testid={`text-status-${c.id}`}
                      >
                        {formatStatus(c.status)}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDeadline(c.deadline)}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(c.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
