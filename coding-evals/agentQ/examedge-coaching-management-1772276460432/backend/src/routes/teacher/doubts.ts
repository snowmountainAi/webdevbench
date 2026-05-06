import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  doubts,
  doubtReplies,
  users,
  batches,
  batchTeachers,
} from "../../db/schema.ts";
import { eq, and, or, sql, desc, asc, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("teacher"));

// Helper: get teacher's (batchId, subject) assignments
async function getTeacherAssignments(teacherId: number) {
  return await db
    .select({
      batchId: batchTeachers.batchId,
      subject: batchTeachers.subject,
    })
    .from(batchTeachers)
    .where(eq(batchTeachers.teacherId, teacherId));
}

// Helper: check if a doubt matches one of the teacher's assignments
function doubtMatchesAssignment(
  doubtBatchId: number,
  doubtSubject: string,
  assignments: { batchId: number; subject: string }[]
): boolean {
  return assignments.some(
    (a) => a.batchId === doubtBatchId && a.subject === doubtSubject
  );
}

// Helper: build OR condition for teacher's (batchId, subject) pairs
function buildTeacherDoubtFilter(
  assignments: { batchId: number; subject: string }[]
) {
  const conditions = assignments.map((a) =>
    and(eq(doubts.batchId, a.batchId), eq(doubts.subject, a.subject))
  );
  if (conditions.length === 1) {
    return conditions[0]!;
  }
  return or(...conditions)!;
}

// GET / — List doubts for teacher's assigned batches and subjects
app.get("/", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);

    const teacherAssignments = await getTeacherAssignments(teacherId);
    if (teacherAssignments.length === 0) {
      return c.json({ data: [], total: 0 });
    }

    const batchIdParam = c.req.query("batchId");
    const resolvedParam = c.req.query("resolved");

    // Filter teacher assignments by batchId param if provided
    let filteredAssignments = teacherAssignments;
    if (batchIdParam) {
      const batchIdNum = Number(batchIdParam);
      filteredAssignments = teacherAssignments.filter(
        (a) => a.batchId === batchIdNum
      );
      if (filteredAssignments.length === 0) {
        return c.json({ data: [], total: 0 });
      }
    }

    // Build conditions
    const conditions: any[] = [buildTeacherDoubtFilter(filteredAssignments)];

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

    // Get doubts with student name, batch name, reply count
    // Sort: unresolved first (isResolved ASC), then by createdAt DESC
    const rows = await db
      .select({
        id: doubts.id,
        title: doubts.title,
        body: doubts.body,
        studentName: users.name,
        subject: doubts.subject,
        batchName: batches.name,
        isResolved: doubts.isResolved,
        createdAt: doubts.createdAt,
        replyCount: replyCountSq.replyCount,
      })
      .from(doubts)
      .innerJoin(users, eq(doubts.studentId, users.id))
      .innerJoin(batches, eq(doubts.batchId, batches.id))
      .leftJoin(replyCountSq, eq(doubts.id, replyCountSq.doubtId))
      .where(whereClause)
      .orderBy(asc(doubts.isResolved), desc(doubts.createdAt));

    const data = rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body && row.body.length > 150
        ? row.body.substring(0, 150) + "..."
        : row.body,
      studentName: row.studentName,
      subject: row.subject,
      batchName: row.batchName,
      replyCount: Number(row.replyCount ?? 0),
      isResolved: row.isResolved,
      createdAt: row.createdAt,
    }));

    return c.json({ data, total });
  } catch (err: any) {
    console.error("Error listing teacher doubts:", err);
    return c.json({ error: "Failed to list doubts" }, 500);
  }
});

// GET /:id — Doubt detail with replies
app.get("/:id", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const doubtId = Number(c.req.param("id"));

    const teacherAssignments = await getTeacherAssignments(teacherId);
    if (teacherAssignments.length === 0) {
      return c.json({ error: "No teaching assignments found" }, 403);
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

    // Validate teacher has access to this doubt's (batchId, subject)
    if (!doubtMatchesAssignment(doubt.batchId, doubt.subject, teacherAssignments)) {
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
    console.error("Error fetching teacher doubt detail:", err);
    return c.json({ error: "Failed to fetch doubt" }, 500);
  }
});

// POST /:id/replies — Teacher replies to a doubt
app.post("/:id/replies", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const doubtId = Number(c.req.param("id"));

    const teacherAssignments = await getTeacherAssignments(teacherId);
    if (teacherAssignments.length === 0) {
      return c.json({ error: "No teaching assignments found" }, 403);
    }

    // Fetch the doubt to validate access
    const [doubt] = await db
      .select({
        id: doubts.id,
        batchId: doubts.batchId,
        subject: doubts.subject,
      })
      .from(doubts)
      .where(eq(doubts.id, doubtId));

    if (!doubt) {
      return c.json({ error: "Doubt not found" }, 404);
    }

    if (!doubtMatchesAssignment(doubt.batchId, doubt.subject, teacherAssignments)) {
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
        userId: teacherId,
        body: replyBody.trim(),
      })
      .returning();

    return c.json(reply, 201);
  } catch (err: any) {
    console.error("Error creating teacher reply:", err);
    if (err.code === "23503" || err.message?.includes("foreign key")) {
      return c.json({ error: "Invalid reference. Please try again." }, 400);
    }
    return c.json({ error: "Failed to create reply" }, 500);
  }
});

// PUT /:id/resolve — Mark doubt as resolved
app.put("/:id/resolve", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const teacherId = Number(jwt.app_userId);
    const doubtId = Number(c.req.param("id"));

    const teacherAssignments = await getTeacherAssignments(teacherId);
    if (teacherAssignments.length === 0) {
      return c.json({ error: "No teaching assignments found" }, 403);
    }

    // Fetch the doubt to validate access
    const [doubt] = await db
      .select({
        id: doubts.id,
        batchId: doubts.batchId,
        subject: doubts.subject,
      })
      .from(doubts)
      .where(eq(doubts.id, doubtId));

    if (!doubt) {
      return c.json({ error: "Doubt not found" }, 404);
    }

    if (!doubtMatchesAssignment(doubt.batchId, doubt.subject, teacherAssignments)) {
      return c.json({ error: "You don't have access to this doubt" }, 403);
    }

    const now = new Date().toISOString();

    const [updated] = await db
      .update(doubts)
      .set({
        isResolved: true,
        resolvedBy: teacherId,
        resolvedAt: now,
        updatedAt: now,
      })
      .where(eq(doubts.id, doubtId))
      .returning();

    return c.json(updated);
  } catch (err: any) {
    console.error("Error resolving doubt:", err);
    return c.json({ error: "Failed to resolve doubt" }, 500);
  }
});

export default app;
