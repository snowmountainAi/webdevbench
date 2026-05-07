import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import {
	batches,
	batchStudents,
	users,
	subjects,
	branches,
	parentStudent,
} from "../db/schema.ts";
import { eq, and, sql, inArray, count } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// GET / - List batches with rich join data and role-based access
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const { userId, role, branchId: userBranchId } = getAuthUser(c);
		const branchIdFilter = c.req.query("branch_id") ?? null;
		const teacherIdFilter = c.req.query("teacher_id") ?? null;
		const examTypeFilter = c.req.query("exam_type") ?? null;
		const subjectIdFilter = c.req.query("subject_id") ?? null;

		const conditions: any[] = [eq(batches.isActive, true)];

		// Query filters
		if (examTypeFilter === "JEE" || examTypeFilter === "NEET") {
			conditions.push(eq(batches.examType, examTypeFilter));
		}
		if (subjectIdFilter) {
			conditions.push(eq(batches.subjectId, subjectIdFilter));
		}
		if (teacherIdFilter) {
			conditions.push(eq(batches.teacherId, teacherIdFilter));
		}

		// Role-based access
		if (role === "admin" || role === "superadmin") {
			if (branchIdFilter) {
				conditions.push(eq(batches.branchId, branchIdFilter));
			}
		} else if (role === "teacher") {
			conditions.push(eq(batches.teacherId, userId));
		} else if (role === "student") {
			// Get batch IDs for this student
			const enrollments = await db
				.select({ batchId: batchStudents.batchId })
				.from(batchStudents)
				.where(eq(batchStudents.studentId, userId));
			const batchIds = enrollments.map((e) => e.batchId);
			if (batchIds.length === 0) {
				return c.json({ data: [] });
			}
			conditions.push(inArray(batches.id, batchIds));
		} else if (role === "parent") {
			// Get children IDs
			const children = await db
				.select({ studentId: parentStudent.studentId })
				.from(parentStudent)
				.where(eq(parentStudent.parentId, userId));
			const childIds = children.map((ch) => ch.studentId);
			if (childIds.length === 0) {
				return c.json({ data: [] });
			}
			// Get batch IDs for children
			const enrollments = await db
				.select({ batchId: batchStudents.batchId })
				.from(batchStudents)
				.where(inArray(batchStudents.studentId, childIds));
			const batchIds = [...new Set(enrollments.map((e) => e.batchId))];
			if (batchIds.length === 0) {
				return c.json({ data: [] });
			}
			conditions.push(inArray(batches.id, batchIds));
		} else {
			// Unknown role - return empty
			return c.json({ data: [] });
		}

		const result = await db
			.select({
				id: batches.id,
				name: batches.name,
				branchId: batches.branchId,
				subjectId: batches.subjectId,
				teacherId: batches.teacherId,
				examType: batches.examType,
				isActive: batches.isActive,
				createdAt: batches.createdAt,
				subjectName: subjects.name,
				teacherName: users.fullName,
				branchName: branches.name,
				studentCount:
					sql<number>`(SELECT count(*)::int FROM batch_students WHERE batch_id = ${batches.id})`.as(
						"student_count",
					),
			})
			.from(batches)
			.leftJoin(subjects, eq(batches.subjectId, subjects.id))
			.leftJoin(users, eq(batches.teacherId, users.id))
			.leftJoin(branches, eq(batches.branchId, branches.id))
			.where(and(...conditions));

		return c.json({ data: result });
	} catch (error) {
		console.error("Error listing batches:", error);
		return c.json({ error: "Failed to list batches" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// POST / - Create batch (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const body = await c.req.json();

		if (!body.name || !body.branch_id || !body.subject_id || !body.teacher_id || !body.exam_type) {
			return c.json(
				{ error: "name, branch_id, subject_id, teacher_id, and exam_type are all required" },
				400,
			);
		}
		if (body.exam_type !== "JEE" && body.exam_type !== "NEET") {
			return c.json({ error: "exam_type must be 'JEE' or 'NEET'" }, 400);
		}

		// Validate teacher
		const teacher = await db.query.users.findFirst({
			where: eq(users.id, body.teacher_id),
		});
		if (!teacher) {
			return c.json({ error: "Teacher not found" }, 400);
		}
		if (teacher.role !== "teacher") {
			return c.json({ error: "Specified user is not a teacher" }, 400);
		}
		if (teacher.branchId !== body.branch_id) {
			return c.json(
				{ error: "Teacher does not belong to the specified branch" },
				400,
			);
		}

		const [created] = await db
			.insert(batches)
			.values({
				name: body.name,
				branchId: body.branch_id,
				subjectId: body.subject_id,
				teacherId: body.teacher_id,
				examType: body.exam_type,
			})
			.returning();

		return c.json(created, 201);
	} catch (error) {
		console.error("Error creating batch:", error);
		return c.json({ error: "Failed to create batch" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET /:id - Get single batch with details
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/:id", async (c: Context) => {
	try {
		const { id } = c.req.param();

		const batch = await db.query.batches.findFirst({
			where: eq(batches.id, id),
			with: {
				subject: true,
				teacher: true,
				branch: true,
			},
		});

		if (!batch) {
			return c.json({ error: "Batch not found" }, 404);
		}

		// Get student count
		const [countResult] = await db
			.select({ value: count() })
			.from(batchStudents)
			.where(eq(batchStudents.batchId, id));

		return c.json({ ...batch, studentCount: countResult.value });
	} catch (error) {
		console.error("Error fetching batch:", error);
		return c.json({ error: "Failed to fetch batch" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// PUT /:id - Update batch (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();
		const body = await c.req.json();

		const existing = await db.query.batches.findFirst({
			where: eq(batches.id, id),
		});
		if (!existing) {
			return c.json({ error: "Batch not found" }, 404);
		}

		const updateData: Record<string, any> = {};
		if (body.name !== undefined) updateData.name = body.name;
		if (body.branch_id !== undefined) updateData.branchId = body.branch_id;
		if (body.subject_id !== undefined) updateData.subjectId = body.subject_id;
		if (body.exam_type !== undefined) {
			if (body.exam_type !== "JEE" && body.exam_type !== "NEET") {
				return c.json({ error: "exam_type must be 'JEE' or 'NEET'" }, 400);
			}
			updateData.examType = body.exam_type;
		}
		if (body.is_active !== undefined) updateData.isActive = body.is_active;

		// If teacher_id is being changed, validate new teacher
		if (body.teacher_id !== undefined) {
			const teacher = await db.query.users.findFirst({
				where: eq(users.id, body.teacher_id),
			});
			if (!teacher) {
				return c.json({ error: "Teacher not found" }, 400);
			}
			if (teacher.role !== "teacher") {
				return c.json({ error: "Specified user is not a teacher" }, 400);
			}
			const branchToCheck = body.branch_id ?? existing.branchId;
			if (teacher.branchId !== branchToCheck) {
				return c.json(
					{ error: "Teacher does not belong to the specified branch" },
					400,
				);
			}
			updateData.teacherId = body.teacher_id;
		}

		const [updated] = await db
			.update(batches)
			.set(updateData)
			.where(eq(batches.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error updating batch:", error);
		return c.json({ error: "Failed to update batch" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE /:id - Soft-delete batch (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.delete("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();

		const existing = await db.query.batches.findFirst({
			where: eq(batches.id, id),
		});
		if (!existing) {
			return c.json({ error: "Batch not found" }, 404);
		}

		await db
			.update(batches)
			.set({ isActive: false })
			.where(eq(batches.id, id));

		return c.json({ success: true });
	} catch (error) {
		console.error("Error deleting batch:", error);
		return c.json({ error: "Failed to delete batch" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET /:id/students - List students in a batch
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/:id/students", async (c: Context) => {
	try {
		const { id } = c.req.param();

		// Verify batch exists
		const batch = await db.query.batches.findFirst({
			where: eq(batches.id, id),
		});
		if (!batch) {
			return c.json({ error: "Batch not found" }, 404);
		}

		const result = await db
			.select({
				id: users.id,
				fullName: users.fullName,
				email: users.email,
				phone: users.phone,
				enrolledAt: batchStudents.enrolledAt,
			})
			.from(batchStudents)
			.innerJoin(users, eq(batchStudents.studentId, users.id))
			.where(eq(batchStudents.batchId, id));

		return c.json({ data: result });
	} catch (error) {
		console.error("Error listing batch students:", error);
		return c.json({ error: "Failed to list batch students" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// POST /:id/students - Enroll students (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.post(
	"/:id/students",
	requireRole("admin", "superadmin"),
	async (c: Context) => {
		try {
			const { id } = c.req.param();
			const body = await c.req.json();

			if (!body.student_ids || !Array.isArray(body.student_ids) || body.student_ids.length === 0) {
				return c.json({ error: "student_ids array is required" }, 400);
			}

			// Verify batch exists
			const batch = await db.query.batches.findFirst({
				where: eq(batches.id, id),
			});
			if (!batch) {
				return c.json({ error: "Batch not found" }, 404);
			}

			// Get existing enrollments for this batch
			const existingEnrollments = await db
				.select({ studentId: batchStudents.studentId })
				.from(batchStudents)
				.where(eq(batchStudents.batchId, id));
			const alreadyEnrolled = new Set(existingEnrollments.map((e) => e.studentId));

			let enrolled = 0;
			let skipped = 0;

			for (const studentId of body.student_ids) {
				// Skip if already enrolled
				if (alreadyEnrolled.has(studentId)) {
					skipped++;
					continue;
				}

				// Verify student exists with role 'student' and same branch
				const student = await db.query.users.findFirst({
					where: eq(users.id, studentId),
				});
				if (!student || student.role !== "student" || student.branchId !== batch.branchId) {
					skipped++;
					continue;
				}

				try {
					await db.insert(batchStudents).values({
						batchId: id,
						studentId: studentId,
					});
					enrolled++;
				} catch {
					// Unique constraint violation - already enrolled (race condition)
					skipped++;
				}
			}

			return c.json({ enrolled, skipped }, 201);
		} catch (error) {
			console.error("Error enrolling students:", error);
			return c.json({ error: "Failed to enroll students" }, 500);
		}
	},
);

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE /:id/students/:studentId - Remove student from batch (admin/superadmin)
// ═══════════════════════════════════════════════════════════════════════════════
app.delete(
	"/:id/students/:studentId",
	requireRole("admin", "superadmin"),
	async (c: Context) => {
		try {
			const { id, studentId } = c.req.param();

			const [deleted] = await db
				.delete(batchStudents)
				.where(
					and(
						eq(batchStudents.batchId, id),
						eq(batchStudents.studentId, studentId),
					),
				)
				.returning();

			if (!deleted) {
				return c.json({ error: "Enrollment not found" }, 404);
			}

			return c.json({ success: true });
		} catch (error) {
			console.error("Error removing student from batch:", error);
			return c.json({ error: "Failed to remove student" }, 500);
		}
	},
);

export default app;
