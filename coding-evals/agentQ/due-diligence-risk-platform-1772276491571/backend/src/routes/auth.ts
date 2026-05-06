import { Hono } from "hono";
import { sign } from "hono/jwt";
import { eq, and } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  users,
  workspaces,
  workspaceMemberships,
} from "../db/schema.ts";
import { verifyToken } from "../middleware/auth.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const authApp = new Hono<AppEnv>();

// Apply verifyToken to all routes
authApp.use("*", verifyToken());

// POST /switch-workspace — switch to a different workspace
authApp.post("/switch-workspace", async (c) => {
  try {
    const userId = c.get("userId") as string;
    const body = await c.req.json();
    const { workspace_id } = body;

    if (!workspace_id) {
      return c.json({ error: "workspace_id is required" }, 400);
    }

    // Verify user has an active membership in this workspace
    const membershipResult = await db
      .select()
      .from(workspaceMemberships)
      .where(
        and(
          eq(workspaceMemberships.userId, userId),
          eq(workspaceMemberships.workspaceId, workspace_id),
          eq(workspaceMemberships.status, "active")
        )
      )
      .limit(1);

    if (!membershipResult || membershipResult.length === 0) {
      return c.json({ error: "No active membership in this workspace" }, 403);
    }

    const membership = membershipResult[0];

    // Get workspace info
    const [workspace] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspace_id))
      .limit(1);

    if (!workspace) {
      return c.json({ error: "Workspace not found" }, 404);
    }

    // Get user info
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    // Generate new JWT with the new workspace context
    const secret = Deno.env.get("APP_JWT_SECRET");
    if (!secret) {
      return c.json({ error: "Server config error" }, 500);
    }

    const token = await sign(
      {
        app_userId: userId,
        email: user.email,
        app_role: membership.role,
        workspace_id: workspace_id,
        exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24, // 24h
      },
      secret,
      "HS256"
    );

    return c.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        status: user.status,
      },
      workspace: {
        id: workspace.id,
        name: workspace.name,
        role: membership.role,
      },
    });
  } catch (err: any) {
    console.error("switch-workspace error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// GET /me — get current user info with workspace memberships
authApp.get("/me", async (c) => {
  try {
    const userId = c.get("userId") as string;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return c.json({ error: "User not found" }, 404);
    }

    // Get all workspace memberships
    const memberships = await db
      .select({
        membershipId: workspaceMemberships.id,
        workspaceId: workspaceMemberships.workspaceId,
        workspaceName: workspaces.name,
        role: workspaceMemberships.role,
        status: workspaceMemberships.status,
        joinedAt: workspaceMemberships.joinedAt,
      })
      .from(workspaceMemberships)
      .innerJoin(workspaces, eq(workspaceMemberships.workspaceId, workspaces.id))
      .where(eq(workspaceMemberships.userId, userId));

    // Get current workspace role from JWT context
    const currentWorkspaceRole = c.get("userRole") as string | undefined;
    const currentWorkspaceId = c.get("workspaceId") as string | undefined;

    return c.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        status: user.status,
        role: currentWorkspaceRole || user.role,
      },
      currentWorkspaceId: currentWorkspaceId ?? null,
      workspaces: memberships,
    });
  } catch (err: any) {
    console.error("get-me error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

export default authApp;
