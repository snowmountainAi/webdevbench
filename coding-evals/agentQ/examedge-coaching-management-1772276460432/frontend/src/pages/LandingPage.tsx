/**
 * LandingPage - ExamEdge Academy Landing Page
 * Stunning animated landing page for unauthenticated users.
 */

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { motion, useInView, animate } from "framer-motion";
import {
  ChevronDown,
  ClipboardCheck,
  BookOpen,
  Trophy,
  CreditCard,
  MessageCircle,
  Users,
  MapPin,
  Mail,
  Phone,
  Globe,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/auth";
import { useTranslation } from "@/i18n";
import { ROUTES } from "@/constants";
import { getRoleDashboard } from "@/components/getRoleDashboard";
import { cn } from "@/lib/utils";

// ============================================================================
// CONFIGURATION
// ============================================================================
const IS_APP_READY = true;

// ============================================================================
// TYPES
// ============================================================================
interface LandingPageProps {
  onSignIn?: () => void;
  isLoading?: boolean;
  loadingMessage?: string;
  error?: string | null;
  onClearError?: () => void;
}

// ============================================================================
// Animated Counter Hook
// ============================================================================
function AnimatedCounter({ target, suffix = "" }: { target: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    const controls = animate(0, target, {
      duration: 2,
      ease: "easeOut",
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [isInView, target]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}{suffix}
    </span>
  );
}

// ============================================================================
// Feature Card
// ============================================================================
function FeatureCard({
  icon,
  title,
  description,
  delay,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.6, delay, type: "spring", stiffness: 200, damping: 20 }}
      whileHover={{ y: -8, borderColor: "rgba(129,140,248,0.3)" }}
      className="group relative overflow-hidden rounded-2xl border border-white/5 bg-white/[0.03] backdrop-blur-md p-7 transition-all duration-500 hover:bg-white/[0.06] hover:shadow-2xl hover:shadow-indigo-500/5"
    >
      <div className="absolute top-0 right-0 w-28 h-28 bg-gradient-to-bl from-indigo-500/5 to-transparent rounded-bl-full opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
      <div className="relative">
        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 flex items-center justify-center mb-5 text-indigo-400 group-hover:scale-110 transition-transform duration-500 group-hover:shadow-lg group-hover:shadow-indigo-500/10">
          {icon}
        </div>
        <h3 className="font-bold text-lg text-white/90 mb-2">{title}</h3>
        <p className="text-sm text-white/40 leading-relaxed">{description}</p>
      </div>
    </motion.div>
  );
}

// ============================================================================
// Branch Card
// ============================================================================
function BranchCard({
  emoji,
  name,
  description,
  gradient,
  borderColor,
  delay,
}: {
  emoji: string;
  name: string;
  description: string;
  gradient: string;
  borderColor: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.6, delay, type: "spring", stiffness: 200, damping: 20 }}
      whileHover={{ scale: 1.04, y: -4 }}
      className={cn(
        "group relative rounded-2xl border bg-gradient-to-br backdrop-blur-md p-8 text-center transition-all duration-500 hover:shadow-2xl",
        gradient,
        borderColor
      )}
    >
      <div className="text-5xl mb-4 transition-transform duration-500 group-hover:scale-110 group-hover:-translate-y-1">
        {emoji}
      </div>
      <h3 className="text-xl font-bold text-white/90 mb-1">{name}</h3>
      <p className="text-sm text-white/40">{description}</p>
      <div className="flex items-center justify-center gap-1 mt-3 text-white/30">
        <MapPin className="w-3 h-3" />
        <span className="text-xs">Pune, Maharashtra</span>
      </div>
    </motion.div>
  );
}

