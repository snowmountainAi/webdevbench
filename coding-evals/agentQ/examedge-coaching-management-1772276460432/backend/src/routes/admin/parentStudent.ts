import { Hono } from "hono";
import { db } from "../../db/index.ts";
import { parentStudents, users } from "../../db/schema.ts";
import { eq, and, sql } from "drizzle-orm";
import { requireSuperadmin } from "../../middleware/requireSuperadmin.ts";

const app = new Hono();

app.use("*", requireSuperadmin);

// POST / - Link parent to student
app.post("/", async (c) => {
  try {
    const body = await c.req.json();
    const { parent_id, student_id } = body;

    if (!parent_id || !student_id) {
      return c.json({ error: "parent_id and student_id are required" }, 400);
    }

    // Validate parent
    const parent = await db
      .select()
      .from(users)
      .where(and(eq(users.id, Number(parent_id)), eq(users.appRole, "parent")))
      .limit(1);

    if (parent.length === 0) {
      return c.json({ error: "Parent not found or user is not a parent" }, 404);
    }

    // Validate student
    const student = await db
      .select()
      .from(users)
      .where(and(eq(users.id, Number(student_id)), eq(users.appRole, "student")))
      .limit(1);

    if (student.length === 0) {
      return c.json({ error: "Student not found or user is not a student" }, 404);
    }

    const [link] = await db
      .insert(parentStudents)
      .values({
        parentId: Number(parent_id),
        studentId: Number(student_id),
      })
      .returning();

    return c.json(link, 201);
  } catch (error: any) {
    if (error.code === "23505") {
      return c.json({ error: "Parent-student link already exists" }, 409);
    }
    console.error("Link parent-student error:", error);
    return c.json({ error: "Failed to link parent to student" }, 500);
  }
});

// GET / - List all links with parent and student names
app.get("/", async (c) => {
  try {
    const data = await db
      .select({
        id: parentStudents.id,
        parentId: parentStudents.parentId,
        studentId: parentStudents.studentId,
        createdAt: parentStudents.createdAt,
      })
      .from(parentStudents)
      .orderBy(sql`${parentStudents.createdAt} DESC`);

    // Enrich with parent and student names
    const enriched = await Promise.all(
      (data as any[]).map(async (link) => {
        const [parent] = await db
          .select({ name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, link.parentId))
          .limit(1);
        const [student] = await db
          .select({ name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, link.studentId))
          .limit(1);
        return {
          ...link,
          parentName: parent?.name ?? null,
          parentEmail: parent?.email ?? null,
          studentName: student?.name ?? null,
          studentEmail: student?.email ?? null,
        };
      })
    );

    return c.json(enriched);
  } catch (error: any) {
    console.error("List parent-student links error:", error);
    return c.json({ error: "Failed to list links" }, 500);
  }
});

// DELETE /:id - Unlink
app.delete("/:id", async (c) => {
  try {
    const { id } = c.req.param();

    const deleted = await db
      .delete(parentStudents)
      .where(eq(parentStudents.id, Number(id)))
      .returning();

    if (deleted.length === 0) {
      return c.json({ error: "Link not found" }, 404);
    }

    return c.json({ success: true });
  } catch (error: any) {
    console.error("Unlink parent-student error:", error);
    return c.json({ error: "Failed to unlink" }, 500);
  }
});

export default app;