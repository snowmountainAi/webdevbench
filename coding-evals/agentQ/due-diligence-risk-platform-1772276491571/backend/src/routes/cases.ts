import { Hono } from "hono";
import { eq, and, or, ilike, desc, asc, count, sql, ne, inArray } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  cases,
  documents,
  riskAssessments,
  riskDimensions,
} from "../db/schema.ts";
import { verifyToken, requireRole, requireWorkspace } from "../middleware/auth.ts";
import { createAuditLog } from "../lib/audit.ts";
import { getPresignedUrlForDownload } from "../utils.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const casesApp = new Hono<AppEnv>();

// Apply verifyToken and requireWorkspace to all routes
casesApp.use("*", verifyToken());
casesApp.use("*", requireWorkspace());

// Valid enum values
const VALID_ENTITY_TYPES = ["company", "individual", "partnership", "trust", "government_entity"];
const VALID_INVESTIGATION_TYPES = ["pre_investment", "post_investment", "annual_review", "incident_triggered", "regulatory_compliance"];
const VALID_PRIORITIES = ["critical", "high", "medium", "low"];
const VALID_STATUSES = ["active", "archived", "deleted"];
const VALID_PIPELINE_STAGES = ["not_started", "document_collection", "entity_extraction", "contradiction_analysis", "risk_scoring", "report_generation", "completed"];

