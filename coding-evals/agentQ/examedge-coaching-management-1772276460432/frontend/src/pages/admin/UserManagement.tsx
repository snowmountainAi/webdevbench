import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  Plus,
  Search,
  Edit3,
  UserX,
  UserCheck,
  Loader2,
  Users2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/i18n";
import { useUserStore } from "@/stores/userStore";
import type { UserRecord } from "@/stores/userStore";
import { useError } from "@/contexts/ErrorContext";

// ═══════════════════════════════════════════════════════════════════════════════
// Role badge styling
// ═══════════════════════════════════════════════════════════════════════════════

function getRoleBadgeClass(role: string): string {
  switch (role) {
    case "superadmin":
      return "bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-400 border-purple-200 dark:border-purple-800";
    case "teacher":
      return "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400 border-blue-200 dark:border-blue-800";
    case "student":
      return "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-400 border-green-200 dark:border-green-800";
    case "parent":
      return "bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400 border-orange-200 dark:border-orange-800";
    default:
      return "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-400";
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// User Form
// ═══════════════════════════════════════════════════════════════════════════════

interface UserFormProps {
  user?: UserRecord | null;
  branches: { id: number; name: string }[];
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
  isEdit?: boolean;
}

function UserForm({ user, branches, onSubmit, onCancel, isEdit }: UserFormProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [appRole, setAppRole] = useState(user?.appRole ?? "student");
  const [branchId, setBranchId] = useState(user?.branchId ? String(user.branchId) : "none");
  const [preferredLanguage, setPreferredLanguage] = useState(user?.preferredLanguage ?? "en");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || (!isEdit && !email.trim())) return;
    setSubmitting(true);
    const data: Record<string, unknown> = {
      name: name.trim(),
      phone: phone.trim() || undefined,
      preferred_language: preferredLanguage,
      branch_id: branchId !== "none" ? Number(branchId) : null,
    };
    if (!isEdit) {
      data.email = email.trim();
      data.app_role = appRole;
    }
    void onSubmit(data).finally(() => setSubmitting(false));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>{t("users.userName")}</Label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("users.userName")}
          required
        />
      </div>

      <div className="space-y-2">
        <Label>{t("users.userEmail")}</Label>
        <Input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("users.userEmail")}
          type="email"
          required={!isEdit}
          disabled={isEdit}
          className={isEdit ? "opacity-60 cursor-not-allowed" : ""}
        />
      </div>

      <div className="space-y-2">
        <Label>{t("users.userPhone")}</Label>
        <Input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={t("users.userPhone")}
        />
      </div>

      {!isEdit && (
        <div className="space-y-2">
          <Label>{t("users.userRole")}</Label>
          <Select value={appRole} onValueChange={setAppRole}>
            <SelectTrigger>
              <SelectValue placeholder={t("users.selectRole")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="teacher">{t("roles.teacher")}</SelectItem>
              <SelectItem value="student">{t("roles.student")}</SelectItem>
              <SelectItem value="parent">{t("roles.parent")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2">
        <Label>{t("users.userBranch")}</Label>
        <Select value={branchId} onValueChange={setBranchId}>
          <SelectTrigger>
            <SelectValue placeholder={t("users.selectBranch")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">—</SelectItem>
            {branches.map((b) => (
              <SelectItem key={b.id} value={String(b.id)}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>{t("users.userLanguage")}</Label>
        <Select value={preferredLanguage} onValueChange={setPreferredLanguage}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="en">{t("common.english")}</SelectItem>
            <SelectItem value="hi">{t("common.hindi")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DialogFooter className="pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {isEdit ? t("common.save") : t("common.create")}
        </Button>
      </DialogFooter>
    </form>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main Page
// ═══════════════════════════════════════════════════════════════════════════════

export default function UserManagement() {
  const { t } = useTranslation();
  const { showError } = useError();
  const {
    users,
    loading,
    filters,
    branches,
    fetchUsers,
    createUser,
    updateUser,
    deactivateUser,
    activateUser,
    fetchBranches,
    setFilter,
    setSelectedUser,
    selectedUser,
  } = useUserStore();

  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showDeactivate, setShowDeactivate] = useState<UserRecord | null>(null);
  const [searchInput, setSearchInput] = useState("");

  // Load data on mount
  useEffect(() => {
    void fetchUsers();
    void fetchBranches();
  }, [fetchUsers, fetchBranches]);

  // Refetch when filters change
  useEffect(() => {
    void fetchUsers();
  }, [filters.role, filters.branch_id, filters.is_active, filters.search, fetchUsers]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilter("search", searchInput);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, setFilter]);

  const handleCreate = useCallback(async (data: Record<string, unknown>) => {
    try {
      await createUser(data as Parameters<typeof createUser>[0]);
      toast.success(t("users.userCreated"));
      setShowCreate(false);
    } catch (err) {
      showError(err, "POST /admin/users");
    }
  }, [createUser, t, showError]);

  const handleEdit = useCallback(async (data: Record<string, unknown>) => {
    if (!selectedUser) return;
    try {
      await updateUser(selectedUser.id, data as Parameters<typeof updateUser>[1]);
      toast.success(t("users.userUpdated"));
      setShowEdit(false);
      setSelectedUser(null);
    } catch (err) {
      showError(err, `PUT /admin/users/${selectedUser.id}`);
    }
  }, [selectedUser, updateUser, t, showError, setSelectedUser]);

  const handleDeactivate = useCallback(async () => {
    if (!showDeactivate) return;
    try {
      await deactivateUser(showDeactivate.id);
      toast.success(t("users.userDeactivated"));
      setShowDeactivate(null);
    } catch (err) {
      showError(err, `PUT /admin/users/${showDeactivate.id}/deactivate`);
    }
  }, [showDeactivate, deactivateUser, t, showError]);

  const handleActivate = useCallback(async (user: UserRecord) => {
    try {
      await activateUser(user.id);
      toast.success(t("users.userActivated"));
    } catch (err) {
      showError(err, `POST /admin/users/${user.id}/activate`);
    }
  }, [activateUser, t, showError]);

  const openEdit = (user: UserRecord) => {
    setSelectedUser(user);
    setShowEdit(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users2 className="w-7 h-7 text-primary" />
            <span className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
              {t("nav.userManagement")}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {users.length} {t("common.noData") !== t("common.noData") ? "" : "users found"}
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white shadow-lg shadow-indigo-500/25">
          <Plus className="w-4 h-4" />
          {t("users.createUser")}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("common.search") + "..."}
            className="pl-9"
          />
        </div>
        <Select value={filters.role || "all_roles"} onValueChange={(v) => setFilter("role", v === "all_roles" ? "" : v)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder={t("users.selectRole")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all_roles">{t("common.all")} {t("users.userRole")}</SelectItem>
            <SelectItem value="teacher">{t("roles.teacher")}</SelectItem>
            <SelectItem value="student">{t("roles.student")}</SelectItem>
            <SelectItem value="parent">{t("roles.parent")}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filters.branch_id || "all_branches"} onValueChange={(v) => setFilter("branch_id", v === "all_branches" ? "" : v)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder={t("users.selectBranch")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all_branches">{t("common.all")} {t("nav.branches")}</SelectItem>
            {branches.map((b) => (
              <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.is_active || "all_status"} onValueChange={(v) => setFilter("is_active", v === "all_status" ? "" : v)}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder={t("common.status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all_status">{t("common.all")}</SelectItem>
            <SelectItem value="true">{t("common.active")}</SelectItem>
            <SelectItem value="false">{t("common.inactive")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border/50 overflow-hidden bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="font-semibold">{t("common.name")}</TableHead>
              <TableHead className="font-semibold">{t("common.email")}</TableHead>
              <TableHead className="font-semibold">{t("users.userRole")}</TableHead>
              <TableHead className="font-semibold">{t("nav.branches")}</TableHead>
              <TableHead className="font-semibold">{t("common.status")}</TableHead>
              <TableHead className="font-semibold text-right">{t("common.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  {t("common.noData")}
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id} className="group hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium">{user.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{user.email}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`text-xs ${getRoleBadgeClass(user.appRole)}`}>
                      {t(`roles.${user.appRole}`) !== `roles.${user.appRole}` ? t(`roles.${user.appRole}`) : user.appRole}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{user.branchName ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={user.isActive ? "default" : "secondary"} className={user.isActive ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-0" : "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400 border-0"}>
                      {user.isActive ? t("common.active") : t("common.inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(user)} className="h-8 gap-1.5">
                        <Edit3 className="w-3.5 h-3.5" />
                        {t("common.edit")}
                      </Button>
                      {user.isActive ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowDeactivate(user)}
                          className="h-8 gap-1.5 text-destructive hover:text-destructive"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          {t("users.deactivateUser")}
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleActivate(user)}
                          className="h-8 gap-1.5 text-emerald-600 hover:text-emerald-700"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          {t("users.activateUser")}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("users.createUser")}</DialogTitle>
            <DialogDescription>Add a new user to the system.</DialogDescription>
          </DialogHeader>
          <UserForm
            branches={branches}
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEdit} onOpenChange={(open) => { if (!open) { setShowEdit(false); setSelectedUser(null); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("users.editUser")}</DialogTitle>
            <DialogDescription>Update user information.</DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <UserForm
              user={selectedUser}
              branches={branches}
              onSubmit={handleEdit}
              onCancel={() => { setShowEdit(false); setSelectedUser(null); }}
              isEdit
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Deactivate Confirmation Dialog */}
      <Dialog open={!!showDeactivate} onOpenChange={(open) => { if (!open) setShowDeactivate(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-destructive">{t("users.deactivateUser")}</DialogTitle>
            <DialogDescription>
              {t("users.confirmDeactivate", { name: showDeactivate?.name ?? "" })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeactivate(null)}>
              {t("common.cancel")}
            </Button>
            <Button variant="destructive" onClick={() => void handleDeactivate()}>
              {t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}