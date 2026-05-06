import { createMiddleware } from "hono/factory";

export const requireAuth = createMiddleware(async (c, next) => {
  const jwtPayload = c.get("jwtPayload");

  if (!jwtPayload || !jwtPayload.app_userId) {
    return c.json({ error: "Authentication required" }, 401);
  }

  await next();
});

/**
 * RBAC middleware: requireRole(...roles)
 * Returns a Hono middleware that checks if the authenticated user's app_role
 * is in the allowed roles array.
 * Must be used AFTER authMiddleware / JWT middleware has set jwtPayload.
 */
export const requireRole = (...roles: string[]) => {
  return createMiddleware(async (c, next) => {
    const jwtPayload = c.get("jwtPayload");

    if (!jwtPayload || !jwtPayload.app_role) {
      return c.json({ error: "Insufficient permissions" }, 403);
    }

    if (!roles.includes(jwtPayload.app_role)) {
      return c.json({ error: "Insufficient permissions" }, 403);
    }

    await next();
  });
};
