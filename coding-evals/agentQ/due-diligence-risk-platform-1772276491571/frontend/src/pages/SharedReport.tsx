import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router";
import { motion } from "framer-motion";
import {
  Shield,
  Lock,
  AlertTriangle,
  Clock,
  Link2Off,
  FileText,
  Loader2,
  BookOpen,
  Target,
  TrendingUp,
  BarChart3,
  CheckCircle2,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
} from "recharts";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { fetchSharedReport, type Report } from "@/lib/reports-api";
import {
  formatINR,
  getConfidenceColor,
  getConfidenceLabel,
  getRiskColor,
} from "@/lib/formatters";

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATION VARIANTS
// ═══════════════════════════════════════════════════════════════════════════════

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};

// ═══════════════════════════════════════════════════════════════════════════════
// SHARED SECTION COMPONENTS (read-only)
// ═══════════════════════════════════════════════════════════════════════════════

function SharedSectionCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <motion.div variants={itemVariants}>
      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="p-6 lg:p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 border border-blue-100">
                <Icon className="h-5 w-5 text-blue-600" />
              </div>
              <h2 className="text-lg font-bold text-gray-900">{title}</h2>
            </div>
            <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-purple-200 text-purple-500 bg-purple-50 opacity-70">
              <Sparkles className="h-2.5 w-2.5 mr-0.5" />
              AI-Generated
            </Badge>
          </div>
          {children}
        </div>
      </div>
    </motion.div>
  );
}

function SharedExecutiveSummary({ data }: { data: any }) {
  if (!data) return null;
  const content = typeof data === "string" ? data : data.content ?? data.summary ?? "";
  return (
    <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
      {typeof content === "string" ? content : JSON.stringify(content, null, 2)}
    </p>
  );
}

function SharedEntityProfile({ data }: { data: any }) {
  if (!data) return null;
  const obj = data.content ?? data.details ?? data;
  const items: Array<{ key: string; value: any }> = [];
  if (typeof obj === "object" && obj !== null && !Array.isArray(obj)) {
    Object.entries(obj).forEach(([key, value]) => {
      if (key !== "title" && key !== "confidence") items.push({ key, value });
    });
  }
  if (items.length === 0) return <p className="text-sm text-gray-500">{typeof data === "string" ? data : "No data."}</p>;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {items.map(({ key, value }) => (
        <div key={key} className="flex justify-between items-start py-2.5 px-3 rounded-lg bg-gray-50 border border-gray-100">
          <span className="text-xs text-gray-500 capitalize">{key.replace(/_/g, " ")}</span>
          <span className="text-xs text-gray-800 text-right max-w-[60%] break-words font-medium">
            {typeof value === "object" ? JSON.stringify(value) : String(value ?? "—")}
          </span>
        </div>
      ))}
    </div>
  );
}