// POST / — Create new case
casesApp.post(
  "/",
  requireRole("firm_admin", "lead_analyst", "junior_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const body = await c.req.json();

      const {
        case_name,
        target_entity_name,
        entity_type,
        investigation_type,
        priority,
        deadline,
        notes,
      } = body;

      // Validate required
      if (!case_name || typeof case_name !== "string" || case_name.trim() === "") {
        return c.json({ error: "case_name is required and must be a non-empty string" }, 400);
      }
      if (!target_entity_name || typeof target_entity_name !== "string" || target_entity_name.trim() === "") {
        return c.json({ error: "target_entity_name is required and must be a non-empty string" }, 400);
      }

      // Validate enums with defaults
      const finalEntityType = entity_type && VALID_ENTITY_TYPES.includes(entity_type) ? entity_type : "company";
      const finalInvestigationType = investigation_type && VALID_INVESTIGATION_TYPES.includes(investigation_type) ? investigation_type : "pre_investment";
      const finalPriority = priority && VALID_PRIORITIES.includes(priority) ? priority : "medium";

      if (entity_type && !VALID_ENTITY_TYPES.includes(entity_type)) {
        return c.json({ error: `entity_type must be one of: ${VALID_ENTITY_TYPES.join(", ")}` }, 400);
      }
      if (investigation_type && !VALID_INVESTIGATION_TYPES.includes(investigation_type)) {
        return c.json({ error: `investigation_type must be one of: ${VALID_INVESTIGATION_TYPES.join(", ")}` }, 400);
      }
      if (priority && !VALID_PRIORITIES.includes(priority)) {
        return c.json({ error: `priority must be one of: ${VALID_PRIORITIES.join(", ")}` }, 400);
      }

      const insertValues: any = {
        caseName: case_name.trim(),
        targetEntityName: target_entity_name.trim(),
        entityType: finalEntityType,
        investigationType: finalInvestigationType,
        priority: finalPriority,
        status: "active",
        pipelineStage: "not_started",
        createdBy: userId,
        workspaceId,
        lastActivityAt: sql`now()`,
      };

      if (deadline) {
        insertValues.deadline = deadline;
      }
      if (notes) {
        insertValues.notes = notes;
      }

      const [newCase] = await db.insert(cases).values(insertValues).returning();

      await createAuditLog(db, {
        workspaceId,
        userId,
        action: "case_created",
        entityType: "case",
        entityId: newCase.id,
        afterState: newCase,
      });

      return c.json(newCase, 201);
    } catch (err: any) {
      console.error("create-case error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// GET / — List cases for workspace
casesApp.get("/", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const {
      status,
      priority,
      investigation_type,
      entity_type,
      search,
      page: pageStr = "1",
      limit: limitStr = "20",
      sort_by = "last_activity_at",
      sort_order = "desc",
    } = c.req.query();

    const page = Math.max(1, Number(pageStr) || 1);
    const limit = Math.min(100, Math.max(1, Number(limitStr) || 20));
    const offset = (page - 1) * limit;

    // Build WHERE conditions
    const conditions: any[] = [eq(cases.workspaceId, workspaceId)];

    // Exclude deleted by default unless status explicitly says 'deleted'
    if (status) {
      if (VALID_STATUSES.includes(status)) {
        conditions.push(eq(cases.status, status));
      }
    } else {
      conditions.push(ne(cases.status, "deleted"));
    }

    if (priority && VALID_PRIORITIES.includes(priority)) {
      conditions.push(eq(cases.priority, priority));
    }
    if (investigation_type && VALID_INVESTIGATION_TYPES.includes(investigation_type)) {
      conditions.push(eq(cases.investigationType, investigation_type));
    }
    if (entity_type && VALID_ENTITY_TYPES.includes(entity_type)) {
      conditions.push(eq(cases.entityType, entity_type));
    }
    if (search && search.trim() !== "") {
      const searchTerm = `%${search.trim()}%`;
      conditions.push(
        or(
          ilike(cases.caseName, searchTerm),
          ilike(cases.targetEntityName, searchTerm)
        )
      );
    }

    const whereClause = and(...conditions);

    // Sort mapping
    const sortColumnMap: Record<string, any> = {
      last_activity_at: cases.lastActivityAt,
      created_at: cases.createdAt,
      case_name: cases.caseName,
      priority: cases.priority,
      risk_score_overall: cases.riskScoreOverall,
    };
    const sortColumn = sortColumnMap[sort_by] || cases.lastActivityAt;
    const sortDir = sort_order === "asc" ? asc(sortColumn) : desc(sortColumn);

    // Get cases
    const caseResults = await db
      .select()
      .from(cases)
      .where(whereClause)
      .orderBy(sortDir)
      .limit(limit)
      .offset(offset);

    // Get total count
    const [totalResult] = await db
      .select({ count: count() })
      .from(cases)
      .where(whereClause);

    // Get document counts per case
    const caseIds = caseResults.map((c: any) => c.id);
    let docCountMap: Record<string, number> = {};

    if (caseIds.length > 0) {
      const docCounts = await db
        .select({
          caseId: documents.caseId,
          count: count(),
        })
        .from(documents)
        .where(
          inArray(documents.caseId, caseIds)
        )
        .groupBy(documents.caseId);

      for (const dc of docCounts) {
        docCountMap[dc.caseId] = dc.count;
      }
    }

    const casesWithDocCount = caseResults.map((c: any) => ({
      ...c,
      documentCount: docCountMap[c.id] || 0,
    }));

    return c.json({
      cases: casesWithDocCount,
      total: totalResult.count,
      page,
      limit,
    });
  } catch (err: any) {
    console.error("list-cases error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /:id — Full case detail
casesApp.get("/:id", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("id");

    // Get case
    const [caseResult] = await db
      .select()
      .from(cases)
      .where(
        and(
          eq(cases.id, caseId),
          eq(cases.workspaceId, workspaceId),
          ne(cases.status, "deleted")
        )
      )
      .limit(1);

    if (!caseResult) {
      return c.json({ error: "Case not found" }, 404);
    }

    // Get documents for this case
    const caseDocs = await db
      .select()
      .from(documents)
      .where(eq(documents.caseId, caseId));

    // Generate presigned download URLs for documents
    const docsWithUrls = await Promise.all(
      caseDocs.map(async (doc: any) => {
        let downloadUrl: string | null = null;
        if (doc.storageKey) {
          try {
            const { url } = await getPresignedUrlForDownload({ key: doc.storageKey });
            downloadUrl = url;
          } catch (_e) {
            // Presigned URL generation failed, continue without it
          }
        }
        return { ...doc, downloadUrl };
      })
    );

    // Get latest risk assessment
    const latestAssessments = await db
      .select()
      .from(riskAssessments)
      .where(eq(riskAssessments.caseId, caseId))
      .orderBy(desc(riskAssessments.createdAt))
      .limit(1);

    let latestRiskAssessment: any = null;
    if (latestAssessments.length > 0) {
      const assessment = latestAssessments[0];
      // Get risk dimensions for this assessment
      const dimensions = await db
        .select()
        .from(riskDimensions)
        .where(eq(riskDimensions.assessmentId, assessment.id));

      latestRiskAssessment = {
        ...assessment,
        dimensions,
      };
    }

    return c.json({
      case: {
        ...caseResult,
        documents: docsWithUrls,
        documentCount: caseDocs.length,
        latestRiskAssessment,
      },
    });
  } catch (err: any) {
    console.error("get-case error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// PUT /:id — Update case
casesApp.put(
  "/:id",
  requireRole("firm_admin", "lead_analyst", "junior_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const caseId = c.req.param("id");

      // Get existing case
      const [existingCase] = await db
        .select()
        .from(cases)
        .where(
          and(
            eq(cases.id, caseId),
            eq(cases.workspaceId, workspaceId),
            ne(cases.status, "deleted")
          )
        )
        .limit(1);

      if (!existingCase) {
        return c.json({ error: "Case not found" }, 404);
      }

      const body = await c.req.json();
      const updateData: Record<string, any> = {
        updatedAt: sql`now()`,
        lastActivityAt: sql`now()`,
      };

      // Map snake_case body fields to camelCase schema fields
      if (body.case_name !== undefined) {
        if (typeof body.case_name !== "string" || body.case_name.trim() === "") {
          return c.json({ error: "case_name must be a non-empty string" }, 400);
        }
        updateData.caseName = body.case_name.trim();
      }
      if (body.target_entity_name !== undefined) {
        if (typeof body.target_entity_name !== "string" || body.target_entity_name.trim() === "") {
          return c.json({ error: "target_entity_name must be a non-empty string" }, 400);
        }
        updateData.targetEntityName = body.target_entity_name.trim();
      }
      if (body.entity_type !== undefined) {
        if (!VALID_ENTITY_TYPES.includes(body.entity_type)) {
          return c.json({ error: `entity_type must be one of: ${VALID_ENTITY_TYPES.join(", ")}` }, 400);
        }
        updateData.entityType = body.entity_type;
      }
      if (body.investigation_type !== undefined) {
        if (!VALID_INVESTIGATION_TYPES.includes(body.investigation_type)) {
          return c.json({ error: `investigation_type must be one of: ${VALID_INVESTIGATION_TYPES.join(", ")}` }, 400);
        }
        updateData.investigationType = body.investigation_type;
      }
      if (body.priority !== undefined) {
        if (!VALID_PRIORITIES.includes(body.priority)) {
          return c.json({ error: `priority must be one of: ${VALID_PRIORITIES.join(", ")}` }, 400);
        }
        updateData.priority = body.priority;
      }
      if (body.pipeline_stage !== undefined) {
        if (!VALID_PIPELINE_STAGES.includes(body.pipeline_stage)) {
          return c.json({ error: `pipeline_stage must be one of: ${VALID_PIPELINE_STAGES.join(", ")}` }, 400);
        }
        updateData.pipelineStage = body.pipeline_stage;
      }
      if (body.status !== undefined) {
        if (!VALID_STATUSES.includes(body.status)) {
          return c.json({ error: `status must be one of: ${VALID_STATUSES.join(", ")}` }, 400);
        }
        updateData.status = body.status;
      }
      if (body.deadline !== undefined) {
        updateData.deadline = body.deadline;
      }
      if (body.notes !== undefined) {
        updateData.notes = body.notes;
      }

      const [updatedCase] = await db
        .update(cases)
        .set(updateData)
        .where(eq(cases.id, caseId))
        .returning();

      await createAuditLog(db, {
        workspaceId,
        userId,
        action: "case_updated",
        entityType: "case",
        entityId: caseId,
        beforeState: existingCase,
        afterState: updatedCase,
      });

      return c.json(updatedCase);
    } catch (err: any) {
      console.error("update-case error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// PUT /:id/archive — Archive case
casesApp.put(
  "/:id/archive",
  requireRole("firm_admin", "lead_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const caseId = c.req.param("id");

      const [existingCase] = await db
        .select()
        .from(cases)
        .where(
          and(
            eq(cases.id, caseId),
            eq(cases.workspaceId, workspaceId),
            eq(cases.status, "active")
          )
        )
        .limit(1);

      if (!existingCase) {
        return c.json({ error: "Active case not found" }, 404);
      }

      const [updatedCase] = await db
        .update(cases)
        .set({
          status: "archived",
          updatedAt: sql`now()`,
          lastActivityAt: sql`now()`,
        })
        .where(eq(cases.id, caseId))
        .returning();

      await createAuditLog(db, {
        workspaceId,
        userId,
        action: "case_archived",
        entityType: "case",
        entityId: caseId,
        beforeState: existingCase,
        afterState: updatedCase,
      });

      return c.json(updatedCase);
    } catch (err: any) {
      console.error("archive-case error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// PUT /:id/unarchive — Unarchive case
casesApp.put(
  "/:id/unarchive",
  requireRole("firm_admin", "lead_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const caseId = c.req.param("id");

      const [existingCase] = await db
        .select()
        .from(cases)
        .where(
          and(
            eq(cases.id, caseId),
            eq(cases.workspaceId, workspaceId),
            eq(cases.status, "archived")
          )
        )
        .limit(1);

      if (!existingCase) {
        return c.json({ error: "Archived case not found" }, 404);
      }

      const [updatedCase] = await db
        .update(cases)
        .set({
          status: "active",
          updatedAt: sql`now()`,
          lastActivityAt: sql`now()`,
        })
        .where(eq(cases.id, caseId))
        .returning();

      await createAuditLog(db, {
        workspaceId,
        userId,
        action: "case_unarchived",
        entityType: "case",
        entityId: caseId,
        beforeState: existingCase,
        afterState: updatedCase,
      });

      return c.json(updatedCase);
    } catch (err: any) {
      console.error("unarchive-case error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// DELETE /:id — Soft delete case
casesApp.delete(
  "/:id",
  requireRole("firm_admin"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const caseId = c.req.param("id");

      const [existingCase] = await db
        .select()
        .from(cases)
        .where(
          and(
            eq(cases.id, caseId),
            eq(cases.workspaceId, workspaceId)
          )
        )
        .limit(1);

      if (!existingCase) {
        return c.json({ error: "Case not found" }, 404);
      }

      await db
        .update(cases)
        .set({
          status: "deleted",
          updatedAt: sql`now()`,
        })
        .where(eq(cases.id, caseId));

      await createAuditLog(db, {
        workspaceId,
        userId,
        action: "case_deleted",
        entityType: "case",
        entityId: caseId,
        beforeState: existingCase,
      });

      return c.json({ success: true, message: "Case deleted" });
    } catch (err: any) {
      console.error("delete-case error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

export default casesApp;
