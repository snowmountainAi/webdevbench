import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  Users as UsersIcon,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Search,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/auth";
import { api, publicApi } from "@/api";
import { ROUTES } from "@/constants";
import { useTranslation } from "@/lib/i18n";
import { useError } from "@/contexts/ErrorContext";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface AvailableWorkspace {
  id: string;
  name: string;
  sebi_registration_number?: string;
  sebiRegistrationNumber?: string;
}

type Step = "welcome" | "create" | "join";

// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATIONS
// ═══════════════════════════════════════════════════════════════════════════════

const fadeUp = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
};

const staggerContainer = {
  animate: { transition: { staggerChildren: 0.1 } },
};

// ═══════════════════════════════════════════════════════════════════════════════
// FLOATING PARTICLES (CSS-based)
// ═══════════════════════════════════════════════════════════════════════════════

function FloatingParticles() {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none">
      {Array.from({ length: 30 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-1 h-1 rounded-full bg-white/10"
          initial={{
            x: Math.random() * (typeof window !== "undefined" ? window.innerWidth : 1200),
            y: Math.random() * (typeof window !== "undefined" ? window.innerHeight : 800),
          }}
          animate={{
            y: [null, Math.random() * -200 - 100],
            opacity: [0, 0.6, 0],
          }}
          transition={{
            duration: Math.random() * 8 + 6,
            repeat: Infinity,
            delay: Math.random() * 5,
            ease: "linear",
          }}
        />
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SEBI VALIDATION
// ═══════════════════════════════════════════════════════════════════════════════

function isValidSebi(value: string): boolean {
  return /^INZ\d{9}$/.test(value);
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function Onboarding() {
  const navigate = useNavigate();
  const { authState, isAuthenticated, setAuthFromResponse } = useAuth();
  const { t } = useTranslation();
  const { showError } = useError();
  const [step, setStep] = useState<Step>("welcome");

  // Redirect if already authenticated with workspace
  useEffect(() => {
    if (isAuthenticated && authState.workspace) {
      void void navigate(ROUTES.DASHBOARD, { replace: true });
    }
  }, [isAuthenticated, authState.workspace, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 relative overflow-hidden">
      <FloatingParticles />

      {/* Grid overlay */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-12">
        <AnimatePresence mode="wait">
          {step === "welcome" && (
            <WelcomeStep key="welcome" onChoose={setStep} t={t} />
          )}
          {step === "create" && (
            <CreateWorkspaceStep
              key="create"
              onBack={() => setStep("welcome")}
              authState={authState}
              setAuthFromResponse={setAuthFromResponse}
              navigate={navigate}
              t={t}
              showError={showError}
            />
          )}
          {step === "join" && (
            <JoinWorkspaceStep
              key="join"
              onBack={() => setStep("welcome")}
              authState={authState}
              navigate={navigate}
              t={t}
              showError={showError}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// WELCOME STEP
// ═══════════════════════════════════════════════════════════════════════════════

function WelcomeStep({
  onChoose,
  t,
}: {
  onChoose: (step: Step) => void;
  t: (key: string) => string;
}) {
  return (
    <motion.div
      {...fadeUp}
      transition={{ duration: 0.5 }}
      className="w-full max-w-3xl"
    >
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="text-center mb-12"
      >
        <motion.h1
          variants={fadeUp}
          transition={{ duration: 0.6 }}
          className="text-5xl md:text-6xl font-bold bg-gradient-to-r from-blue-400 via-cyan-300 to-blue-400 bg-clip-text text-transparent mb-4"
        >
          VettAI
        </motion.h1>
        <motion.p
          variants={fadeUp}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-lg text-blue-200/60"
        >
          {t("onboarding.title")}
        </motion.p>
      </motion.div>

      <div className="grid md:grid-cols-2 gap-6">
        <motion.button
          variants={fadeUp}
          transition={{ duration: 0.5, delay: 0.2 }}
          onClick={() => onChoose("create")}
          className="group relative overflow-hidden rounded-2xl border border-white/10 backdrop-blur-xl bg-white/5 p-8 text-left transition-all duration-500 hover:border-blue-400/40 hover:bg-white/10 hover:shadow-2xl hover:shadow-blue-500/10 hover:-translate-y-1"
        >
          <div className="absolute top-0 right-0 w-40 h-40 bg-blue-500/5 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:bg-blue-500/10 transition-colors duration-500" />
          <div className="relative">
            <div className="w-14 h-14 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-6 group-hover:bg-blue-500/20 transition-colors duration-300">
              <Building2 className="w-7 h-7 text-blue-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              {t("onboarding.create_workspace")}
            </h3>
            <p className="text-blue-200/50 text-sm mb-6">
              {t("onboarding.create_workspace_desc")}
            </p>
            <span className="inline-flex items-center gap-2 text-blue-400 text-sm font-medium group-hover:gap-3 transition-all duration-300">
              {t("btn.get_started")}
              <span className="text-lg">→</span>
            </span>
          </div>
        </motion.button>

        <motion.button
          variants={fadeUp}
          transition={{ duration: 0.5, delay: 0.3 }}
          onClick={() => onChoose("join")}
          className="group relative overflow-hidden rounded-2xl border border-white/10 backdrop-blur-xl bg-white/5 p-8 text-left transition-all duration-500 hover:border-cyan-400/40 hover:bg-white/10 hover:shadow-2xl hover:shadow-cyan-500/10 hover:-translate-y-1"
        >
          <div className="absolute top-0 right-0 w-40 h-40 bg-cyan-500/5 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:bg-cyan-500/10 transition-colors duration-500" />
          <div className="relative">
            <div className="w-14 h-14 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-6 group-hover:bg-cyan-500/20 transition-colors duration-300">
              <UsersIcon className="w-7 h-7 text-cyan-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              {t("onboarding.join_workspace")}
            </h3>
            <p className="text-blue-200/50 text-sm mb-6">
              {t("onboarding.join_workspace_desc")}
            </p>
            <span className="inline-flex items-center gap-2 text-cyan-400 text-sm font-medium group-hover:gap-3 transition-all duration-300">
              {t("btn.browse_workspaces")}
              <span className="text-lg">→</span>
            </span>
          </div>
        </motion.button>
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// CREATE WORKSPACE STEP
// ═══════════════════════════════════════════════════════════════════════════════

function CreateWorkspaceStep({
  onBack,
  authState,
  setAuthFromResponse,
  navigate,
  t,
  showError,
}: {
  onBack: () => void;
  authState: ReturnType<typeof useAuth>["authState"];
  setAuthFromResponse: ReturnType<typeof useAuth>["setAuthFromResponse"];
  navigate: ReturnType<typeof useNavigate>;
  t: (key: string) => string;
  showError: (error: unknown, context?: string) => void;
}) {
  const [form, setForm] = useState({
    firm_name: "",
    sebi_registration_number: "",
    primary_contact_name: "",
    primary_contact_email: "",
    primary_contact_phone: "",
    compliance_officer_email: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const sebiValid = form.sebi_registration_number.length > 0 ? isValidSebi(form.sebi_registration_number) : null;
  const emailValid = form.primary_contact_email.length > 0 ? isValidEmail(form.primary_contact_email) : null;
  const complianceEmailValid = form.compliance_officer_email.length > 0 ? isValidEmail(form.compliance_officer_email) : null;

  const canSubmit =
    form.firm_name.trim() &&
    sebiValid === true &&
    !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setIsSubmitting(true);
    try {
      const payload = {
        email: authState.workspaceUser?.email ?? authState.user?.id ?? "",
        name: authState.workspaceUser?.name ?? "",
        avatar_url: authState.workspaceUser?.avatar_url ?? "",
        ...form,
      };

      const response = await publicApi<{
        user: { id: string; email: string; name: string; avatarUrl?: string; avatar_url?: string; status?: string };
        workspace: { id: string; name: string; role: string };
        token: string;
      }>("/onboarding/create-workspace", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      // Backend returns camelCase (avatarUrl), normalize to snake_case for our store
      const normalizedUser = response.user ? {
        id: response.user.id,
        email: response.user.email,
        name: response.user.name,
        avatar_url: response.user.avatarUrl ?? response.user.avatar_url,
        status: response.user.status,
      } : undefined;

      setAuthFromResponse({
        token: response.token,
        user: normalizedUser,
        workspace: response.workspace,
        workspaces: [response.workspace],
      });

      toast.success("Workspace created successfully!");
      void navigate(ROUTES.DASHBOARD, { replace: true });
    } catch (error) {
      showError(error, "POST /onboarding/create-workspace");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      {...fadeUp}
      transition={{ duration: 0.5 }}
      className="w-full max-w-lg"
    >
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-blue-300/60 hover:text-blue-300 transition-colors mb-8 text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("btn.back")}
      </button>

      <div className="rounded-2xl border border-white/10 backdrop-blur-xl bg-white/5 p-8">
        <h2 className="text-2xl font-bold text-white mb-2">
          {t("onboarding.create_workspace")}
        </h2>
        <p className="text-blue-200/50 text-sm mb-8">
          {t("onboarding.create_workspace_desc")}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          <div>
            <Label className="text-blue-100/70 text-sm">{t("onboarding.firm_name")} *</Label>
            <Input
              value={form.firm_name}
              onChange={(e) => updateField("firm_name", e.target.value)}
              placeholder="Acme Capital Advisors"
              className="mt-1.5 bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:border-blue-400/50"
              required
            />
          </div>

          <div>
            <Label className="text-blue-100/70 text-sm">{t("onboarding.sebi_number")} *</Label>
            <div className="relative mt-1.5">
              <Input
                value={form.sebi_registration_number}
                onChange={(e) => updateField("sebi_registration_number", e.target.value.toUpperCase())}
                placeholder="INZ000123456"
                className="bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:border-blue-400/50 pr-10"
                required
              />
              {sebiValid !== null && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {sebiValid ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-400" />
                  )}
                </motion.div>
              )}
            </div>
            {sebiValid === false && (
              <p className="text-red-400/80 text-xs mt-1">
                Must start with &quot;INZ&quot; followed by exactly 9 digits
              </p>
            )}
          </div>

          <div>
            <Label className="text-blue-100/70 text-sm">{t("onboarding.primary_contact_name")}</Label>
            <Input
              value={form.primary_contact_name}
              onChange={(e) => updateField("primary_contact_name", e.target.value)}
              placeholder="Rajesh Kumar"
              className="mt-1.5 bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:border-blue-400/50"
            />
          </div>

          <div>
            <Label className="text-blue-100/70 text-sm">{t("onboarding.primary_contact_email")}</Label>
            <div className="relative mt-1.5">
              <Input
                value={form.primary_contact_email}
                onChange={(e) => updateField("primary_contact_email", e.target.value)}
                placeholder="rajesh@acmecapital.com"
                type="email"
                className="bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:border-blue-400/50 pr-10"
              />
              {emailValid !== null && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {emailValid ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-400" />
                  )}
                </motion.div>
              )}
            </div>
          </div>

          <div>
            <Label className="text-blue-100/70 text-sm">{t("onboarding.primary_contact_phone")}</Label>
            <Input
              value={form.primary_contact_phone}
              onChange={(e) => updateField("primary_contact_phone", e.target.value)}
              placeholder="+91 98765 43210"
              className="mt-1.5 bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:border-blue-400/50"
            />
          </div>

          <div>
            <Label className="text-blue-100/70 text-sm">{t("onboarding.compliance_email")}</Label>
            <div className="relative mt-1.5">
              <Input
                value={form.compliance_officer_email}
                onChange={(e) => updateField("compliance_officer_email", e.target.value)}
                placeholder="compliance@acmecapital.com"
                type="email"
                className="bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:border-blue-400/50 pr-10"
              />
              {complianceEmailValid !== null && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {complianceEmailValid ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-400" />
                  )}
                </motion.div>
              )}
            </div>
          </div>

          <Button
            type="submit"
            disabled={!canSubmit}
            className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-medium py-6 rounded-xl shadow-lg shadow-blue-500/20 transition-all duration-300 hover:shadow-xl hover:shadow-blue-500/30 hover:-translate-y-0.5 disabled:opacity-40 disabled:hover:translate-y-0"
          >
            {isSubmitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              t("btn.create_workspace")
            )}
          </Button>
        </form>
      </div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// JOIN WORKSPACE STEP
// ═══════════════════════════════════════════════════════════════════════════════

function JoinWorkspaceStep({
  onBack,
  authState,
  navigate,
  t,
  showError,
}: {
  onBack: () => void;
  authState: ReturnType<typeof useAuth>["authState"];
  navigate: ReturnType<typeof useNavigate>;
  t: (key: string) => string;
  showError: (error: unknown, context?: string) => void;
}) {
  const [workspaces, setWorkspaces] = useState<AvailableWorkspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [desiredRole, setDesiredRole] = useState("junior_analyst");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchWorkspaces = useCallback(async () => {
    setLoading(true);
    try {
      const data = await publicApi<{ workspaces: AvailableWorkspace[] }>(
        "/onboarding/workspaces",
      );
      setWorkspaces(data?.workspaces ?? []);
    } catch (error) {
      showError(error, "GET /onboarding/workspaces");
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void fetchWorkspaces();
  }, [fetchWorkspaces]);

  const filtered = workspaces.filter((w) =>
    (w.name ?? "").toLowerCase().includes(search.toLowerCase()),
  );

  const handleJoin = async () => {
    if (!selectedId || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const payload = {
        email: authState.workspaceUser?.email ?? authState.user?.id ?? "",
        name: authState.workspaceUser?.name ?? "",
        avatar_url: authState.workspaceUser?.avatar_url ?? "",
        workspace_id: selectedId,
        desired_role: desiredRole,
      };

      await publicApi("/onboarding/join-workspace", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      toast.success("Request sent! Waiting for approval.");
      void navigate(ROUTES.WAITING_ROOM, { replace: true });
    } catch (error) {
      showError(error, "POST /onboarding/join-workspace");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      {...fadeUp}
      transition={{ duration: 0.5 }}
      className="w-full max-w-lg"
    >
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-blue-300/60 hover:text-blue-300 transition-colors mb-8 text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("btn.back")}
      </button>

      <div className="rounded-2xl border border-white/10 backdrop-blur-xl bg-white/5 p-8">
        <h2 className="text-2xl font-bold text-white mb-2">
          {t("onboarding.join_workspace")}
        </h2>
        <p className="text-blue-200/50 text-sm mb-6">
          {t("onboarding.join_workspace_desc")}
        </p>

        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("onboarding.search_workspaces")}
            className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:border-blue-400/50"
          />
        </div>

        {/* Workspace list */}
        <div className="space-y-2 max-h-64 overflow-y-auto mb-6 pr-1">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-white/30 py-8 text-sm">
              {t("common.no_data")}
            </p>
          ) : (
            filtered.map((ws) => (
              <motion.button
                key={ws.id}
                onClick={() => setSelectedId(ws.id)}
                whileTap={{ scale: 0.98 }}
                className={`w-full text-left rounded-xl border p-4 transition-all duration-300 ${
                  selectedId === ws.id
                    ? "border-blue-400/60 bg-blue-500/10"
                    : "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/8"
                }`}
              >
                <p className="text-white font-medium text-sm">{ws.name}</p>
                {(ws.sebi_registration_number ?? ws.sebiRegistrationNumber) && (
                  <p className="text-blue-200/40 text-xs mt-1">
                    SEBI: {ws.sebi_registration_number ?? ws.sebiRegistrationNumber}
                  </p>
                )}
              </motion.button>
            ))
          )}
        </div>

        {/* Role selector */}
        <div className="mb-6">
          <Label className="text-blue-100/70 text-sm mb-1.5 block">
            {t("onboarding.select_role")}
          </Label>
          <Select value={desiredRole} onValueChange={setDesiredRole}>
            <SelectTrigger className="bg-white/5 border-white/10 text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="lead_analyst">Lead Analyst</SelectItem>
              <SelectItem value="junior_analyst">Junior Analyst</SelectItem>
              <SelectItem value="compliance_officer">
                Compliance Officer
              </SelectItem>
              <SelectItem value="viewer">Viewer</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button
          onClick={() => void handleJoin()}
          disabled={!selectedId || isSubmitting}
          className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-medium py-6 rounded-xl shadow-lg shadow-cyan-500/20 transition-all duration-300 hover:shadow-xl hover:shadow-cyan-500/30 hover:-translate-y-0.5 disabled:opacity-40 disabled:hover:translate-y-0"
        >
          {isSubmitting ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            t("btn.request_join")
          )}
        </Button>
      </div>
    </motion.div>
  );
}
