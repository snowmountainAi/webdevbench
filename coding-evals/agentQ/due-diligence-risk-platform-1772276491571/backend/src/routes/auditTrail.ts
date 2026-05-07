import { Hono } from "hono";
import { eq, and, desc, sql, count, gte, lte, inArray, isNotNull } from "drizzle-orm";
import { db } from "../db/index.ts";
import { auditTrail, users } from "../db/schema.ts";
import { verifyToken, requireRole, requireWorkspace } from "../middleware/auth.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const auditTrailApp = new Hono<AppEnv>();

// Apply auth to all routes
auditTrailApp.use("*", verifyToken());
auditTrailApp.use("*", requireWorkspace());

/**
 * Format a UTC timestamp string to IST (UTC+5:30)
 */
function toIST(utcStr: string): string {
  try {
    const d = new Date(utcStr);
    return d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  } catch {
    return utcStr;
  }
}

// ============================================================
// GET /audit-trail — Paginated audit log listing
// ============================================================
auditTrailApp.get(
  "/audit-trail",
  requireRole("firm_admin", "compliance_officer"),
  async (c) => {
    try {
      const workspaceId = c.get("workspaceId") as string;
      const {
        page: pageStr = "1",
        limit: limitStr = "20",
        start_date,
        end_date,
        user_id,
        action_type,
        entity_type,
        entity_id,
      } = c.req.query();

      const page = Math.max(1, Number(pageStr) || 1);
      const limit = Math.min(100, Math.max(1, Number(limitStr) || 20));
      const offset = (page - 1) * limit;

      const conditions: any[] = [eq(auditTrail.workspaceId, workspaceId)];

      if (start_date) {
        conditions.push(gte(auditTrail.createdAt, start_date));
      }
      if (end_date) {
        conditions.push(lte(auditTrail.createdAt, end_date));
      }
      if (user_id) {
        conditions.push(eq(auditTrail.userId, user_id));
      }
      if (action_type) {
        const actions = action_type.split(",").map((a: string) => a.trim()).filter(Boolean);
        if (actions.length === 1) {
          conditions.push(eq(auditTrail.action, actions[0]));
        } else if (actions.length > 1) {
          conditions.push(inArray(auditTrail.action, actions));
        }
      }
      if (entity_type) {
        conditions.push(eq(auditTrail.entityType, entity_type));
      }
      if (entity_id) {
        conditions.push(eq(auditTrail.entityId, entity_id));
      }

      const whereClause = and(...conditions);

      const entries = await db
        .select()
        .from(auditTrail)
        .where(whereClause)
        .orderBy(desc(auditTrail.createdAt))
        .limit(limit)
        .offset(offset);

      const [totalResult] = await db
        .select({ count: count() })
        .from(auditTrail)
        .where(whereClause);

      const data = entries.map((e: any) => ({
        id: e.id,
        timestamp: toIST(e.createdAt),
        userEmail: e.userEmail,
        action: e.action,
        entityType: e.entityType,
        entityId: e.entityId,
        before: e.beforeState,
        after: e.afterState,
        ipAddress: e.ipAddress,
        aiModelUsed: e.aiModelUsed,
        creditCost: e.creditCost,
      }));

      return c.json({
        data,
        total: totalResult.count,
        page,
        limit,
      });
    } catch (err: any) {
      console.error("audit-trail error:", err);
      return c.json({ error: "Internal server error" }, 500);
    }
  }
);

// ============================================================
// GET /audit-trail/export/csv — Export audit trail as CSV
// ============================================================
auditTrailApp.get(
  "/audit-trail/export/csv",
  requireRole("firm_admin", "compliance_officer"),
  async (c) => {
    try {
      const workspaceId = c.get("workspaceId") as string;
      const {
        start_date,
        end_date,
        user_id,
        action_type,
        entity_type,
        entity_id,
      } = c.req.query();

      const conditions: any[] = [eq(auditTrail.workspaceId, workspaceId)];

      if (start_date) conditions.push(gte(auditTrail.createdAt, start_date));
      if (end_date) conditions.push(lte(auditTrail.createdAt, end_date));
      if (user_id) conditions.push(eq(auditTrail.userId, user_id));
      if (action_type) {
        const actions = action_type.split(",").map((a: string) => a.trim()).filter(Boolean);
        if (actions.length === 1) {
          conditions.push(eq(auditTrail.action, actions[0]));
        } else if (actions.length > 1) {
          conditions.push(inArray(auditTrail.action, actions));
        }
      }
      if (entity_type) conditions.push(eq(auditTrail.entityType, entity_type));
      if (entity_id) conditions.push(eq(auditTrail.entityId, entity_id));

      const entries = await db
        .select()
        .from(auditTrail)
        .where(and(...conditions))
        .orderBy(desc(auditTrail.createdAt));

      // Build CSV
      const headers = "Timestamp (IST),User Email,Action,Entity Type,Entity ID,Changes,IP Address,AI Model,Credit Cost";

      const rows = entries.map((e: any) => {
        const timestamp = toIST(e.createdAt);
        const email = e.userEmail || "";
        const action = e.action || "";
        const entityType = e.entityType || "";
        const entityId = e.entityId || "";
        const ipAddress = e.ipAddress || "";
        const aiModel = e.aiModelUsed || "";
        const creditCost = e.creditCost != null ? String(e.creditCost) : "";

        // Summarize changes
        let changes = "";
        if (e.beforeState && e.afterState) {
          try {
            const before = typeof e.beforeState === "object" ? e.beforeState : JSON.parse(e.beforeState);
            const after = typeof e.afterState === "object" ? e.afterState : JSON.parse(e.afterState);
            const allKeys = new Set([...Object.keys(before), ...Object.keys(after)]);
            const diffs: string[] = [];
            for (const key of allKeys) {
              const bVal = JSON.stringify(before[key] ?? "");
              const aVal = JSON.stringify(after[key] ?? "");
              if (bVal !== aVal) {
                diffs.push(`${key}: ${before[key] ?? ""} -> ${after[key] ?? ""}`);
              }
            }
            changes = diffs.join("; ");
          } catch {
            changes = JSON.stringify(e.afterState);
          }
        } else if (e.afterState) {
          changes = typeof e.afterState === "string" ? e.afterState : JSON.stringify(e.afterState);
        }

        // Escape CSV fields
        const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
        return [esc(timestamp), esc(email), esc(action), esc(entityType), esc(entityId), esc(changes), esc(ipAddress), esc(aiModel), esc(creditCost)].join(",");
      });

      const csv = headers + "\n" + rows.join("\n");

      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="audit-trail-export.csv"`,
        },
      });
    } catch (err: any) {
      console.error("audit-trail-csv error:", err);
      return c.json({ error: "Internal server error" }, 500);
    }
  }
);

// ============================================================
// GET /audit-trail/actions — Get distinct action types
// ============================================================
auditTrailApp.get(
  "/audit-trail/actions",
  requireRole("firm_admin", "compliance_officer"),
  async (c) => {
    try {
      const workspaceId = c.get("workspaceId") as string;

      const result = await db
        .selectDistinct({ action: auditTrail.action })
        .from(auditTrail)
        .where(eq(auditTrail.workspaceId, workspaceId))
        .orderBy(auditTrail.action);

      const actions = result.map((r: any) => r.action);

      return c.json({ actions });
    } catch (err: any) {
      console.error("audit-trail-actions error:", err);
      return c.json({ error: "Internal server error" }, 500);
    }
  }
);

export default auditTrailApp;
