import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  doubts,
  doubtReplies,
  users,
  batches,
  batchStudents,
} from "../../db/schema.ts";
import { eq, and, sql, desc, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("student"));

// Helper: get student's first batchId
async function getStudentBatchId(studentId: number): Promise<number | null> {
  const [row] = await db
    .select({ batchId: batchStudents.batchId })
    .from(batchStudents)
    .where(eq(batchStudents.studentId, studentId))
    .limit(1);
  return row?.batchId ?? null;
}

// POST / — Create a new doubt
app.post("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = Number(jwt.app_userId);

    const batchId = await getStudentBatchId(studentId);
    if (!batchId) {
      return c.json({ error: "Student is not enrolled in any batch" }, 400);
    }

    const body = await c.req.json();
    const { subject, title, body: doubtBody } = body;

    if (!subject || !subject.trim()) {
      return c.json({ error: "Subject is required" }, 400);
    }
    if (!title || !title.trim()) {
      return c.json({ error: "Title is required" }, 400);
    }
    if (!doubtBody || !doubtBody.trim()) {
      return c.json({ error: "Body is required" }, 400);
    }

    const [created] = await db
      .insert(doubts)
      .values({
        batchId,
        subject: subject.trim(),
        studentId,
        title: title.trim(),
        body: doubtBody.trim(),
      })
      .returning();

    return c.json(created, 201);
  } catch (err: any) {
    console.error("Error creating doubt:", err);
    if (err.code === "23503" || err.message?.includes("foreign key")) {
      return c.json({ error: "Invalid reference. Please try again." }, 400);
    }
    return c.json({ error: "Failed to create doubt" }, 500);
  }
});

// GET / — List doubts for the student's batch
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = Number(jwt.app_userId);

    const batchId = await getStudentBatchId(studentId);
    if (!batchId) {
      return c.json({ data: [], total: 0, page: 1, limit: 20 });
    }

    const subjectParam = c.req.query("subject");
    const resolvedParam = c.req.query("resolved");
    const page = Math.max(1, Number(c.req.query("page") || "1"));
    const limit = Math.max(1, Math.min(100, Number(c.req.query("limit") || "20")));
    const offset = (page - 1) * limit;

    // Build conditions
    const conditions: any[] = [eq(doubts.batchId, batchId)];

    if (subjectParam) {
      conditions.push(eq(doubts.subject, subjectParam));
    }
    if (resolvedParam === "true") {
      conditions.push(eq(doubts.isResolved, true));
    } else if (resolvedParam === "false") {
      conditions.push(eq(doubts.isResolved, false));
    }

    const whereClause = and(...conditions);

    // Get total count
    const [totalRow] = await db
      .select({ count: count() })
      .from(doubts)
      .where(whereClause);
    const total = totalRow?.count ?? 0;

    // Reply count subquery
    const replyCountSq = db
      .select({
        doubtId: doubtReplies.doubtId,
        replyCount: count().as("reply_count"),
      })
      .from(doubtReplies)
      .groupBy(doubtReplies.doubtId)
      .as("reply_counts");

    // Get doubts with student name and reply count
    const rows = await db
      .select({
        id: doubts.id,
        title: doubts.title,
        body: doubts.body,
        studentName: users.name,
        subject: doubts.subject,
        isResolved: doubts.isResolved,
        createdAt: doubts.createdAt,
        replyCount: replyCountSq.replyCount,
      })
      .from(doubts)
      .innerJoin(users, eq(doubts.studentId, users.id))
      .leftJoin(replyCountSq, eq(doubts.id, replyCountSq.doubtId))
      .where(whereClause)
      .orderBy(desc(doubts.createdAt))
      .limit(limit)
      .offset(offset);

    const data = rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body && row.body.length > 150
        ? row.body.substring(0, 150) + "..."
        : row.body,
      studentName: row.studentName,
      subject: row.subject,
      replyCount: Number(row.replyCount ?? 0),
      isResolved: row.isResolved,
      createdAt: row.createdAt,
    }));

    return c.json({ data, total, page, limit });
  } catch (err: any) {
    console.error("Error listing doubts:", err);
    return c.json({ error: "Failed to list doubts" }, 500);
  }
});

