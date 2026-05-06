import { Hono } from "hono";
import { requireSuperadmin } from "../../middleware/requireSuperadmin.ts";

// NOTE: subjects table does not exist in current schema.
// This is a placeholder route file. Add subjects table migration first.
const app = new Hono();

app.use("*", requireSuperadmin);

app.get("/", (c) => {
  return c.json({ data: [], message: "Subjects feature not yet available" });
});

export default app;