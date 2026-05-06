import { Hourglass, LogOut, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth";
import { useTranslation } from "@/i18n";
import { ROUTES } from "@/constants";

export default function WaitingRoom() {
  const { logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    void navigate(ROUTES.HOME);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900">
      {/* Animated background blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 -left-20 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl animate-pulse [animation-duration:4s]" />
        <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl animate-pulse [animation-duration:5s] [animation-delay:1s]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-400/5 rounded-full blur-3xl animate-pulse [animation-duration:6s] [animation-delay:2s]" />
      </div>

      <div className="relative z-10 flex flex-col items-center gap-8 px-4 max-w-md w-full">
        {/* Animated Logo */}
        <div className="relative flex flex-col items-center gap-4">
          <div className="relative">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 blur-xl opacity-40 animate-pulse [animation-duration:3s]" />
            <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-2xl shadow-indigo-500/30">
              <span className="text-3xl font-black text-white tracking-tighter">EE</span>
            </div>
          </div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-300 to-purple-300 bg-clip-text text-transparent">
            ExamEdge Academy
          </h1>
          {/* Bouncing dots */}
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:0ms] [animation-duration:1.4s]" />
            <div className="w-2.5 h-2.5 rounded-full bg-purple-400 animate-bounce [animation-delay:200ms] [animation-duration:1.4s]" />
            <div className="w-2.5 h-2.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:400ms] [animation-duration:1.4s]" />
          </div>
        </div>

        {/* Card */}
        <div className="w-full rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-8 shadow-2xl">
          <div className="flex flex-col items-center gap-5 text-center">
            {/* Icon */}
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400/20 to-orange-400/20 border border-amber-400/20 flex items-center justify-center">
              <Hourglass className="w-8 h-8 text-amber-400 animate-pulse" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold text-white">
                {t("auth.accountPending")}
              </h2>
              <p className="text-sm text-white/60 leading-relaxed">
                {t("auth.pendingMessage")}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full pt-2">
              <Button
                variant="outline"
                className="flex-1 border-white/20 text-white hover:bg-white/10 hover:text-white"
                onClick={() => window.location.reload()}
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                {t("common.tryAgain")}
              </Button>
              <Button
                variant="outline"
                className="flex-1 border-white/20 text-white hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/30"
                onClick={handleLogout}
              >
                <LogOut className="w-4 h-4 mr-2" />
                {t("auth.signInDifferent")}
              </Button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-xs text-white/30">
          {t("common.poweredBy")}
        </p>
      </div>
    </div>
  );
}
