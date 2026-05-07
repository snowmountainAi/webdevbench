import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import {
	classSchedules,
	batches,
	rooms,
	users,
	subjects,
	branches,
	batchStudents,
	parentStudent,
} from "../db/schema.ts";
import { eq, and, or, ne, sql, inArray } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

type DayOfWeek = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

const VALID_DAYS: DayOfWeek[] = [
	"monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
];

const DAY_INDEX_MAP: DayOfWeek[] = [
	"sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
];

// Helper: build schedule select with joins
function buildScheduleSelect() {
	return db
		.select({
			id: classSchedules.id,
			dayOfWeek: classSchedules.dayOfWeek,
			startTime: classSchedules.startTime,
			endTime: classSchedules.endTime,
			isActive: classSchedules.isActive,
			batchId: classSchedules.batchId,
			roomId: classSchedules.roomId,
			teacherId: classSchedules.teacherId,
			branchId: classSchedules.branchId,
			subjectId: classSchedules.subjectId,
			batchName: batches.name,
			roomName: rooms.name,
			teacherName: users.fullName,
			subjectName: subjects.name,
			branchName: branches.name,
		})
		.from(classSchedules)
		.leftJoin(batches, eq(classSchedules.batchId, batches.id))
		.leftJoin(rooms, eq(classSchedules.roomId, rooms.id))
		.leftJoin(users, eq(classSchedules.teacherId, users.id))
		.leftJoin(subjects, eq(classSchedules.subjectId, subjects.id))
		.leftJoin(branches, eq(classSchedules.branchId, branches.id));
}

// Helper: get batch IDs visible to a student or parent
async function getBatchIdsForStudent(studentId: string): Promise<string[]> {
	const enrollments = await db
		.select({ batchId: batchStudents.batchId })
		.from(batchStudents)
		.where(eq(batchStudents.studentId, studentId));
	return enrollments.map((e) => e.batchId);
}

async function getBatchIdsForParent(parentId: string): Promise<string[]> {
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
	return [...new Set(enrollments.map((e) => e.batchId))];
}

