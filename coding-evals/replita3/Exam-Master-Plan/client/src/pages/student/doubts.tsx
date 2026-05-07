import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { MessageCircle, Plus, Send, User } from "lucide-react";
import type { Doubt, DoubtReply, Subject } from "@shared/schema";

type DoubtWithReplies = Doubt & { replies?: (DoubtReply & { userName?: string })[] };

const doubtFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  question: z.string().min(1, "Question is required"),
  subjectId: z.string().min(1, "Subject is required"),
});

export default function StudentDoubts() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedDoubt, setSelectedDoubt] = useState<DoubtWithReplies | null>(null);
  const [replyText, setReplyText] = useState("");

  const { data: doubts, isLoading } = useQuery<DoubtWithReplies[]>({
    queryKey: ["/api/doubts"],
  });

  const { data: subjects } = useQuery<Subject[]>({
    queryKey: ["/api/subjects"],
  });

  const form = useForm<z.infer<typeof doubtFormSchema>>({
    resolver: zodResolver(doubtFormSchema),
    defaultValues: { title: "", question: "", subjectId: "" },
  });

  const createDoubtMutation = useMutation({
    mutationFn: async (data: z.infer<typeof doubtFormSchema>) => {
      await apiRequest("POST", "/api/doubts", {
        title: data.title,
        question: data.question,
        subjectId: parseInt(data.subjectId),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/doubts"] });
      setDialogOpen(false);
      form.reset();
      toast({ title: "Doubt posted" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to post doubt", description: err.message, variant: "destructive" });
    },
  });

  const replyMutation = useMutation({
    mutationFn: async ({ doubtId, reply }: { doubtId: number; reply: string }) => {
      await apiRequest("POST", `/api/doubts/${doubtId}/replies`, { reply });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/doubts"] });
      setReplyText("");
      toast({ title: "Reply posted" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to reply", description: err.message, variant: "destructive" });
    },
  });

  function onSubmit(data: z.infer<typeof doubtFormSchema>) {
    createDoubtMutation.mutate(data);
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}
      </div>
    );
  }

  const list = doubts || [];

  return (
    <div className="p-6 space-y-6 overflow-auto max-h-[calc(100vh-4rem)]">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-bold" data-testid="text-doubts-title">{t("nav.doubts")}</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-ask-doubt">
              <Plus className="h-4 w-4 mr-1" /> Ask Doubt
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ask a Doubt</DialogTitle>
              <DialogDescription>Post your question and select a subject.</DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="subjectId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("common.subject")}</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-subject">
                            <SelectValue placeholder="Select subject" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {(subjects || []).map(s => (
                            <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Brief title for your doubt" data-testid="input-doubt-title" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="question"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Question</FormLabel>
                      <FormControl>
                        <Textarea {...field} placeholder="Describe your doubt in detail" data-testid="input-doubt-question" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={createDoubtMutation.isPending} data-testid="button-submit-doubt">
                  {createDoubtMutation.isPending ? t("common.loading") : t("common.submit")}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {selectedDoubt ? (
        <Card data-testid="card-doubt-thread">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <CardTitle className="text-base" data-testid="text-doubt-thread-title">{selectedDoubt.title}</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">{formatDateDDMMYYYY(selectedDoubt.createdAt)}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelectedDoubt(null)} data-testid="button-back-doubts">
              {t("common.back")}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-3 rounded-md bg-muted/50">
              <p className="text-sm" data-testid="text-doubt-question">{selectedDoubt.question}</p>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Replies ({selectedDoubt.replies?.length || 0})</h3>
              {(selectedDoubt.replies || []).map((reply, idx) => (
                <div key={reply.id || idx} className="flex gap-3" data-testid={`row-reply-${reply.id || idx}`}>
                  <div className="shrink-0 mt-1">
                    <User className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-medium">{reply.userName || "User"}</span>
                      <span className="text-xs text-muted-foreground">{formatDateDDMMYYYY(reply.createdAt)}</span>
                    </div>
                    <p className="text-sm mt-1">{reply.reply}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <Input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type your reply..."
                data-testid="input-reply"
              />
              <Button
                size="icon"
                disabled={!replyText.trim() || replyMutation.isPending}
                onClick={() => replyMutation.mutate({ doubtId: selectedDoubt.id, reply: replyText })}
                data-testid="button-send-reply"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {list.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center">
                <p className="text-sm text-muted-foreground" data-testid="text-no-doubts">{t("common.noData")}</p>
              </CardContent>
            </Card>
          ) : (
            list.map((doubt) => (
              <Card
                key={doubt.id}
                className="cursor-pointer hover-elevate"
                onClick={() => setSelectedDoubt(doubt)}
                data-testid={`card-doubt-${doubt.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <MessageCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="font-medium text-sm">{doubt.title}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{doubt.question}</p>
                      <p className="text-xs text-muted-foreground mt-1">{formatDateDDMMYYYY(doubt.createdAt)}</p>
                    </div>
                    <Badge variant="outline" className="no-default-active-elevate shrink-0">
                      {doubt.replies?.length || 0} replies
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
