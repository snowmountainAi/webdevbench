import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Workspace, User, CreditLedgerEntry } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Building2,
  Users,
  CreditCard,
  Save,
  UserPlus,
  Sliders,
} from "lucide-react";

const workspaceFormSchema = z.object({
  firmName: z.string().min(1, "Firm name is required"),
  sebiRegistration: z
    .string()
    .regex(/^INZ\d{9}$/, "Must be INZ followed by 9 digits"),
  primaryContact: z.string().min(1, "Primary contact is required"),
  complianceOfficerEmail: z.string().email("Valid email required"),
  logo: z.string().optional(),
});

const inviteUserSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Valid email required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum([
    "firm_admin",
    "lead_analyst",
    "junior_analyst",
    "compliance_officer",
    "viewer",
  ]),
});

const riskWeightSchema = z.object({
  financial: z.number().min(0).max(1),
  regulatory: z.number().min(0).max(1),
  reputation: z.number().min(0).max(1),
  operational: z.number().min(0).max(1),
});

type WorkspaceFormData = z.infer<typeof workspaceFormSchema>;
type InviteUserFormData = z.infer<typeof inviteUserSchema>;

function roleBadgeVariant(role: string) {
  switch (role) {
    case "firm_admin":
      return "default";
    case "lead_analyst":
      return "secondary";
    case "compliance_officer":
      return "outline";
    default:
      return "outline";
  }
}

function roleLabel(role: string) {
  const labels: Record<string, string> = {
    firm_admin: "Admin",
    lead_analyst: "Lead Analyst",
    junior_analyst: "Junior Analyst",
    compliance_officer: "Compliance",
    viewer: "Viewer",
  };
  return labels[role] || role;
}

