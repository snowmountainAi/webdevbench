import { Hono } from "hono";
import { db } from "../../db/index.ts";
import {
  announcements,
  users,
  branches,
  batches,
  batchStudents,
  parentStudents,
  notifications,
} from "../../db/schema.ts";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { requireSuperadmin } from "../../middleware/requireSuperadmin.ts";

const app = new Hono();

app.use("*", requireSuperadmin);

// Helper: get targeted user IDs for notification generation
async function getTargetedUserIds(
  targetType: string,
  targetId: number | null
): Promise<{ studentIds: number[]; parentIds: number[] }> {
  let studentIds: number[] = [];
  let parentIds: number[] = [];

  if (targetType === "all") {
    // All active students
    const activeStudents = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.appRole, "student"),
          eq(users.isActive, true)
        )
      );
    studentIds = activeStudents.map((s) => s.id);

    // All active parents
    const activeParents = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.appRole, "parent"),
          eq(users.isActive, true)
        )
      );
    parentIds = activeParents.map((p) => p.id);
  } else if (targetType === "branch" && targetId) {
    // Students in this branch
    const branchStudents = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.appRole, "student"),
          eq(users.isActive, true),
          eq(users.branchId, targetId)
        )
      );
    studentIds = branchStudents.map((s) => s.id);

    // Parents of those students
    if (studentIds.length > 0) {
      const parentLinks = await db
        .select({ parentId: parentStudents.parentId })
        .from(parentStudents)
        .innerJoin(users, eq(parentStudents.parentId, users.id))
        .where(
          and(
            inArray(parentStudents.studentId, studentIds),
            eq(users.isActive, true)
          )
        );
      parentIds = [...new Set(parentLinks.map((p) => p.parentId))];
    }
  } else if (targetType === "batch" && targetId) {
    // Students in this batch
    const batchStudentRows = await db
      .select({ studentId: batchStudents.studentId })
      .from(batchStudents)
      .innerJoin(users, eq(batchStudents.studentId, users.id))
      .where(
        and(
          eq(batchStudents.batchId, targetId),
          eq(users.isActive, true)
        )
      );
    studentIds = batchStudentRows.map((s) => s.studentId);

    // Parents of those students
    if (studentIds.length > 0) {
      const parentLinks = await db
        .select({ parentId: parentStudents.parentId })
        .from(parentStudents)
        .innerJoin(users, eq(parentStudents.parentId, users.id))
        .where(
          and(
            inArray(parentStudents.studentId, studentIds),
            eq(users.isActive, true)
          )
        );
      parentIds = [...new Set(parentLinks.map((p) => p.parentId))];
    }
  }

  return { studentIds, parentIds };
}

// POST / - Create announcement
app.post("/", async (c) => {
  try {
    const body = await c.req.json();
    const { title, body: announcementBody, target_type, target_id } = body;

    // Validate required fields
    if (!title || typeof title !== "string" || title.trim() === "") {
      return c.json({ error: "title must be a non-empty string" }, 400);
    }
    if (!announcementBody || typeof announcementBody !== "string" || announcementBody.trim() === "") {
      return c.json({ error: "body must be a non-empty string" }, 400);
    }
    if (!["all", "branch", "batch"].includes(target_type)) {
      return c.json({ error: "target_type must be one of 'all', 'branch', 'batch'" }, 400);
    }

    let resolvedTargetId: number | null = null;

    if (target_type === "branch") {
      if (!target_id) {
        return c.json({ error: "target_id is required for target_type='branch'" }, 400);
      }
      const [branch] = await db
        .select({ id: branches.id })
        .from(branches)
        .where(and(eq(branches.id, Number(target_id)), eq(branches.isActive, true)));
      if (!branch) {
        return c.json({ error: "Branch not found or inactive" }, 400);
      }
      resolvedTargetId = Number(target_id);
    } else if (target_type === "batch") {
      if (!target_id) {
        return c.json({ error: "target_id is required for target_type='batch'" }, 400);
      }
      const [batch] = await db
        .select({ id: batches.id })
        .from(batches)
        .where(and(eq(batches.id, Number(target_id)), eq(batches.isActive, true)));
      if (!batch) {
        return c.json({ error: "Batch not found or inactive" }, 400);
      }
      resolvedTargetId = Number(target_id);
    }

    const jwtPayload = c.get("jwtPayload");
    const createdById = jwtPayload.app_userId;

    // Insert announcement
    const [newAnnouncement] = await db
      .insert(announcements)
      .values({
        title: title.trim(),
        body: announcementBody.trim(),
        targetType: target_type,
        targetId: resolvedTargetId,
        createdBy: createdById,
      })
      .returning();

    // Generate notifications for targeted users
    const { studentIds, parentIds } = await getTargetedUserIds(target_type, resolvedTargetId);
    const allUserIds = [...new Set([...studentIds, ...parentIds])];

    let notificationsGenerated = 0;

    if (allUserIds.length > 0) {
      const notifValues = allUserIds.map((userId) => ({
        userId,
        type: "announcement",
        title: "New Announcement: " + newAnnouncement.title,
        message: newAnnouncement.body.substring(0, 200),
        isRead: false,
        metadata: {
          announcement_id: newAnnouncement.id,
          target_type: newAnnouncement.targetType,
        },
      }));

      const inserted = await db.insert(notifications).values(notifValues).returning({ id: notifications.id });
      notificationsGenerated = inserted.length;
    }

    return c.json({
      ...newAnnouncement,
      notificationsGenerated,
    }, 201);
  } catch (err: any) {
    console.error("Create announcement error:", err);
    return c.json({ error: "Failed to create announcement" }, 500);
  }
});

