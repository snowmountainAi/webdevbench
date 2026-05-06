/**
 * LandingPage - Stunning SaaS-grade landing page for SmartCoach Academy
 */

import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { MockLandingPage } from "./MockLandingPage";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import {
  Calendar,
  BarChart3,
  BookOpen,
  MessageSquare,
  ClipboardCheck,
  CreditCard,
  MapPin,
  ChevronRight,
  Sparkles,
} from "lucide-react";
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
// FLOATING SHAPES (Hero background)
// ============================================================================

const FLOATING_SHAPES = [
  { size: 300, x: "10%", y: "20%", color: "from-indigo-500/8 to-purple-500/4", duration: 22, dx: 30, dy: 20 },
  { size: 200, x: "75%", y: "10%", color: "from-pink-500/6 to-rose-500/3", duration: 18, dx: -25, dy: 35 },
  { size: 150, x: "60%", y: "65%", color: "from-blue-500/7 to-cyan-500/3", duration: 25, dx: 20, dy: -30 },
  { size: 100, x: "20%", y: "70%", color: "from-purple-500/8 to-indigo-500/4", duration: 20, dx: -15, dy: 25 },
  { size: 80, x: "85%", y: "45%", color: "from-emerald-500/6 to-teal-500/3", duration: 16, dx: 10, dy: -20 },
  { size: 250, x: "40%", y: "80%", color: "from-violet-500/5 to-purple-500/2", duration: 24, dx: -20, dy: -15 },
  { size: 120, x: "5%", y: "45%", color: "from-amber-500/5 to-orange-500/3", duration: 19, dx: 25, dy: 15 },
];

