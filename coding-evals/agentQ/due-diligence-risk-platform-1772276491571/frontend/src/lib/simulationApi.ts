// ═══════════════════════════════════════════════════════════════════════════════
// SIMULATION API SERVICE LAYER
// ═══════════════════════════════════════════════════════════════════════════════

import { api } from "@/api";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface SimulationListItem {
  id: string;
  type: "monte_carlo" | "temporal";
  status: "processing" | "completed" | "failed";
  triggeredBy: string | null;
  createdAt: string | null;
  summary: string | null;
}

export interface MonteCarloSimulation {
  id: string;
  caseId: string;
  workspaceId: string;
  triggeredBy: string | null;
  status: "processing" | "completed" | "failed";
  inputAssumptions: {
    financials?: Array<{
      metricName: string;
      metricValue: string;
      numericValue: number | null;
      currency: string | null;
      period: string | null;
    }>;
    analystOverrides?: Array<{ metric_name: string; override_value: number }>;
    customAssumptions?: Array<{ name: string; value: string }>;
  } | null;
  results: {
    histogram?: Array<{ bucket_min: number; bucket_max: number; probability: number }>;
    worst_case?: { percentile: number; risk_score: number; key_drivers: string[] };
    best_case?: { percentile: number; risk_score: number; key_drivers: string[] };
    median_case?: { risk_score: number; key_drivers: string[] };
    sensitivity_analysis?: Array<{ variable: string; impact_score: number; direction: string }>;
    confidence_interval_90?: { lower: number; upper: number };
    summary?: string;
  } | null;
  confidenceInterval: { lower: number; upper: number } | null;
  sensitivityAnalysis: Array<{ variable: string; impact_score: number; direction: string }> | null;
  aiModel: string | null;
  aiDisclaimer: string | null;
  createdAt: string | null;
}

export interface TemporalSimulation {
  id: string;
  caseId: string;
  workspaceId: string;
  triggeredBy: string | null;
  status: "processing" | "completed" | "failed";
  timePeriodsAnalyzed: number | null;
  historicalData: Array<{
    period: string;
    metrics: Array<{ name: string; value: number }>;
  }> | null;
  projectedData: Array<{
    period: string;
    metrics: Array<{
      name: string;
      value: number;
      upper_bound: number;
      lower_bound: number;
    }>;
  }> | null;
  confidenceBands: Array<{
    period: string;
    metrics: Array<{ name: string; upper_bound: number; lower_bound: number }>;
  }> | null;
  metricsAnalyzed: string[] | null;
  aiModel: string | null;
  aiDisclaimer: string | null;
  createdAt: string | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// API FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/** Get all simulations for a case */
export async function getCaseSimulations(caseId: string): Promise<SimulationListItem[]> {
  const resp = await api<{ data: SimulationListItem[] }>(
    `/data/simulations/cases/${caseId}/simulations`
  );
  return resp?.data ?? [];
}

/** Run a Monte Carlo simulation */
export async function runMonteCarloSimulation(
  caseId: string,
  overrides: Array<{ metric_name: string; override_value: number }>,
  assumptions: Array<{ name: string; value: string }>
): Promise<{ status: string; message: string; data: MonteCarloSimulation }> {
  return api<{ status: string; message: string; data: MonteCarloSimulation }>(
    `/data/simulations/cases/${caseId}/simulate/monte-carlo`,
    undefined,
    {
      method: "POST",
      body: JSON.stringify({
        analyst_overrides: overrides,
        custom_assumptions: assumptions,
      }),
    }
  );
}

/** Run a Temporal Trajectory simulation */
export async function runTemporalSimulation(
  caseId: string
): Promise<{ status: string; message: string; data: TemporalSimulation }> {
  return api<{ status: string; message: string; data: TemporalSimulation }>(
    `/data/simulations/cases/${caseId}/simulate/temporal`,
    undefined,
    {
      method: "POST",
    }
  );
}

/** Get Monte Carlo simulation details by ID */
export async function getMonteCarloResult(
  simulationId: string
): Promise<MonteCarloSimulation> {
  const resp = await api<{ data: MonteCarloSimulation }>(
    `/data/simulations/simulations/monte-carlo/${simulationId}`
  );
  return resp?.data ?? ({} as MonteCarloSimulation);
}

/** Get Temporal simulation details by ID */
export async function getTemporalResult(
  simulationId: string
): Promise<TemporalSimulation> {
  const resp = await api<{ data: TemporalSimulation }>(
    `/data/simulations/simulations/temporal/${simulationId}`
  );
  return resp?.data ?? ({} as TemporalSimulation);
}

// ═══════════════════════════════════════════════════════════════════════════════
// ADDITIONAL API FUNCTIONS (for simulation engine visualization system)
// ═══════════════════════════════════════════════════════════════════════════════

/** Trigger Monte Carlo simulation with optional analyst overrides and custom assumptions */
export async function triggerMonteCarloSimulation(
  caseId: string,
  options?: {
    analyst_overrides?: Record<string, number>;
    custom_assumptions?: string[];
  }
): Promise<MonteCarloSimulation> {
  const resp = await api<{ data: MonteCarloSimulation } | MonteCarloSimulation>(
    `/data/simulations/cases/${caseId}/simulate/monte-carlo`,
    undefined,
    {
      method: "POST",
      body: JSON.stringify({
        analyst_overrides: options?.analyst_overrides,
        custom_assumptions: options?.custom_assumptions,
      }),
    }
  );
  // Handle both response shapes
  if (resp && "data" in resp && resp.data) {
    return resp.data;
  }
  return resp as MonteCarloSimulation;
}

/** Trigger Temporal simulation for a case */
export async function triggerTemporalSimulation(
  caseId: string
): Promise<TemporalSimulation> {
  const resp = await api<{ data: TemporalSimulation } | TemporalSimulation>(
    `/data/simulations/cases/${caseId}/simulate/temporal`,
    undefined,
    {
      method: "POST",
    }
  );
  // Handle both response shapes
  if (resp && "data" in resp && resp.data) {
    return resp.data;
  }
  return resp as TemporalSimulation;
}
