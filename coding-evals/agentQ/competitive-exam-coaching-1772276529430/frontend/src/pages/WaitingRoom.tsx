// src/pages/WaitingRoom.tsx
//
// Full-page waiting room for pending account approval.

import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import { GraduationCap, Clock, Mail, AlertTriangle } from "lucide-react";
import { ROUTES } from "@/constants";
import { api } from "@/api";
import { useAuth } from "@/auth";

export function WaitingRoom() {
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuth();
  const [status, setStatus] = useState<string>("pending");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-check status every 30 seconds
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const profile = await api<{ status?: string }>("/api/profile");
        const userStatus = profile?.status ?? "pending";
        setStatus(userStatus);

        if (userStatus === "active") {
          // Approved! Redirect to dashboard
          if (intervalRef.current) clearInterval(intervalRef.current);
          navigate(ROUTES.DASHBOARD, { replace: true });
        }
      } catch {
        // Silently fail - user might not have a valid token yet
      }
    };

    // Only poll if user has a token
    if (isAuthenticated) {
      checkStatus();
      intervalRef.current = setInterval(checkStatus, 30000);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isAuthenticated, navigate]);

  const isRejected = status === "rejected";

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full bg-indigo-500/5 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 rounded-full bg-purple-500/5 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative w-full max-w-md"
      >
        {/* Animated gradient border */}
        <div className="absolute -inset-[1px] rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-20 animate-pulse" />

        <div className="relative rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-2xl p-8 text-center">
          {/* Brand */}
          <div className="flex justify-center mb-6">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <GraduationCap className="h-7 w-7 text-white" />
            </div>
          </div>

          {isRejected ? (
            <>
              <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-destructive/10 mb-4">
                <AlertTriangle className="h-8 w-8 text-destructive" />
              </div>
              <h1 className="text-2xl font-bold text-foreground mb-2">
                Account Not Approved
              </h1>
              <p className="text-muted-foreground leading-relaxed mb-6">
                Your account request was not approved. Please contact the academy
                administration for more information.
              </p>
            </>
          ) : (
            <>
              {/* Animated clock */}
              <div className="inline-flex items-center justify-center mb-5">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                  className="h-16 w-16 rounded-full bg-amber-500/10 flex items-center justify-center"
                >
                  <Clock className="h-8 w-8 text-amber-500" />
                </motion.div>
              </div>

              <h1 className="text-2xl font-bold text-foreground mb-2">
                Account Pending Approval
              </h1>
              <p className="text-muted-foreground leading-relaxed mb-6">
                Your account has been created and is awaiting administrator approval.
                You'll be notified once your account is activated.
              </p>

              {/* Pulsing dots */}
              <div className="flex justify-center gap-1.5 mb-6">
                {[0, 1, 2].map((i) => (
                  <motion.div
                    key={i}
                    className="h-2 w-2 rounded-full bg-indigo-500"
                    animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.2, 0.8] }}
                    transition={{
                      duration: 1.5,
                      repeat: Infinity,
                      delay: i * 0.3,
                    }}
                  />
                ))}
              </div>
            </>
          )}

          {/* Contact info */}
          <div className="rounded-xl bg-muted/40 border border-border/30 p-4 mb-4">
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Mail className="h-4 w-4" />
              <span>Need help? Contact us at</span>
            </div>
            <a
              href="mailto:admin@smartcoach.academy"
              className="text-sm font-medium text-primary hover:underline"
            >
              admin@smartcoach.academy
            </a>
          </div>

          <button
            onClick={() => {
              logout();
              navigate(ROUTES.HOME);
            }}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Sign out and return home
          </button>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground mt-6">
          Powered by{" "}
          <span className="font-semibold bg-gradient-to-r from-indigo-500 to-purple-500 bg-clip-text text-transparent">
            SmartCoach Academy
          </span>
        </p>
      </motion.div>
    </div>
  );
}

export default WaitingRoom;
