import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { MessageCircle, Send } from "lucide-react";
import type { Doubt, DoubtReply } from "@shared/schema";

interface DoubtWithDetails extends Doubt {
  studentName?: string;
  subjectName?: string;
  replies?: DoubtReply[];
}

export default function TeacherDoubts() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [selectedDoubtId, setSelectedDoubtId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");

  const { data: doubts, isLoading: doubtsLoading } = useQuery<DoubtWithDetails[]>({
    queryKey: ["/api/doubts"],
  });

  const { data: selectedDoubt, isLoading: doubtLoading } = useQuery<DoubtWithDetails>({
    queryKey: ["/api/doubts", selectedDoubtId],
    enabled: !!selectedDoubtId,
  });

  const replyMutation = useMutation({
    mutationFn: async (data: { doubtId: number; reply: string }) => {
      const res = await apiRequest("POST", `/api/doubts/${data.doubtId}/replies`, { reply: data.reply });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Reply posted" });
      queryClient.invalidateQueries({ queryKey: ["/api/doubts", selectedDoubtId] });
      queryClient.invalidateQueries({ queryKey: ["/api/doubts"] });
      setReplyText("");
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleReply = () => {
    if (!selectedDoubtId || !replyText.trim()) {
      toast({ title: "Error", description: "Please enter a reply", variant: "destructive" });
      return;
    }
    replyMutation.mutate({ doubtId: selectedDoubtId, reply: replyText.trim() });
  };

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <h1 className="text-2xl font-bold" data-testid="text-doubts-title">
        {t("nav.doubts")}
      </h1>

      {doubtsLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : doubts && doubts.length > 0 ? (
        <div className="space-y-3">
          {doubts.map((doubt) => (
            <Card
              key={doubt.id}
              className="hover-elevate cursor-pointer"
              onClick={() => setSelectedDoubtId(doubt.id)}
              data-testid={`card-doubt-${doubt.id}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <MessageCircle className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium" data-testid={`text-doubt-title-${doubt.id}`}>
                        {doubt.title}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">{doubt.question}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      {doubt.subjectName && (
                        <Badge variant="secondary" className="no-default-active-elevate">
                          {doubt.subjectName}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {doubt.studentName || doubt.studentId}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateDDMMYYYY(doubt.createdAt)}
                      </span>
                    </div>
                  </div>
                  {doubt.replies && doubt.replies.length > 0 && (
                    <Badge variant="outline" className="no-default-active-elevate">
                      {doubt.replies.length} replies
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-6 text-center">
            <MessageCircle className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-muted-foreground" data-testid="text-no-doubts">
              {t("common.noData")}
            </p>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!selectedDoubtId} onOpenChange={(open) => { if (!open) { setSelectedDoubtId(null); setReplyText(""); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {selectedDoubt?.title || "Doubt"}
            </DialogTitle>
            <DialogDescription>
              {selectedDoubt?.studentName || selectedDoubt?.studentId || "Student"} - {formatDateDDMMYYYY(selectedDoubt?.createdAt)}
            </DialogDescription>
          </DialogHeader>

          {doubtLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : selectedDoubt ? (
            <div className="space-y-4">
              <div className="p-3 rounded-md bg-muted/50">
                <p className="text-sm" data-testid="text-doubt-question">
                  {selectedDoubt.question}
                </p>
                {selectedDoubt.subjectName && (
                  <Badge variant="secondary" className="mt-2 no-default-active-elevate">
                    {selectedDoubt.subjectName}
                  </Badge>
                )}
              </div>

              {selectedDoubt.replies && selectedDoubt.replies.length > 0 && (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedDoubt.replies.map((reply) => (
                    <div
                      key={reply.id}
                      className="p-3 rounded-md bg-muted/30"
                      data-testid={`card-reply-${reply.id}`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                        <span className="text-xs font-medium text-muted-foreground">
                          {reply.userId}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDateDDMMYYYY(reply.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm">{reply.reply}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <Textarea
                  placeholder="Type your reply..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  data-testid="input-reply"
                />
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => { setSelectedDoubtId(null); setReplyText(""); }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleReply}
              disabled={replyMutation.isPending || !replyText.trim()}
              data-testid="button-submit-reply"
            >
              <Send className="h-3 w-3 mr-1" />
              {replyMutation.isPending ? t("common.loading") : "Reply"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
