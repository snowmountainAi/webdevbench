import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { Label } from "@/components/ui/label";
import { Plus, Megaphone } from "lucide-react";
import type { Branch, Batch, Announcement } from "@shared/schema";

export default function AdminAnnouncements() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetBranch, setTargetBranch] = useState<string>("all");
  const [targetBatch, setTargetBatch] = useState<string>("all");

  const { data: announcements, isLoading } = useQuery<
    Array<
      Announcement & {
        branchName?: string;
        batchName?: string;
        createdByName?: string;
      }
    >
  >({
    queryKey: ["/api/announcements"],
  });

  const { data: branches } = useQuery<Branch[]>({
    queryKey: ["/api/branches"],
  });

  const { data: batches } = useQuery<Batch[]>({
    queryKey: ["/api/batches"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: {
      title: string;
      content: string;
      branchId: number | null;
      batchId: number | null;
    }) => {
      await apiRequest("POST", "/api/announcements", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
      toast({ title: "Announcement created" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  function resetForm() {
    setTitle("");
    setContent("");
    setTargetBranch("all");
    setTargetBatch("all");
  }

  function handleCreate() {
    if (!title.trim() || !content.trim()) return;
    createMutation.mutate({
      title: title.trim(),
      content: content.trim(),
      branchId: targetBranch === "all" ? null : parseInt(targetBranch),
      batchId: targetBatch === "all" ? null : parseInt(targetBatch),
    });
  }

  const filteredBatches = batches?.filter(
    (b) => targetBranch === "all" || String(b.branchId) === targetBranch
  );

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold" data-testid="text-announcements-title">
          {t("nav.announcements")}
        </h1>
        <Button onClick={() => setDialogOpen(true)} data-testid="button-create-announcement">
          <Plus className="mr-2 h-4 w-4" />
          {t("common.add")}
        </Button>
      </div>

      {(!announcements || announcements.length === 0) ? (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground" data-testid="text-no-announcements">
            {t("common.noData")}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {announcements.map((ann) => (
            <Card key={ann.id} data-testid={`card-announcement-${ann.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Megaphone className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <CardTitle className="text-base">{ann.title}</CardTitle>
                  </div>
                  <div className="flex gap-1 flex-wrap">
                    {ann.branchName && (
                      <Badge variant="secondary">{ann.branchName}</Badge>
                    )}
                    {ann.batchName && (
                      <Badge variant="outline">{ann.batchName}</Badge>
                    )}
                    {!ann.branchId && !ann.batchId && (
                      <Badge variant="secondary">All</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm mb-2">{ann.content}</p>
                <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                  <span>{formatDateDDMMYYYY(ann.createdAt)}</span>
                  {ann.createdByName && <span>By: {ann.createdByName}</span>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Announcement</DialogTitle>
            <DialogDescription>
              Create a new announcement for students and teachers.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Announcement title"
                data-testid="input-announcement-title"
              />
            </div>
            <div className="space-y-2">
              <Label>Content</Label>
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your announcement..."
                data-testid="input-announcement-content"
              />
            </div>
            <div className="space-y-2">
              <Label>Target {t("common.branch")}</Label>
              <Select value={targetBranch} onValueChange={setTargetBranch}>
                <SelectTrigger data-testid="select-announcement-branch">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {branches?.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Target {t("common.batch")}</Label>
              <Select value={targetBatch} onValueChange={setTargetBatch}>
                <SelectTrigger data-testid="select-announcement-batch">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Batches</SelectItem>
                  {filteredBatches?.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name} ({b.examType})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDialogOpen(false);
                resetForm();
              }}
              data-testid="button-cancel-announcement"
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!title.trim() || !content.trim() || createMutation.isPending}
              data-testid="button-submit-announcement"
            >
              {createMutation.isPending ? t("common.loading") : t("common.submit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
