import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth";
import { ROUTES } from "@/constants";
import { useTranslation } from "@/lib/i18n";

export default function WaitingRoom() {
  const navigate = useNavigate();
  const { authState, logout, setAuthFromResponse } = useAuth();
  const { t } = useTranslation();
  const [rejected, setRejected] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const userEmail =
    authState.workspaceUser?.email ?? authState.user?.id ?? "your account";

  const pollForApproval = useCallback(async () => {
    try {
      // We need the QB JWT to call extend-token again.
      // Since we don't store it, we re-trigger from stored info.
      // The extend-token endpoint is called with the user's email in body
      // Actually, we need to use a different approach:
      // The backend extend-token accepts the current JWT or we use publicApi
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL ?? "https://api.qwikbuild.com"}/api/apps/v1/${import.meta.env.VITE_APP_ID ?? "preview"}/server/auth/extend-token`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: authState.workspaceUser?.email ?? "",
            name: authState.workspaceUser?.name ?? "",
            avatar_url: authState.workspaceUser?.avatar_url ?? "",
          }),
        },
      );

      if (response.status === 403) {
        setRejected(true);
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
        return;
      }

      if (!response.ok) return;

      const data = (await response.json()) as {
        token?: string;
        user?: { id: string; email: string; name: string; avatar_url?: string; status?: string };
        workspace?: { id: string; name: string; role: string };
        workspaces?: { id: string; name: string; role: string }[];
      };

      if (data.token) {
        // User was approved!
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }

        setAuthFromResponse({
          token: data.token,
          user: data.user,
          workspace: data.workspace,
          workspaces: data.workspaces ?? [],
        });

        toast.success(t("auth.access_approved"));
        void navigate(ROUTES.DASHBOARD, { replace: true });
      }
    } catch {
      // Silently fail polling — will retry
    }
  }, [authState.workspaceUser, setAuthFromResponse, navigate, t]);

  useEffect(() => {
    // Poll every 10 seconds
    pollRef.current = setInterval(pollForApproval, 10000);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
      }
    };
  }, [pollForApproval]);

  const handleSignOut = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
    }
    logout();
    void navigate(ROUTES.HOME, { replace: true });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 relative overflow-hidden flex flex-col items-center justify-center px-4">
      {/* Animated background grid */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      <div className="relative z-10 text-center max-w-md">
        {/* Animated logo */}
        <div className="relative mx-auto w-32 h-32 mb-10">
          {/* Pulsing glow */}
          <motion.div
            className="absolute inset-0 rounded-full bg-blue-500/20 blur-xl"
            animate={{ scale: [1, 1.4, 1], opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          />

          {/* Logo */}
          <motion.div
            className="relative w-32 h-32 rounded-full bg-gradient-to-br from-blue-600/30 to-cyan-600/30 border border-white/10 backdrop-blur-lg flex items-center justify-center"
            animate={{ rotate: 360 }}
            transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
          >
            <span className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
              V
            </span>
          </motion.div>

          {/* Orbiting dots */}
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="absolute w-2.5 h-2.5 rounded-full bg-blue-400"
              style={{ top: "50%", left: "50%", marginTop: -5, marginLeft: -5 }}
              animate={{
                x: [
                  Math.cos((i * 2 * Math.PI) / 3) * 55,
                  Math.cos((i * 2 * Math.PI) / 3 + Math.PI * 2) * 55,
                ],
                y: [
                  Math.sin((i * 2 * Math.PI) / 3) * 55,
                  Math.sin((i * 2 * Math.PI) / 3 + Math.PI * 2) * 55,
                ],
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "linear",
                delay: i * 0.3,
              }}
            />
          ))}
        </div>

        {rejected ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h2 className="text-2xl font-bold text-red-400 mb-3">
              {t("auth.request_declined")}
            </h2>
            <p className="text-blue-200/50 text-sm mb-8">
              Your access request has been declined by the workspace administrator.
            </p>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <h2 className="text-2xl font-bold text-white mb-3">
              {t("auth.request_pending")}
            </h2>
            <p className="text-blue-200/50 text-sm mb-2">
              {t("auth.request_pending_desc")}
            </p>
            <p className="text-blue-300/40 text-xs mb-8">{userEmail}</p>

            {/* Loading dots */}
            <div className="flex items-center justify-center gap-1.5 mb-8">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="w-2 h-2 rounded-full bg-blue-400"
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    delay: i * 0.3,
                  }}
                />
              ))}
            </div>
          </motion.div>
        )}

        <Button
          onClick={handleSignOut}
          variant="ghost"
          className="text-blue-200/50 hover:text-white hover:bg-white/5"
        >
          <LogOut className="w-4 h-4 mr-2" />
          {t("btn.sign_out")}
        </Button>
      </div>
    </div>
  );
}