// ============================================================================
// LANDING PAGE COMPONENT
// ============================================================================
export function LandingPage({
  onSignIn,
  isLoading = false,
  loadingMessage = "Loading...",
  error,
  onClearError,
}: LandingPageProps) {
  const { t, language, changeLanguage } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuth();

  // Redirect authenticated users
  useEffect(() => {
    if (isAuthenticated && role) {
      void navigate(getRoleDashboard(role), { replace: true });
    }
  }, [isAuthenticated, role, navigate]);

  // ── Loading state ──────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center">
        <Spinner className="size-12 text-primary" />
        <p className="mt-4 text-lg text-muted-foreground">{loadingMessage}</p>
      </div>
    );
  }

  // ── Error state ────────────────────────────────────────────────
  if (error) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6">
        <div className="max-w-md w-full text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
            <AlertCircle className="w-6 h-6 text-destructive" />
          </div>
          <h2 className="text-xl font-semibold text-foreground mb-2">
            {t("landing.authFailed")}
          </h2>
          <p className="text-muted-foreground mb-6">{error}</p>
          <div className="flex gap-3 justify-center">
            {onClearError && (
              <Button variant="outline" onClick={onClearError}>
                {t("common.dismiss")}
              </Button>
            )}
            {onSignIn && <Button onClick={onSignIn}>{t("common.tryAgain")}</Button>}
          </div>
        </div>
      </div>
    );
  }

  // ── Main landing page ──────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 text-white overflow-hidden">
      {/* ═══════════ BACKGROUND EFFECTS ═══════════ */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {/* Animated gradient blobs */}
        <motion.div
          animate={{ x: [0, 60, -40, 0], y: [0, -50, 30, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute top-20 -left-32 w-[500px] h-[500px] bg-indigo-500/8 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -50, 40, 0], y: [0, 40, -30, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute top-1/3 -right-48 w-[400px] h-[400px] bg-purple-500/8 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ x: [0, 30, -60, 0], y: [0, -40, 50, 0] }}
          transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-20 left-1/4 w-[450px] h-[450px] bg-cyan-500/6 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -20, 40, 0], y: [0, 60, -20, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
          className="absolute top-2/3 right-1/4 w-[300px] h-[300px] bg-pink-500/5 rounded-full blur-3xl"
        />
        {/* Floating grid dots */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      {/* ═══════════ TOP NAV BAR ═══════════ */}
      <header className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl bg-white/[0.03] border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-6 sm:px-10 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-xl shadow-indigo-500/30">
              <span className="text-lg font-black text-white tracking-tighter">EE</span>
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-indigo-300 to-purple-300 bg-clip-text text-transparent">
              {t("landingPage.title")}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {/* Language toggle */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void changeLanguage(language === "en" ? "hi" : "en")}
              className="text-white/60 hover:text-white hover:bg-white/10 rounded-full px-3 h-9 text-sm font-semibold border border-white/10"
            >
              🌐 {language === "en" ? "हिं" : "EN"}
            </Button>
            {/* Sign In */}
            {onSignIn && (
              <Button
                onClick={onSignIn}
                className="bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white/20 transition-all duration-300 rounded-xl px-6"
              >
                {t("landingPage.signIn")}
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* ═══════════ HERO SECTION ═══════════ */}
      <section className="relative z-10 flex flex-col items-center justify-center px-6 pt-32 sm:pt-40 pb-20 min-h-screen">
        <div className="mx-auto max-w-5xl text-center">
          {/* Floating badge */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-md mb-10"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-sm text-white/70">{t("landingPage.tagline")}</span>
          </motion.div>

          {/* Main headline */}
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, type: "spring", stiffness: 100 }}
            className="text-5xl sm:text-6xl lg:text-8xl font-extrabold tracking-tight leading-[1.05]"
          >
            <span className="bg-gradient-to-r from-white via-indigo-200 to-white bg-clip-text text-transparent">
              ExamEdge
            </span>
            <br />
            <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              Academy
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25 }}
            className="mt-8 text-lg sm:text-xl lg:text-2xl text-white/45 max-w-3xl mx-auto leading-relaxed"
          >
            {t("landingPage.subtitle")}
          </motion.p>

          {/* CTA Button */}
          {onSignIn && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.4 }}
              className="mt-12"
            >
              <Button
                size="lg"
                onClick={onSignIn}
                className="relative bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white px-10 py-7 text-lg rounded-2xl shadow-2xl shadow-indigo-500/30 transition-all duration-300 hover:shadow-indigo-500/50 hover:-translate-y-1 group"
              >
                {t("landing.getStarted")}
                <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
            </motion.div>
          )}
        </div>

        {/* Scroll indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
          className="absolute bottom-10"
        >
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
          >
            <ChevronDown className="w-8 h-8 text-white/20" />
          </motion.div>
        </motion.div>
      </section>

      {/* ═══════════ STATS SECTION ═══════════ */}
      <section className="relative z-10 py-16 px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            { value: 400, suffix: "+", label: t("landingPage.statsStudents") },
            { value: 3, suffix: "", label: t("landingPage.statsBranches") },
            { value: 0, suffix: "", label: t("landingPage.statsCoaching"), isText: true },
            { value: 5, suffix: "+", label: t("landingPage.statsExperience") },
          ].map((stat, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className="text-center"
            >
              <p className="text-4xl sm:text-5xl font-extrabold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                {stat.isText ? (
                  "JEE & NEET"
                ) : (
                  <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                )}
              </p>
              <p className="text-sm text-white/40 mt-2 font-medium">{stat.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ═══════════ FEATURES SECTION ═══════════ */}
      <section id="features" className="relative z-10 py-20 px-6 sm:px-10">
        <div className="max-w-6xl mx-auto">
          {/* Section heading */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white/90 mb-3">
              {t("landingPage.features")}
            </h2>
            <div className="w-20 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full mx-auto" />
          </motion.div>

          {/* Feature cards grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={<ClipboardCheck className="w-7 h-7" />}
              title={t("landingPage.featureAttendance")}
              description={t("landingPage.featureAttendanceDesc")}
              delay={0}
            />
            <FeatureCard
              icon={<BookOpen className="w-7 h-7" />}
              title={t("landingPage.featureAssignments")}
              description={t("landingPage.featureAssignmentsDesc")}
              delay={0.08}
            />
            <FeatureCard
              icon={<Trophy className="w-7 h-7" />}
              title={t("landingPage.featureTests")}
              description={t("landingPage.featureTestsDesc")}
              delay={0.16}
            />
            <FeatureCard
              icon={<CreditCard className="w-7 h-7" />}
              title={t("landingPage.featureFees")}
              description={t("landingPage.featureFeesDesc")}
              delay={0.24}
            />
            <FeatureCard
              icon={<MessageCircle className="w-7 h-7" />}
              title={t("landingPage.featureDoubts")}
              description={t("landingPage.featureDoubtsDesc")}
              delay={0.32}
            />
            <FeatureCard
              icon={<Users className="w-7 h-7" />}
              title={t("landingPage.featureParent")}
              description={t("landingPage.featureParentDesc")}
              delay={0.4}
            />
          </div>
        </div>
      </section>

      {/* ═══════════ BRANCHES SECTION ═══════════ */}
      <section id="branches" className="relative z-10 py-20 px-6 sm:px-10">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white/90 mb-3">
              {t("landingPage.branches")}
            </h2>
            <div className="w-20 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full mx-auto" />
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <BranchCard
              emoji="🏛️"
              name={t("landingPage.branchKothrud")}
              description={t("landingPage.branchKothrudDesc")}
              gradient="from-blue-500/15 to-cyan-500/5"
              borderColor="border-blue-500/15 hover:border-blue-400/35"
              delay={0}
            />
            <BranchCard
              emoji="🏢"
              name={t("landingPage.branchHinjewadi")}
              description={t("landingPage.branchHinjewadiDesc")}
              gradient="from-purple-500/15 to-pink-500/5"
              borderColor="border-purple-500/15 hover:border-purple-400/35"
              delay={0.1}
            />
            <BranchCard
              emoji="🎓"
              name={t("landingPage.branchWakad")}
              description={t("landingPage.branchWakadDesc")}
              gradient="from-emerald-500/15 to-teal-500/5"
              borderColor="border-emerald-500/15 hover:border-emerald-400/35"
              delay={0.2}
            />
          </div>
        </div>
      </section>

      {/* ═══════════ FOOTER ═══════════ */}
      <footer className="relative z-10 py-12 border-t border-white/5 bg-black/20">
        <div className="max-w-6xl mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mb-8">
            {/* Brand */}
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                  <span className="text-sm font-black text-white tracking-tighter">EE</span>
                </div>
                <span className="text-lg font-bold bg-gradient-to-r from-indigo-300 to-purple-300 bg-clip-text text-transparent">
                  ExamEdge Academy
                </span>
              </div>
              <p className="text-sm text-white/30">
                {t("landingPage.subtitle")}
              </p>
            </div>

            {/* Contact */}
            <div>
              <h4 className="font-semibold text-white/70 mb-3">{t("landingPage.contactUs")}</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-white/30">
                  <Mail className="w-4 h-4" />
                  <span>info@examedge.academy</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-white/30">
                  <Phone className="w-4 h-4" />
                  <span>+91 20-XXXX-XXXX</span>
                </div>
              </div>
            </div>

            {/* Social */}
            <div>
              <h4 className="font-semibold text-white/70 mb-3">Follow Us</h4>
              <div className="flex items-center gap-3">
                {["Twitter", "Instagram", "LinkedIn"].map((s) => (
                  <div
                    key={s}
                    className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/30 hover:text-white/60 hover:bg-white/10 transition-all cursor-pointer"
                  >
                    <Globe className="w-4 h-4" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-white/5 pt-6 text-center">
            <p className="text-sm text-white/25">
              {t("landingPage.poweredBy")}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
