
/**
 * LandingPage - Premium VettAI landing page
 * ABSOLUTELY STUNNING glassmorphism design with animated backgrounds
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { motion, useInView } from "framer-motion";
import {
  Brain,
  Shield,
  LineChart,
  ScrollText,
  Loader2,
  AlertCircle,
  X,
  Sparkles,
  Eye,
  Target,
  IndianRupee,
  Upload,
  Zap,
  FileCheck,
  Check,
  ArrowRight,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import { useAnimatedCounter } from "@/hooks/use-animated-counter";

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
// ANIMATIONS
// ============================================================================

const fadeUp = {
  initial: { opacity: 0, y: 40 },
  animate: { opacity: 1, y: 0 },
};

const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
};

const stagger = {
  animate: { transition: { staggerChildren: 0.12 } },
};

const scaleUp = {
  initial: { opacity: 0, scale: 0.9 },
  animate: { opacity: 1, scale: 1 },
};

// ============================================================================
// ANIMATED BACKGROUND MESH
// ============================================================================

function AnimatedBackground() {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none">
      {/* Animated gradient orbs */}
      <div
        className="absolute w-[600px] h-[600px] rounded-full opacity-[0.12] blur-[120px]"
        style={{
          background: "radial-gradient(circle, #00D4FF 0%, transparent 70%)",
          top: "10%",
          left: "20%",
          animation: "float-orb-1 20s ease-in-out infinite",
        }}
      />
      <div
        className="absolute w-[500px] h-[500px] rounded-full opacity-[0.08] blur-[100px]"
        style={{
          background: "radial-gradient(circle, #7C3AED 0%, transparent 70%)",
          top: "50%",
          right: "10%",
          animation: "float-orb-2 25s ease-in-out infinite",
        }}
      />
      <div
        className="absolute w-[400px] h-[400px] rounded-full opacity-[0.06] blur-[80px]"
        style={{
          background: "radial-gradient(circle, #06b6d4 0%, transparent 70%)",
          bottom: "10%",
          left: "40%",
          animation: "float-orb-3 18s ease-in-out infinite",
        }}
      />
      <div
        className="absolute w-[300px] h-[300px] rounded-full opacity-[0.1] blur-[90px]"
        style={{
          background: "radial-gradient(circle, #3b82f6 0%, transparent 70%)",
          top: "30%",
          left: "60%",
          animation: "float-orb-4 22s ease-in-out infinite",
        }}
      />

      {/* Subtle grid pattern */}
      <div
        className="fixed inset-0 opacity-[0.02]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
        }}
      />

      <style>{`
        @keyframes float-orb-1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          25% { transform: translate(80px, -60px) scale(1.1); }
          50% { transform: translate(-40px, 40px) scale(0.95); }
          75% { transform: translate(60px, 80px) scale(1.05); }
        }
        @keyframes float-orb-2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(-100px, 50px) scale(1.15); }
          66% { transform: translate(60px, -80px) scale(0.9); }
        }
        @keyframes float-orb-3 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(100px, -100px) scale(1.2); }
        }
        @keyframes float-orb-4 {
          0%, 100% { transform: translate(0, 0); }
          25% { transform: translate(-60px, 40px); }
          75% { transform: translate(40px, -60px); }
        }
      `}</style>
    </div>
  );
}

// ============================================================================
// GOOGLE ICON
// ============================================================================

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

// ============================================================================
// NAVBAR
// ============================================================================