function FloatingShapes() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
      {FLOATING_SHAPES.map((shape, i) => (
        <motion.div
          key={i}
          className={cn("absolute rounded-full bg-gradient-to-br blur-3xl", shape.color)}
          style={{
            width: shape.size,
            height: shape.size,
            left: shape.x,
            top: shape.y,
          }}
          animate={{
            x: [0, shape.dx, -shape.dx / 2, 0],
            y: [0, shape.dy, -shape.dy / 2, 0],
            opacity: [0.4, 0.7, 0.5, 0.4],
          }}
          transition={{
            duration: shape.duration,
            repeat: Infinity,
            repeatType: "reverse",
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

// ============================================================================
// GRID BACKGROUND PATTERN
// ============================================================================

function GridPattern() {
  return (
    <div
      className="absolute inset-0 z-0 pointer-events-none opacity-[0.03]"
      style={{
        backgroundImage: `radial-gradient(circle, rgba(255,255,255,0.8) 1px, transparent 1px)`,
        backgroundSize: "40px 40px",
      }}
    />
  );
}

// ============================================================================
// FEATURE DATA
// ============================================================================

const FEATURES = [
  {
    icon: Calendar,
    title: "Smart Scheduling",
    description: "AI-powered timetable management for batches, rooms, and teachers with zero conflicts.",
    gradient: "from-indigo-500 to-blue-600",
  },
  {
    icon: BarChart3,
    title: "Performance Analytics",
    description: "Track student progress with detailed score trends, percentile rankings, and subject comparisons.",
    gradient: "from-purple-500 to-violet-600",
  },
  {
    icon: BookOpen,
    title: "Study Materials Hub",
    description: "Centralized repository for notes, assignments, previous year papers, and video resources.",
    gradient: "from-emerald-500 to-teal-600",
  },
  {
    icon: MessageSquare,
    title: "Parent Connect",
    description: "Real-time communication channel between parents and teachers with instant notifications.",
    gradient: "from-pink-500 to-rose-600",
  },
  {
    icon: ClipboardCheck,
    title: "Attendance Tracking",
    description: "Digital attendance with automated alerts, monthly reports, and absence trend analysis.",
    gradient: "from-amber-500 to-orange-600",
  },
  {
    icon: CreditCard,
    title: "Fee Management",
    description: "Streamlined billing, payment tracking, automated overdue reminders, and receipt generation.",
    gradient: "from-cyan-500 to-blue-600",
  },
];

// ============================================================================
// SECTION: HERO
// ============================================================================

function HeroSection({ onSignIn }: { onSignIn?: () => void }) {
  const statsRef = useRef<HTMLDivElement>(null);
  const statsInView = useInView(statsRef, { once: true, margin: "-50px" });

  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center px-6 pt-24 pb-20 overflow-hidden">
      <FloatingShapes />
      <GridPattern />

      {/* Content */}
      <div className="relative z-10 max-w-4xl mx-auto text-center">
        {/* Tag */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-white/10 bg-white/5 backdrop-blur-md mb-8"
        >
          <Sparkles className="h-4 w-4 text-indigo-400" />
          <span className="text-sm font-medium text-gray-300">
            India's #1 Coaching Platform
          </span>
        </motion.div>

        {/* Main Heading */}
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="text-5xl sm:text-6xl lg:text-7xl font-extrabold leading-[1.1] tracking-tight mb-6"
        >
          <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            SmartCoach
          </span>
          <br />
          <span className="text-white">Academy</span>
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="text-xl sm:text-2xl font-semibold text-gray-200 mb-3"
        >
          Excel in JEE & NEET
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="text-base sm:text-lg text-gray-400 max-w-xl mx-auto mb-10"
        >
          India's premier coaching platform powered by smart technology.
          Transform your exam preparation with data-driven insights.
        </motion.p>

        {/* CTA */}
        {onSignIn && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
          >
            <button
              onClick={onSignIn}
              className="group relative inline-flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white px-8 py-4 rounded-2xl text-lg font-semibold shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/40 hover:-translate-y-1 transition-all duration-300"
            >
              Sign In to Get Started
              <ChevronRight className="h-5 w-5 group-hover:translate-x-1 transition-transform duration-300" />
            </button>
          </motion.div>
        )}

        {/* Stats Bar */}
        <motion.div
          ref={statsRef}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7 }}
          className="mt-16 flex flex-wrap justify-center gap-8 sm:gap-12"
        >
          <div className="text-center">
            <p className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              <AnimatedCounter target={500} suffix="+" trigger={statsInView} duration={2000} />
            </p>
            <p className="text-sm text-gray-400 mt-1">Students</p>
          </div>
          <div className="text-center">
            <p className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
              <AnimatedCounter target={50} suffix="+" trigger={statsInView} duration={2000} />
            </p>
            <p className="text-sm text-gray-400 mt-1">Teachers</p>
          </div>
          <div className="text-center">
            <p className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-pink-400 to-rose-400 bg-clip-text text-transparent">
              <AnimatedCounter target={95} suffix="%" trigger={statsInView} duration={2000} />
            </p>
            <p className="text-sm text-gray-400 mt-1">Success Rate</p>
          </div>
        </motion.div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2"
      >
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="w-6 h-10 rounded-full border-2 border-white/20 flex items-start justify-center p-1.5"
        >
          <div className="w-1.5 h-1.5 rounded-full bg-white/50" />
        </motion.div>
      </motion.div>
    </section>
  );
}

// ============================================================================
// SECTION: FEATURES (Bento Grid)
// ============================================================================

function FeaturesSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: "-80px" });

  // Bento grid layout: row spans differ
  const gridClasses = [
    "sm:col-span-2", // Feature 1: spans 2
    "sm:col-span-1", // Feature 2: spans 1
    "sm:col-span-1", // Feature 3: spans 1
    "sm:col-span-2", // Feature 4: spans 2
    "sm:col-span-1", // Feature 5: spans 1
    "sm:col-span-1", // Feature 6: spans 1
  ];

  return (
    <section ref={sectionRef} className="relative px-6 py-24 sm:py-32">
      <div className="max-w-6xl mx-auto">
        {/* Section Title */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-4">
            Everything You Need
          </h2>
          <div className="h-1 w-24 mx-auto rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
        </motion.div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
          {FEATURES.map((feature, i) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className={cn(
                  "group relative rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 sm:p-7 transition-all duration-500 hover:border-indigo-500/40 hover:bg-white/[0.06] hover:scale-[1.02] hover:shadow-2xl hover:shadow-indigo-500/10",
                  gridClasses[i],
                )}
              >
                {/* Icon */}
                <div
                  className={cn(
                    "h-12 w-12 rounded-xl bg-gradient-to-br flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110",
                    feature.gradient,
                  )}
                >
                  <Icon className="h-6 w-6 text-white" />
                </div>

                <h3 className="text-lg font-bold text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-sm text-gray-400 leading-relaxed">
                  {feature.description}
                </p>

                {/* Hover glow */}
                <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none bg-gradient-to-br from-indigo-500/5 to-purple-500/5" />
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// SECTION: BRANCHES
// ============================================================================

function BranchesSection() {
  const branches = [
    { name: "Koramangala", city: "Bangalore", gradient: "from-indigo-500/20 to-indigo-500/5", border: "border-indigo-500/30 hover:border-indigo-500/60" },
    { name: "Whitefield", city: "Bangalore", gradient: "from-purple-500/20 to-purple-500/5", border: "border-purple-500/30 hover:border-purple-500/60" },
  ];

  return (
    <section className="relative px-6 py-24">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Our Branches
          </h2>
          <div className="h-1 w-20 mx-auto rounded-full bg-gradient-to-r from-indigo-500 to-purple-500" />
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {branches.map((branch, i) => (
            <motion.div
              key={branch.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.15 }}
              className={cn(
                "relative rounded-2xl border bg-white/[0.03] backdrop-blur-xl p-8 transition-all duration-500 hover:bg-white/[0.06] hover:scale-[1.02] hover:shadow-2xl",
                branch.border,
              )}
            >
              <div
                className={cn(
                  "absolute inset-0 rounded-2xl bg-gradient-to-br opacity-30 pointer-events-none",
                  branch.gradient,
                )}
              />
              <div className="relative flex items-center gap-4">
                <div className="h-14 w-14 rounded-2xl bg-white/10 flex items-center justify-center">
                  <MapPin className="h-7 w-7 text-indigo-400" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">{branch.name}</h3>
                  <p className="text-sm text-gray-400">{branch.city}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// SECTION: STATS (Full-width dark section)
// ============================================================================

function StatsSection() {
  const statsRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(statsRef, { once: true, margin: "-100px" });

  const stats = [
    { target: 500, suffix: "+", label: "Students Coached" },
    { target: 1000, suffix: "+", label: "Tests Conducted" },
    { target: 95, suffix: "%", label: "Success Rate" },
    { target: 2, suffix: "", label: "Branches" },
  ];

  return (
    <section
      ref={statsRef}
      className="relative py-24 sm:py-32 overflow-hidden"
    >
      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-gray-950 via-indigo-950/30 to-gray-950 pointer-events-none" />
      <GridPattern />

      <div className="relative z-10 max-w-6xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-2">
            Our Impact in Numbers
          </h2>
          <p className="text-gray-400">Results that speak for themselves</p>
        </motion.div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="text-center"
            >
              <p className="text-4xl sm:text-5xl lg:text-6xl font-extrabold bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                <AnimatedCounter
                  target={stat.target}
                  suffix={stat.suffix}
                  trigger={isInView}
                  duration={2500}
                />
              </p>
              <p className="text-sm sm:text-base text-gray-400 mt-2 font-medium">
                {stat.label}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// SECTION: FOOTER
// ============================================================================

function Footer() {
  return (
    <footer className="relative pt-16 pb-10">
      {/* Gradient accent line */}
      <div className="h-px w-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />

      <div className="max-w-6xl mx-auto px-6 pt-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mb-10">
          {/* Brand */}
          <div>
            <h3 className="text-lg font-bold text-white mb-2">SmartCoach Academy</h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              India's premier coaching platform for JEE & NEET preparation,
              powered by smart technology and data-driven insights.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-3">
              Programs
            </h4>
            <ul className="space-y-2 text-sm text-gray-500">
              <li>JEE Main & Advanced</li>
              <li>NEET UG</li>
              <li>Foundation Courses</li>
              <li>Crash Courses</li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-3">
              Contact
            </h4>
            <ul className="space-y-2 text-sm text-gray-500">
              <li>info@smartcoach.academy</li>
              <li>Koramangala, Bangalore</li>
              <li>Whitefield, Bangalore</li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="border-t border-white/5 pt-6 text-center space-y-2">
          <p className="text-sm text-gray-400">
            Powered by{" "}
            <span className="font-semibold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              SmartCoach Academy
            </span>
          </p>
          <p className="text-xs text-gray-600">
            Built with AgentQ from Qwikbuild
          </p>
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
  // ──────────────────────────────────────────────────────────────
  // Show MockLandingPage while app is being built
  // ──────────────────────────────────────────────────────────────
  if (!IS_APP_READY) {
    return (
      <MockLandingPage
        onSignIn={onSignIn}
        isLoading={isLoading}
        loadingMessage={loadingMessage}
        error={error}
        onClearError={onClearError}
      />
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Loading state
  // ──────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center">
        <Spinner className="size-12 text-indigo-400" />
        <p className="mt-4 text-lg text-gray-400">{loadingMessage}</p>
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Error state
  // ──────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center px-6">
        <div className="max-w-md w-full text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center mb-6">
            <AlertCircle className="w-6 h-6 text-red-400" />
          </div>
          <h2 className="text-xl font-semibold text-white mb-3">
            Authentication Failed
          </h2>
          <p className="text-gray-400 mb-8">{error}</p>
          <div className="flex gap-3 justify-center">
            {onClearError && (
              <Button
                variant="outline"
                onClick={onClearError}
                className="bg-transparent border-white/10 text-gray-300 hover:bg-white/5"
              >
                Dismiss
              </Button>
            )}
            {onSignIn && (
              <Button
                onClick={onSignIn}
                className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:opacity-90"
              >
                Try Again
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Main Landing Page
  // ──────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-950 text-white scroll-smooth overflow-x-hidden">
      {/* Header */}
      {onSignIn && (
        <header className="fixed top-0 left-0 right-0 z-50 px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent hidden sm:inline">
                SmartCoach
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={onSignIn}
              className="bg-white/5 border-white/10 text-gray-200 hover:bg-white/10 hover:border-white/20 backdrop-blur-md"
            >
              Sign In
            </Button>
          </div>
        </header>
      )}

      {/* Sections */}
      <HeroSection onSignIn={onSignIn} />
      <FeaturesSection />
      <BranchesSection />
      <StatsSection />
      <Footer />
    </div>
  );
}

export default LandingPage;
