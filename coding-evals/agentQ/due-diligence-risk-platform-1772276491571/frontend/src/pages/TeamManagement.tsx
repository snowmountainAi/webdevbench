import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users as UsersIcon,
  Search,
  CheckCircle2,
  XCircle,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/auth";
import { api } from "@/api";
import { ROLES } from "@/constants";
import { useTranslation } from "@/lib/i18n";
import { useError } from "@/contexts/ErrorContext";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface Member {
  id: string;
  userId?: string;
  email: string;
  name: string;
  avatar_url?: string;
  avatarUrl?: string;
  role: string;
  status: string;
  created_at?: string;
  joinedAt?: string;
  desired_role?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

const allRoles = [
  { value: ROLES.FIRM_ADMIN, label: "Firm Admin" },
  { value: ROLES.LEAD_ANALYST, label: "Lead Analyst" },
  { value: ROLES.JUNIOR_ANALYST, label: "Junior Analyst" },
  { value: ROLES.COMPLIANCE_OFFICER, label: "Compliance Officer" },
  { value: ROLES.VIEWER, label: "Viewer" },
];

function getInitials(name?: string): string {
  if (!name) return "U";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getStatusBadge(status: string) {
  switch (status) {
    case "active":
      return <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/15">Active</Badge>;
    case "suspended":
      return <Badge className="bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/15">Suspended</Badge>;
    case "pending":
      return <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/15">Pending</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function TeamManagement() {
  const { authState } = useAuth();
  const { t } = useTranslation();
  const { showError } = useError();

  const [members, setMembers] = useState<Member[]>([]);
  const [pendingMembers, setPendingMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  // Approve dialog
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [approvingMember, setApprovingMember] = useState<Member | null>(null);
  const [approveRole, setApproveRole] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Reject confirm
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectingMember, setRejectingMember] = useState<Member | null>(null);

  const currentUserId = authState.workspaceUser?.id ?? authState.user?.id ?? "";

  // ─────────────────────────────────────────────────────────────────────────
  // FETCH DATA
  // ─────────────────────────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [membersRes, pendingRes] = await Promise.all([
        api<{ members: Member[] }>("/data/workspace/members"),
        api<{ members: Member[] }>("/data/workspace/pending-members"),
      ]);
      setMembers(membersRes?.members ?? []);
      setPendingMembers(pendingRes?.members ?? []);
    } catch (error) {
      showError(error, "GET /workspace/members & /workspace/pending-members");
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // ─────────────────────────────────────────────────────────────────────────
  // ACTIONS
  // ─────────────────────────────────────────────────────────────────────────

  const handleApprove = async () => {
    if (!approvingMember || !approveRole) return;
    setActionLoading(true);
    try {
      await api(`/data/workspace/members/${approvingMember.id}/approve`, undefined, {
        method: "POST",
        body: JSON.stringify({ role: approveRole }),
      });
      toast.success(t("team.member_approved"));
      setApproveDialogOpen(false);
      setApprovingMember(null);
      void fetchData();
    } catch (error) {
      showError(error, `POST /workspace/members/${approvingMember.id}/approve`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectingMember) return;
    setActionLoading(true);
    try {
      await api(`/data/workspace/members/${rejectingMember.id}/status`, undefined, {
        method: "PUT",
        body: JSON.stringify({ status: "removed" }),
      });
      toast.success(t("team.member_rejected"));
      setRejectDialogOpen(false);
      setRejectingMember(null);
      void fetchData();
    } catch (error) {
      showError(error, `PUT /workspace/members/${rejectingMember.id}/status`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRoleChange = async (memberId: string, newRole: string) => {
    try {
      await api(`/data/workspace/members/${memberId}/role`, undefined, {
        method: "PUT",
        body: JSON.stringify({ role: newRole }),
      });
      toast.success(t("team.role_updated"));
      void fetchData();
    } catch (error) {
      showError(error, `PUT /workspace/members/${memberId}/role`);
    }
  };

  const handleStatusToggle = async (member: Member) => {
    const newStatus = member.status === "active" ? "suspended" : "active";
    try {
      await api(`/data/workspace/members/${member.id}/status`, undefined, {
        method: "PUT",
        body: JSON.stringify({ status: newStatus }),
      });
      toast.success(t("team.status_updated"));
      void fetchData();
    } catch (error) {
      showError(error, `PUT /workspace/members/${member.id}/status`);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // FILTERED MEMBERS
  // ─────────────────────────────────────────────────────────────────────────

  const filteredMembers = members.filter((m) => {
    const matchesSearch =
      !search ||
      (m.name ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (m.email ?? "").toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter === "all" || m.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="space-y-8">
        {/* Pending Members Section */}
        <AnimatePresence>
          {pendingMembers.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-4"
            >
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-amber-400" />
                <h2 className="text-lg font-semibold text-foreground">
                  {t("team.pending_requests")}
                </h2>
                <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20">
                  {pendingMembers.length}
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingMembers.map((member) => (
                  <motion.div
                    key={member.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar className="w-10 h-10">
                        <AvatarFallback className="bg-amber-500/10 text-amber-400 text-sm">
                          {getInitials(member.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground text-sm truncate">
                          {member.name || "Unknown"}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {member.email}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-[10px]">
                            {member.desired_role ?? "viewer"}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground">
                            {formatDate(member.created_at ?? member.joinedAt ?? "")}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 mt-4">
                      <Button
                        size="sm"
                        onClick={() => {
                          setApprovingMember(member);
                          setApproveRole(member.desired_role ?? "viewer");
                          setApproveDialogOpen(true);
                        }}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        {t("btn.approve")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRejectingMember(member);
                          setRejectDialogOpen(true);
                        }}
                        className="flex-1 border-red-500/30 text-red-400 hover:bg-red-500/10 text-xs"
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" />
                        {t("btn.reject")}
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Members Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="space-y-4"
        >
          <div className="flex items-center gap-3">
            <UsersIcon className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">
              {t("team.active_members")}
            </h2>
            <Badge variant="secondary">{members.length}</Badge>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("common.search")}
                className="pl-10"
              />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder={t("team.filter_role")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("team.all_roles")}</SelectItem>
                {allRoles.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Members table */}
          <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("common.email")}</TableHead>
                  <TableHead>{t("common.role")}</TableHead>
                  <TableHead>{t("common.status")}</TableHead>
                  <TableHead>{t("team.joined")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      {t("common.no_data")}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMembers.map((member) => {
                    const isSelf = (member.userId ?? member.id) === currentUserId;

                    return (
                      <TableRow key={member.id} className="group">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="w-8 h-8">
                              <AvatarFallback className="bg-primary/10 text-primary text-xs">
                                {getInitials(member.name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium text-sm">
                              {member.name || "Unknown"}
                              {isSelf && (
                                <span className="text-xs text-muted-foreground ml-1">
                                  (you)
                                </span>
                              )}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {member.email}
                        </TableCell>
                        <TableCell>
                          {isSelf ? (
                            <Badge variant="outline" className="text-xs">
                              {allRoles.find((r) => r.value === member.role)?.label ?? member.role}
                            </Badge>
                          ) : (
                            <Select
                              value={member.role}
                              onValueChange={(v) => void handleRoleChange(member.id, v)}
                            >
                              <SelectTrigger className="w-40 h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {allRoles.map((r) => (
                                  <SelectItem key={r.value} value={r.value}>
                                    {r.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </TableCell>
                        <TableCell>{getStatusBadge(member.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(member.created_at ?? member.joinedAt ?? "")}
                        </TableCell>
                        <TableCell className="text-right">
                          {isSelf ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled
                                  className="text-xs opacity-40"
                                >
                                  {member.status === "active" ? (
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                  ) : (
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                  )}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t("team.cannot_modify_self")}
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleStatusToggle(member)}
                              className={`text-xs ${
                                member.status === "active"
                                  ? "text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                  : "text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                              }`}
                            >
                              {member.status === "active" ? (
                                <>
                                  <ShieldAlert className="w-3.5 h-3.5 mr-1" />
                                  Suspend
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                                  Activate
                                </>
                              )}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </motion.div>

        {/* Approve Dialog */}
        <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("team.approve_member")}</DialogTitle>
              <DialogDescription>{t("team.select_role")}</DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <div className="flex items-center gap-3 mb-4">
                <Avatar className="w-10 h-10">
                  <AvatarFallback className="bg-primary/10 text-primary">
                    {getInitials(approvingMember?.name)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">{approvingMember?.name}</p>
                  <p className="text-sm text-muted-foreground">{approvingMember?.email}</p>
                </div>
              </div>
              <Select value={approveRole} onValueChange={setApproveRole}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {allRoles.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setApproveDialogOpen(false)}
              >
                {t("btn.cancel")}
              </Button>
              <Button
                onClick={() => void handleApprove()}
                disabled={!approveRole || actionLoading}
                className="bg-emerald-600 hover:bg-emerald-500"
              >
                {actionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  t("btn.approve")
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reject Dialog */}
        <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("btn.reject")}</DialogTitle>
              <DialogDescription>{t("team.confirm_reject")}</DialogDescription>
            </DialogHeader>
            <div className="py-2">
              <div className="flex items-center gap-3">
                <Avatar className="w-10 h-10">
                  <AvatarFallback className="bg-red-500/10 text-red-400">
                    {getInitials(rejectingMember?.name)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">{rejectingMember?.name}</p>
                  <p className="text-sm text-muted-foreground">{rejectingMember?.email}</p>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setRejectDialogOpen(false)}
              >
                {t("btn.cancel")}
              </Button>
              <Button
                variant="destructive"
                onClick={() => void handleReject()}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  t("btn.reject")
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