function Navbar({ onSignIn }: { onSignIn?: () => void }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-[#0A0F1E]/80 backdrop-blur-2xl border-b border-white/[0.06] shadow-2xl shadow-black/20"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 shadow-lg shadow-cyan-500/20">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-black tracking-tight">
              <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">Vett</span>
              <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">AI</span>
            </span>
          </div>

          {/* Nav links */}
          <div className="hidden md:flex items-center gap-8">
            <button onClick={() => scrollTo("features")} className="text-sm text-white/50 hover:text-white/90 transition-colors">
              Features
            </button>
            <button onClick={() => scrollTo("how-it-works")} className="text-sm text-white/50 hover:text-white/90 transition-colors">
              How It Works
            </button>
            <button onClick={() => scrollTo("pricing")} className="text-sm text-white/50 hover:text-white/90 transition-colors">
              Pricing
            </button>
          </div>

          {/* CTAs */}
          <div className="flex items-center gap-3">
            <Button
              onClick={onSignIn}
              variant="ghost"
              className="text-white/60 hover:text-white hover:bg-white/5 hidden sm:inline-flex"
            >
              Sign In
            </Button>
            <Button
              onClick={onSignIn}
              className="bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:from-cyan-400 hover:to-blue-400 shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/30 transition-all duration-300 rounded-xl px-5"
            >
              Get Started
            </Button>
          </div>
        </div>
      </div>
    </motion.nav>
  );
}

// ============================================================================
// HERO SECTION
// ============================================================================

function HeroSection({ onSignIn }: { onSignIn?: () => void }) {
  return (
    <section className="relative min-h-screen flex items-center justify-center px-4 pt-20">
      <motion.div
        variants={stagger}
        initial="initial"
        animate="animate"
        className="text-center max-w-4xl mx-auto"
      >
        {/* Badge */}
        <motion.div variants={fadeUp} transition={{ duration: 0.6 }}>
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/5 text-cyan-300 text-xs font-medium mb-8">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Due Diligence Platform
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h1
          variants={fadeUp}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tight leading-[1.1] mb-6"
        >
          <span className="bg-gradient-to-r from-white via-white to-white/80 bg-clip-text text-transparent">
            AI-Powered{" "}
          </span>
          <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-purple-400 bg-clip-text text-transparent">
            Due Diligence
          </span>
          <br />
          <span className="bg-gradient-to-r from-white/90 to-white/60 bg-clip-text text-transparent">
            for Indian Investment Firms
          </span>
        </motion.h1>

        {/* Subheadline */}
        <motion.p
          variants={fadeUp}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-lg md:text-xl text-white/40 max-w-2xl mx-auto leading-relaxed mb-10"
        >
          Analyze documents, detect risks, and generate comprehensive due diligence reports — with auditable AI reasoning.
        </motion.p>

        {/* CTAs */}
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12"
        >
          <Button
            onClick={onSignIn}
            size="lg"
            className="relative overflow-hidden bg-gradient-to-r from-cyan-500 to-purple-500 text-white font-semibold px-8 py-6 rounded-2xl text-base shadow-2xl shadow-cyan-500/25 transition-all duration-300 hover:shadow-cyan-500/40 hover:-translate-y-1 group"
          >
            <span className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-r from-cyan-400/20 via-transparent to-purple-400/20" />
            <span className="relative flex items-center gap-2">
              Start Free Trial
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Button>
          <Button
            variant="ghost"
            size="lg"
            onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })}
            className="text-white/50 hover:text-white/80 hover:bg-white/5 rounded-2xl px-8 py-6 border border-white/10 hover:border-white/20 transition-all duration-300"
          >
            Watch Demo
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </motion.div>

        {/* Trust badges */}
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="flex flex-wrap items-center justify-center gap-4"
        >
          {[
            { icon: Shield, label: "SEBI Compliant" },
            { icon: ScrollText, label: "Immutable Audit Trail" },
            { icon: Brain, label: "AI-Powered Analysis" },
          ].map((badge) => (
            <div
              key={badge.label}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-sm"
            >
              <badge.icon className="h-4 w-4 text-cyan-400/60" />
              <span className="text-xs text-white/40 font-medium">{badge.label}</span>
            </div>
          ))}
        </motion.div>
      </motion.div>
    </section>
  );
}

// ============================================================================
// FEATURES SECTION
// ============================================================================