// GET /reach-estimate - Estimate reach before sending (MUST be before /:id)
app.get("/reach-estimate", async (c) => {
  try {
    const targetType = c.req.query("target_type");
    const targetId = c.req.query("target_id");

    if (!targetType || !["all", "branch", "batch"].includes(targetType)) {
      return c.json({ error: "target_type must be one of 'all', 'branch', 'batch'" }, 400);
    }

    const { studentIds, parentIds } = await getTargetedUserIds(
      targetType,
      targetId ? Number(targetId) : null
    );

    return c.json({
      students: studentIds.length,
      parents: parentIds.length,
      total: new Set([...studentIds, ...parentIds]).size,
    });
  } catch (err: any) {
    console.error("Reach estimate error:", err);
    return c.json({ error: "Failed to estimate reach" }, 500);
  }
});

// GET / - List all announcements
app.get("/", async (c) => {
  try {
    const targetTypeFilter = c.req.query("target_type");

    const conditions: any[] = [eq(announcements.isActive, true)];
    if (targetTypeFilter && ["all", "branch", "batch"].includes(targetTypeFilter)) {
      conditions.push(eq(announcements.targetType, targetTypeFilter));
    }

    const whereClause = conditions.length === 1 ? conditions[0] : and(...conditions);

    const rows = await db
      .select({
        id: announcements.id,
        title: announcements.title,
        body: announcements.body,
        targetType: announcements.targetType,
        targetId: announcements.targetId,
        createdBy: users.name,
        createdAt: announcements.createdAt,
        isActive: announcements.isActive,
        branchName: branches.name,
        batchName: batches.name,
      })
      .from(announcements)
      .innerJoin(users, eq(announcements.createdBy, users.id))
      .leftJoin(branches, and(
        eq(announcements.targetType, "branch"),
        eq(announcements.targetId, branches.id)
      ))
      .leftJoin(batches, and(
        eq(announcements.targetType, "batch"),
        eq(announcements.targetId, batches.id)
      ))
      .where(whereClause)
      .orderBy(desc(announcements.createdAt));

    // Get notification counts for each announcement
    const result = await Promise.all(
      rows.map(async (row) => {
        const [countResult] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(notifications)
          .where(
            sql`${notifications.metadata}->>'announcement_id' = ${String(row.id)}`
          );

        let targetName: string | null = null;
        if (row.targetType === "branch") {
          targetName = row.branchName;
        } else if (row.targetType === "batch") {
          targetName = row.batchName;
        } else if (row.targetType === "all") {
          targetName = "All Users";
        }

        return {
          id: row.id,
          title: row.title,
          body: row.body,
          targetType: row.targetType,
          targetId: row.targetId,
          targetName,
          createdBy: row.createdBy,
          createdAt: row.createdAt,
          notificationCount: countResult?.count ?? 0,
        };
      })
    );

    return c.json({ data: result });
  } catch (err: any) {
    console.error("List announcements error:", err);
    return c.json({ error: "Failed to list announcements" }, 500);
  }
});

// DELETE /:id - Soft delete an announcement
app.delete("/:id", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    if (isNaN(id)) {
      return c.json({ error: "Invalid announcement ID" }, 400);
    }

    const [existing] = await db
      .select({ id: announcements.id, isActive: announcements.isActive })
      .from(announcements)
      .where(eq(announcements.id, id));

    if (!existing || !existing.isActive) {
      return c.json({ error: "Announcement not found" }, 404);
    }

    await db
      .update(announcements)
      .set({ isActive: false })
      .where(eq(announcements.id, id));

    return c.json({ success: true, message: "Announcement deleted" });
  } catch (err: any) {
    console.error("Delete announcement error:", err);
    return c.json({ error: "Failed to delete announcement" }, 500);
  }
});

export default app;
