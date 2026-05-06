import { createMiddleware } from "hono/factory";

export const requireSuperadmin = createMiddleware(async (c, next) => {
  const jwtPayload = c.get("jwtPayload");

  if (!jwtPayload || jwtPayload.app_role !== "superadmin") {
    return c.json({ error: "Forbidden: Superadmin access required" }, 403);
  }

  await next();
});