interface Feature {
  icon: React.ElementType;
  title: string;
  description: string;
  gradient: string;
  borderColor: string;
  iconColor: string;
  span?: string;
}

const FEATURES: Feature[] = [
  {
    icon: Sparkles,
    title: "Multi-Stage AI Analysis Pipeline",
    description: "Entity extraction, contradiction detection, risk scoring, and report generation — all automated with auditable AI reasoning.",
    gradient: "from-violet-500/20 to-purple-500/10",
    borderColor: "border-violet-500/15 hover:border-violet-400/40",
    iconColor: "text-violet-400",
    span: "md:col-span-2",
  },
  {
    icon: LineChart,
    title: "Monte Carlo Risk Simulation",
    description: "Advanced probabilistic risk modeling with 1000+ scenario simulations and configurable parameters.",
    gradient: "from-blue-500/20 to-cyan-500/10",
    borderColor: "border-blue-500/15 hover:border-blue-400/40",
    iconColor: "text-blue-400",
  },
  {
    icon: Eye,
    title: "AI Vision Document Analysis",
    description: "Upload PDFs, images, spreadsheets — our AI extracts entities, detects contradictions, and scores risk automatically.",
    gradient: "from-cyan-500/20 to-teal-500/10",
    borderColor: "border-cyan-500/15 hover:border-cyan-400/40",
    iconColor: "text-cyan-400",
  },
  {
    icon: ScrollText,
    title: "Immutable Audit Trail",
    description: "Every action, every analysis, every decision — logged with timestamps and user attribution for complete compliance.",
    gradient: "from-amber-500/20 to-orange-500/10",
    borderColor: "border-amber-500/15 hover:border-amber-400/40",
    iconColor: "text-amber-400",
  },
  {
    icon: Target,
    title: "Multi-Dimensional Risk Scoring",
    description: "Financial, regulatory, reputation, and operational risk dimensions with configurable weight matrices.",
    gradient: "from-red-500/20 to-pink-500/10",
    borderColor: "border-red-500/15 hover:border-red-400/40",
    iconColor: "text-red-400",
  },
  {
    icon: IndianRupee,
    title: "Indian Financial Context",
    description: "Built for Indian investment firms — lakhs, crores, SEBI compliance, FY conventions, and regulatory intelligence.",
    gradient: "from-emerald-500/20 to-green-500/10",
    borderColor: "border-emerald-500/15 hover:border-emerald-400/40",
    iconColor: "text-emerald-400",
    span: "md:col-span-2",
  },
];

