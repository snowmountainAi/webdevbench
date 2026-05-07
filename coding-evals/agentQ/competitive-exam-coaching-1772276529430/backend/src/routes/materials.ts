import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import {
  studyMaterials,
  batches,
  batchStudents,
  subjects,
  users,
  parentStudent,
} from "../db/schema.ts";
import { eq, and, ilike, inArray, desc, count, isNotNull, sql } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";
import { getPresignedUrlForDownload } from "../utils.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════
//  Helper: Get batch IDs accessible by a student
// ═══════════════════════════════════════════════════════════════════
async function getStudentBatchIds(studentId: string): Promise<string[]> {
  const enrollments = await db
    .select({ batchId: batchStudents.batchId })
    .from(batchStudents)
    .where(eq(batchStudents.studentId, studentId));
  return enrollments.map((e) => e.batchId);
}

// ═══════════════════════════════════════════════════════════════════
//  Helper: Get batch IDs accessible by a parent (through children)
// ═══════════════════════════════════════════════════════════════════
async function getParentBatchIds(parentId: string): Promise<string[]> {
  const children = await db
    .select({ studentId: parentStudent.studentId })
    .from(parentStudent)
    .where(eq(parentStudent.parentId, parentId));
  const childIds = children.map((ch) => ch.studentId);
  if (childIds.length === 0) return [];

  const enrollments = await db
    .select({ batchId: batchStudents.batchId })
    .from(batchStudents)
    .where(inArray(batchStudents.studentId, childIds));
  return enrollments.map((e) => e.batchId);
}

// ═══════════════════════════════════════════════════════════════════
//  Helper: Build role-based conditions for material queries
//  Returns an array of drizzle conditions or null if no access
// ═══════════════════════════════════════════════════════════════════
async function getRoleConditions(
  role: string,
  userId: string,
  branchId: string | null
): Promise<{ conditions: any[]; noAccess: boolean }> {
  const conditions: any[] = [];

  if (role === "teacher") {
    conditions.push(eq(studyMaterials.teacherId, userId));
  } else if (role === "student") {
    const batchIds = await getStudentBatchIds(userId);
    if (batchIds.length === 0) return { conditions: [], noAccess: true };
    conditions.push(inArray(studyMaterials.batchId, batchIds));
  } else if (role === "parent") {
    const batchIds = await getParentBatchIds(userId);
    if (batchIds.length === 0) return { conditions: [], noAccess: true };
    conditions.push(inArray(studyMaterials.batchId, batchIds));
  } else if (role === "admin" && branchId) {
    conditions.push(eq(batches.branchId, branchId));
  }
  // superadmin: no additional conditions

  return { conditions, noAccess: false };
}

