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
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import type { Branch, Batch } from "@shared/schema";

type StudentRow = {
  userId: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  branchId: number | null;
  branchName: string | null;
  batches: Array<{ id: number; name: string; examType: string }>;
  feeStatus: string;
};

export default function AdminStudents() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [batchFilter, setBatchFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRow | null>(null);
  const [assignBranchId, setAssignBranchId] = useState<string>("");
  const [assignBatchId, setAssignBatchId] = useState<string>("");

  const { data: students, isLoading } = useQuery<StudentRow[]>({
    queryKey: ["/api/admin/students"],
  });

  const { data: branches } = useQuery<Branch[]>({
    queryKey: ["/api/branches"],
  });

  const { data: batches } = useQuery<Batch[]>({
    queryKey: ["/api/batches"],
  });

  const assignBatchMutation = useMutation({
    mutationFn: async (data: { studentId: string; batchId: number }) => {
      await apiRequest("POST", "/api/admin/assign-batch", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
      toast({ title: "Batch assigned successfully" });
      setDialogOpen(false);
      setEditingStudent(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteStudentMutation = useMutation({
    mutationFn: async (studentId: string) => {
      await apiRequest("DELETE", `/api/admin/students/${studentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
      toast({ title: "Student removed successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const filteredStudents = (students || []).filter((s) => {
    const nameMatch =
      !search ||
      `${s.firstName || ""} ${s.lastName || ""}`.toLowerCase().includes(search.toLowerCase()) ||
      (s.email || "").toLowerCase().includes(search.toLowerCase());
    const branchMatch = branchFilter === "all" || String(s.branchId) === branchFilter;
    const batchMatch =
      batchFilter === "all" || s.batches.some((b) => String(b.id) === batchFilter);
    return nameMatch && branchMatch && batchMatch;
  });

  const filteredBatches = batches?.filter(
    (b) => branchFilter === "all" || String(b.branchId) === branchFilter
  );

  function openEditDialog(student: StudentRow) {
    setEditingStudent(student);
    setAssignBranchId(student.branchId ? String(student.branchId) : "");
    setAssignBatchId("");
    setDialogOpen(true);
  }

  function handleAssignBatch() {
    if (!editingStudent || !assignBatchId) return;
    assignBatchMutation.mutate({
      studentId: editingStudent.userId,
      batchId: parseInt(assignBatchId),
    });
  }

  function feeStatusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
    if (status === "paid") return "default";
    if (status === "overdue") return "destructive";
    return "outline";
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
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold" data-testid="text-manage-students-title">
          {t("nav.students")}
        </h1>
      </div>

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
                data-testid="input-search-students"
              />
            </div>
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger className="w-[180px]" data-testid="select-branch-filter">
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
            <Select value={batchFilter} onValueChange={setBatchFilter}>
              <SelectTrigger className="w-[180px]" data-testid="select-batch-filter">
                <SelectValue placeholder={t("common.batch")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.batch")} - All</SelectItem>
                {filteredBatches?.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.name} ({b.examType})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {filteredStudents.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground" data-testid="text-no-students">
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
                  <TableHead>{t("common.status")}</TableHead>
                  <TableHead>{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((student) => (
                  <TableRow key={student.userId} data-testid={`row-student-${student.userId}`}>
                    <TableCell className="font-medium">
                      {student.firstName || ""} {student.lastName || ""}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {student.email || "-"}
                    </TableCell>
                    <TableCell>{student.branchName || "-"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {student.batches.length > 0 ? (
                          student.batches.map((b) => (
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
                      <Badge variant={feeStatusVariant(student.feeStatus)}>
                        {student.feeStatus === "paid"
                          ? t("common.paid")
                          : student.feeStatus === "overdue"
                            ? t("common.overdue")
                            : t("common.unpaid")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditDialog(student)}
                          data-testid={`button-edit-student-${student.userId}`}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteStudentMutation.mutate(student.userId)}
                          disabled={deleteStudentMutation.isPending}
                          data-testid={`button-delete-student-${student.userId}`}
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
              {editingStudent
                ? `${t("common.edit")} - ${editingStudent.firstName || ""} ${editingStudent.lastName || ""}`
                : t("common.add")}
            </DialogTitle>
            <DialogDescription>
              Assign this student to a batch.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>{t("common.branch")}</Label>
              <Select value={assignBranchId} onValueChange={setAssignBranchId}>
                <SelectTrigger data-testid="select-assign-branch">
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
                <SelectTrigger data-testid="select-assign-batch">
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
            <Button variant="outline" onClick={() => setDialogOpen(false)} data-testid="button-cancel-assign">
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleAssignBatch}
              disabled={!assignBatchId || assignBatchMutation.isPending}
              data-testid="button-confirm-assign"
            >
              {assignBatchMutation.isPending ? t("common.loading") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