function SharedFinancialAnalysis({ data }: { data: any }) {
  if (!data) return null;
  const content = data.content ?? data;
  if (typeof content === "string") return <p className="text-sm text-gray-700 whitespace-pre-wrap">{content}</p>;

  const items = Array.isArray(content) ? content : content?.items ?? content?.metrics ?? [];
  if (Array.isArray(items) && items.length > 0) {
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-3 px-4 text-xs text-gray-500 font-semibold uppercase tracking-wider">Metric</th>
              <th className="text-right py-3 px-4 text-xs text-gray-500 font-semibold uppercase tracking-wider">Value</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item: any, idx: number) => {
              const label = item.label ?? item.metric ?? item.name ?? `Item ${idx + 1}`;
              const value = item.value ?? item.amount ?? "—";
              const isNumeric = typeof value === "number" || !isNaN(Number(value));
              return (
                <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-2.5 px-4 text-gray-700">{label}</td>
                  <td className="py-2.5 px-4 text-right text-gray-900 font-medium tabular-nums">
                    {isNumeric && Number(value) > 1000 ? formatINR(value) : String(value)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  if (typeof content === "object") {
    return (
      <div className="space-y-2">
        {Object.entries(content).filter(([k]) => k !== "title" && k !== "confidence").map(([key, value]) => (
          <div key={key} className="flex justify-between py-2 px-3 rounded-lg bg-gray-50">
            <span className="text-xs text-gray-500 capitalize">{key.replace(/_/g, " ")}</span>
            <span className="text-xs text-gray-800 tabular-nums font-medium">
              {typeof value === "number" ? formatINR(value) : String(value ?? "—")}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
}

function SharedRiskAssessment({ data }: { data: any }) {
  if (!data) return null;
  const content = data.content ?? data;
  const dimensions = content?.dimensions ?? content?.scores ?? [];
  const overallScore = content?.overallScore ?? content?.overall_score ?? null;
  const riskInfo = getRiskColor(overallScore);

  const radarData = Array.isArray(dimensions)
    ? dimensions.map((d: any) => ({
        dimension: d.name ?? d.dimension ?? d.label ?? "Unknown",
        score: Number(d.score ?? d.value ?? 0),
        fullMark: 10,
      }))
    : [];

  // Light theme risk colors
  const lightRiskText = Number(overallScore) >= 7 ? "text-red-600" : Number(overallScore) >= 4 ? "text-amber-600" : "text-emerald-600";
  const lightRiskBg = Number(overallScore) >= 7 ? "bg-red-50 border-red-200" : Number(overallScore) >= 4 ? "bg-amber-50 border-amber-200" : "bg-emerald-50 border-emerald-200";

  return (
    <div className="space-y-6">
      {overallScore != null && (
        <div className={cn("rounded-xl border p-5", lightRiskBg)}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">Overall Risk Score</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className={cn("text-4xl font-bold tabular-nums", lightRiskText)}>{Number(overallScore).toFixed(1)}</span>
                <span className="text-sm text-gray-400">/ 10</span>
              </div>
            </div>
            <Badge variant="outline" className={cn("text-sm px-3 py-1", lightRiskText)}>
              {riskInfo.label}
            </Badge>
          </div>
        </div>
      )}

      {radarData.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="75%">
              <PolarGrid stroke="rgba(0,0,0,0.08)" />
              <PolarAngleAxis dataKey="dimension" tick={{ fill: "#6b7280", fontSize: 11 }} />
              <PolarRadiusAxis angle={90} domain={[0, 10]} tick={{ fill: "#9ca3af", fontSize: 10 }} />
              <Radar name="Risk" dataKey="score" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.15} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}

      {typeof content === "string" && <p className="text-sm text-gray-700 whitespace-pre-wrap">{content}</p>}
    </div>
  );
}

function SharedContradictions({ data }: { data: any }) {
  if (!data) return null;
  const items = Array.isArray(data) ? data : data.items ?? data.content ?? [];
  if (!Array.isArray(items) || items.length === 0) {
    return (
      <div className="text-center py-6">
        <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
        <p className="text-sm text-gray-500">No contradictions detected</p>
      </div>
    );
  }

  const sevColors: Record<string, string> = {
    critical: "border-red-200 bg-red-50",
    high: "border-red-200 bg-red-50",
    moderate: "border-amber-200 bg-amber-50",
    medium: "border-amber-200 bg-amber-50",
    low: "border-blue-200 bg-blue-50",
  };
  const sevBadge: Record<string, string> = {
    critical: "bg-red-100 text-red-700 border-red-200",
    high: "bg-red-100 text-red-600 border-red-200",
    moderate: "bg-amber-100 text-amber-700 border-amber-200",
    medium: "bg-amber-100 text-amber-700 border-amber-200",
    low: "bg-blue-100 text-blue-700 border-blue-200",
  };

  return (
    <div className="space-y-3">
      {items.map((item: any, idx: number) => {
        const severity = (item.severity ?? "moderate").toLowerCase();
        return (
          <div key={idx} className={cn("rounded-xl border p-4", sevColors[severity] ?? sevColors.moderate)}>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 uppercase", sevBadge[severity] ?? sevBadge.moderate)}>
                {severity}
              </Badge>
            </div>
            <p className="text-sm text-gray-800">{item.description ?? item.text ?? item.finding ?? String(item)}</p>
          </div>
        );
      })}
    </div>
  );
}

function SharedRecommendations({ data }: { data: any }) {
  if (!data) return null;
  const content = data.content ?? data;
  const recommendation = content?.recommendation ?? content?.verdict ?? content?.decision ?? null;
  const details = content?.details ?? content?.rationale ?? null;

  const recColors: Record<string, { bg: string; text: string; border: string }> = {
    proceed: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
    "proceed with conditions": { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
    "proceed_with_conditions": { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
    "do not proceed": { bg: "bg-red-50", text: "text-red-700", border: "border-red-200" },
    "do_not_proceed": { bg: "bg-red-50", text: "text-red-700", border: "border-red-200" },
    reject: { bg: "bg-red-50", text: "text-red-700", border: "border-red-200" },
  };

  const recKey = typeof recommendation === "string" ? recommendation.toLowerCase() : "";
  const colors = recColors[recKey] ?? { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-200" };

  return (
    <div className="space-y-4">
      {recommendation && (
        <div className={cn("rounded-xl border p-6 text-center", colors.bg, colors.border)}>
          <p className={cn("text-2xl font-bold uppercase tracking-wide", colors.text)}>
            {typeof recommendation === "string" ? recommendation.replace(/_/g, " ") : String(recommendation)}
          </p>
        </div>
      )}
      {details && (
        <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
          {typeof details === "string" ? details : JSON.stringify(details, null, 2)}
        </p>
      )}
      {typeof content === "string" && <p className="text-sm text-gray-700 whitespace-pre-wrap">{content}</p>}
    </div>
  );
}

function SharedAppendix({ data }: { data: any }) {
  if (!data) return null;
  const items = Array.isArray(data) ? data : data.items ?? data.content ?? [];
  if (!Array.isArray(items) || items.length === 0) {
    if (typeof data === "string") return <p className="text-sm text-gray-700 whitespace-pre-wrap">{data}</p>;
    return <p className="text-sm text-gray-500">No appendix items.</p>;
  }

  return (
    <div className="space-y-2">
      {items.map((item: any, idx: number) => (
        <Collapsible key={idx}>
          <CollapsibleTrigger className="flex items-center justify-between w-full rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 transition-colors group border border-gray-200">
            <span>{item.title ?? item.name ?? `Appendix ${idx + 1}`}</span>
            <ChevronDown className="h-4 w-4 text-gray-400 group-data-[state=open]:rotate-180 transition-transform" />
          </CollapsibleTrigger>
          <CollapsibleContent className="px-4 py-3">
            <pre className="text-xs text-gray-600 whitespace-pre-wrap break-words font-mono">
              {typeof item.content === "string" ? item.content : JSON.stringify(item.content ?? item, null, 2)}
            </pre>
          </CollapsibleContent>
        </Collapsible>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN: SharedReport (Public Page — Light Theme)
// ═══════════════════════════════════════════════════════════════════════════════

export default function SharedReport() {
  const { token } = useParams<{ token: string }>();

  const [report, setReport] = useState<Report | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<"expired" | "revoked" | "password" | "notfound" | "generic">("generic");

  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadReport = useCallback(async (pwd?: string) => {
    if (!token) {
      setError("Invalid report link");
      setErrorType("notfound");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const rep = await fetchSharedReport(token, pwd);
      setReport(rep);
      setNeedsPassword(false);
    } catch (err: any) {
      const msg = err?.message ?? "Failed to load report";
      const msgLower = msg.toLowerCase();

      if (msgLower.includes("password") || msgLower.includes("401") || msgLower.includes("403")) {
        setNeedsPassword(true);
        setError(pwd ? "Incorrect password. Please try again." : null);
        setErrorType("password");
      } else if (msgLower.includes("expired")) {
        setError("This report link has expired");
        setErrorType("expired");
      } else if (msgLower.includes("revoked") || msgLower.includes("disabled")) {
        setError("This report link is no longer available");
        setErrorType("revoked");
      } else if (msgLower.includes("404") || msgLower.includes("not found")) {
        setError("Report not found");
        setErrorType("notfound");
      } else {
        setError(msg);
        setErrorType("generic");
      }
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setIsSubmitting(true);
    await loadReport(password.trim());
    setIsSubmitting(false);
  };

  // Loading
  if (isLoading && !needsPassword) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500 mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading report...</p>
        </div>
      </div>
    );
  }

  // Password Gate
  if (needsPassword && !report) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm"
        >
          <div className="rounded-2xl border border-gray-200 bg-white shadow-xl p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 mx-auto mb-4">
              <Lock className="h-7 w-7 text-blue-500" />
            </div>
            <h2 className="text-lg font-bold text-gray-900 mb-1">Password Required</h2>
            <p className="text-sm text-gray-500 mb-6">
              This report is password-protected. Enter the password to view.
            </p>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-1.5 text-left">
                <Label className="text-sm text-gray-600">Password</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="bg-gray-50 border-gray-200 text-gray-900"
                  autoFocus
                />
              </div>
              {error && (
                <p className="text-xs text-red-500">{error}</p>
              )}
              <Button
                type="submit"
                disabled={!password.trim() || isSubmitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                View Report
              </Button>
            </form>
          </div>
        </motion.div>
      </div>
    );
  }

  // Error States
  if (error && !report) {
    const errorIcons: Record<string, React.ElementType> = {
      expired: Clock,
      revoked: Link2Off,
      notfound: FileText,
      generic: AlertTriangle,
    };
    const ErrorIcon = errorIcons[errorType] ?? AlertTriangle;

    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="rounded-2xl border border-gray-200 bg-white shadow-xl p-10 max-w-md">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 mx-auto mb-5">
              <ErrorIcon className="h-8 w-8 text-gray-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              {errorType === "expired"
                ? "Link Expired"
                : errorType === "revoked"
                  ? "Link Revoked"
                  : errorType === "notfound"
                    ? "Report Not Found"
                    : "Error Loading Report"}
            </h2>
            <p className="text-sm text-gray-500">{error}</p>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!report) return null;

  const content = report.contentJson ?? {};

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400">
              <Shield className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-semibold text-gray-900">VettAI</span>
          </div>
          <Badge variant="outline" className="text-[10px] border-gray-300 text-gray-500">
            Shared Report
          </Badge>
        </div>
      </header>

      {/* AI Warning Banner */}
      <div className="bg-amber-50 border-b border-amber-200">
        <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
          <p className="text-xs text-amber-700">
            <strong>AI-Generated Report</strong> — The contents of this report were generated using artificial intelligence. Please verify all findings independently.
          </p>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-6">
          {/* Title */}
          <motion.div variants={itemVariants}>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
              Due Diligence Report
            </h1>
            <p className="text-gray-500 mt-1">
              {report.caseName ?? `Report #${report.id?.slice(0, 8)}`}
            </p>
            {report.overallConfidence != null && (
              <div className="flex items-center gap-2 mt-3">
                <span className="text-xs text-gray-500">Confidence:</span>
                <Badge variant="outline" className={cn("text-xs", Number(report.overallConfidence) >= 80 ? "text-emerald-600 border-emerald-200" : Number(report.overallConfidence) >= 60 ? "text-amber-600 border-amber-200" : "text-red-600 border-red-200")}>
                  {getConfidenceLabel(report.overallConfidence)} ({Number(report.overallConfidence).toFixed(0)}%)
                </Badge>
              </div>
            )}
          </motion.div>

          {/* Sections */}
          {content.executiveSummary && (
            <SharedSectionCard title="Executive Summary" icon={BookOpen}>
              <SharedExecutiveSummary data={content.executiveSummary} />
            </SharedSectionCard>
          )}

          {content.entityProfile && (
            <SharedSectionCard title="Entity Profile" icon={Target}>
              <SharedEntityProfile data={content.entityProfile} />
            </SharedSectionCard>
          )}

          {content.financialAnalysis && (
            <SharedSectionCard title="Financial Analysis" icon={TrendingUp}>
              <SharedFinancialAnalysis data={content.financialAnalysis} />
            </SharedSectionCard>
          )}

          {content.riskAssessment && (
            <SharedSectionCard title="Risk Assessment" icon={BarChart3}>
              <SharedRiskAssessment data={content.riskAssessment} />
            </SharedSectionCard>
          )}

          {content.contradictions && (
            <SharedSectionCard title="Contradictions & Red Flags" icon={AlertTriangle}>
              <SharedContradictions data={content.contradictions} />
            </SharedSectionCard>
          )}

          {content.recommendations && (
            <SharedSectionCard title="Recommendations" icon={CheckCircle2}>
              <SharedRecommendations data={content.recommendations} />
            </SharedSectionCard>
          )}

          {content.appendix && (
            <SharedSectionCard title="Appendix" icon={FileText}>
              <SharedAppendix data={content.appendix} />
            </SharedSectionCard>
          )}
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white mt-12">
        <div className="max-w-4xl mx-auto px-4 py-6 text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Shield className="h-4 w-4 text-blue-500" />
            <span className="text-sm font-medium text-gray-700">Generated by VettAI</span>
          </div>
          <p className="text-xs text-gray-400">
            Report generated on{" "}
            {report.createdAt
              ? new Date(report.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : "Unknown date"}
          </p>
        </div>
      </footer>
    </div>
  );
}
