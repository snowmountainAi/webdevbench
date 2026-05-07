import { Hono } from "hono";
import { eq, and, desc, sql, count, gte, isNotNull } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  workspaceMemberships,
  creditLedger,
  auditTrail,
  cases,
  documents,
  analysisResults,
  riskAssessments,
  users,
  contradictions,
  monteCarloSimulations,
  temporalSimulations,
  reports,
} from "../db/schema.ts";
import { verifyToken, requireWorkspace } from "../middleware/auth.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const dashboardApp = new Hono<AppEnv>();

// Apply verifyToken + requireWorkspace to all routes
dashboardApp.use("*", verifyToken());
dashboardApp.use("*", requireWorkspace());

// GET /stats
dashboardApp.get("/stats", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;

    // Total active members
    const [totalMembersResult] = await db
      .select({ count: count() })
      .from(workspaceMemberships)
      .where(
        and(
          eq(workspaceMemberships.workspaceId, workspaceId),
          eq(workspaceMemberships.status, "active")
        )
      );

    // Pending members
    const [pendingMembersResult] = await db
      .select({ count: count() })
      .from(workspaceMemberships)
      .where(
        and(
          eq(workspaceMemberships.workspaceId, workspaceId),
          eq(workspaceMemberships.status, "pending")
        )
      );

    // Credits remaining — latest credit_ledger entry
    const latestCredit = await db
      .select({ balanceAfter: creditLedger.balanceAfter })
      .from(creditLedger)
      .where(eq(creditLedger.workspaceId, workspaceId))
      .orderBy(desc(creditLedger.createdAt))
      .limit(1);

    const creditsRemaining = latestCredit.length > 0 ? latestCredit[0].balanceAfter : 0;

    // Recent activity — last 10 audit_trail entries
    const recentActivity = await db
      .select({
        id: auditTrail.id,
        action: auditTrail.action,
        entityType: auditTrail.entityType,
        entityId: auditTrail.entityId,
        userId: auditTrail.userId,
        createdAt: auditTrail.createdAt,
      })
      .from(auditTrail)
      .where(eq(auditTrail.workspaceId, workspaceId))
      .orderBy(desc(auditTrail.createdAt))
      .limit(10);

    return c.json({
      stats: {
        totalMembers: totalMembersResult.count,
        pendingMembers: pendingMembersResult.count,
        creditsRemaining,
        totalCases: 0,
        recentActivity,
      },
    });
  } catch (err: any) {
    console.error("dashboard-stats error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /workspace — Workspace-level analytics
dashboardApp.get("/workspace", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const userRole = c.get("userRole") as string;

    // Active cases count
    const [activeCasesResult] = await db
      .select({ count: count() })
      .from(cases)
      .where(
        and(
          eq(cases.workspaceId, workspaceId),
          sql`${cases.status} IN ('active', 'in_progress')`
        )
      );

    // Total documents count
    const [totalDocsResult] = await db
      .select({ count: count() })
      .from(documents)
      .where(eq(documents.workspaceId, workspaceId));

    // Analyses run count
    const [analysesRunResult] = await db
      .select({ count: count() })
      .from(analysisResults)
      .where(eq(analysisResults.workspaceId, workspaceId));

    // Risk score distribution
    const riskRows = await db
      .select({
        compositeScore: riskAssessments.compositeScore,
        overallScore: riskAssessments.overallScore,
      })
      .from(riskAssessments)
      .where(
        and(
          eq(riskAssessments.workspaceId, workspaceId),
          eq(riskAssessments.status, "completed")
        )
      );

    const riskDistribution = { low: 0, medium: 0, high: 0 };
    for (const row of riskRows) {
      const score = row.compositeScore ?? row.overallScore ?? 0;
      if (score <= 3.3) riskDistribution.low++;
      else if (score <= 6.6) riskDistribution.medium++;
      else riskDistribution.high++;
    }

    // Credit consumption over time (last 30 days) - only for firm_admin
    let creditConsumptionOverTime: { date: string; credits_used: number }[] | undefined;
    if (userRole === "firm_admin") {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const creditRows = await db
        .select({
          date: sql<string>`CAST(${creditLedger.createdAt} AS date)`,
          credits_used: sql<number>`SUM(ABS(${creditLedger.changeAmount}))`,
        })
        .from(creditLedger)
        .where(
          and(
            eq(creditLedger.workspaceId, workspaceId),
            sql`${creditLedger.changeAmount} < 0`,
            gte(creditLedger.createdAt, thirtyDaysAgo.toISOString())
          )
        )
        .groupBy(sql`CAST(${creditLedger.createdAt} AS date)`)
        .orderBy(sql`CAST(${creditLedger.createdAt} AS date) ASC`);

      creditConsumptionOverTime = creditRows.map((r) => ({
        date: String(r.date),
        credits_used: Number(r.credits_used),
      }));
    }

    // Upcoming deadlines
    const upcomingDeadlineRows = await db
      .select({
        id: cases.id,
        caseName: cases.caseName,
        deadline: cases.deadline,
      })
      .from(cases)
      .where(
        and(
          eq(cases.workspaceId, workspaceId),
          isNotNull(cases.deadline),
          sql`${cases.deadline} > now()`,
          eq(cases.status, "active")
        )
      )
      .orderBy(sql`${cases.deadline} ASC`)
      .limit(10);

    const upcomingDeadlines = upcomingDeadlineRows.map((row) => {
      const deadlineDate = new Date(row.deadline!);
      const now = new Date();
      const daysRemaining = Math.ceil(
        (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );
      return {
        case_id: row.id,
        case_name: row.caseName,
        deadline: row.deadline,
        days_remaining: daysRemaining,
      };
    });

    // Recent activity (last 10 audit trail entries with user info)
    const recentActivityRows = await db
      .select({
        id: auditTrail.id,
        action: auditTrail.action,
        entityType: auditTrail.entityType,
        entityId: auditTrail.entityId,
        userId: auditTrail.userId,
        userEmail: users.email,
        userName: users.name,
        createdAt: auditTrail.createdAt,
      })
      .from(auditTrail)
      .leftJoin(users, eq(auditTrail.userId, users.id))
      .where(eq(auditTrail.workspaceId, workspaceId))
      .orderBy(desc(auditTrail.createdAt))
      .limit(10);

    const response: Record<string, any> = {
      active_cases_count: activeCasesResult.count,
      total_documents_count: totalDocsResult.count,
      analyses_run_count: analysesRunResult.count,
      risk_score_distribution: riskDistribution,
      upcoming_deadlines: upcomingDeadlines,
      recent_activity: recentActivityRows,
    };

    if (creditConsumptionOverTime !== undefined) {
      response.credit_consumption_over_time = creditConsumptionOverTime;
    }

    return c.json(response);
  } catch (err: any) {
    console.error("dashboard-workspace error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /case/:id — Case-level analytics
dashboardApp.get("/case/:id", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("id");

    // Verify case exists and belongs to workspace
    const [caseRow] = await db
      .select()
      .from(cases)
      .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
      .limit(1);

    if (!caseRow) {
      return c.json({ error: "Case not found" }, 404);
    }

    // Document list
    const documentList = await db
      .select({
        id: documents.id,
        fileName: documents.fileName,
        fileType: documents.fileType,
        extractionStatus: documents.extractionStatus,
        createdAt: documents.createdAt,
      })
      .from(documents)
      .where(eq(documents.caseId, caseId));

    // Pipeline progress - get analysis results grouped by type
    const analysisRows = await db
      .select({
        type: analysisResults.type,
        status: analysisResults.status,
        createdAt: analysisResults.createdAt,
      })
      .from(analysisResults)
      .where(eq(analysisResults.caseId, caseId))
      .orderBy(desc(analysisResults.createdAt));

    // Build pipeline progress map - latest status per type
    const pipelineMap: Record<string, string | null> = {
      entity_extraction: null,
      contradiction_detection: null,
      risk_scoring: null,
      report_generation: null,
    };

    const seenTypes = new Set<string>();
    for (const row of analysisRows) {
      if (!seenTypes.has(row.type)) {
        seenTypes.add(row.type);
        pipelineMap[row.type] = row.status;
      }
    }

    // Check risk_scoring from riskAssessments
    const [latestRiskForPipeline] = await db
      .select({ status: riskAssessments.status })
      .from(riskAssessments)
      .where(eq(riskAssessments.caseId, caseId))
      .orderBy(desc(riskAssessments.createdAt))
      .limit(1);
    if (latestRiskForPipeline) {
      pipelineMap.risk_scoring = latestRiskForPipeline.status;
    }

    // Check report_generation from reports
    const [latestReport] = await db
      .select({ status: reports.status })
      .from(reports)
      .where(eq(reports.caseId, caseId))
      .orderBy(desc(reports.createdAt))
      .limit(1);
    if (latestReport) {
      pipelineMap.report_generation = latestReport.status;
    }

    // Current risk scores - latest completed risk assessment
    let currentRiskScores: Record<string, any> | null = null;
    const [latestRisk] = await db
      .select({
        financialScore: riskAssessments.financialScore,
        regulatoryScore: riskAssessments.regulatoryScore,
        reputationScore: riskAssessments.reputationScore,
        operationalScore: riskAssessments.operationalScore,
        compositeScore: riskAssessments.compositeScore,
      })
      .from(riskAssessments)
      .where(
        and(
          eq(riskAssessments.caseId, caseId),
          eq(riskAssessments.status, "completed")
        )
      )
      .orderBy(desc(riskAssessments.createdAt))
      .limit(1);

    if (latestRisk) {
      currentRiskScores = {
        financial: latestRisk.financialScore,
        regulatory: latestRisk.regulatoryScore,
        reputation: latestRisk.reputationScore,
        operational: latestRisk.operationalScore,
        overall: latestRisk.compositeScore,
      };
    }

    // Contradictions summary - count by severity
    const contradictionRows = await db
      .select({
        severity: contradictions.severity,
        cnt: count(),
      })
      .from(contradictions)
      .where(eq(contradictions.caseId, caseId))
      .groupBy(contradictions.severity);

    const contradictionsSummary: Record<string, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    for (const row of contradictionRows) {
      if (row.severity in contradictionsSummary) {
        contradictionsSummary[row.severity] = Number(row.cnt);
      }
    }

    // Simulation count
    const [mcCount] = await db
      .select({ count: count() })
      .from(monteCarloSimulations)
      .where(eq(monteCarloSimulations.caseId, caseId));

    const [tsCount] = await db
      .select({ count: count() })
      .from(temporalSimulations)
      .where(eq(temporalSimulations.caseId, caseId));

    const simulationCount = Number(mcCount.count) + Number(tsCount.count);

    return c.json({
      case: {
        id: caseRow.id,
        caseName: caseRow.caseName,
        status: caseRow.status,
        pipelineStage: caseRow.pipelineStage,
      },
      document_list: documentList,
      pipeline_progress: pipelineMap,
      current_risk_scores: currentRiskScores,
      contradictions_summary: contradictionsSummary,
      simulation_count: simulationCount,
    });
  } catch (err: any) {
    console.error("dashboard-case error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

export default dashboardApp;
