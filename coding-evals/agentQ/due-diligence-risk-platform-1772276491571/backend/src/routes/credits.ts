import { Hono } from "hono";
import { eq, and, desc, sql, count, gte, lte } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  creditLedger,
  creditPurchaseRequests,
  auditTrail,
} from "../db/schema.ts";
import { verifyToken, requireRole, requireWorkspace } from "../middleware/auth.ts";
import { getWorkspaceBalance } from "../services/credits.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const creditsApp = new Hono<AppEnv>();

// Apply auth to all routes
creditsApp.use("*", verifyToken());
creditsApp.use("*", requireWorkspace());

// GET /balance — Get current credit balance for the user's workspace
creditsApp.get("/balance", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;

    const balance = await getWorkspaceBalance(db, workspaceId);

    return c.json({
      balance,
      low_credit_warning: balance < 50,
    });
  } catch (err: any) {
    console.error("get-balance error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /ledger — Paginated credit history. firm_admin only.
creditsApp.get("/ledger", requireRole("firm_admin"), async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const {
      page: pageStr = "1",
      limit: limitStr = "20",
      action_type,
      user_id,
      case_id,
      date_from,
      date_to,
    } = c.req.query();

    const page = Math.max(1, Number(pageStr) || 1);
    const limit = Math.min(100, Math.max(1, Number(limitStr) || 20));
    const offset = (page - 1) * limit;

    // Build conditions
    const conditions: any[] = [eq(creditLedger.workspaceId, workspaceId)];

    if (action_type) {
      conditions.push(eq(creditLedger.actionType, action_type));
    }
    if (user_id) {
      conditions.push(eq(creditLedger.userId, user_id));
    }
    if (case_id) {
      conditions.push(eq(creditLedger.caseId, case_id));
    }
    if (date_from) {
      conditions.push(gte(creditLedger.createdAt, date_from));
    }
    if (date_to) {
      conditions.push(lte(creditLedger.createdAt, date_to));
    }

    const whereClause = and(...conditions);

    const entries = await db
      .select()
      .from(creditLedger)
      .where(whereClause)
      .orderBy(desc(creditLedger.createdAt))
      .limit(limit)
      .offset(offset);

    const [totalResult] = await db
      .select({ count: count() })
      .from(creditLedger)
      .where(whereClause);

    return c.json({
      data: entries,
      total: totalResult.count,
      page,
      limit,
    });
  } catch (err: any) {
    console.error("get-ledger error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /packages — Static credit packages
creditsApp.get("/packages", (c) => {
  return c.json({
    packages: [
      { name: "Starter", credits: 500, price_inr: 25000 },
      { name: "Professional", credits: 2000, price_inr: 90000 },
      { name: "Enterprise", credits: 5000, price_inr: 200000 },
    ],
  });
});

// POST /purchase-request — Create purchase request
creditsApp.post("/purchase-request", async (c) => {
  try {
    const userId = c.get("userId") as string;
    const workspaceId = c.get("workspaceId") as string;
    const body = await c.req.json();

    const { package_name, credits_amount, price_inr, payment_proof_s3_key } = body;

    if (!package_name || !credits_amount || !price_inr) {
      return c.json({ error: "package_name, credits_amount, and price_inr are required" }, 400);
    }

    const [request] = await db
      .insert(creditPurchaseRequests)
      .values({
        workspaceId,
        requestedBy: userId,
        packageName: package_name,
        creditsAmount: Number(credits_amount),
        priceInr: Number(price_inr),
        paymentProofS3Key: payment_proof_s3_key ?? null,
        status: "pending",
      })
      .returning();

    return c.json(request, 201);
  } catch (err: any) {
    console.error("purchase-request error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /purchase-requests — List purchase requests. firm_admin only.
creditsApp.get("/purchase-requests", requireRole("firm_admin"), async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;

    const requests = await db
      .select()
      .from(creditPurchaseRequests)
      .where(eq(creditPurchaseRequests.workspaceId, workspaceId))
      .orderBy(desc(creditPurchaseRequests.createdAt));

    return c.json({ data: requests });
  } catch (err: any) {
    console.error("list-purchase-requests error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// POST /purchase-requests/:id/approve — Approve purchase request. firm_admin only.
creditsApp.post(
  "/purchase-requests/:id/approve",
  requireRole("firm_admin"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const requestId = c.req.param("id");

      // Get the request
      const [request] = await db
        .select()
        .from(creditPurchaseRequests)
        .where(
          and(
            eq(creditPurchaseRequests.id, requestId),
            eq(creditPurchaseRequests.workspaceId, workspaceId),
            eq(creditPurchaseRequests.status, "pending")
          )
        )
        .limit(1);

      if (!request) {
        return c.json({ error: "Pending purchase request not found" }, 404);
      }

      // Get current balance
      const currentBalance = await getWorkspaceBalance(db, workspaceId);
      const newBalance = currentBalance + request.creditsAmount;

      // Update request status
      const [updatedRequest] = await db
        .update(creditPurchaseRequests)
        .set({
          status: "approved",
          reviewedBy: userId,
          reviewedAt: sql`now()`,
        })
        .where(eq(creditPurchaseRequests.id, requestId))
        .returning();

      // Add credits via positive ledger entry
      await db.insert(creditLedger).values({
        workspaceId,
        userId: request.requestedBy,
        changeAmount: request.creditsAmount,
        balanceAfter: newBalance,
        actionType: "purchase",
        description: `Credit purchase: ${request.packageName} (${request.creditsAmount} credits)`,
        triggeredBy: userId,
        isRefund: false,
      });

      // Audit log
      try {
        await db.insert(auditTrail).values({
          workspaceId,
          userId,
          action: "credit_purchase_approved",
          entityType: "credit_purchase_request",
          entityId: requestId,
          afterState: updatedRequest,
          metadata: { creditsAdded: request.creditsAmount, newBalance },
        });
      } catch (_e) { /* non-fatal */ }

      return c.json({
        ...updatedRequest,
        credits_added: request.creditsAmount,
        new_balance: newBalance,
      });
    } catch (err: any) {
      console.error("approve-purchase error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// POST /purchase-requests/:id/reject — Reject purchase request. firm_admin only.
creditsApp.post(
  "/purchase-requests/:id/reject",
  requireRole("firm_admin"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const requestId = c.req.param("id");
      const body = await c.req.json();
      const { reason } = body;

      // Get the request
      const [request] = await db
        .select()
        .from(creditPurchaseRequests)
        .where(
          and(
            eq(creditPurchaseRequests.id, requestId),
            eq(creditPurchaseRequests.workspaceId, workspaceId),
            eq(creditPurchaseRequests.status, "pending")
          )
        )
        .limit(1);

      if (!request) {
        return c.json({ error: "Pending purchase request not found" }, 404);
      }

      const [updatedRequest] = await db
        .update(creditPurchaseRequests)
        .set({
          status: "rejected",
          reviewedBy: userId,
          reviewedAt: sql`now()`,
          rejectionReason: reason ?? null,
        })
        .where(eq(creditPurchaseRequests.id, requestId))
        .returning();

      // Audit log
      try {
        await db.insert(auditTrail).values({
          workspaceId,
          userId,
          action: "credit_purchase_rejected",
          entityType: "credit_purchase_request",
          entityId: requestId,
          afterState: updatedRequest,
          metadata: { reason },
        });
      } catch (_e) { /* non-fatal */ }

      return c.json(updatedRequest);
    } catch (err: any) {
      console.error("reject-purchase error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

export default creditsApp;