function FeaturesSection() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section id="features" className="relative py-24 px-4">
      <div className="max-w-6xl mx-auto" ref={ref}>
        <motion.div
          initial="initial"
          animate={isInView ? "animate" : "initial"}
          variants={stagger}
        >
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="text-center mb-16">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-blue-500/20 bg-blue-500/5 text-blue-300 text-xs font-medium mb-4">
              <Zap className="h-3 w-3" /> Features
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-white/90 mb-4">
              Powerful Features for Modern Due Diligence
            </h2>
            <p className="text-base text-white/30 max-w-xl mx-auto">
              Everything you need to make informed investment decisions, backed by AI and regulatory intelligence.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {FEATURES.map((f) => (
              <motion.div
                key={f.title}
                variants={fadeUp}
                transition={{ duration: 0.5 }}
                className={`group relative overflow-hidden rounded-2xl border backdrop-blur-xl bg-white/[0.03] p-6 transition-all duration-500 hover:bg-white/[0.06] hover:-translate-y-1 hover:shadow-xl ${f.borderColor} ${f.span ?? ""}`}
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${f.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
                <div className="relative">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.05] border border-white/[0.06] mb-4 transition-transform duration-300 group-hover:scale-110">
                    <f.icon className={`w-6 h-6 ${f.iconColor}`} />
                  </div>
                  <h3 className="text-white font-semibold text-sm mb-2">{f.title}</h3>
                  <p className="text-white/30 text-xs leading-relaxed">{f.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ============================================================================
// HOW IT WORKS SECTION
// ============================================================================

function HowItWorksSection() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  const steps = [
    {
      icon: Upload,
      title: "Upload Documents",
      description: "Upload PDFs, images, spreadsheets — any due diligence document.",
      color: "from-blue-500 to-cyan-400",
      shadowColor: "shadow-blue-500/20",
    },
    {
      icon: Brain,
      title: "AI Analyzes & Scores Risk",
      description: "Multi-stage pipeline extracts entities, detects contradictions, scores risk.",
      color: "from-purple-500 to-violet-400",
      shadowColor: "shadow-purple-500/20",
    },
    {
      icon: FileCheck,
      title: "Review & Export Reports",
      description: "Comprehensive AI-generated reports with auditable reasoning and compliance tools.",
      color: "from-emerald-500 to-teal-400",
      shadowColor: "shadow-emerald-500/20",
    },
  ];

  return (
    <section id="how-it-works" className="relative py-24 px-4">
      <div className="max-w-5xl mx-auto" ref={ref}>
        <motion.div
          initial="initial"
          animate={isInView ? "animate" : "initial"}
          variants={stagger}
        >
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="text-center mb-16">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-purple-500/20 bg-purple-500/5 text-purple-300 text-xs font-medium mb-4">
              <Zap className="h-3 w-3" /> How It Works
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-white/90 mb-4">
              Three Simple Steps
            </h2>
            <p className="text-base text-white/30 max-w-lg mx-auto">
              From document upload to comprehensive risk report in minutes.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {/* Connecting line (desktop) */}
            <div className="hidden md:block absolute top-20 left-[20%] right-[20%] h-px border-t-2 border-dashed border-white/10" />

            {steps.map((step, i) => (
              <motion.div
                key={step.title}
                variants={fadeUp}
                transition={{ duration: 0.5, delay: i * 0.15 }}
                className="relative text-center"
              >
                {/* Step number */}
                <div className="flex justify-center mb-6">
                  <div className={`relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${step.color} shadow-xl ${step.shadowColor}`}>
                    <step.icon className="h-7 w-7 text-white" />
                    <div className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#0A0F1E] border-2 border-white/20 text-[10px] font-bold text-white">
                      {i + 1}
                    </div>
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{step.title}</h3>
                <p className="text-sm text-white/30 leading-relaxed">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ============================================================================
// STATS SECTION
// ============================================================================

function StatCounter({ target, suffix, label }: { target: number; suffix: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const value = useAnimatedCounter(isInView ? target : 0, 2000);

  return (
    <div ref={ref} className="text-center">
      <p className="text-4xl md:text-5xl font-black tracking-tight bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent tabular-nums">
        {Math.round(value).toLocaleString()}{suffix}
      </p>
      <p className="text-sm text-white/30 mt-2">{label}</p>
    </div>
  );
}

function StatsSection() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  return (
    <section className="relative py-24 px-4">
      <div className="max-w-5xl mx-auto" ref={ref}>
        <motion.div
          initial="initial"
          animate={isInView ? "animate" : "initial"}
          variants={stagger}
        >
          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mb-20">
            <StatCounter target={1000} suffix="+" label="Scenarios Per Simulation" />
            <StatCounter target={4} suffix="" label="Risk Dimensions Analyzed" />
            <StatCounter target={60} suffix="s" label="Average AI Analysis Time" />
          </div>

          {/* Testimonials */}
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="text-center mb-10">
            <h3 className="text-2xl font-bold text-white/80 mb-2">Trusted by Investment Professionals</h3>
            <p className="text-sm text-white/25">What our users say about VettAI</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                quote: "VettAI has transformed our due diligence process. What used to take weeks now takes hours with better accuracy.",
                name: "Priya Sharma",
                title: "Senior Analyst, Meridian Capital",
              },
              {
                quote: "The Monte Carlo simulation engine gives us unprecedented confidence in our risk assessments. Game-changer for compliance.",
                name: "Rajesh Kapoor",
                title: "Chief Risk Officer, Atlas Investments",
              },
              {
                quote: "The immutable audit trail alone is worth it. SEBI compliance has never been easier for our firm.",
                name: "Anita Patel",
                title: "Compliance Head, Nexus Ventures",
              },
            ].map((t) => (
              <motion.div
                key={t.name}
                variants={fadeUp}
                transition={{ duration: 0.5 }}
                className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-sm p-6"
              >
                <p className="text-sm text-white/40 leading-relaxed mb-4 italic">"{t.quote}"</p>
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-purple-500 text-white text-xs font-bold">
                    {t.name.split(" ").map((n) => n[0]).join("")}
                  </div>
                  <div>
                    <p className="text-sm text-white/70 font-medium">{t.name}</p>
                    <p className="text-[11px] text-white/25">{t.title}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ============================================================================
// PRICING SECTION
// ============================================================================

function PricingSection({ onSignIn }: { onSignIn?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });

  const plans = [
    {
      name: "Starter",
      price: "₹4,999",
      credits: "500",
      features: ["500 AI Analysis Credits", "5 Team Members", "Basic Risk Scoring", "Email Support", "Standard Audit Trail"],
      featured: false,
    },
    {
      name: "Professional",
      price: "₹14,999",
      credits: "2,000",
      features: ["2,000 AI Analysis Credits", "25 Team Members", "Advanced Risk Scoring", "Monte Carlo Simulations", "Priority Support", "Full Audit Trail", "Custom Risk Weights"],
      featured: true,
    },
    {
      name: "Enterprise",
      price: "₹39,999",
      credits: "6,000",
      features: ["6,000 AI Analysis Credits", "Unlimited Team Members", "Custom AI Models", "Dedicated Account Manager", "SLA Guarantee", "API Access", "White-label Reports"],
      featured: false,
    },
  ];

  return (
    <section id="pricing" className="relative py-24 px-4">
      <div className="max-w-5xl mx-auto" ref={ref}>
        <motion.div
          initial="initial"
          animate={isInView ? "animate" : "initial"}
          variants={stagger}
        >
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="text-center mb-16">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-500/20 bg-emerald-500/5 text-emerald-300 text-xs font-medium mb-4">
              <IndianRupee className="h-3 w-3" /> Pricing
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-white/90 mb-4">
              Simple, Transparent Pricing
            </h2>
            <p className="text-base text-white/30 max-w-lg mx-auto">
              Start with 100 free credits. No credit card required.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan, i) => (
              <motion.div
                key={plan.name}
                variants={scaleUp}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className={`relative overflow-hidden rounded-2xl border p-6 transition-all duration-500 hover:-translate-y-1 ${
                  plan.featured
                    ? "border-cyan-500/30 bg-gradient-to-br from-cyan-950/40 via-[#0A0F1E] to-purple-950/30 shadow-2xl shadow-cyan-500/10 md:scale-105 z-10"
                    : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12]"
                }`}
              >
                {plan.featured && (
                  <div className="absolute -right-8 top-5 rotate-45 bg-gradient-to-r from-cyan-500 to-blue-500 px-10 py-1 text-[10px] font-bold text-white shadow-md">
                    MOST POPULAR
                  </div>
                )}

                <p className={`text-sm font-semibold mb-1 ${plan.featured ? "text-cyan-300" : "text-white/60"}`}>
                  {plan.name}
                </p>
                <div className="flex items-baseline gap-1 mb-1">
                  <span className={`text-3xl font-bold ${plan.featured ? "bg-gradient-to-r from-cyan-300 to-blue-300 bg-clip-text text-transparent" : "text-white"}`}>
                    {plan.price}
                  </span>
                  <span className="text-sm text-white/30">/mo</span>
                </div>
                <p className={`text-sm mb-6 ${plan.featured ? "text-cyan-300/60" : "text-white/25"}`}>
                  {plan.credits} credits
                </p>

                <ul className="space-y-2.5 mb-6">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-white/40">
                      <Check className={`h-4 w-4 mt-0.5 shrink-0 ${plan.featured ? "text-cyan-400" : "text-white/20"}`} />
                      {f}
                    </li>
                  ))}
                </ul>

                <Button
                  onClick={onSignIn}
                  className={`w-full rounded-xl py-2.5 font-medium transition-all duration-300 ${
                    plan.featured
                      ? "bg-gradient-to-r from-cyan-500 to-blue-500 text-white shadow-lg shadow-cyan-500/25 hover:shadow-xl hover:shadow-cyan-500/30"
                      : "bg-white/[0.06] text-white/60 hover:bg-white/[0.12] hover:text-white border border-white/[0.06]"
                  }`}
                >
                  Get Started
                </Button>
              </motion.div>
            ))}
          </div>

          <motion.p variants={fadeUp} transition={{ duration: 0.4 }} className="text-center text-sm text-white/20 mt-8">
            All plans include 100 free credits to start. Upgrade or downgrade anytime.
          </motion.p>
        </motion.div>
      </div>
    </section>
  );
}

// ============================================================================
// FOOTER
// ============================================================================

function Footer() {
  return (
    <footer className="relative border-t border-white/[0.04] py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-blue-500">
                <Shield className="h-3.5 w-3.5 text-white" />
              </div>
              <span className="text-sm font-bold text-white/60">VettAI</span>
            </div>
            <p className="text-xs text-white/20 leading-relaxed">
              AI-Powered Due Diligence for Indian Investment Firms. Built for compliance, designed for speed.
            </p>
          </div>

          {/* Product */}
          <div>
            <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Product</p>
            <ul className="space-y-2">
              {["Features", "Pricing", "Demo"].map((item) => (
                <li key={item}>
                  <button
                    onClick={() => {
                      const id = item.toLowerCase();
                      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="text-xs text-white/20 hover:text-white/50 transition-colors"
                  >
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Company</p>
            <ul className="space-y-2">
              {["About", "Contact", "Blog"].map((item) => (
                <li key={item}>
                  <span className="text-xs text-white/20 cursor-default">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Legal</p>
            <ul className="space-y-2">
              {["Privacy", "Terms", "Security"].map((item) => (
                <li key={item}>
                  <span className="text-xs text-white/20 cursor-default">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/[0.04] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-white/15">© 2025 VettAI. Built for Indian Investment Firms.</p>
          <div className="flex items-center gap-3">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.06] bg-white/[0.02]">
                <div className="h-3 w-3 rounded-full bg-white/10" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </footer>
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
  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0A0F1E] flex flex-col items-center justify-center">
        <AnimatedBackground />
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 flex flex-col items-center"
        >
          <Loader2 className="w-10 h-10 animate-spin text-cyan-400 mb-4" />
          <p className="text-white/40 text-sm">{loadingMessage}</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0F1E] relative overflow-hidden">
      <AnimatedBackground />

      <div className="relative z-10">
        <Navbar onSignIn={onSignIn} />

        {/* Error banner */}
        {error && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-md w-full mx-4">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-red-500/30 bg-red-500/10 backdrop-blur-xl px-5 py-3 text-sm text-red-300 flex items-center gap-3 shadow-2xl"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span className="flex-1 text-left">{error}</span>
              {onClearError && (
                <button onClick={onClearError} className="shrink-0 text-red-400 hover:text-red-300 transition-colors">
                  <X className="h-4 w-4" />
                </button>
              )}
            </motion.div>
          </div>
        )}

        <HeroSection onSignIn={onSignIn} />
        <FeaturesSection />
        <HowItWorksSection />
        <StatsSection />
        <PricingSection onSignIn={onSignIn} />
        <Footer />
      </div>
    </div>
  );
}

export default LandingPage;
