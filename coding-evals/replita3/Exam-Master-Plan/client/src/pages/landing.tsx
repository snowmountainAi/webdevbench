import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  GraduationCap,
  ClipboardCheck,
  FileText,
  BarChart3,
  MessageCircleQuestion,
  CreditCard,
  Trophy,
  ArrowRight,
  BookOpen,
  Users,
  Building2,
} from "lucide-react";

const features = [
  {
    icon: ClipboardCheck,
    titleKey: "Attendance Tracking",
    descKey: "Mark and monitor daily attendance for every batch with calendar views and analytics.",
  },
  {
    icon: FileText,
    titleKey: "Assignment Management",
    descKey: "Create, distribute, and track assignments with file upload support for teachers and students.",
  },
  {
    icon: BarChart3,
    titleKey: "Test Scores",
    descKey: "Record test scores, track performance trends, and identify students needing attention.",
  },
  {
    icon: MessageCircleQuestion,
    titleKey: "Doubt Forum",
    descKey: "Interactive Q&A forum where students can ask doubts and get replies from teachers.",
  },
  {
    icon: CreditCard,
    titleKey: "Fee Management",
    descKey: "Track monthly and yearly fee plans, payment status, and generate fee reports.",
  },
  {
    icon: Trophy,
    titleKey: "Leaderboard",
    descKey: "Top 10 students across all branches ranked by average test scores.",
  },
];

const stats = [
  { icon: Building2, label: "3 Branches", sub: "Kothrud, Hinjewadi, Wakad" },
  { icon: BookOpen, label: "JEE & NEET", sub: "Comprehensive preparation" },
  { icon: Users, label: "4 Roles", sub: "Admin, Teacher, Student, Parent" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="relative overflow-visible">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-primary/5" />
        <div className="relative max-w-6xl mx-auto px-4 py-16 sm:px-6 lg:px-8">
          <nav className="flex items-center justify-between gap-4 flex-wrap mb-16">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary">
                <GraduationCap className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold" data-testid="text-app-name">
                ExamEdge Academy
              </span>
            </div>
            <a href="/api/login">
              <Button data-testid="button-login-nav">Login</Button>
            </a>
          </nav>

          <div className="text-center max-w-3xl mx-auto mb-20">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-primary/10 text-sm font-medium text-foreground mb-6">
              <GraduationCap className="w-4 h-4" />
              Coaching Institute Management
            </div>
            <h1
              className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6"
              data-testid="text-hero-title"
            >
              ExamEdge Academy
            </h1>
            <p
              className="text-lg sm:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto"
              data-testid="text-hero-subtitle"
            >
              Your complete coaching institute management system for JEE & NEET
              preparation across Kothrud, Hinjewadi, and Wakad branches.
            </p>
            <a href="/api/login">
              <Button size="lg" data-testid="button-get-started">
                Get Started
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-20">
            {stats.map((stat) => (
              <Card key={stat.label}>
                <CardContent className="flex items-center gap-4 p-6">
                  <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10">
                    <stat.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold" data-testid={`text-stat-${stat.label.toLowerCase().replace(/\s/g, "-")}`}>
                      {stat.label}
                    </p>
                    <p className="text-sm text-muted-foreground">{stat.sub}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 pb-20 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-3" data-testid="text-features-heading">
            Everything You Need
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            A comprehensive platform designed for coaching institutes to manage
            operations efficiently.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((feature) => (
            <Card key={feature.titleKey} className="hover-elevate">
              <CardContent className="p-6">
                <div className="flex items-center justify-center w-10 h-10 rounded-md bg-primary/10 mb-4">
                  <feature.icon className="w-5 h-5 text-primary" />
                </div>
                <h3
                  className="font-semibold mb-2"
                  data-testid={`text-feature-${feature.titleKey.toLowerCase().replace(/\s/g, "-")}`}
                >
                  {feature.titleKey}
                </h3>
                <p className="text-sm text-muted-foreground">{feature.descKey}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <footer className="border-t py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <GraduationCap className="w-5 h-5 text-primary" />
            <span className="font-semibold" data-testid="text-footer-brand">
              ExamEdge Academy
            </span>
          </div>
          <p className="text-sm text-muted-foreground" data-testid="text-footer">
            Powered by ExamEdge Academy
          </p>
        </div>
      </footer>
    </div>
  );
}