// GET /:id — Get doubt detail with all replies
app.get("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = Number(jwt.app_userId);
    const doubtId = Number(c.req.param("id"));

    const batchId = await getStudentBatchId(studentId);
    if (!batchId) {
      return c.json({ error: "Student is not enrolled in any batch" }, 403);
    }

    // Fetch the doubt with student name and batch name
    const [doubt] = await db
      .select({
        id: doubts.id,
        title: doubts.title,
        body: doubts.body,
        studentName: users.name,
        subject: doubts.subject,
        batchId: doubts.batchId,
        batchName: batches.name,
        isResolved: doubts.isResolved,
        resolvedBy: doubts.resolvedBy,
        resolvedAt: doubts.resolvedAt,
        createdAt: doubts.createdAt,
      })
      .from(doubts)
      .innerJoin(users, eq(doubts.studentId, users.id))
      .innerJoin(batches, eq(doubts.batchId, batches.id))
      .where(eq(doubts.id, doubtId));

    if (!doubt) {
      return c.json({ error: "Doubt not found" }, 404);
    }

    if (doubt.batchId !== batchId) {
      return c.json({ error: "You don't have access to this doubt" }, 403);
    }

    // Get resolved by name if applicable
    let resolvedByName: string | null = null;
    if (doubt.resolvedBy) {
      const [resolver] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, doubt.resolvedBy));
      resolvedByName = resolver?.name ?? null;
    }

    // Fetch all replies with user info
    const replies = await db
      .select({
        id: doubtReplies.id,
        userName: users.name,
        userRole: users.appRole,
        body: doubtReplies.body,
        createdAt: doubtReplies.createdAt,
      })
      .from(doubtReplies)
      .innerJoin(users, eq(doubtReplies.userId, users.id))
      .where(eq(doubtReplies.doubtId, doubtId))
      .orderBy(doubtReplies.createdAt);

    return c.json({
      id: doubt.id,
      title: doubt.title,
      body: doubt.body,
      studentName: doubt.studentName,
      subject: doubt.subject,
      batchName: doubt.batchName,
      isResolved: doubt.isResolved,
      resolvedByName,
      resolvedAt: doubt.resolvedAt,
      createdAt: doubt.createdAt,
      replies,
    });
  } catch (err: any) {
    console.error("Error fetching doubt detail:", err);
    return c.json({ error: "Failed to fetch doubt" }, 500);
  }
});

// POST /:id/replies — Add a reply to a doubt
app.post("/:id/replies", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const studentId = Number(jwt.app_userId);
    const doubtId = Number(c.req.param("id"));

    const batchId = await getStudentBatchId(studentId);
    if (!batchId) {
      return c.json({ error: "Student is not enrolled in any batch" }, 403);
    }

    // Fetch the doubt to validate access
    const [doubt] = await db
      .select({ id: doubts.id, batchId: doubts.batchId })
      .from(doubts)
      .where(eq(doubts.id, doubtId));

    if (!doubt) {
      return c.json({ error: "Doubt not found" }, 404);
    }

    if (doubt.batchId !== batchId) {
      return c.json({ error: "You don't have access to this doubt" }, 403);
    }

    const body = await c.req.json();
    const replyBody = body.body;

    if (!replyBody || !replyBody.trim()) {
      return c.json({ error: "Reply body is required" }, 400);
    }

    const [reply] = await db
      .insert(doubtReplies)
      .values({
        doubtId,
        userId: studentId,
        body: replyBody.trim(),
      })
      .returning();

    return c.json(reply, 201);
  } catch (err: any) {
    console.error("Error creating reply:", err);
    if (err.code === "23503" || err.message?.includes("foreign key")) {
      return c.json({ error: "Invalid reference. Please try again." }, 400);
    }
    return c.json({ error: "Failed to create reply" }, 500);
  }
});

export default app;
