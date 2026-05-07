import { Hono } from "hono";
import { eq, and, desc, sql, count, ne } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  cases,
  extractedFinancials,
  monteCarloSimulations,
  temporalSimulations,
  riskAssessments,
  users,
  auditTrail,
} from "../db/schema.ts";
import { verifyToken, requireRole, requireWorkspace } from "../middleware/auth.ts";
import { deductCredits, refundCredits } from "../services/credits.ts";
import { createAuditLog, extractIpAddress } from "../utils/auditLog.ts";
import { runMonteCarloSimulation, runTemporalTrajectory } from "../services/ai-pipeline.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const simulationsApp = new Hono<AppEnv>();
simulationsApp.use("*", verifyToken());
simulationsApp.use("*", requireWorkspace());

// ============================================================
// POST /cases/:id/simulate/monte-carlo — Run Monte Carlo simulation
// ============================================================
simulationsApp.post(
  "/cases/:id/simulate/monte-carlo",
  requireRole("firm_admin", "lead_analyst"),
  async (c) => {
    const CREDIT_COST = 15;
    const userId = c.get("userId") as string;
    const workspaceId = c.get("workspaceId") as string;
    const userEmail = c.get("userEmail") as string;
    const caseId = c.req.param("id");
    const token = c.req.header("Authorization")?.replace("Bearer ", "") || "";

    try {
      // 1. Verify case exists and belongs to workspace
      const [caseResult] = await db
        .select()
        .from(cases)
        .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
        .limit(1);

      if (!caseResult) {
        return c.json({ error: "Case not found" }, 404);
      }

      // 2. Check if risk scoring has been completed
      const riskResults = await db
        .select()
        .from(riskAssessments)
        .where(
          and(
            eq(riskAssessments.caseId, caseId),
            eq(riskAssessments.status, "completed")
          )
        )
        .limit(1);

      if (riskResults.length === 0) {
        return c.json(
          { error: "Risk scoring must be completed before running Monte Carlo simulation." },
          400
        );
      }

      // 3. Check sufficient financial data (at least 3 records)
      const financials = await db
        .select()
        .from(extractedFinancials)
        .where(eq(extractedFinancials.caseId, caseId));

      if (financials.length < 3) {
        return c.json(
          { error: "Insufficient financial data for meaningful simulation. Upload additional financial documents." },
          400
        );
      }

      // 4. Parse optional request body
      let analystOverrides: { metric_name: string; override_value: number }[] = [];
      let customAssumptions: { name: string; value: number }[] = [];
      try {
        const body = await c.req.json();
        if (body.analyst_overrides) analystOverrides = body.analyst_overrides;
        if (body.custom_assumptions) customAssumptions = body.custom_assumptions;
      } catch (_e) {
        // No body or invalid JSON — that's fine, both are optional
      }

      // 5. Deduct credits
      let ledgerEntry: any;
      try {
        ledgerEntry = await deductCredits(db, workspaceId, userId, CREDIT_COST, "monte_carlo_simulation", {
          caseId,
          description: `Monte Carlo simulation for case: ${caseResult.caseName}`,
          aiModelUsed: "gemini-2.0-flash",
        });
      } catch (err: any) {
        if (err.status === 402) {
          return c.json(
            { error: "Insufficient credits", currentBalance: err.currentBalance, required: CREDIT_COST },
            402
          );
        }
        throw err;
      }

      // 6. Prepare input assumptions from extracted financials
      const inputAssumptionsArr = financials.map((f) => ({
        metric_name: f.metricName,
        value: f.numericValue ?? 0,
        source: f.metricValue,
        period: f.period ?? "unknown",
      }));

      // Apply analyst overrides on top
      if (analystOverrides.length > 0) {
        for (const override of analystOverrides) {
          const existing = inputAssumptionsArr.find((a) => a.metric_name === override.metric_name);
          if (existing) {
            existing.value = override.override_value;
          }
        }
      }

      const inputAssumptions = {
        financials: inputAssumptionsArr,
        analystOverrides,
        customAssumptions,
      };

      // 7. Create simulation record
      const [simulation] = await db
        .insert(monteCarloSimulations)
        .values({
          caseId,
          workspaceId,
          triggeredBy: userId,
          status: "processing",
          inputAssumptions,
          analystOverrides: analystOverrides.length > 0 ? analystOverrides : null,
          customAssumptions: customAssumptions.length > 0 ? customAssumptions : null,
          creditsCharged: CREDIT_COST,
        })
        .returning();

      // 8. Audit log: started
      try {
        await createAuditLog(db, {
          workspaceId,
          userId,
          userEmail,
          action: "monte_carlo_started",
          entityType: "monte_carlo_simulation",
          entityId: simulation.id,
          ipAddress: extractIpAddress(c),
          after: { simulationId: simulation.id, caseId },
        });
      } catch (_e) { /* non-fatal */ }

      // 9. Call AI via generateObject
      try {
        const aiResult = await runMonteCarloSimulation(
          token,
          inputAssumptionsArr,
          analystOverrides,
          customAssumptions
        );

        // 10. Update simulation with structured results
        const [updatedSimulation] = await db
          .update(monteCarloSimulations)
          .set({
            status: "completed",
            histogramData: aiResult.histogram_data,
            scenarioBest: aiResult.scenario_best,
            scenarioMedian: aiResult.scenario_median,
            scenarioWorst: aiResult.scenario_worst,
            sensitivityAnalysis: aiResult.sensitivity_analysis,
            confidenceInterval: aiResult.confidence_interval,
            aiModelUsed: "gemini-2.0-flash",
            completedAt: new Date().toISOString(),
          })
          .where(eq(monteCarloSimulations.id, simulation.id))
          .returning();

        // 11. Audit log: completed
        try {
          await createAuditLog(db, {
            workspaceId,
            userId,
            userEmail,
            action: "monte_carlo_completed",
            entityType: "monte_carlo_simulation",
            entityId: simulation.id,
            ipAddress: extractIpAddress(c),
            after: { simulationId: simulation.id, caseId, status: "completed" },
            aiModelUsed: "gemini-2.0-flash",
            creditCost: CREDIT_COST,
          });
        } catch (_e) { /* non-fatal */ }

        return c.json({
          status: "completed",
          message: "Monte Carlo simulation completed",
          data: updatedSimulation,
        });
      } catch (aiErr: any) {
        console.error("Monte Carlo AI call failed:", aiErr);

        // Refund credits
        try {
          await refundCredits(db, workspaceId, ledgerEntry.id, `Monte Carlo simulation AI call failed - ${aiErr.message}`);
        } catch (refundErr) {
          console.error("Failed to refund credits:", refundErr);
        }

        // Update simulation status to failed
        await db
          .update(monteCarloSimulations)
          .set({
            status: "failed",
            errorMessage: aiErr.message || "AI call failed",
          })
          .where(eq(monteCarloSimulations.id, simulation.id));

        // Audit log: failed
        try {
          await createAuditLog(db, {
            workspaceId,
            userId,
            userEmail,
            action: "monte_carlo_failed",
            entityType: "monte_carlo_simulation",
            entityId: simulation.id,
            ipAddress: extractIpAddress(c),
            after: { simulationId: simulation.id, caseId, error: aiErr.message },
          });
        } catch (_e) { /* non-fatal */ }

        return c.json({ error: "Monte Carlo simulation AI call failed", details: aiErr.message }, 500);
      }
    } catch (err: any) {
      console.error("monte-carlo simulation error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// ============================================================
// POST /cases/:id/simulate/temporal — Run Temporal Trajectory analysis
// ============================================================
simulationsApp.post(
  "/cases/:id/simulate/temporal",
  requireRole("firm_admin", "lead_analyst", "junior_analyst"),
  async (c) => {
    const CREDIT_COST = 10;
    const userId = c.get("userId") as string;
    const workspaceId = c.get("workspaceId") as string;
    const userEmail = c.get("userEmail") as string;
    const caseId = c.req.param("id");
    const token = c.req.header("Authorization")?.replace("Bearer ", "") || "";

    try {
      // 1. Verify case exists and belongs to workspace
      const [caseResult] = await db
        .select()
        .from(cases)
        .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
        .limit(1);

      if (!caseResult) {
        return c.json({ error: "Case not found" }, 404);
      }

      // 2. Check that entity extraction has been done (financials exist)
      const financials = await db
        .select()
        .from(extractedFinancials)
        .where(eq(extractedFinancials.caseId, caseId));

      if (financials.length === 0) {
        return c.json(
          { error: "Entity extraction must be completed before running temporal analysis." },
          400
        );
      }

      // 3. Check for multi-period data (at least 2 distinct non-null periods)
      const distinctPeriods = new Set(
        financials.filter((f) => f.period !== null && f.period !== undefined).map((f) => f.period)
      );

      if (distinctPeriods.size < 2) {
        return c.json(
          { error: "Documents must span at least 2 time periods for trajectory analysis." },
          400
        );
      }

      // 4. Deduct credits
      let ledgerEntry: any;
      try {
        ledgerEntry = await deductCredits(db, workspaceId, userId, CREDIT_COST, "temporal_simulation", {
          caseId,
          description: `Temporal trajectory analysis for case: ${caseResult.caseName}`,
          aiModelUsed: "gemini-2.0-flash",
        });
      } catch (err: any) {
        if (err.status === 402) {
          return c.json(
            { error: "Insufficient credits", currentBalance: err.currentBalance, required: CREDIT_COST },
            402
          );
        }
        throw err;
      }

      // 5. Create simulation record
      const [simulation] = await db
        .insert(temporalSimulations)
        .values({
          caseId,
          workspaceId,
          triggeredBy: userId,
          status: "processing",
          creditsCharged: CREDIT_COST,
        })
        .returning();

      // 6. Audit log: started
      try {
        await createAuditLog(db, {
          workspaceId,
          userId,
          userEmail,
          action: "temporal_started",
          entityType: "temporal_simulation",
          entityId: simulation.id,
          ipAddress: extractIpAddress(c),
          after: { simulationId: simulation.id, caseId },
        });
      } catch (_e) { /* non-fatal */ }

      // 7. Gather historical data grouped by metric_name and period
      const metricMap: Record<string, { metric_name: string; unit: string; data_points: { period: string; value: number }[] }> = {};
      for (const f of financials) {
        const key = f.metricName;
        if (!metricMap[key]) {
          metricMap[key] = {
            metric_name: f.metricName,
            unit: f.currency || "USD",
            data_points: [],
          };
        }
        if (f.period && f.numericValue !== null) {
          metricMap[key].data_points.push({
            period: f.period,
            value: f.numericValue!,
          });
        }
      }

      const historicalData = Object.values(metricMap).filter((m) => m.data_points.length > 0);

      // Save input data on the record
      await db
        .update(temporalSimulations)
        .set({ inputData: historicalData })
        .where(eq(temporalSimulations.id, simulation.id));

      // 8. Call AI via generateObject
      try {
        const aiResult = await runTemporalTrajectory(token, historicalData);

        // 9. Update simulation with structured results
        const [updatedSimulation] = await db
          .update(temporalSimulations)
          .set({
            status: "completed",
            metrics: aiResult.metrics,
            aiModelUsed: "gemini-2.0-flash",
            completedAt: new Date().toISOString(),
          })
          .where(eq(temporalSimulations.id, simulation.id))
          .returning();

        // 10. Audit log: completed
        try {
          await createAuditLog(db, {
            workspaceId,
            userId,
            userEmail,
            action: "temporal_completed",
            entityType: "temporal_simulation",
            entityId: simulation.id,
            ipAddress: extractIpAddress(c),
            after: { simulationId: simulation.id, caseId, status: "completed" },
            aiModelUsed: "gemini-2.0-flash",
            creditCost: CREDIT_COST,
          });
        } catch (_e) { /* non-fatal */ }

        return c.json({
          status: "completed",
          message: "Temporal trajectory analysis completed",
          data: updatedSimulation,
        });
      } catch (aiErr: any) {
        console.error("Temporal simulation AI call failed:", aiErr);

        // Refund credits
        try {
          await refundCredits(db, workspaceId, ledgerEntry.id, `Temporal simulation AI call failed - ${aiErr.message}`);
        } catch (refundErr) {
          console.error("Failed to refund credits:", refundErr);
        }

        // Update simulation status to failed
        await db
          .update(temporalSimulations)
          .set({
            status: "failed",
            errorMessage: aiErr.message || "AI call failed",
          })
          .where(eq(temporalSimulations.id, simulation.id));

        // Audit log: failed
        try {
          await createAuditLog(db, {
            workspaceId,
            userId,
            userEmail,
            action: "temporal_failed",
            entityType: "temporal_simulation",
            entityId: simulation.id,
            ipAddress: extractIpAddress(c),
            after: { simulationId: simulation.id, caseId, error: aiErr.message },
          });
        } catch (_e) { /* non-fatal */ }

        return c.json({ error: "Temporal simulation AI call failed", details: aiErr.message }, 500);
      }
    } catch (err: any) {
      console.error("temporal simulation error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// ============================================================
// GET /cases/:id/simulations — List all simulations for a case
// ============================================================
simulationsApp.get("/cases/:id/simulations", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("id");

    // Verify case exists and belongs to workspace
    const [caseResult] = await db
      .select()
      .from(cases)
      .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
      .limit(1);

    if (!caseResult) {
      return c.json({ error: "Case not found" }, 404);
    }

    // Query Monte Carlo simulations
    const mcSimulations = await db
      .select()
      .from(monteCarloSimulations)
      .where(eq(monteCarloSimulations.caseId, caseId))
      .orderBy(desc(monteCarloSimulations.createdAt));

    // Query Temporal simulations
    const tempSimulations = await db
      .select()
      .from(temporalSimulations)
      .where(eq(temporalSimulations.caseId, caseId))
      .orderBy(desc(temporalSimulations.createdAt));

    // Get user names for triggeredBy
    const triggerUserIds = new Set<string>();
    for (const sim of mcSimulations) triggerUserIds.add(sim.triggeredBy);
    for (const sim of tempSimulations) triggerUserIds.add(sim.triggeredBy);

    const userMap: Record<string, string> = {};
    if (triggerUserIds.size > 0) {
      for (const uid of triggerUserIds) {
        const [u] = await db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, uid))
          .limit(1);
        if (u) {
          userMap[u.id] = u.name || u.email;
        }
      }
    }

    // Combine into unified array
    const combined = [
      ...mcSimulations.map((sim) => ({
        ...sim,
        type: "monte_carlo" as const,
        triggeredByName: userMap[sim.triggeredBy] || sim.triggeredBy,
      })),
      ...tempSimulations.map((sim) => ({
        ...sim,
        type: "temporal" as const,
        triggeredByName: userMap[sim.triggeredBy] || sim.triggeredBy,
      })),
    ];

    // Sort combined by createdAt desc
    combined.sort((a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });

    return c.json({ simulations: combined });
  } catch (err: any) {
    console.error("list-simulations error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// ============================================================
// GET /simulations/monte-carlo/:id — Get Monte Carlo simulation details
// ============================================================
simulationsApp.get("/simulations/monte-carlo/:id", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const simulationId = c.req.param("id");

    const [simulation] = await db
      .select()
      .from(monteCarloSimulations)
      .where(
        and(
          eq(monteCarloSimulations.id, simulationId),
          eq(monteCarloSimulations.workspaceId, workspaceId)
        )
      )
      .limit(1);

    if (!simulation) {
      return c.json({ error: "Monte Carlo simulation not found" }, 404);
    }

    return c.json({ data: simulation });
  } catch (err: any) {
    console.error("get-monte-carlo error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// ============================================================
// GET /simulations/temporal/:id — Get Temporal simulation details
// ============================================================
simulationsApp.get("/simulations/temporal/:id", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const simulationId = c.req.param("id");

    const [simulation] = await db
      .select()
      .from(temporalSimulations)
      .where(
        and(
          eq(temporalSimulations.id, simulationId),
          eq(temporalSimulations.workspaceId, workspaceId)
        )
      )
      .limit(1);

    if (!simulation) {
      return c.json({ error: "Temporal simulation not found" }, 404);
    }

    return c.json({ data: simulation });
  } catch (err: any) {
    console.error("get-temporal error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

export default simulationsApp;