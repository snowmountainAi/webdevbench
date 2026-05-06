import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";

const Notifications = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      return data ?? [];
    },
    enabled: !!user,
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("notifications").update({ read: true }).eq("id", id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const formatDate = (d: string) => format(new Date(d), "dd/MM/yyyy HH:mm");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("notifications")}</h1>
      {notifications.length === 0 && (
        <p className="text-muted-foreground text-sm">No notifications.</p>
      )}
      {notifications.map((n) => (
        <Card key={n.id} className={n.read ? "opacity-60" : ""}>
          <CardContent className="py-4 flex items-start justify-between gap-4">
            <div>
              <p className="font-medium text-sm">{n.title}</p>
              <p className="text-sm text-muted-foreground">{n.message}</p>
              <p className="text-xs text-muted-foreground mt-1">{formatDate(n.created_at)}</p>
            </div>
            {!n.read && (
              <Button variant="ghost" size="sm" onClick={() => markRead.mutate(n.id)}>
                ✓
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default Notifications;
