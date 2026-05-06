import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Lock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";
import { api } from "@/api";
import { useTranslation } from "@/lib/i18n";
import { useError } from "@/contexts/ErrorContext";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface WorkspaceSettingsData {
  id: string;
  name: string;
  sebi_registration_number: string;
  primary_contact_name: string;
  primary_contact_email: string;
  primary_contact_phone: string;
  compliance_officer_email: string;
  risk_weights: RiskWeights;
}

interface RiskWeights {
  financial: number;
  legal: number;
  operational: number;
  market: number;
  regulatory: number;
}

const WEIGHT_COLORS = ["#3b82f6", "#8b5cf6", "#f59e0b", "#10b981", "#ef4444"];

const WEIGHT_KEYS: (keyof RiskWeights)[] = [
  "financial",
  "legal",
  "operational",
  "market",
  "regulatory",
];

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function WorkspaceSettings() {
  const { t } = useTranslation();
  const { showError } = useError();

  const [settings, setSettings] = useState<WorkspaceSettingsData | null>(null);
  const [loading, setLoading] = useState(true);

  // General form
  const [generalForm, setGeneralForm] = useState({
    name: "",
    sebi_registration_number: "",
    primary_contact_name: "",
    primary_contact_email: "",
    primary_contact_phone: "",
    compliance_officer_email: "",
  });
  const [savingGeneral, setSavingGeneral] = useState(false);

  // Risk weights form
  const [weights, setWeights] = useState<RiskWeights>({
    financial: 20,
    legal: 20,
    operational: 20,
    market: 20,
    regulatory: 20,
  });
  const [savingWeights, setSavingWeights] = useState(false);

  // ─────────────────────────────────────────────────────────────────────────
  // FETCH
  // ─────────────────────────────────────────────────────────────────────────

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      // Backend returns { workspace: { ... } } with camelCase fields
      const data = await api<{ workspace: Record<string, unknown> }>(
        "/data/workspace/settings",
      );
      const ws = data?.workspace;
      if (ws) {
        const s: WorkspaceSettingsData = {
          id: (ws.id as string) ?? "",
          name: (ws.name as string) ?? "",
          sebi_registration_number: (ws.sebiRegistrationNumber as string) ?? "",
          primary_contact_name: (ws.primaryContactName as string) ?? "",
          primary_contact_email: (ws.primaryContactEmail as string) ?? "",
          primary_contact_phone: (ws.primaryContactPhone as string) ?? "",
          compliance_officer_email: (ws.complianceOfficerEmail as string) ?? "",
          risk_weights: (ws.riskWeights as RiskWeights) ?? {
            financial: 20,
            legal: 20,
            operational: 20,
            market: 20,
            regulatory: 20,
          },
        };
        setSettings(s);
        setGeneralForm({
          name: s.name,
          sebi_registration_number: s.sebi_registration_number,
          primary_contact_name: s.primary_contact_name,
          primary_contact_email: s.primary_contact_email,
          primary_contact_phone: s.primary_contact_phone,
          compliance_officer_email: s.compliance_officer_email,
        });
        if (s.risk_weights) {
          setWeights({
            financial: Number(s.risk_weights.financial) || 20,
            legal: Number(s.risk_weights.legal) || 20,
            operational: Number(s.risk_weights.operational) || 20,
            market: Number(s.risk_weights.market) || 20,
            regulatory: Number(s.risk_weights.regulatory) || 20,
          });
        }
      }
    } catch (error) {
      showError(error, "GET /workspace/settings");
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  // ─────────────────────────────────────────────────────────────────────────
  // SAVE GENERAL
  // ─────────────────────────────────────────────────────────────────────────

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGeneral(true);
    try {
      await api("/data/workspace/settings", undefined, {
        method: "PUT",
        body: JSON.stringify({
          firm_name: generalForm.name,
          primary_contact_name: generalForm.primary_contact_name,
          primary_contact_email: generalForm.primary_contact_email,
          primary_contact_phone: generalForm.primary_contact_phone,
          compliance_officer_email: generalForm.compliance_officer_email,
        }),
      });
      toast.success(t("settings.saved"));
    } catch (error) {
      showError(error, "PUT /workspace/settings");
    } finally {
      setSavingGeneral(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // SAVE WEIGHTS
  // ─────────────────────────────────────────────────────────────────────────

  const weightSum = WEIGHT_KEYS.reduce((sum, k) => sum + weights[k], 0);
  const weightsValid = weightSum === 100;

  const handleSaveWeights = async () => {
    if (!weightsValid) return;
    setSavingWeights(true);
    try {
      await api("/data/workspace/settings/risk-weights", undefined, {
        method: "PUT",
        body: JSON.stringify({ weights }),
      });
      toast.success(t("settings.weights_saved"));
    } catch (error) {
      showError(error, "PUT /workspace/settings/risk-weights");
    } finally {
      setSavingWeights(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // CHART DATA
  // ─────────────────────────────────────────────────────────────────────────

  const chartData = WEIGHT_KEYS.map((key, i) => ({
    name: t(`settings.${key}`),
    value: weights[key],
    color: WEIGHT_COLORS[i],
  }));

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-12 w-full rounded-lg" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <Tabs defaultValue="general" className="w-full">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="general" className="flex-1 sm:flex-initial">
            {t("settings.general")}
          </TabsTrigger>
          <TabsTrigger value="risk-weights" className="flex-1 sm:flex-initial">
            {t("settings.risk_weights")}
          </TabsTrigger>
        </TabsList>

        {/* ─── GENERAL TAB ─── */}
        <TabsContent value="general">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-border/50 bg-card p-6 md:p-8 shadow-lg"
          >
            <form onSubmit={(e) => void handleSaveGeneral(e)} className="space-y-5">
              <div>
                <Label>{t("onboarding.firm_name")}</Label>
                <Input
                  value={generalForm.name}
                  onChange={(e) =>
                    setGeneralForm((p) => ({ ...p, name: e.target.value }))
                  }
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label className="flex items-center gap-2">
                  {t("onboarding.sebi_number")}
                  <Lock className="w-3.5 h-3.5 text-muted-foreground" />
                </Label>
                <Input
                  value={generalForm.sebi_registration_number}
                  disabled
                  className="mt-1.5 bg-muted/50"
                />
              </div>

              <div>
                <Label>{t("onboarding.primary_contact_name")}</Label>
                <Input
                  value={generalForm.primary_contact_name}
                  onChange={(e) =>
                    setGeneralForm((p) => ({
                      ...p,
                      primary_contact_name: e.target.value,
                    }))
                  }
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label>{t("onboarding.primary_contact_email")}</Label>
                <Input
                  value={generalForm.primary_contact_email}
                  onChange={(e) =>
                    setGeneralForm((p) => ({
                      ...p,
                      primary_contact_email: e.target.value,
                    }))
                  }
                  type="email"
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label>{t("onboarding.primary_contact_phone")}</Label>
                <Input
                  value={generalForm.primary_contact_phone}
                  onChange={(e) =>
                    setGeneralForm((p) => ({
                      ...p,
                      primary_contact_phone: e.target.value,
                    }))
                  }
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label>{t("onboarding.compliance_email")}</Label>
                <Input
                  value={generalForm.compliance_officer_email}
                  onChange={(e) =>
                    setGeneralForm((p) => ({
                      ...p,
                      compliance_officer_email: e.target.value,
                    }))
                  }
                  type="email"
                  className="mt-1.5"
                />
              </div>

              <Button
                type="submit"
                disabled={savingGeneral}
                className="w-full sm:w-auto"
              >
                {savingGeneral ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {t("btn.save_changes")}
              </Button>
            </form>
          </motion.div>
        </TabsContent>

        {/* ─── RISK WEIGHTS TAB ─── */}
        <TabsContent value="risk-weights">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-border/50 bg-card p-6 md:p-8 shadow-lg"
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Sliders */}
              <div className="space-y-6">
                {WEIGHT_KEYS.map((key, i) => (
                  <div key={key}>
                    <div className="flex items-center justify-between mb-2">
                      <Label className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: WEIGHT_COLORS[i] }}
                        />
                        {t(`settings.${key}`)}
                      </Label>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={weights[key]}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Math.min(100, Number(e.target.value) || 0),
                            );
                            setWeights((w) => ({ ...w, [key]: val }));
                          }}
                          className="w-16 h-8 text-center text-sm"
                        />
                        <span className="text-xs text-muted-foreground">%</span>
                      </div>
                    </div>
                    <Slider
                      value={[weights[key]]}
                      min={0}
                      max={100}
                      step={1}
                      onValueChange={([val]) =>
                        setWeights((w) => ({ ...w, [key]: val ?? 0 }))
                      }
                      className="w-full"
                    />
                  </div>
                ))}

                {/* Total indicator */}
                <div
                  className={`rounded-xl border p-4 text-center transition-colors ${
                    weightsValid
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : "border-red-500/30 bg-red-500/5"
                  }`}
                >
                  <p className="text-sm text-muted-foreground">
                    {t("settings.weight_total")}
                  </p>
                  <p
                    className={`text-2xl font-bold ${
                      weightsValid ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {weightSum} / 100
                  </p>
                  {!weightsValid && (
                    <p className="text-xs text-red-400 mt-1">
                      {t("settings.must_equal_100")}
                    </p>
                  )}
                </div>

                <Button
                  onClick={() => void handleSaveWeights()}
                  disabled={!weightsValid || savingWeights}
                  className="w-full"
                >
                  {savingWeights ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : null}
                  {t("btn.save_weights")}
                </Button>
              </div>

              {/* Donut chart */}
              <div className="flex flex-col items-center justify-center">
                <div className="w-full max-w-[280px] aspect-square">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData.filter((d) => d.value > 0)}
                        cx="50%"
                        cy="50%"
                        innerRadius="55%"
                        outerRadius="85%"
                        paddingAngle={3}
                        dataKey="value"
                        stroke="none"
                      >
                        {chartData
                          .filter((d) => d.value > 0)
                          .map((entry, index) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "0.75rem",
                          fontSize: "0.75rem",
                        }}
                        formatter={(value: number, name: string) => [
                          `${value}%`,
                          name,
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Legend */}
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 mt-4">
                  {chartData.map((item) => (
                    <div key={item.name} className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-xs text-muted-foreground">
                        {item.name}: {item.value}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
