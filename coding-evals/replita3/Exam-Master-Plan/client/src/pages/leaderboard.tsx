import { Leaderboard } from "@/components/leaderboard";
import { useLanguage } from "@/hooks/use-language";
import { Trophy } from "lucide-react";

export default function LeaderboardPage() {
  const { t } = useLanguage();

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Trophy className="h-7 w-7 text-amber-500" />
        <h1 className="text-2xl font-bold" data-testid="text-leaderboard-page-title">
          {t("nav.leaderboard")}
        </h1>
      </div>
      <p className="text-muted-foreground" data-testid="text-leaderboard-description">
        {t("common.language") === "English"
          ? "Top 10 students across all branches ranked by average test score"
          : "सभी शाखाओं के शीर्ष 10 छात्र औसत परीक्षा स्कोर के अनुसार"}
      </p>
      <Leaderboard />
    </div>
  );
}
