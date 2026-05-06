import { AnnouncementsFeed } from "@/components/announcements-feed";
import { useLanguage } from "@/hooks/use-language";
import { Megaphone } from "lucide-react";

export default function AnnouncementsPage() {
  const { t } = useLanguage();

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Megaphone className="h-7 w-7 text-primary" />
        <h1 className="text-2xl font-bold" data-testid="text-announcements-page-title">
          {t("nav.announcements")}
        </h1>
      </div>
      <p className="text-muted-foreground" data-testid="text-announcements-description">
        {t("common.language") === "English"
          ? "Latest announcements from ExamEdge Academy"
          : "एग्जामएज अकादमी की नवीनतम घोषणाएं"}
      </p>
      <AnnouncementsFeed />
    </div>
  );
}
