import { Hono } from "hono";
import { eq, and, sql } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  users,
  workspaces,
  workspaceMemberships,
  auditTrail,
} from "../db/schema.ts";
import { verifyToken, requireRole, requireWorkspace } from "../middleware/auth.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const workspaceApp = new Hono<AppEnv>();

// Apply verifyToken to all routes in this app
workspaceApp.use("*", verifyToken());

const VALID_ROLES = ["firm_admin", "lead_analyst", "junior_analyst", "compliance_officer", "viewer"];

// GET /members — requireWorkspace
workspaceApp.get("/members", requireWorkspace(), async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;

    const members = await db
      .select({
        id: workspaceMemberships.id,
        userId: users.id,
        email: users.email,
        name: users.name,
        avatarUrl: users.avatarUrl,
        role: workspaceMemberships.role,
        status: workspaceMemberships.status,
        joinedAt: workspaceMemberships.joinedAt,
      })
      .from(workspaceMemberships)
      .innerJoin(users, eq(workspaceMemberships.userId, users.id))
      .where(eq(workspaceMemberships.workspaceId, workspaceId));

    return c.json({ members });
  } catch (err: any) {
    console.error("get-members error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /pending-members — requireRole('firm_admin') + requireWorkspace
workspaceApp.get(
  "/pending-members",
  requireRole("firm_admin"),
  requireWorkspace(),
  async (c) => {
    try {
      const workspaceId = c.get("workspaceId") as string;

      const members = await db
        .select({
          id: workspaceMemberships.id,
          userId: users.id,
          email: users.email,
          name: users.name,
          avatarUrl: users.avatarUrl,
          role: workspaceMemberships.role,
          status: workspaceMemberships.status,
          joinedAt: workspaceMemberships.joinedAt,
        })
        .from(workspaceMemberships)
        .innerJoin(users, eq(workspaceMemberships.userId, users.id))
        .where(
          and(
            eq(workspaceMemberships.workspaceId, workspaceId),
            eq(workspaceMemberships.status, "pending")
          )
        );

      return c.json({ members });
    } catch (err: any) {
      console.error("get-pending-members error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// POST /members/:id/approve — requireRole('firm_admin') + requireWorkspace
workspaceApp.post(
  "/members/:id/approve",
  requireRole("firm_admin"),
  requireWorkspace(),
  async (c) => {
    try {
      const membershipId = c.req.param("id");
      const workspaceId = c.get("workspaceId") as string;
      const userId = c.get("userId") as string;
      const body = await c.req.json();

      const membershipResult = await db
        .select()
        .from(workspaceMemberships)
        .where(
          and(
            eq(workspaceMemberships.id, membershipId),
            eq(workspaceMemberships.workspaceId, workspaceId)
          )
        )
        .limit(1);

      if (!membershipResult || membershipResult.length === 0) {
        return c.json({ error: "Membership not found in this workspace" }, 404);
      }

      const beforeState = membershipResult[0];
      const newRole = body.role || beforeState.role;

      const [updatedMembership] = await db
        .update(workspaceMemberships)
        .set({
          status: "active",
          role: newRole,
          updatedAt: sql`now()`,
        })
        .where(eq(workspaceMemberships.id, membershipId))
        .returning();

      await db
        .update(users)
        .set({ status: "active", updatedAt: sql`now()` })
        .where(eq(users.id, beforeState.userId));

      const [memberUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, beforeState.userId))
        .limit(1);

      await db.insert(auditTrail).values({
        workspaceId,
        userId,
        action: "membership_approved",
        entityType: "workspace_membership",
        entityId: membershipId,
        beforeState: beforeState,
        afterState: updatedMembership,
      });

      return c.json({
        member: {
          id: updatedMembership.id,
          userId: memberUser.id,
          email: memberUser.email,
          name: memberUser.name,
          avatarUrl: memberUser.avatarUrl,
          role: updatedMembership.role,
          status: updatedMembership.status,
          joinedAt: updatedMembership.joinedAt,
        },
      });
    } catch (err: any) {
      console.error("approve-member error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// PUT /members/:id/role — requireRole('firm_admin') + requireWorkspace
workspaceApp.put(
  "/members/:id/role",
  requireRole("firm_admin"),
  requireWorkspace(),
  async (c) => {
    try {
      const membershipId = c.req.param("id");
      const workspaceId = c.get("workspaceId") as string;
      const currentUserId = c.get("userId") as string;
      const body = await c.req.json();
      const { role } = body;

      if (!role || !VALID_ROLES.includes(role)) {
        return c.json(
          { error: `Role must be one of: ${VALID_ROLES.join(", ")}` },
          400
        );
      }

      const membershipResult = await db
        .select()
        .from(workspaceMemberships)
        .where(
          and(
            eq(workspaceMemberships.id, membershipId),
            eq(workspaceMemberships.workspaceId, workspaceId)
          )
        )
        .limit(1);

      if (!membershipResult || membershipResult.length === 0) {
        return c.json({ error: "Membership not found in this workspace" }, 404);
      }

      const membership = membershipResult[0];

      if (membership.userId === currentUserId) {
        return c.json({ error: "Cannot change your own role" }, 400);
      }

      const beforeState = membership;

      const [updatedMembership] = await db
        .update(workspaceMemberships)
        .set({ role, updatedAt: sql`now()` })
        .where(eq(workspaceMemberships.id, membershipId))
        .returning();

      const [memberUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, membership.userId))
        .limit(1);

      await db.insert(auditTrail).values({
        workspaceId,
        userId: currentUserId,
        action: "role_changed",
        entityType: "workspace_membership",
        entityId: membershipId,
        beforeState: beforeState,
        afterState: updatedMembership,
      });

      return c.json({
        member: {
          id: updatedMembership.id,
          userId: memberUser.id,
          email: memberUser.email,
          name: memberUser.name,
          avatarUrl: memberUser.avatarUrl,
          role: updatedMembership.role,
          status: updatedMembership.status,
          joinedAt: updatedMembership.joinedAt,
        },
      });
    } catch (err: any) {
      console.error("change-role error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// PUT /members/:id/status — requireRole('firm_admin') + requireWorkspace
workspaceApp.put(
  "/members/:id/status",
  requireRole("firm_admin"),
  requireWorkspace(),
  async (c) => {
    try {
      const membershipId = c.req.param("id");
      const workspaceId = c.get("workspaceId") as string;
      const currentUserId = c.get("userId") as string;
      const body = await c.req.json();
      const { status } = body;

      const validStatuses = ["active", "suspended", "removed"];
      if (!status || !validStatuses.includes(status)) {
        return c.json(
          { error: `Status must be one of: ${validStatuses.join(", ")}` },
          400
        );
      }

      const membershipResult = await db
        .select()
        .from(workspaceMemberships)
        .where(
          and(
            eq(workspaceMemberships.id, membershipId),
            eq(workspaceMemberships.workspaceId, workspaceId)
          )
        )
        .limit(1);

      if (!membershipResult || membershipResult.length === 0) {
        return c.json({ error: "Membership not found in this workspace" }, 404);
      }

      const membership = membershipResult[0];

      if (membership.userId === currentUserId) {
        return c.json({ error: "Cannot change your own status" }, 400);
      }

      const beforeState = membership;

      const [updatedMembership] = await db
        .update(workspaceMemberships)
        .set({ status, updatedAt: sql`now()` })
        .where(eq(workspaceMemberships.id, membershipId))
        .returning();

      if (status === "suspended" || status === "removed") {
        await db
          .update(users)
          .set({ status, updatedAt: sql`now()` })
          .where(eq(users.id, membership.userId));
      }

      const [memberUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, membership.userId))
        .limit(1);

      await db.insert(auditTrail).values({
        workspaceId,
        userId: currentUserId,
        action: "status_changed",
        entityType: "workspace_membership",
        entityId: membershipId,
        beforeState: beforeState,
        afterState: updatedMembership,
      });

      return c.json({
        member: {
          id: updatedMembership.id,
          userId: memberUser.id,
          email: memberUser.email,
          name: memberUser.name,
          avatarUrl: memberUser.avatarUrl,
          role: updatedMembership.role,
          status: updatedMembership.status,
          joinedAt: updatedMembership.joinedAt,
        },
      });
    } catch (err: any) {
      console.error("change-status error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// PUT /members/:userId/suspend — Suspend a member (Firm Admin only)
workspaceApp.put(
  "/members/:userId/suspend",
  requireRole("firm_admin"),
  requireWorkspace(),
  async (c) => {
    try {
      const targetUserId = c.req.param("userId");
      const workspaceId = c.get("workspaceId") as string;
      const currentUserId = c.get("userId") as string;

      if (targetUserId === currentUserId) {
        return c.json({ error: "Cannot suspend yourself" }, 400);
      }

      const membershipResult = await db
        .select()
        .from(workspaceMemberships)
        .where(
          and(
            eq(workspaceMemberships.userId, targetUserId),
            eq(workspaceMemberships.workspaceId, workspaceId)
          )
        )
        .limit(1);

      if (!membershipResult || membershipResult.length === 0) {
        return c.json({ error: "Membership not found in this workspace" }, 404);
      }

      const beforeState = membershipResult[0];

      const [updatedMembership] = await db
        .update(workspaceMemberships)
        .set({ status: "suspended", updatedAt: sql`now()` })
        .where(eq(workspaceMemberships.id, beforeState.id))
        .returning();

      await db
        .update(users)
        .set({ status: "suspended", updatedAt: sql`now()` })
        .where(eq(users.id, targetUserId));

      const [memberUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, targetUserId))
        .limit(1);

      await db.insert(auditTrail).values({
        workspaceId,
        userId: currentUserId,
        action: "member_suspended",
        entityType: "workspace_membership",
        entityId: beforeState.id,
        beforeState: beforeState,
        afterState: updatedMembership,
      });

      return c.json({
        member: {
          id: updatedMembership.id,
          userId: memberUser.id,
          email: memberUser.email,
          name: memberUser.name,
          avatarUrl: memberUser.avatarUrl,
          role: updatedMembership.role,
          status: updatedMembership.status,
          joinedAt: updatedMembership.joinedAt,
        },
      });
    } catch (err: any) {
      console.error("suspend-member error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// PUT /members/:userId/reactivate — Reactivate a suspended member (Firm Admin only)
workspaceApp.put(
  "/members/:userId/reactivate",
  requireRole("firm_admin"),
  requireWorkspace(),
  async (c) => {
    try {
      const targetUserId = c.req.param("userId");
      const workspaceId = c.get("workspaceId") as string;
      const currentUserId = c.get("userId") as string;

      const membershipResult = await db
        .select()
        .from(workspaceMemberships)
        .where(
          and(
            eq(workspaceMemberships.userId, targetUserId),
            eq(workspaceMemberships.workspaceId, workspaceId)
          )
        )
        .limit(1);

      if (!membershipResult || membershipResult.length === 0) {
        return c.json({ error: "Membership not found in this workspace" }, 404);
      }

      const membership = membershipResult[0];

      if (membership.status !== "suspended") {
        return c.json({ error: "Only suspended members can be reactivated" }, 400);
      }

      const beforeState = membership;

      const [updatedMembership] = await db
        .update(workspaceMemberships)
        .set({ status: "active", updatedAt: sql`now()` })
        .where(eq(workspaceMemberships.id, membership.id))
        .returning();

      await db
        .update(users)
        .set({ status: "active", updatedAt: sql`now()` })
        .where(eq(users.id, targetUserId));

      const [memberUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, targetUserId))
        .limit(1);

      await db.insert(auditTrail).values({
        workspaceId,
        userId: currentUserId,
        action: "member_reactivated",
        entityType: "workspace_membership",
        entityId: membership.id,
        beforeState: beforeState,
        afterState: updatedMembership,
      });

      return c.json({
        member: {
          id: updatedMembership.id,
          userId: memberUser.id,
          email: memberUser.email,
          name: memberUser.name,
          avatarUrl: memberUser.avatarUrl,
          role: updatedMembership.role,
          status: updatedMembership.status,
          joinedAt: updatedMembership.joinedAt,
        },
      });
    } catch (err: any) {
      console.error("reactivate-member error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// PUT /members/:userId/reject — Reject a pending member (Firm Admin only)
workspaceApp.put(
  "/members/:userId/reject",
  requireRole("firm_admin"),
  requireWorkspace(),
  async (c) => {
    try {
      const targetUserId = c.req.param("userId");
      const workspaceId = c.get("workspaceId") as string;
      const currentUserId = c.get("userId") as string;

      const membershipResult = await db
        .select()
        .from(workspaceMemberships)
        .where(
          and(
            eq(workspaceMemberships.userId, targetUserId),
            eq(workspaceMemberships.workspaceId, workspaceId),
            eq(workspaceMemberships.status, "pending")
          )
        )
        .limit(1);

      if (!membershipResult || membershipResult.length === 0) {
        return c.json({ error: "Pending membership not found in this workspace" }, 404);
      }

      const beforeState = membershipResult[0];

      const [updatedMembership] = await db
        .update(workspaceMemberships)
        .set({ status: "removed", updatedAt: sql`now()` })
        .where(eq(workspaceMemberships.id, beforeState.id))
        .returning();

      await db.insert(auditTrail).values({
        workspaceId,
        userId: currentUserId,
        action: "membership_rejected",
        entityType: "workspace_membership",
        entityId: beforeState.id,
        beforeState: beforeState,
        afterState: updatedMembership,
      });

      return c.json({ success: true, membership: updatedMembership });
    } catch (err: any) {
      console.error("reject-member error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// GET /settings — requireWorkspace
workspaceApp.get("/settings", requireWorkspace(), async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;

    const workspaceResult = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);

    if (!workspaceResult || workspaceResult.length === 0) {
      return c.json({ error: "Workspace not found" }, 404);
    }

    const ws = workspaceResult[0];
    return c.json({
      workspace: {
        id: ws.id,
        name: ws.name,
        sebiRegistrationNumber: ws.sebiRegistrationNumber,
        primaryContactName: ws.primaryContactName,
        primaryContactEmail: ws.primaryContactEmail,
        primaryContactPhone: ws.primaryContactPhone,
        complianceOfficerEmail: ws.complianceOfficerEmail,
        logoUrl: ws.logoUrl,
        riskWeights: ws.riskWeights,
        subscriptionTier: ws.subscriptionTier,
        createdAt: ws.createdAt,
        updatedAt: ws.updatedAt,
      },
    });
  } catch (err: any) {
    console.error("get-settings error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// PUT /settings — requireRole('firm_admin') + requireWorkspace
workspaceApp.put(
  "/settings",
  requireRole("firm_admin"),
  requireWorkspace(),
  async (c) => {
    try {
      const workspaceId = c.get("workspaceId") as string;
      const currentUserId = c.get("userId") as string;
      const body = await c.req.json();

      const [beforeWs] = await db
        .select()
        .from(workspaces)
        .where(eq(workspaces.id, workspaceId))
        .limit(1);

      if (!beforeWs) {
        return c.json({ error: "Workspace not found" }, 404);
      }

      const updateData: Record<string, any> = { updatedAt: sql`now()` };
      if (body.firm_name !== undefined) updateData.name = body.firm_name;
      if (body.primary_contact_name !== undefined) updateData.primaryContactName = body.primary_contact_name;
      if (body.primary_contact_email !== undefined) updateData.primaryContactEmail = body.primary_contact_email;
      if (body.primary_contact_phone !== undefined) updateData.primaryContactPhone = body.primary_contact_phone;
      if (body.compliance_officer_email !== undefined) updateData.complianceOfficerEmail = body.compliance_officer_email;
      if (body.logo_url !== undefined) updateData.logoUrl = body.logo_url;

      const [updatedWs] = await db
        .update(workspaces)
        .set(updateData)
        .where(eq(workspaces.id, workspaceId))
        .returning();

      await db.insert(auditTrail).values({
        workspaceId,
        userId: currentUserId,
        action: "workspace_settings_updated",
        entityType: "workspace",
        entityId: workspaceId,
        beforeState: beforeWs,
        afterState: updatedWs,
      });

      return c.json({
        workspace: {
          id: updatedWs.id,
          name: updatedWs.name,
          sebiRegistrationNumber: updatedWs.sebiRegistrationNumber,
          primaryContactName: updatedWs.primaryContactName,
          primaryContactEmail: updatedWs.primaryContactEmail,
          primaryContactPhone: updatedWs.primaryContactPhone,
          complianceOfficerEmail: updatedWs.complianceOfficerEmail,
          logoUrl: updatedWs.logoUrl,
          riskWeights: updatedWs.riskWeights,
          subscriptionTier: updatedWs.subscriptionTier,
          createdAt: updatedWs.createdAt,
          updatedAt: updatedWs.updatedAt,
        },
      });
    } catch (err: any) {
      console.error("update-settings error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

// PUT /settings/risk-weights — requireRole('firm_admin') + requireWorkspace
workspaceApp.put(
  "/settings/risk-weights",
  requireRole("firm_admin"),
  requireWorkspace(),
  async (c) => {
    try {
      const workspaceId = c.get("workspaceId") as string;
      const currentUserId = c.get("userId") as string;
      const body = await c.req.json();
      const { weights } = body;

      if (!weights) {
        return c.json({ error: "weights object is required" }, 400);
      }

      const { financial, legal, operational, market, regulatory } = weights;

      if (
        financial === undefined ||
        legal === undefined ||
        operational === undefined ||
        market === undefined ||
        regulatory === undefined
      ) {
        return c.json(
          { error: "All 5 weights are required: financial, legal, operational, market, regulatory" },
          400
        );
      }

      const sum = Number(financial) + Number(legal) + Number(operational) + Number(market) + Number(regulatory);
      if (sum !== 100) {
        return c.json({ error: `Weights must sum to 100, got ${sum}` }, 400);
      }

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

      await db.insert(auditTrail).values({
        workspaceId,
        userId: currentUserId,
        action: "risk_weights_updated",
        entityType: "workspace",
        entityId: workspaceId,
        beforeState: { riskWeights: beforeWs.riskWeights },
        afterState: { riskWeights: updatedWs.riskWeights },
      });

      return c.json({
        workspace: {
          id: updatedWs.id,
          name: updatedWs.name,
          sebiRegistrationNumber: updatedWs.sebiRegistrationNumber,
          primaryContactName: updatedWs.primaryContactName,
          primaryContactEmail: updatedWs.primaryContactEmail,
          primaryContactPhone: updatedWs.primaryContactPhone,
          complianceOfficerEmail: updatedWs.complianceOfficerEmail,
          logoUrl: updatedWs.logoUrl,
          riskWeights: updatedWs.riskWeights,
          subscriptionTier: updatedWs.subscriptionTier,
          createdAt: updatedWs.createdAt,
          updatedAt: updatedWs.updatedAt,
        },
      });
    } catch (err: any) {
      console.error("update-risk-weights error:", err);
      return c.json({ error: "Internal server error", details: err.message }, 500);
    }
  }
);

export default workspaceApp;
