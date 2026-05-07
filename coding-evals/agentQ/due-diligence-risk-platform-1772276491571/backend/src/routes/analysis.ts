import { Hono } from "hono";
import { eq, and, desc, sql, count, gte, inArray } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  documents,
  cases,
  extractedEntities,
  extractedRelationships,
  extractedFinancials,
  contradictions,
  contradictionAnalyses,
  riskAssessments,
  riskDimensions,
  visionAnalysisResults,
  workspaces,
  auditTrail,
  reports,
  reportVersions,
  analysisResults,
} from "../db/schema.ts";
import { verifyToken, requireRole, requireWorkspace } from "../middleware/auth.ts";
import {
  extractEntities,
  analyzeVision,
  detectContradictions,
  scoreRisk,
} from "../services/ai-pipeline.ts";
import { deductCredits, refundCredits } from "../services/credits.ts";
import { createAuditLog, extractIpAddress } from "../utils/auditLog.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const analysisApp = new Hono<AppEnv>();

// Apply auth to all routes
analysisApp.use("*", verifyToken());
analysisApp.use("*", requireWorkspace());

// ============================================================
// POST /documents/:id/extract-entities — Trigger entity extraction
// ============================================================
analysisApp.post(
  "/documents/:id/extract-entities",
  requireRole("firm_admin", "lead_analyst", "junior_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const documentId = c.req.param("id");
      const token = c.req.header("Authorization")?.replace("Bearer ", "") || "";

      // Get document and verify workspace
      const [doc] = await db
        .select()
        .from(documents)
        .where(and(eq(documents.id, documentId), eq(documents.workspaceId, workspaceId)))
        .limit(1);

      if (!doc) {
        return c.json({ error: "Document not found" }, 404);
      }

      const result = await extractEntities(db, documentId, doc.caseId, workspaceId, userId, token);

      if (!result.success) {
        const status = result.message.includes("Insufficient credits") ? 402 : 400;
        return c.json({ error: result.message, data: result.data }, status);
      }

      return c.json({ status: "completed", message: result.message, data: result.data });
    } catch (err: any) {
      console.error("extract-entities route error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// ============================================================
// POST /documents/:id/vision — Trigger vision analysis
// ============================================================
analysisApp.post(
  "/documents/:id/vision",
  requireRole("firm_admin", "lead_analyst", "junior_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const documentId = c.req.param("id");
      const token = c.req.header("Authorization")?.replace("Bearer ", "") || "";

      const [doc] = await db
        .select()
        .from(documents)
        .where(and(eq(documents.id, documentId), eq(documents.workspaceId, workspaceId)))
        .limit(1);

      if (!doc) {
        return c.json({ error: "Document not found" }, 404);
      }

      const result = await analyzeVision(db, documentId, doc.caseId, workspaceId, userId, token);

      if (!result.success) {
        const status = result.message.includes("Insufficient credits") ? 402 : 400;
        return c.json({ error: result.message, data: result.data }, status);
      }

      return c.json({ status: "completed", message: result.message, data: result.data });
    } catch (err: any) {
      console.error("vision route error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// ============================================================
// GET /cases/:id/entities — List extracted entities for a case
// ============================================================
analysisApp.get("/cases/:id/entities", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("id");
    const {
      entity_type,
      confidence_min,
      review_status,
      document_id,
      page: pageStr = "1",
      limit: limitStr = "50",
    } = c.req.query();

    // Verify case belongs to workspace
    const [caseResult] = await db
      .select()
      .from(cases)
      .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
      .limit(1);

    if (!caseResult) {
      return c.json({ error: "Case not found" }, 404);
    }

    const page = Math.max(1, Number(pageStr) || 1);
    const limit = Math.min(200, Math.max(1, Number(limitStr) || 50));
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(extractedEntities.caseId, caseId)];

    if (entity_type) {
      conditions.push(eq(extractedEntities.entityType, entity_type));
    }
    if (confidence_min) {
      conditions.push(gte(extractedEntities.confidenceScore, Number(confidence_min)));
    }
    if (review_status) {
      conditions.push(eq(extractedEntities.analystReviewStatus, review_status));
    }
    if (document_id) {
      conditions.push(eq(extractedEntities.documentId, document_id));
    }

    const whereClause = and(...conditions);

    const entities = await db
      .select()
      .from(extractedEntities)
      .where(whereClause)
      .orderBy(desc(extractedEntities.createdAt))
      .limit(limit)
      .offset(offset);

    const [totalResult] = await db
      .select({ count: count() })
      .from(extractedEntities)
      .where(whereClause);

    return c.json({
      data: entities,
      total: totalResult.count,
      page,
      limit,
    });
  } catch (err: any) {
    console.error("get-entities error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// ============================================================
// GET /cases/:id/financials — List extracted financials for a case
// ============================================================
analysisApp.get("/cases/:id/financials", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("id");
    const { document_id } = c.req.query();

    // Verify case
    const [caseResult] = await db
      .select()
      .from(cases)
      .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
      .limit(1);

    if (!caseResult) {
      return c.json({ error: "Case not found" }, 404);
    }

    const conditions: any[] = [eq(extractedFinancials.caseId, caseId)];
    if (document_id) {
      conditions.push(eq(extractedFinancials.documentId, document_id));
    }

    const financials = await db
      .select()
      .from(extractedFinancials)
      .where(and(...conditions))
      .orderBy(desc(extractedFinancials.createdAt));

    return c.json({ data: financials });
  } catch (err: any) {
    console.error("get-financials error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// ============================================================
// GET /cases/:id/relationships — List entity relationships
// ============================================================
analysisApp.get("/cases/:id/relationships", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("id");

    // Verify case
    const [caseResult] = await db
      .select()
      .from(cases)
      .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
      .limit(1);

    if (!caseResult) {
      return c.json({ error: "Case not found" }, 404);
    }

    const relationships = await db
      .select()
      .from(extractedRelationships)
      .where(eq(extractedRelationships.caseId, caseId))
      .orderBy(desc(extractedRelationships.createdAt));

    // Get all related entity IDs to enrich with values
    const entityIds = new Set<string>();
    for (const rel of relationships) {
      if (rel.sourceEntityId) entityIds.add(rel.sourceEntityId);
      if (rel.targetEntityId) entityIds.add(rel.targetEntityId);
    }

    let entityMap: Record<string, any> = {};
    if (entityIds.size > 0) {
      const entities = await db
        .select({ id: extractedEntities.id, entityType: extractedEntities.entityType, entityValue: extractedEntities.entityValue })
        .from(extractedEntities)
        .where(inArray(extractedEntities.id, Array.from(entityIds)));

      for (const e of entities) {
        entityMap[e.id] = e;
      }
    }

    const enrichedRelationships = relationships.map((r: any) => ({
      ...r,
      sourceEntity: r.sourceEntityId ? entityMap[r.sourceEntityId] ?? null : null,
      targetEntity: r.targetEntityId ? entityMap[r.targetEntityId] ?? null : null,
    }));

    return c.json({ data: enrichedRelationships });
  } catch (err: any) {
    console.error("get-relationships error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// ============================================================
// GET /documents/:id/vision-results — Get vision analysis results
// ============================================================
analysisApp.get("/documents/:id/vision-results", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const documentId = c.req.param("id");

    const results = await db
      .select()
      .from(visionAnalysisResults)
      .where(and(
        eq(visionAnalysisResults.documentId, documentId),
        eq(visionAnalysisResults.workspaceId, workspaceId)
      ))
      .orderBy(desc(visionAnalysisResults.createdAt))
      .limit(1);

    if (results.length === 0) {
      return c.json({ error: "No vision analysis results found" }, 404);
    }

    return c.json({ data: results[0] });
  } catch (err: any) {
    console.error("get-vision-results error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// ============================================================
// PUT /entities/:id/review — Review an extracted entity
// ============================================================
analysisApp.put(
  "/entities/:id/review",
  requireRole("firm_admin", "lead_analyst", "junior_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const entityId = c.req.param("id");
      const body = await c.req.json();

      const { action, new_value } = body;

      if (!action || !["accept", "edit", "reject"].includes(action)) {
        return c.json({ error: "action must be one of: accept, edit, reject" }, 400);
      }

      // Get entity
      const [entity] = await db
        .select()
        .from(extractedEntities)
        .where(and(
          eq(extractedEntities.id, entityId),
          eq(extractedEntities.workspaceId, workspaceId)
        ))
        .limit(1);

      if (!entity) {
        return c.json({ error: "Entity not found" }, 404);
      }

      const updateData: Record<string, any> = {
        analystReviewStatus: action === "accept" ? "accepted" : action === "edit" ? "edited" : "rejected",
        reviewedBy: userId,
        reviewedAt: sql`now()`,
      };

      if (action === "edit") {
        if (!new_value) {
          return c.json({ error: "new_value is required when action is 'edit'" }, 400);
        }
        updateData.originalValue = entity.entityValue;
        updateData.entityValue = new_value;
      }

      const [updated] = await db
        .update(extractedEntities)
        .set(updateData)
        .where(eq(extractedEntities.id, entityId))
        .returning();

      // Audit log
      try {
        await db.insert(auditTrail).values({
          workspaceId,
          userId,
          action: `entity_${action}`,
          entityType: "extracted_entity",
          entityId,
          beforeState: entity,
          afterState: updated,
        });
      } catch (_e) { /* non-fatal */ }

      return c.json(updated);
    } catch (err: any) {
      console.error("review-entity error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// ============================================================
// POST /cases/:id/contradictions — Trigger contradiction detection
// ============================================================
analysisApp.post(
  "/cases/:id/contradictions",
  requireRole("firm_admin", "lead_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const caseId = c.req.param("id");
      const token = c.req.header("Authorization")?.replace("Bearer ", "") || "";

      // Verify case
      const [caseResult] = await db
        .select()
        .from(cases)
        .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
        .limit(1);

      if (!caseResult) {
        return c.json({ error: "Case not found" }, 404);
      }

      // Pre-check: at least 2 docs with completed extraction
      const completedDocs = await db
        .select({ id: documents.id })
        .from(documents)
        .where(and(eq(documents.caseId, caseId), eq(documents.extractionStatus, "completed")));

      if (completedDocs.length < 2) {
        return c.json({ error: "At least 2 documents with completed extraction are required" }, 400);
      }

      const result = await detectContradictions(db, caseId, workspaceId, userId, token);

      if (!result.success) {
        const status = result.message.includes("Insufficient credits") ? 402 : 400;
        return c.json({ error: result.message, data: result.data }, status);
      }

      return c.json({ status: "completed", message: result.message, data: result.data });
    } catch (err: any) {
      console.error("contradictions route error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// ============================================================
// GET /cases/:id/contradictions — Get contradiction results
// ============================================================
analysisApp.get("/cases/:id/contradictions", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("id");

    // Verify case
    const [caseResult] = await db
      .select()
      .from(cases)
      .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
      .limit(1);

    if (!caseResult) {
      return c.json({ error: "Case not found" }, 404);
    }

    // Get latest analysis
    const [analysis] = await db
      .select()
      .from(contradictionAnalyses)
      .where(eq(contradictionAnalyses.caseId, caseId))
      .orderBy(desc(contradictionAnalyses.createdAt))
      .limit(1);

    if (!analysis) {
      return c.json({ data: null, message: "No contradiction analysis found" });
    }

    // Get contradictions for this analysis
    const contradictionsList = await db
      .select()
      .from(contradictions)
      .where(eq(contradictions.analysisId, analysis.id))
      .orderBy(desc(contradictions.createdAt));

    return c.json({
      data: {
        analysis,
        contradictions: contradictionsList,
      },
    });
  } catch (err: any) {
    console.error("get-contradictions error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// ============================================================
// POST /cases/:id/risk-score — Trigger risk scoring
// ============================================================
analysisApp.post(
  "/cases/:id/risk-score",
  requireRole("firm_admin", "lead_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const caseId = c.req.param("id");
      const token = c.req.header("Authorization")?.replace("Bearer ", "") || "";

      // Verify case
      const [caseResult] = await db
        .select()
        .from(cases)
        .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
        .limit(1);

      if (!caseResult) {
        return c.json({ error: "Case not found" }, 404);
      }

      // Pre-check: contradiction analysis completed
      const completedAnalyses = await db
        .select({ id: contradictionAnalyses.id })
        .from(contradictionAnalyses)
        .where(and(
          eq(contradictionAnalyses.caseId, caseId),
          eq(contradictionAnalyses.status, "completed")
        ))
        .limit(1);

      if (completedAnalyses.length === 0) {
        return c.json({ error: "Contradiction analysis must be completed before risk scoring" }, 400);
      }

      const result = await scoreRisk(db, caseId, workspaceId, userId, token);

      if (!result.success) {
        const status = result.message.includes("Insufficient credits") ? 402 : 400;
        return c.json({ error: result.message, data: result.data }, status);
      }

      return c.json({ status: "completed", message: result.message, data: result.data });
    } catch (err: any) {
      console.error("risk-score route error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// ============================================================
// GET /cases/:id/risk-assessment — Get latest risk assessment
// ============================================================
analysisApp.get("/cases/:id/risk-assessment", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("id");

    // Verify case
    const [caseResult] = await db
      .select()
      .from(cases)
      .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
      .limit(1);

    if (!caseResult) {
      return c.json({ error: "Case not found" }, 404);
    }

    // Get latest assessment
    const [assessment] = await db
      .select()
      .from(riskAssessments)
      .where(and(eq(riskAssessments.caseId, caseId), eq(riskAssessments.workspaceId, workspaceId)))
      .orderBy(desc(riskAssessments.createdAt))
      .limit(1);

    if (!assessment) {
      return c.json({ data: null, message: "No risk assessment found" });
    }

    // Get dimensions
    const dimensions = await db
      .select()
      .from(riskDimensions)
      .where(eq(riskDimensions.assessmentId, assessment.id));

    return c.json({
      data: {
        ...assessment,
        dimensions,
      },
    });
  } catch (err: any) {
    console.error("get-risk-assessment error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// ============================================================
// PUT /workspaces/:id/risk-weights — Update risk weights. firm_admin only.
// ============================================================
analysisApp.put(
  "/workspaces/:id/risk-weights",
  requireRole("firm_admin"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const wsId = c.req.param("id");
      const workspaceId = c.get("workspaceId") as string;

      // Verify user's workspace matches
      if (wsId !== workspaceId) {
        return c.json({ error: "Workspace mismatch" }, 403);
      }

      const body = await c.req.json();
      const { financial, regulatory, reputation, operational } = body;

      if (
        financial === undefined || regulatory === undefined ||
        reputation === undefined || operational === undefined
      ) {
        return c.json({ error: "All 4 weights are required: financial, regulatory, reputation, operational" }, 400);
      }

      const sum = Number(financial) + Number(regulatory) + Number(reputation) + Number(operational);
      if (sum !== 100) {
        return c.json({ error: `Weights must sum to 100, got ${sum}` }, 400);
      }

      const weights = { financial: Number(financial), regulatory: Number(regulatory), reputation: Number(reputation), operational: Number(operational) };

      const [beforeWs] = await db
        .select()
        .from(workspaces)
        .where(eq(workspaces.id, workspaceId))
        .limit(1);

      if (!beforeWs) {
        return c.json({ error: "Workspace not found" }, 404);
      }

      const [updatedWs] = await db
        .update(workspaces)
        .set({
          riskWeights: weights,
          updatedAt: sql`now()`,
        })
        .where(eq(workspaces.id, workspaceId))
        .returning();

      // Audit log
      try {
        await db.insert(auditTrail).values({
          workspaceId,
          userId,
          action: "risk_weights_updated",
          entityType: "workspace",
          entityId: workspaceId,
          beforeState: { riskWeights: beforeWs.riskWeights },
          afterState: { riskWeights: updatedWs.riskWeights },
        });
      } catch (_e) { /* non-fatal */ }

      return c.json({ riskWeights: updatedWs.riskWeights });
    } catch (err: any) {
      console.error("update-risk-weights error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// ============================================================
// POST /cases/:id/analyze/generate-report — Stage 4: AI Report Generation
// ============================================================
analysisApp.post(
  "/cases/:id/analyze/generate-report",
  requireRole("lead_analyst"),
  async (c) => {
    const REPORT_CREDIT_COST = 20;
    const userId = c.get("userId") as string;
    const workspaceId = c.get("workspaceId") as string;
    const userEmail = c.get("userEmail") as string;
    const caseId = c.req.param("id");
    const token = c.req.header("Authorization")?.replace("Bearer ", "") || "";

    try {
      // 1. Validate case exists and belongs to workspace
      const [caseResult] = await db
        .select()
        .from(cases)
        .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
        .limit(1);

      if (!caseResult) {
        return c.json({ error: "Case not found" }, 404);
      }

      // 2. Pre-check: risk scoring must be completed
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
          { error: "Risk scoring must be completed before generating report" },
          400
        );
      }

      // 3. Credit check and deduct
      let ledgerEntry: any;
      try {
        ledgerEntry = await deductCredits(db, workspaceId, userId, REPORT_CREDIT_COST, "report_generation", {
          caseId,
          description: `Report generation for case: ${caseResult.caseName}`,
          aiModelUsed: "gemini-2.0-flash",
        });
      } catch (err: any) {
        if (err.status === 402) {
          return c.json({ error: "Insufficient credits", currentBalance: err.currentBalance, required: REPORT_CREDIT_COST }, 402);
        }
        throw err;
      }

      // 4. Create initial report record
      const [report] = await db
        .insert(reports)
        .values({
          caseId,
          workspaceId,
          reportType: "final",
          title: `Due Diligence Report - ${caseResult.caseName}`,
          status: "draft",
          version: 1,
          createdBy: userId,
        })
        .returning();

      // 5. Gather ALL analysis results for this case
      // Get risk assessment
      const [latestRisk] = await db
        .select()
        .from(riskAssessments)
        .where(and(eq(riskAssessments.caseId, caseId), eq(riskAssessments.status, "completed")))
        .orderBy(desc(riskAssessments.createdAt))
        .limit(1);

      // Get risk dimensions
      const dimensions = latestRisk
        ? await db.select().from(riskDimensions).where(eq(riskDimensions.assessmentId, latestRisk.id))
        : [];

      // Get contradictions
      const [latestContradictionAnalysis] = await db
        .select()
        .from(contradictionAnalyses)
        .where(and(eq(contradictionAnalyses.caseId, caseId), eq(contradictionAnalyses.status, "completed")))
        .orderBy(desc(contradictionAnalyses.createdAt))
        .limit(1);

      const contradictionsList = latestContradictionAnalysis
        ? await db.select().from(contradictions).where(eq(contradictions.analysisId, latestContradictionAnalysis.id))
        : [];

      // Get entities
      const entityList = await db
        .select()
        .from(extractedEntities)
        .where(eq(extractedEntities.caseId, caseId))
        .limit(200);

      // Get financials
      const financialList = await db
        .select()
        .from(extractedFinancials)
        .where(eq(extractedFinancials.caseId, caseId))
        .limit(200);

      // 6. Build AI prompt
      const analysisContext = JSON.stringify({
        case: { name: caseResult.caseName, entityType: caseResult.entityType, investigationType: caseResult.investigationType, priority: caseResult.priority },
        riskAssessment: latestRisk ? {
          overallScore: latestRisk.overallScore,
          compositeScore: latestRisk.compositeScore,
          financial: { score: latestRisk.financialScore, reasoning: latestRisk.financialReasoning, confidence: latestRisk.financialConfidence },
          regulatory: { score: latestRisk.regulatoryScore, reasoning: latestRisk.regulatoryReasoning, confidence: latestRisk.regulatoryConfidence },
          reputation: { score: latestRisk.reputationScore, reasoning: latestRisk.reputationReasoning, confidence: latestRisk.reputationConfidence },
          operational: { score: latestRisk.operationalScore, reasoning: latestRisk.operationalReasoning, confidence: latestRisk.operationalConfidence },
        } : null,
        riskDimensions: dimensions.map(d => ({ name: d.dimensionName, score: d.score, reasoning: d.reasoning, evidence: d.evidence, confidence: d.confidence })),
        contradictions: contradictionsList.map(c => ({ type: c.contradictionType, severity: c.severity, description: c.description, category: c.category, docARef: c.documentAReference, docAValue: c.documentAValue, docBRef: c.documentBReference, docBValue: c.documentBValue, aiReasoning: c.aiReasoning })),
        entities: entityList.map(e => ({ type: e.entityType, value: e.entityValue, confidence: e.confidenceScore })),
        financials: financialList.map(f => ({ metric: f.metricName, value: f.metricValue, numericValue: f.numericValue, currency: f.currency, period: f.period })),
      });

      const aiPrompt = `You are a senior due diligence analyst generating a comprehensive report for an Indian financial institution. 
Based on the following analysis data, generate a structured JSON report.

ANALYSIS DATA:
${analysisContext}

Generate a JSON object with these exact keys. Follow all instructions carefully:

{
  "executive_summary": "A synthesis of max 500 words covering key findings. End with a confidence indicator: High, Medium, or Low.",
  "entity_profile": "Target entity details including name, type, registration info, key personnel. Use 'Data not available in provided documents' for any missing fields.",
  "financial_analysis": "Financial analysis using Indian terminology (₹ crores/lakhs, FY convention like FY2023-24). Include revenue trends, profitability, debt levels. End with confidence indicator (High/Medium/Low).",
  "risk_assessment": "Multi-dimensional risk scores with reasoning chains for each dimension (financial, regulatory, reputation, operational). If any score >= 70, prefix with '[HIGH RISK]'. Include the composite score.",
  "contradictions_red_flags": "List all contradictions found, categorized as critical or moderate. Include document references where available. Format each as a distinct finding.",
  "recommendations": "One of: 'Proceed', 'Proceed with Conditions', or 'Do Not Proceed'. Use hedged language like 'based on available evidence' and 'subject to further verification'. List specific conditions if applicable.",
  "appendix": "List all AI-generated sections with the marker: 'AI-Generated — Independently Verify Before Acting'. Include data sources summary and methodology notes."
}

IMPORTANT: Return ONLY valid JSON. No markdown, no code fences. All values must be strings.`;

      // 7. Call AI
      let parsedContent: any;
      try {
        const VITE_API_BASE_URL = Deno.env.get("VITE_API_BASE_URL") || "";
        const VITE_APP_ID = Deno.env.get("VITE_APP_ID") || "";
        const aiBaseURL = `${VITE_API_BASE_URL}/api/apps/v1/${VITE_APP_ID}/ai`;

        const { createGoogleGenerativeAI } = await import("@ai-sdk/google");
        const { generateText } = await import("ai");

        const googleProvider = createGoogleGenerativeAI({ baseURL: aiBaseURL, apiKey: token });
        const result = await generateText({
          model: googleProvider("gemini-2.0-flash"),
          prompt: aiPrompt,
        });

        const content = result.text.trim();
        // Try to parse, stripping any markdown fences
        const jsonStr = content.replace(/^```json?\s*/, "").replace(/```\s*$/, "").trim();
        parsedContent = JSON.parse(jsonStr);
      } catch (aiErr: any) {
        console.error("AI report generation failed:", aiErr);
        // Refund credits on AI failure
        try {
          await refundCredits(db, workspaceId, ledgerEntry.id, "Report generation AI call failed - refund");
        } catch (refundErr) {
          console.error("Failed to refund credits:", refundErr);
        }
        // Clean up the draft report
        await db.delete(reports).where(eq(reports.id, report.id));
        return c.json({ error: "AI report generation failed", details: aiErr.message }, 500);
      }

      // 8. Update report with content
      const [updatedReport] = await db
        .update(reports)
        .set({
          contentJson: parsedContent,
          title: `Due Diligence Report - ${caseResult.caseName}`,
          updatedAt: sql`now()`,
        })
        .where(eq(reports.id, report.id))
        .returning();

      // 9. Create version entry
      await db.insert(reportVersions).values({
        reportId: report.id,
        versionNumber: 1,
        contentJson: parsedContent,
        createdBy: userId,
        changeDescription: "Initial AI-generated report",
      });

      // 10. Update case pipeline stage
      await db
        .update(cases)
        .set({ pipelineStage: "report_generation", updatedAt: sql`now()` })
        .where(eq(cases.id, caseId));

      // 11. Audit log
      try {
        await createAuditLog(db, {
          workspaceId,
          userId,
          userEmail,
          action: "report.generated",
          entityType: "report",
          entityId: report.id,
          ipAddress: extractIpAddress(c),
          after: { reportId: report.id, caseId, status: "draft" },
          aiModelUsed: "gemini-2.0-flash",
          creditCost: REPORT_CREDIT_COST,
        });
      } catch (_e) { /* non-fatal */ }

      return c.json({
        status: "completed",
        message: "Report generated successfully",
        data: updatedReport,
      });
    } catch (err: any) {
      console.error("generate-report error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

export default analysisApp;