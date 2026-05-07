import { Context, Next } from "hono";
import { verify } from "hono/jwt";

/**
 * verifyToken - Hono middleware that extracts and verifies a Bearer JWT token.
 * On success, sets userId, userRole, workspaceId, and userEmail on the context.
 *
 * NOTE: This middleware is used by sub-route apps (workspace, dashboard) that
 * need to extract app-specific JWT claims. The main app JWT middleware in main.ts
 * handles basic JWT verification for all protected routes.
 */
export const verifyToken = () => {
  return async (c: Context, next: Next) => {
    try {
      const secret = Deno.env.get("APP_JWT_SECRET");
      if (!secret) {
        return c.json({ error: "Server config error" }, 500);
      }

      const authHeader = c.req.header("Authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return c.json({ error: "Invalid or missing token" }, 401);
      }

      const token = authHeader.substring(7);
      const payload = await verify(token, secret, "HS256");

      c.set("userId", payload.app_userId);
      c.set("userRole", payload.app_role);
      c.set("workspaceId", payload.workspace_id);
      c.set("userEmail", payload.email);

      await next();
    } catch (_err) {
      return c.json({ error: "Invalid or missing token" }, 401);
    }
  };
};

/**
 * requireRole - Hono middleware factory that checks if the user's role is in the allowed list.
 */
export const requireRole = (...roles: string[]) => {
  return async (c: Context, next: Next) => {
    const userRole = c.get("userRole");
    if (!userRole || !roles.includes(userRole as string)) {
      return c.json({ error: "Insufficient permissions" }, 403);
    }
    await next();
  };
};

/**
 * requireWorkspace - Hono middleware that ensures a workspace context exists.
 */
export const requireWorkspace = () => {
  return async (c: Context, next: Next) => {
    const workspaceId = c.get("workspaceId");
    if (!workspaceId) {
      return c.json({ error: "No workspace context" }, 400);
    }
    await next();
  };
};
