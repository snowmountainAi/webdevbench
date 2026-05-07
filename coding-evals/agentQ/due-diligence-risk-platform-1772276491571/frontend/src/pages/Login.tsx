import { useEffect } from "react";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import { Brain, Shield, TrendingUp, Users as UsersIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth";
import { ROUTES } from "@/constants";
import { useTranslation } from "@/lib/i18n";

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATIONS
// ═══════════════════════════════════════════════════════════════════════════════

const fadeUp = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0 },
};

const stagger = {
  animate: { transition: { staggerChildren: 0.12 } },
};

// ═══════════════════════════════════════════════════════════════════════════════
// FLOATING PARTICLES
// ═══════════════════════════════════════════════════════════════════════════════

function Particles() {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none">
      {Array.from({ length: 40 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full"
          style={{
            width: Math.random() * 3 + 1,
            height: Math.random() * 3 + 1,
            backgroundColor: `rgba(${100 + Math.random() * 100}, ${150 + Math.random() * 100}, 255, ${0.1 + Math.random() * 0.15})`,
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
          }}
          animate={{
            y: [0, Math.random() * -300 - 100],
            x: [0, (Math.random() - 0.5) * 100],
            opacity: [0, 0.8, 0],
          }}
          transition={{
            duration: Math.random() * 10 + 8,
            repeat: Infinity,
            delay: Math.random() * 8,
            ease: "linear",
          }}
        />
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// GOOGLE ICON
// ═══════════════════════════════════════════════════════════════════════════════

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function Login() {
  const navigate = useNavigate();
  const { isAuthenticated, authState, triggerSignIn } = useAuth();
  const { t } = useTranslation();

  useEffect(() => {
    if (isAuthenticated && authState.workspace) {
      void navigate(ROUTES.DASHBOARD, { replace: true });
    }
  }, [isAuthenticated, authState.workspace, navigate]);

  if (authState.isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-blue-400 mb-4" />
        <p className="text-blue-200/60 text-sm">Signing you in...</p>
      </div>
    );
  }

  const features = [
    {
      icon: Brain,
      titleKey: "login.feature_ai",
      descKey: "login.feature_ai_desc",
      gradient: "from-violet-500/20 to-purple-500/10",
      borderColor: "border-violet-500/20 hover:border-violet-400/40",
      iconColor: "text-violet-400",
    },
    {
      icon: Shield,
      titleKey: "login.feature_compliance",
      descKey: "login.feature_compliance_desc",
      gradient: "from-emerald-500/20 to-green-500/10",
      borderColor: "border-emerald-500/20 hover:border-emerald-400/40",
      iconColor: "text-emerald-400",
    },
    {
      icon: TrendingUp,
      titleKey: "login.feature_monitoring",
      descKey: "login.feature_monitoring_desc",
      gradient: "from-blue-500/20 to-cyan-500/10",
      borderColor: "border-blue-500/20 hover:border-blue-400/40",
      iconColor: "text-blue-400",
    },
    {
      icon: UsersIcon,
      titleKey: "login.feature_collab",
      descKey: "login.feature_collab_desc",
      gradient: "from-amber-500/20 to-orange-500/10",
      borderColor: "border-amber-500/20 hover:border-amber-400/40",
      iconColor: "text-amber-400",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 relative overflow-hidden">
      <Particles />

      {/* Subtle grid */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.02]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
        }}
      />

      {/* Radial gradient orb */}
      <div className="fixed top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Hero section */}
        <div className="flex-1 flex flex-col items-center justify-center px-4 py-20">
          <motion.div
            variants={stagger}
            initial="initial"
            animate="animate"
            className="text-center max-w-2xl"
          >
            {/* Logo */}
            <motion.div variants={fadeUp} transition={{ duration: 0.7 }}>
              <h1 className="text-6xl md:text-8xl font-black tracking-tight">
                <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
                  Vett
                </span>
                <span className="bg-gradient-to-r from-cyan-300 to-emerald-400 bg-clip-text text-transparent">
                  AI
                </span>
              </h1>
            </motion.div>

            {/* Tagline */}
            <motion.p
              variants={fadeUp}
              transition={{ duration: 0.7, delay: 0.1 }}
              className="text-lg md:text-xl text-blue-200/50 mt-4 max-w-lg mx-auto leading-relaxed"
            >
              {t("login.tagline")}
            </motion.p>

            {/* Sign in button */}
            <motion.div
              variants={fadeUp}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="mt-10"
            >
              <Button
                onClick={() => triggerSignIn()}
                size="lg"
                className="relative overflow-hidden bg-white text-slate-900 hover:bg-white/90 font-semibold px-8 py-6 rounded-2xl text-base shadow-2xl shadow-blue-500/20 transition-all duration-300 hover:shadow-blue-500/30 hover:-translate-y-1 group"
              >
                <span className="relative flex items-center gap-3">
                  <GoogleIcon />
                  {t("btn.sign_in_google")}
                </span>
              </Button>
            </motion.div>

            {/* Error display */}
            {authState.error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-6 py-3 text-sm text-red-300"
              >
                {authState.error}
              </motion.div>
            )}

            <motion.p
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.35 }}
              className="text-blue-200/25 text-xs mt-6"
            >
              {t("login.trusted_by")}
            </motion.p>
          </motion.div>
        </div>

        {/* Features */}
        <motion.div
          variants={stagger}
          initial="initial"
          whileInView="animate"
          viewport={{ once: true }}
          className="px-4 pb-16 max-w-5xl mx-auto w-full"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {features.map((f) => (
              <motion.div
                key={f.titleKey}
                variants={fadeUp}
                transition={{ duration: 0.5 }}
                className={`relative overflow-hidden rounded-2xl border backdrop-blur-xl bg-white/[0.03] p-6 transition-all duration-500 hover:bg-white/[0.06] hover:-translate-y-1 ${f.borderColor}`}
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${f.gradient} opacity-0 hover:opacity-100 transition-opacity duration-500`}
                />
                <div className="relative">
                  <f.icon className={`w-8 h-8 ${f.iconColor} mb-4`} />
                  <h3 className="text-white font-semibold text-sm mb-1.5">
                    {t(f.titleKey)}
                  </h3>
                  <p className="text-blue-200/40 text-xs leading-relaxed">
                    {t(f.descKey)}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Footer */}
        <footer className="py-6 text-center border-t border-white/5">
          <p className="text-blue-200/20 text-xs">
            © 2026 VettAI • Powered by{" "}
            <span className="font-semibold text-blue-200/30">AgentQ</span>
          </p>
        </footer>
      </div>
    </div>
  );
}