export default function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const isAdmin = user?.role === "firm_admin";

  const workspaceQuery = useQuery<Workspace>({
    queryKey: ["/api/workspace"],
  });

  const usersQuery = useQuery<User[]>({
    queryKey: ["/api/workspace/users"],
  });

  const creditHistoryQuery = useQuery<CreditLedgerEntry[]>({
    queryKey: ["/api/workspace/credits"],
  });

  const workspaceForm = useForm<WorkspaceFormData>({
    resolver: zodResolver(workspaceFormSchema),
    defaultValues: {
      firmName: "",
      sebiRegistration: "",
      primaryContact: "",
      complianceOfficerEmail: "",
      logo: "",
    },
    values: workspaceQuery.data
      ? {
          firmName: workspaceQuery.data.firmName,
          sebiRegistration: workspaceQuery.data.sebiRegistration,
          primaryContact: workspaceQuery.data.primaryContact,
          complianceOfficerEmail: workspaceQuery.data.complianceOfficerEmail,
          logo: workspaceQuery.data.logo || "",
        }
      : undefined,
  });

  const inviteForm = useForm<InviteUserFormData>({
    resolver: zodResolver(inviteUserSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      role: "junior_analyst",
    },
  });

  const updateWorkspaceMutation = useMutation({
    mutationFn: async (data: WorkspaceFormData) => {
      await apiRequest("PATCH", "/api/workspace", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/workspace"] });
      toast({ title: "Workspace settings updated" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update settings",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const inviteUserMutation = useMutation({
    mutationFn: async (data: InviteUserFormData) => {
      await apiRequest("POST", "/api/workspace/users", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/workspace/users"] });
      setInviteDialogOpen(false);
      inviteForm.reset();
      toast({ title: "User invited successfully" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to invite user",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: number; role: string }) => {
      await apiRequest("PATCH", `/api/workspace/users/${userId}`, { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/workspace/users"] });
      toast({ title: "User role updated" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update role",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (workspaceQuery.isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold" data-testid="text-page-title">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your workspace, team, and credits
        </p>
      </div>

      <Tabs defaultValue="workspace">
        <TabsList>
          <TabsTrigger value="workspace" data-testid="tab-workspace">
            <Building2 className="mr-1 h-4 w-4" />
            Workspace
          </TabsTrigger>
          <TabsTrigger value="users" data-testid="tab-users">
            <Users className="mr-1 h-4 w-4" />
            Users
          </TabsTrigger>
          <TabsTrigger value="credits" data-testid="tab-credits">
            <CreditCard className="mr-1 h-4 w-4" />
            Credits
          </TabsTrigger>
        </TabsList>

        <TabsContent value="workspace" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Workspace Settings</CardTitle>
              <CardDescription>
                Update your firm details and configuration
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...workspaceForm}>
                <form
                  onSubmit={workspaceForm.handleSubmit((data) =>
                    updateWorkspaceMutation.mutate(data)
                  )}
                  className="space-y-4"
                >
                  <FormField
                    control={workspaceForm.control}
                    name="firmName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Firm Name</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            disabled={!isAdmin}
                            data-testid="input-firm-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={workspaceForm.control}
                    name="sebiRegistration"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>SEBI Registration Number</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="INZ000000000"
                            disabled={!isAdmin}
                            data-testid="input-sebi-registration"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={workspaceForm.control}
                    name="primaryContact"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Primary Contact</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            disabled={!isAdmin}
                            data-testid="input-primary-contact"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={workspaceForm.control}
                    name="complianceOfficerEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Compliance Officer Email</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="email"
                            disabled={!isAdmin}
                            data-testid="input-compliance-email"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {isAdmin && (
                    <Button
                      type="submit"
                      disabled={updateWorkspaceMutation.isPending}
                      data-testid="button-save-workspace"
                    >
                      <Save className="mr-1" />
                      {updateWorkspaceMutation.isPending
                        ? "Saving..."
                        : "Save Changes"}
                    </Button>
                  )}
                </form>
              </Form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle className="text-base">Risk Weights</CardTitle>
                  <CardDescription>
                    Configure how risk dimensions are weighted in composite scores
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {workspaceQuery.data?.riskWeights ? (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {["financial", "regulatory", "reputation", "operational"].map(
                    (dimension) => {
                      const weights = workspaceQuery.data?.riskWeights as Record<
                        string,
                        number
                      >;
                      const value = weights?.[dimension] ?? 0.25;
                      return (
                        <div key={dimension}>
                          <label className="text-sm font-medium capitalize block mb-1">
                            {dimension}
                          </label>
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              step="0.05"
                              min="0"
                              max="1"
                              defaultValue={value}
                              disabled={!isAdmin}
                              className="w-20"
                              data-testid={`input-weight-${dimension}`}
                            />
                            <span className="text-sm text-muted-foreground">
                              ({Math.round(value * 100)}%)
                            </span>
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Default weights applied (25% each)
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle className="text-base">Team Members</CardTitle>
                  <CardDescription>
                    Manage users and their roles in your workspace
                  </CardDescription>
                </div>
                {isAdmin && (
                  <Button
                    size="sm"
                    onClick={() => setInviteDialogOpen(true)}
                    data-testid="button-invite-user"
                  >
                    <UserPlus className="mr-1" />
                    Invite User
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {usersQuery.isLoading ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (usersQuery.data || []).length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Users className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground" data-testid="text-no-users">
                    No team members found
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Username</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      {isAdmin && <TableHead className="text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(usersQuery.data || []).map((u) => (
                      <TableRow key={u.id} data-testid={`row-user-${u.id}`}>
                        <TableCell className="font-medium" data-testid={`text-username-${u.id}`}>
                          {u.username}
                        </TableCell>
                        <TableCell className="text-muted-foreground" data-testid={`text-email-${u.id}`}>
                          {u.email}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={roleBadgeVariant(u.role)}
                            data-testid={`badge-role-${u.id}`}
                          >
                            {roleLabel(u.role)}
                          </Badge>
                        </TableCell>
                        {isAdmin && (
                          <TableCell className="text-right">
                            {u.id !== user?.id && (
                              <Select
                                value={u.role}
                                onValueChange={(role) =>
                                  updateRoleMutation.mutate({
                                    userId: u.id,
                                    role,
                                  })
                                }
                              >
                                <SelectTrigger
                                  className="w-[160px] ml-auto"
                                  data-testid={`select-role-${u.id}`}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="firm_admin">Admin</SelectItem>
                                  <SelectItem value="lead_analyst">
                                    Lead Analyst
                                  </SelectItem>
                                  <SelectItem value="junior_analyst">
                                    Junior Analyst
                                  </SelectItem>
                                  <SelectItem value="compliance_officer">
                                    Compliance
                                  </SelectItem>
                                  <SelectItem value="viewer">Viewer</SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="credits" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Credit Balance</CardTitle>
              <CardDescription>
                Current workspace credit balance and usage history
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold" data-testid="text-credit-balance">
                {workspaceQuery.data?.credits?.toLocaleString("en-IN") ?? 0}
              </div>
              <p className="text-sm text-muted-foreground mt-1">Credits remaining</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Credit History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {creditHistoryQuery.isLoading ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (creditHistoryQuery.data || []).length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <CreditCard className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground" data-testid="text-no-credits">
                    No credit transactions yet
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Change</TableHead>
                      <TableHead>Balance After</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(creditHistoryQuery.data || []).map((entry) => (
                      <TableRow
                        key={entry.id}
                        data-testid={`row-credit-${entry.id}`}
                      >
                        <TableCell className="text-sm" data-testid={`text-credit-date-${entry.id}`}>
                          {entry.createdAt
                            ? new Date(entry.createdAt).toLocaleString()
                            : "—"}
                        </TableCell>
                        <TableCell className="text-sm font-medium" data-testid={`text-credit-action-${entry.id}`}>
                          {entry.action}
                        </TableCell>
                        <TableCell>
                          <span
                            className={
                              entry.creditsChange < 0
                                ? "text-destructive font-medium"
                                : "text-green-600 dark:text-green-400 font-medium"
                            }
                            data-testid={`text-credit-change-${entry.id}`}
                          >
                            {entry.creditsChange > 0
                              ? `+${entry.creditsChange}`
                              : entry.creditsChange}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm" data-testid={`text-credit-balance-${entry.id}`}>
                          {entry.balanceAfter.toLocaleString("en-IN")}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              entry.status === "completed"
                                ? "secondary"
                                : entry.status === "refunded"
                                ? "outline"
                                : "destructive"
                            }
                            data-testid={`badge-credit-status-${entry.id}`}
                          >
                            {entry.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite User</DialogTitle>
            <DialogDescription>
              Add a new team member to your workspace
            </DialogDescription>
          </DialogHeader>
          <Form {...inviteForm}>
            <form
              onSubmit={inviteForm.handleSubmit((data) =>
                inviteUserMutation.mutate(data)
              )}
              className="space-y-4"
            >
              <FormField
                control={inviteForm.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        data-testid="input-invite-username"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={inviteForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        data-testid="input-invite-email"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={inviteForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        data-testid="input-invite-password"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={inviteForm.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-invite-role">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="firm_admin">Admin</SelectItem>
                        <SelectItem value="lead_analyst">Lead Analyst</SelectItem>
                        <SelectItem value="junior_analyst">Junior Analyst</SelectItem>
                        <SelectItem value="compliance_officer">Compliance Officer</SelectItem>
                        <SelectItem value="viewer">Viewer</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => setInviteDialogOpen(false)}
                  data-testid="button-cancel-invite"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={inviteUserMutation.isPending}
                  data-testid="button-submit-invite"
                >
                  {inviteUserMutation.isPending ? "Inviting..." : "Invite User"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
