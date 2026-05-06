import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { formatDateDDMMYYYY } from "@/lib/date-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Megaphone, CalendarDays } from "lucide-react";
import type { Announcement } from "@shared/schema";

type AnnouncementWithMeta = Announcement & {
  creatorName?: string;
  branchName?: string;
  batchName?: string;
};

export function AnnouncementsFeed({ limit }: { limit?: number }) {
  const { t } = useLanguage();

  const { data: announcements, isLoading } = useQuery<AnnouncementWithMeta[]>({
    queryKey: ["/api/announcements"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
          <CardTitle className="text-lg" data-testid="text-announcements-title">
            <div className="flex items-center gap-2 flex-wrap">
              <Megaphone className="h-5 w-5" />
              {t("nav.announcements")}
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i}>
                <Skeleton className="h-4 w-40 mb-2" />
                <Skeleton className="h-3 w-full mb-1" />
                <Skeleton className="h-3 w-24" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const items = limit ? (announcements || []).slice(0, limit) : announcements || [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-lg" data-testid="text-announcements-title">
          <div className="flex items-center gap-2 flex-wrap">
            <Megaphone className="h-5 w-5" />
            {t("nav.announcements")}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-testid="text-announcements-empty">
            {t("common.noData")}
          </p>
        ) : (
          <div className="space-y-4">
            {items.map((announcement, index) => (
              <div key={announcement.id}>
                {index > 0 && <Separator className="mb-4" />}
                <div data-testid={`card-announcement-${announcement.id}`}>
                  <h4
                    className="text-sm font-semibold"
                    data-testid={`text-announcement-title-${announcement.id}`}
                  >
                    {announcement.title}
                  </h4>
                  <p
                    className="text-sm text-muted-foreground mt-1"
                    data-testid={`text-announcement-content-${announcement.id}`}
                  >
                    {announcement.content}
                  </p>
                  <div className="flex items-center gap-3 mt-2 flex-wrap">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarDays className="h-3 w-3" />
                      <span data-testid={`text-announcement-date-${announcement.id}`}>
                        {formatDateDDMMYYYY(announcement.createdAt)}
                      </span>
                    </span>
                    {announcement.branchName && (
                      <span className="text-xs text-muted-foreground">
                        {announcement.branchName}
                      </span>
                    )}
                    {announcement.batchName && (
                      <span className="text-xs text-muted-foreground">
                        {announcement.batchName}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
