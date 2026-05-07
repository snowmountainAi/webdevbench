import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { Label } from "@/components/ui/label";
import { Pencil, Trash2, Search } from "lucide-react";
import type { Branch, Batch } from "@shared/schema";

type TeacherRow = {
  userId: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  branchId: number | null;
  branchName: string | null;
  batches: Array<{ id: number; name: string; examType: string }>;
};

export default function AdminTeachers() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<TeacherRow | null>(null);
  const [assignBranchId, setAssignBranchId] = useState<string>("");
  const [assignBatchId, setAssignBatchId] = useState<string>("");

  const { data: teachers, isLoading } = useQuery<TeacherRow[]>({
    queryKey: ["/api/admin/teachers"],
  });

  const { data: branches } = useQuery<Branch[]>({
    queryKey: ["/api/branches"],
  });

  const { data: batches } = useQuery<Batch[]>({
    queryKey: ["/api/batches"],
  });

  const assignBatchMutation = useMutation({
    mutationFn: async (data: { teacherId: string; batchId: number }) => {
      await apiRequest("POST", "/api/admin/assign-batch", {
        studentId: data.teacherId,
        batchId: data.batchId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/teachers"] });
      toast({ title: "Batch assigned successfully" });
      setDialogOpen(false);
      setEditingTeacher(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteTeacherMutation = useMutation({
    mutationFn: async (teacherId: string) => {
      await apiRequest("DELETE", `/api/admin/teachers/${teacherId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/teachers"] });
      toast({ title: "Teacher removed successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const filteredTeachers = (teachers || []).filter((teacher) => {
    const nameMatch =
      !search ||
      `${teacher.firstName || ""} ${teacher.lastName || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      (teacher.email || "").toLowerCase().includes(search.toLowerCase());
    const branchMatch = branchFilter === "all" || String(teacher.branchId) === branchFilter;
    return nameMatch && branchMatch;
  });

  function openEditDialog(teacher: TeacherRow) {
    setEditingTeacher(teacher);
    setAssignBranchId(teacher.branchId ? String(teacher.branchId) : "");
    setAssignBatchId("");
    setDialogOpen(true);
  }

  function handleAssignBatch() {
    if (!editingTeacher || !assignBatchId) return;
    assignBatchMutation.mutate({
      teacherId: editingTeacher.userId,
      batchId: parseInt(assignBatchId),
    });
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-bold" data-testid="text-manage-teachers-title">
        {t("nav.teachers")}
      </h1>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("common.filter")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("common.search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
                data-testid="input-search-teachers"
              />
            </div>
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger className="w-[180px]" data-testid="select-branch-filter-teachers">
                <SelectValue placeholder={t("common.branch")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.branch")} - All</SelectItem>
                {branches?.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {filteredTeachers.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground" data-testid="text-no-teachers">
              {t("common.noData")}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("common.email")}</TableHead>
                  <TableHead>{t("common.branch")}</TableHead>
                  <TableHead>{t("common.batch")}</TableHead>
                  <TableHead>{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTeachers.map((teacher) => (
                  <TableRow key={teacher.userId} data-testid={`row-teacher-${teacher.userId}`}>
                    <TableCell className="font-medium">
                      {teacher.firstName || ""} {teacher.lastName || ""}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {teacher.email || "-"}
                    </TableCell>
                    <TableCell>{teacher.branchName || "-"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {teacher.batches.length > 0 ? (
                          teacher.batches.map((b) => (
                            <Badge key={b.id} variant="secondary">
                              {b.name}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditDialog(teacher)}
                          data-testid={`button-edit-teacher-${teacher.userId}`}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteTeacherMutation.mutate(teacher.userId)}
                          disabled={deleteTeacherMutation.isPending}
                          data-testid={`button-delete-teacher-${teacher.userId}`}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingTeacher
                ? `${t("common.edit")} - ${editingTeacher.firstName || ""} ${editingTeacher.lastName || ""}`
                : t("common.add")}
            </DialogTitle>
            <DialogDescription>
              Assign this teacher to a batch.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>{t("common.branch")}</Label>
              <Select value={assignBranchId} onValueChange={setAssignBranchId}>
                <SelectTrigger data-testid="select-assign-branch-teacher">
                  <SelectValue placeholder={t("common.branch")} />
                </SelectTrigger>
                <SelectContent>
                  {branches?.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("common.batch")}</Label>
              <Select value={assignBatchId} onValueChange={setAssignBatchId}>
                <SelectTrigger data-testid="select-assign-batch-teacher">
                  <SelectValue placeholder={t("common.batch")} />
                </SelectTrigger>
                <SelectContent>
                  {batches
                    ?.filter(
                      (b) => !assignBranchId || String(b.branchId) === assignBranchId
                    )
                    .map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name} ({b.examType})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} data-testid="button-cancel-assign-teacher">
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleAssignBatch}
              disabled={!assignBatchId || assignBatchMutation.isPending}
              data-testid="button-confirm-assign-teacher"
            >
              {assignBatchMutation.isPending ? t("common.loading") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