// Helper: detect conflicts for a schedule
async function detectConflicts(
	roomId: string,
	teacherId: string,
	dayOfWeek: string,
	startTime: string,
	endTime: string,
	excludeId?: string,
) {
	const conditions: any[] = [
		eq(classSchedules.isActive, true),
		eq(classSchedules.dayOfWeek, dayOfWeek as DayOfWeek),
		or(
			eq(classSchedules.roomId, roomId),
			eq(classSchedules.teacherId, teacherId),
		),
		// Time overlap: NOT (end <= start OR start >= end)
		sql`NOT (${classSchedules.endTime} <= ${startTime} OR ${classSchedules.startTime} >= ${endTime})`,
	];

	if (excludeId) {
		conditions.push(ne(classSchedules.id, excludeId));
	}

	const conflicting = await db
		.select({
			id: classSchedules.id,
			roomId: classSchedules.roomId,
			teacherId: classSchedules.teacherId,
			dayOfWeek: classSchedules.dayOfWeek,
			startTime: classSchedules.startTime,
			endTime: classSchedules.endTime,
			batchName: batches.name,
			roomName: rooms.name,
			teacherName: users.fullName,
		})
		.from(classSchedules)
		.leftJoin(batches, eq(classSchedules.batchId, batches.id))
		.leftJoin(rooms, eq(classSchedules.roomId, rooms.id))
		.leftJoin(users, eq(classSchedules.teacherId, users.id))
		.where(and(...conditions));

	const conflicts: { conflict_type: string; message: string }[] = [];

	for (const item of conflicting) {
		if (item.roomId === roomId) {
			conflicts.push({
				conflict_type: "room",
				message: `Room "${item.roomName}" is already booked on ${item.dayOfWeek} from ${item.startTime} to ${item.endTime} for batch "${item.batchName}"`,
			});
		}
		if (item.teacherId === teacherId) {
			conflicts.push({
				conflict_type: "teacher",
				message: `Teacher "${item.teacherName}" already has a class on ${item.dayOfWeek} from ${item.startTime} to ${item.endTime} for batch "${item.batchName}"`,
			});
		}
	}

	return conflicts;
}

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// GET /today - Today's schedules (BEFORE /:id to avoid param matching)
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/today", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const now = new Date();
		const todayDay = DAY_INDEX_MAP[now.getDay()];

		const conditions: any[] = [
			eq(classSchedules.isActive, true),
			eq(classSchedules.dayOfWeek, todayDay),
		];

		// Role-based filtering
		if (role === "teacher") {
			conditions.push(eq(classSchedules.teacherId, userId));
		} else if (role === "student") {
			const batchIds = await getBatchIdsForStudent(userId);
			if (batchIds.length === 0) return c.json({ data: [], day: todayDay });
			conditions.push(inArray(classSchedules.batchId, batchIds));
		} else if (role === "parent") {
			const batchIds = await getBatchIdsForParent(userId);
			if (batchIds.length === 0) return c.json({ data: [], day: todayDay });
			conditions.push(inArray(classSchedules.batchId, batchIds));
		}
		// admin/superadmin: no additional filter

		const result = await buildScheduleSelect().where(and(...conditions));

		return c.json({ data: result, day: todayDay });
	} catch (error) {
		console.error("Error fetching today's schedules:", error);
		return c.json({ error: "Failed to fetch today's schedules" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET /conflicts - Scan for all existing conflicts (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/conflicts", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		// Get all active schedules
		const allSchedules = await db
			.select({
				id: classSchedules.id,
				roomId: classSchedules.roomId,
				teacherId: classSchedules.teacherId,
				dayOfWeek: classSchedules.dayOfWeek,
				startTime: classSchedules.startTime,
				endTime: classSchedules.endTime,
				batchName: batches.name,
				roomName: rooms.name,
				teacherName: users.fullName,
			})
			.from(classSchedules)
			.leftJoin(batches, eq(classSchedules.batchId, batches.id))
			.leftJoin(rooms, eq(classSchedules.roomId, rooms.id))
			.leftJoin(users, eq(classSchedules.teacherId, users.id))
			.where(eq(classSchedules.isActive, true));

		const conflicts: {
			conflict_type: string;
			message: string;
			schedule_ids: string[];
		}[] = [];
		const seen = new Set<string>();

		for (let i = 0; i < allSchedules.length; i++) {
			for (let j = i + 1; j < allSchedules.length; j++) {
				const a = allSchedules[i];
				const b = allSchedules[j];

				if (a.dayOfWeek !== b.dayOfWeek) continue;

				// Check time overlap
				const overlaps = !(a.endTime <= b.startTime || a.startTime >= b.endTime);
				if (!overlaps) continue;

				// Room conflict
				if (a.roomId === b.roomId) {
					const key = `room:${[a.id, b.id].sort().join(",")}`;
					if (!seen.has(key)) {
						seen.add(key);
						conflicts.push({
							conflict_type: "room",
							message: `Room "${a.roomName}" double-booked on ${a.dayOfWeek}: "${a.batchName}" (${a.startTime}-${a.endTime}) vs "${b.batchName}" (${b.startTime}-${b.endTime})`,
							schedule_ids: [a.id, b.id],
						});
					}
				}

				// Teacher conflict
				if (a.teacherId === b.teacherId) {
					const key = `teacher:${[a.id, b.id].sort().join(",")}`;
					if (!seen.has(key)) {
						seen.add(key);
						conflicts.push({
							conflict_type: "teacher",
							message: `Teacher "${a.teacherName}" double-booked on ${a.dayOfWeek}: "${a.batchName}" (${a.startTime}-${a.endTime}) vs "${b.batchName}" (${b.startTime}-${b.endTime})`,
							schedule_ids: [a.id, b.id],
						});
					}
				}
			}
		}

		return c.json({ data: conflicts });
	} catch (error) {
		console.error("Error scanning conflicts:", error);
		return c.json({ error: "Failed to scan conflicts" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET / - List schedules with filters and role-based access
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const branchIdFilter = c.req.query("branch_id") ?? null;
		const teacherIdFilter = c.req.query("teacher_id") ?? null;
		const batchIdFilter = c.req.query("batch_id") ?? null;
		const dayFilter = c.req.query("day_of_week") ?? null;

		const conditions: any[] = [eq(classSchedules.isActive, true)];

		if (branchIdFilter) {
			conditions.push(eq(classSchedules.branchId, branchIdFilter));
		}
		if (teacherIdFilter) {
			conditions.push(eq(classSchedules.teacherId, teacherIdFilter));
		}
		if (batchIdFilter) {
			conditions.push(eq(classSchedules.batchId, batchIdFilter));
		}
		if (dayFilter && VALID_DAYS.includes(dayFilter as DayOfWeek)) {
			conditions.push(eq(classSchedules.dayOfWeek, dayFilter as DayOfWeek));
		}

		// Role-based filtering
		if (role === "teacher") {
			conditions.push(eq(classSchedules.teacherId, userId));
		} else if (role === "student") {
			const batchIds = await getBatchIdsForStudent(userId);
			if (batchIds.length === 0) return c.json({ data: [] });
			conditions.push(inArray(classSchedules.batchId, batchIds));
		} else if (role === "parent") {
			const batchIds = await getBatchIdsForParent(userId);
			if (batchIds.length === 0) return c.json({ data: [] });
			conditions.push(inArray(classSchedules.batchId, batchIds));
		}
		// admin/superadmin: no additional filter

		const result = await buildScheduleSelect().where(and(...conditions));

		return c.json({ data: result });
	} catch (error) {
		console.error("Error listing schedules:", error);
		return c.json({ error: "Failed to list schedules" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// POST / - Create schedule with conflict detection (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const body = await c.req.json();

		if (
			!body.batch_id ||
			!body.room_id ||
			!body.teacher_id ||
			!body.branch_id ||
			!body.subject_id ||
			!body.day_of_week ||
			!body.start_time ||
			!body.end_time
		) {
			return c.json(
				{
					error:
						"batch_id, room_id, teacher_id, branch_id, subject_id, day_of_week, start_time, and end_time are all required",
				},
				400,
			);
		}

		if (!VALID_DAYS.includes(body.day_of_week as DayOfWeek)) {
			return c.json(
				{ error: `day_of_week must be one of: ${VALID_DAYS.join(", ")}` },
				400,
			);
		}

		// Conflict detection
		const conflicts = await detectConflicts(
			body.room_id,
			body.teacher_id,
			body.day_of_week,
			body.start_time,
			body.end_time,
		);

		if (conflicts.length > 0) {
			return c.json({ conflicts }, 409);
		}

		const [created] = await db
			.insert(classSchedules)
			.values({
				batchId: body.batch_id,
				roomId: body.room_id,
				teacherId: body.teacher_id,
				branchId: body.branch_id,
				subjectId: body.subject_id,
				dayOfWeek: body.day_of_week,
				startTime: body.start_time,
				endTime: body.end_time,
			})
			.returning();

		return c.json(created, 201);
	} catch (error) {
		console.error("Error creating schedule:", error);
		return c.json({ error: "Failed to create schedule" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// PUT /:id - Update schedule with conflict detection (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();
		const body = await c.req.json();

		const existing = await db.query.classSchedules.findFirst({
			where: eq(classSchedules.id, id),
		});
		if (!existing) {
			return c.json({ error: "Schedule not found" }, 404);
		}

		const updateData: Record<string, any> = {};
		if (body.batch_id !== undefined) updateData.batchId = body.batch_id;
		if (body.room_id !== undefined) updateData.roomId = body.room_id;
		if (body.teacher_id !== undefined) updateData.teacherId = body.teacher_id;
		if (body.branch_id !== undefined) updateData.branchId = body.branch_id;
		if (body.subject_id !== undefined) updateData.subjectId = body.subject_id;
		if (body.day_of_week !== undefined) {
			if (!VALID_DAYS.includes(body.day_of_week as DayOfWeek)) {
				return c.json(
					{ error: `day_of_week must be one of: ${VALID_DAYS.join(", ")}` },
					400,
				);
			}
			updateData.dayOfWeek = body.day_of_week;
		}
		if (body.start_time !== undefined) updateData.startTime = body.start_time;
		if (body.end_time !== undefined) updateData.endTime = body.end_time;
		if (body.is_active !== undefined) updateData.isActive = body.is_active;

		// Conflict detection with merged values
		const checkRoomId = updateData.roomId ?? existing.roomId;
		const checkTeacherId = updateData.teacherId ?? existing.teacherId;
		const checkDayOfWeek = updateData.dayOfWeek ?? existing.dayOfWeek;
		const checkStartTime = updateData.startTime ?? existing.startTime;
		const checkEndTime = updateData.endTime ?? existing.endTime;

		const conflicts = await detectConflicts(
			checkRoomId,
			checkTeacherId,
			checkDayOfWeek,
			checkStartTime,
			checkEndTime,
			id, // exclude current schedule
		);

		if (conflicts.length > 0) {
			return c.json({ conflicts }, 409);
		}

		const [updated] = await db
			.update(classSchedules)
			.set(updateData)
			.where(eq(classSchedules.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error updating schedule:", error);
		return c.json({ error: "Failed to update schedule" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// DELETE /:id - Soft-delete schedule (admin/superadmin only)
// ═══════════════════════════════════════════════════════════════════════════════
app.delete("/:id", requireRole("admin", "superadmin"), async (c: Context) => {
	try {
		const { id } = c.req.param();

		const existing = await db.query.classSchedules.findFirst({
			where: eq(classSchedules.id, id),
		});
		if (!existing) {
			return c.json({ error: "Schedule not found" }, 404);
		}

		await db
			.update(classSchedules)
			.set({ isActive: false })
			.where(eq(classSchedules.id, id));

		return c.json({ success: true });
	} catch (error) {
		console.error("Error deleting schedule:", error);
		return c.json({ error: "Failed to delete schedule" }, 500);
	}
});

export default app;
