import { Hono } from "hono";
import { sign } from "hono/jwt";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  users,
  workspaces,
  workspaceMemberships,
  creditLedger,
  auditTrail,
} from "../db/schema.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const onboardingApp = new Hono<AppEnv>();

async function generateToken(payload: Record<string, unknown>): Promise<string> {
  const secret = Deno.env.get("APP_JWT_SECRET");
  if (!secret) throw new Error("APP_JWT_SECRET not configured");
  return await sign(payload, secret, "HS256");
}

// POST /create-workspace
onboardingApp.post("/create-workspace", async (c) => {
  try {
    const body = await c.req.json();
    const {
      email,
      name,
      avatar_url,
      firm_name,
      sebi_registration_number,
      primary_contact_name,
      primary_contact_email,
      primary_contact_phone,
      compliance_officer_email,
    } = body;

    // Validation
    if (!firm_name || !primary_contact_name || !primary_contact_email) {
      return c.json(
        { error: "firm_name, primary_contact_name, and primary_contact_email are required" },
        400
      );
    }

    if (sebi_registration_number && !/^INZ\d{9}$/.test(sebi_registration_number)) {
      return c.json(
        { error: "sebi_registration_number must match format INZxxxxxxxxx (INZ followed by 9 digits)" },
        400
      );
    }

    if (!email) {
      return c.json({ error: "email is required" }, 400);
    }

    // 1. Upsert user
    const [upsertedUser] = await db
      .insert(users)
      .values({
        email,
        name: name ?? null,
        avatarUrl: avatar_url ?? null,
        status: "active",
        role: "firm_admin",
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          name: sql`COALESCE(${name ?? null}, ${users.name})`,
          avatarUrl: sql`COALESCE(${avatar_url ?? null}, ${users.avatarUrl})`,
          status: "active",
          role: "firm_admin",
          updatedAt: sql`now()`,
        },
      })
      .returning();

    // 2. Create workspace
    const [newWorkspace] = await db
      .insert(workspaces)
      .values({
        name: firm_name,
        sebiRegistrationNumber: sebi_registration_number ?? null,
        primaryContactName: primary_contact_name,
        primaryContactEmail: primary_contact_email,
        primaryContactPhone: primary_contact_phone ?? null,
        complianceOfficerEmail: compliance_officer_email ?? null,
      })
      .returning();

    // 3. Create workspace_membership
    await db.insert(workspaceMemberships).values({
      workspaceId: newWorkspace.id,
      userId: upsertedUser.id,
      role: "firm_admin",
      status: "active",
    });

    // 4. Insert credit_ledger
    await db.insert(creditLedger).values({
      workspaceId: newWorkspace.id,
      changeAmount: 100,
      balanceAfter: 100,
      description: "Free trial credits",
      triggeredBy: upsertedUser.id,
    });

    // 5. Insert audit_trail
    await db.insert(auditTrail).values({
      workspaceId: newWorkspace.id,
      userId: upsertedUser.id,
      action: "workspace_created",
      entityType: "workspace",
      entityId: newWorkspace.id,
      afterState: newWorkspace,
    });

    // 6. Generate JWT
    const token = await generateToken({
      app_userId: upsertedUser.id,
      email: upsertedUser.email,
      app_role: "firm_admin",
      workspace_id: newWorkspace.id,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24, // 24h
    });

    return c.json({
      user: {
        id: upsertedUser.id,
        email: upsertedUser.email,
        name: upsertedUser.name,
        avatarUrl: upsertedUser.avatarUrl,
        status: upsertedUser.status,
      },
      workspace: {
        id: newWorkspace.id,
        name: newWorkspace.name,
        role: "firm_admin",
      },
      token,
    });
  } catch (err: any) {
    console.error("create-workspace error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// POST /join-workspace
onboardingApp.post("/join-workspace", async (c) => {
  try {
    const body = await c.req.json();
    const { email, name, avatar_url, workspace_id, desired_role } = body;

    if (!email || !workspace_id) {
      return c.json({ error: "email and workspace_id are required" }, 400);
    }

    // 1. Verify workspace exists
    const workspaceResult = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspace_id))
      .limit(1);

    if (!workspaceResult || workspaceResult.length === 0) {
      return c.json({ error: "Workspace not found" }, 404);
    }

    // 2. Upsert user with status='pending'
    const [upsertedUser] = await db
      .insert(users)
      .values({
        email,
        name: name ?? null,
        avatarUrl: avatar_url ?? null,
        status: "pending",
        role: desired_role || "viewer",
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          name: sql`COALESCE(${name ?? null}, ${users.name})`,
          avatarUrl: sql`COALESCE(${avatar_url ?? null}, ${users.avatarUrl})`,
          updatedAt: sql`now()`,
        },
      })
      .returning();

    // 3. Create workspace_membership with status='pending'
    const role = desired_role || "viewer";
    await db.insert(workspaceMemberships).values({
      workspaceId: workspace_id,
      userId: upsertedUser.id,
      role,
      status: "pending",
    });

    // 4. Insert audit_trail
    await db.insert(auditTrail).values({
      workspaceId: workspace_id,
      userId: upsertedUser.id,
      action: "membership_requested",
      entityType: "workspace_membership",
      entityId: workspace_id,
    });

    // 5. Return response
    return c.json({
      success: true,
      redirectTo: "/waiting-room",
      user: {
        id: upsertedUser.id,
        email: upsertedUser.email,
        name: upsertedUser.name,
        status: "pending",
      },
    });
  } catch (err: any) {
    console.error("join-workspace error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /workspaces — public endpoint
onboardingApp.get("/workspaces", async (c) => {
  try {
    const allWorkspaces = await db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        sebiRegistrationNumber: workspaces.sebiRegistrationNumber,
      })
      .from(workspaces);

    return c.json({ workspaces: allWorkspaces });
  } catch (err: any) {
    console.error("list-workspaces error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

export default onboardingApp;
