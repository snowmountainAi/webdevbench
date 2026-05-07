import { useTranslation } from "@/i18n";

export default function ComingSoonPage() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
      <div className="relative">
        <div className="absolute inset-0 blur-2xl bg-gradient-to-r from-indigo-500/20 to-purple-500/20 rounded-full" />
        <div className="relative text-7xl">🚧</div>
      </div>
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
          {t("common.comingSoon")}
        </h1>
        <p className="text-muted-foreground max-w-sm">
          {t("common.comingSoonDescription")}
        </p>
      </div>
    </div>
  );
}