// ═══════════════════════════════════════════════════════════════════
//  POST / — Create a study material (teacher only)
// ═══════════════════════════════════════════════════════════════════
app.post("/", requireRole("teacher"), async (c: Context) => {
  try {
    const { userId } = getAuthUser(c);
    const body = await c.req.json();

    const {
      batch_id,
      title,
      description,
      file_key,
      file_name,
      file_type,
      file_size,
      topic,
    } = body;

    // Validate required fields
    if (!batch_id || !title || !file_key || !file_name || !file_type || !topic) {
      return c.json(
        { error: "batch_id, title, file_key, file_name, file_type, and topic are required" },
        400
      );
    }

    // Verify batch exists and teacher owns it
    const batch = await db.query.batches.findFirst({
      where: eq(batches.id, batch_id),
    });

    if (!batch) {
      return c.json({ error: "Batch not found" }, 404);
    }

    if (batch.teacherId !== userId) {
      return c.json({ error: "Forbidden: Not your batch" }, 403);
    }

    const [created] = await db
      .insert(studyMaterials)
      .values({
        batchId: batch_id,
        subjectId: batch.subjectId,
        teacherId: userId,
        title,
        description: description ?? null,
        fileKey: file_key,
        fileName: file_name,
        fileType: file_type,
        fileSize: file_size ?? null,
        topic,
      })
      .returning();

    return c.json(created, 201);
  } catch (error) {
    console.error("Error creating study material:", error);
    return c.json({ error: "Failed to create study material" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  GET /topics — Get distinct topics (before /:id to avoid conflict)
// ═══════════════════════════════════════════════════════════════════
app.get("/topics", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const subjectIdFilter = c.req.query("subject_id") ?? null;

    const { conditions, noAccess } = await getRoleConditions(role, userId, branchId);
    if (noAccess) {
      return c.json({ data: [] });
    }

    if (subjectIdFilter) {
      conditions.push(eq(studyMaterials.subjectId, subjectIdFilter));
    }
    conditions.push(isNotNull(studyMaterials.topic));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // We need to join with batches for admin branch filtering
    const rows = await db
      .selectDistinct({ topic: studyMaterials.topic })
      .from(studyMaterials)
      .innerJoin(batches, eq(studyMaterials.batchId, batches.id))
      .where(whereClause)
      .orderBy(studyMaterials.topic);

    const topics = rows.map((r) => r.topic).filter(Boolean);

    return c.json({ data: topics });
  } catch (error) {
    console.error("Error fetching topics:", error);
    return c.json({ error: "Failed to fetch topics" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  GET / — List materials with filters and role-based access
// ═══════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const page = parseInt(c.req.query("page") ?? "1", 10);
    const limit = Math.min(parseInt(c.req.query("limit") ?? "20", 10), 100);
    const offset = (page - 1) * limit;
    const batchIdFilter = c.req.query("batch_id") ?? null;
    const subjectIdFilter = c.req.query("subject_id") ?? null;
    const topicFilter = c.req.query("topic") ?? null;
    const searchFilter = c.req.query("search") ?? null;

    const { conditions, noAccess } = await getRoleConditions(role, userId, branchId);
    if (noAccess) {
      return c.json({ data: [], total: 0, page, limit });
    }

    // Apply additional filters
    if (batchIdFilter) {
      conditions.push(eq(studyMaterials.batchId, batchIdFilter));
    }
    if (subjectIdFilter) {
      conditions.push(eq(studyMaterials.subjectId, subjectIdFilter));
    }
    if (topicFilter) {
      conditions.push(eq(studyMaterials.topic, topicFilter));
    }
    if (searchFilter) {
      conditions.push(ilike(studyMaterials.title, `%${searchFilter}%`));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // We alias users for teacher name
    const teacherUser = users;

    const [totalResult, rows] = await Promise.all([
      db
        .select({ count: count() })
        .from(studyMaterials)
        .innerJoin(batches, eq(studyMaterials.batchId, batches.id))
        .innerJoin(subjects, eq(studyMaterials.subjectId, subjects.id))
        .innerJoin(teacherUser, eq(studyMaterials.teacherId, teacherUser.id))
        .where(whereClause),
      db
        .select({
          id: studyMaterials.id,
          batchId: studyMaterials.batchId,
          batchName: batches.name,
          subjectId: studyMaterials.subjectId,
          subjectName: subjects.name,
          teacherId: studyMaterials.teacherId,
          teacherName: teacherUser.fullName,
          title: studyMaterials.title,
          description: studyMaterials.description,
          fileKey: studyMaterials.fileKey,
          fileName: studyMaterials.fileName,
          fileType: studyMaterials.fileType,
          fileSize: studyMaterials.fileSize,
          topic: studyMaterials.topic,
          createdAt: studyMaterials.createdAt,
        })
        .from(studyMaterials)
        .innerJoin(batches, eq(studyMaterials.batchId, batches.id))
        .innerJoin(subjects, eq(studyMaterials.subjectId, subjects.id))
        .innerJoin(teacherUser, eq(studyMaterials.teacherId, teacherUser.id))
        .where(whereClause)
        .orderBy(desc(studyMaterials.createdAt))
        .limit(limit)
        .offset(offset),
    ]);

    return c.json({
      data: rows,
      total: totalResult[0].count,
      page,
      limit,
    });
  } catch (error) {
    console.error("Error listing materials:", error);
    return c.json({ error: "Failed to list materials" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  Helper: Fetch material by ID with joins, check access
// ═══════════════════════════════════════════════════════════════════
async function fetchMaterialWithAccessCheck(
  materialId: string,
  userId: string,
  role: string,
  branchId: string | null
): Promise<{ material: any | null; error: string | null; status: number }> {
  const rows = await db
    .select({
      id: studyMaterials.id,
      batchId: studyMaterials.batchId,
      batchName: batches.name,
      subjectId: studyMaterials.subjectId,
      subjectName: subjects.name,
      teacherId: studyMaterials.teacherId,
      teacherName: users.fullName,
      title: studyMaterials.title,
      description: studyMaterials.description,
      fileKey: studyMaterials.fileKey,
      fileName: studyMaterials.fileName,
      fileType: studyMaterials.fileType,
      fileSize: studyMaterials.fileSize,
      topic: studyMaterials.topic,
      createdAt: studyMaterials.createdAt,
      batchBranchId: batches.branchId,
    })
    .from(studyMaterials)
    .innerJoin(batches, eq(studyMaterials.batchId, batches.id))
    .innerJoin(subjects, eq(studyMaterials.subjectId, subjects.id))
    .innerJoin(users, eq(studyMaterials.teacherId, users.id))
    .where(eq(studyMaterials.id, materialId))
    .limit(1);

  if (rows.length === 0) {
    return { material: null, error: "Material not found", status: 404 };
  }

  const material = rows[0];

  // Access control
  if (role === "teacher") {
    if (material.teacherId !== userId) {
      return { material: null, error: "Forbidden", status: 403 };
    }
  } else if (role === "student") {
    const enrollment = await db.query.batchStudents.findFirst({
      where: and(
        eq(batchStudents.batchId, material.batchId),
        eq(batchStudents.studentId, userId)
      ),
    });
    if (!enrollment) {
      return { material: null, error: "Forbidden", status: 403 };
    }
  } else if (role === "parent") {
    const children = await db
      .select({ studentId: parentStudent.studentId })
      .from(parentStudent)
      .where(eq(parentStudent.parentId, userId));
    const childIds = children.map((ch) => ch.studentId);
    if (childIds.length === 0) {
      return { material: null, error: "Forbidden", status: 403 };
    }
    const childEnrollment = await db.query.batchStudents.findFirst({
      where: and(
        eq(batchStudents.batchId, material.batchId),
        inArray(batchStudents.studentId, childIds)
      ),
    });
    if (!childEnrollment) {
      return { material: null, error: "Forbidden", status: 403 };
    }
  } else if (role === "admin" && branchId) {
    if (material.batchBranchId !== branchId) {
      return { material: null, error: "Forbidden", status: 403 };
    }
  }
  // superadmin: always allowed

  return { material, error: null, status: 200 };
}

// ═══════════════════════════════════════════════════════════════════
//  GET /:id — Get single material details
// ═══════════════════════════════════════════════════════════════════
app.get("/:id", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const materialId = c.req.param("id");

    const { material, error, status } = await fetchMaterialWithAccessCheck(
      materialId,
      userId,
      role,
      branchId
    );

    if (error) {
      return c.json({ error }, status);
    }

    // Remove internal batchBranchId from response
    const { batchBranchId: _bbId, ...materialData } = material;

    return c.json(materialData);
  } catch (error) {
    console.error("Error fetching material:", error);
    return c.json({ error: "Failed to fetch material" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  GET /:id/download — Generate presigned download URL
// ═══════════════════════════════════════════════════════════════════
app.get("/:id/download", async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const materialId = c.req.param("id");

    const { material, error, status } = await fetchMaterialWithAccessCheck(
      materialId,
      userId,
      role,
      branchId
    );

    if (error) {
      return c.json({ error }, status);
    }

    const { url } = await getPresignedUrlForDownload({ key: material.fileKey });

    return c.json({ url });
  } catch (error) {
    console.error("Error generating download URL:", error);
    return c.json({ error: "Failed to generate download URL" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════════
//  DELETE /:id — Delete a material
// ═══════════════════════════════════════════════════════════════════
app.delete("/:id", requireRole("teacher", "admin", "superadmin"), async (c: Context) => {
  try {
    const { userId, role, branchId } = getAuthUser(c);
    const materialId = c.req.param("id");

    // Fetch material with batch join for branch check
    const rows = await db
      .select({
        id: studyMaterials.id,
        teacherId: studyMaterials.teacherId,
        batchBranchId: batches.branchId,
      })
      .from(studyMaterials)
      .innerJoin(batches, eq(studyMaterials.batchId, batches.id))
      .where(eq(studyMaterials.id, materialId))
      .limit(1);

    if (rows.length === 0) {
      return c.json({ error: "Material not found" }, 404);
    }

    const material = rows[0];

    // Access control
    if (role === "teacher" && material.teacherId !== userId) {
      return c.json({ error: "Forbidden: Not your material" }, 403);
    }

    if (role === "admin" && branchId && material.batchBranchId !== branchId) {
      return c.json({ error: "Forbidden: Material not in your branch" }, 403);
    }
    // superadmin: can delete any

    await db.delete(studyMaterials).where(eq(studyMaterials.id, materialId));

    return c.json({ success: true });
  } catch (error) {
    console.error("Error deleting material:", error);
    return c.json({ error: "Failed to delete material" }, 500);
  }
});

export default app;
