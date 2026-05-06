import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import {
	attendance,
	classSchedules,
	users,
	subjects,
	batches,
	batchStudents,
	parentStudent,
	notifications,
} from "../db/schema.ts";
import { eq, and, sql, inArray, desc, count, gte, lte } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

type DayOfWeek =
	| "monday"
	| "tuesday"
	| "wednesday"
	| "thursday"
	| "friday"
	| "saturday"
	| "sunday";

const DAY_INDEX_MAP: DayOfWeek[] = [
	"sunday",
	"monday",
	"tuesday",
	"wednesday",
	"thursday",
	"friday",
	"saturday",
];

/** Format a Date as YYYY-MM-DD in local time */
function toDateString(d: Date): string {
	const yyyy = d.getFullYear();
	const mm = String(d.getMonth() + 1).padStart(2, "0");
	const dd = String(d.getDate()).padStart(2, "0");
	return `${yyyy}-${mm}-${dd}`;
}

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// 0. GET /class/:classScheduleId/students - Fetch students enrolled in a batch for a class schedule
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/class/:classScheduleId/students", requireRole("teacher", "admin"), async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const { classScheduleId } = c.req.param();

		// Find the class schedule (must be active)
		const schedule = await db.query.classSchedules.findFirst({
			where: and(
				eq(classSchedules.id, classScheduleId),
				eq(classSchedules.isActive, true),
			),
		});

		if (!schedule) {
			return c.json({ error: "Class schedule not found" }, 404);
		}

		// If teacher, verify ownership
		if (role === "teacher" && schedule.teacherId !== userId) {
			return c.json({ error: "Not authorized for this class" }, 403);
		}

		// Get students enrolled in the batch
		const students = await db
			.select({
				id: users.id,
				fullName: users.fullName,
				email: users.email,
			})
			.from(batchStudents)
			.innerJoin(users, eq(batchStudents.studentId, users.id))
			.where(eq(batchStudents.batchId, schedule.batchId));

		return c.json({ data: students });
	} catch (error) {
		console.error("Error fetching class students:", error);
		return c.json({ error: "Failed to fetch students" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 1. POST /mark - Teacher marks attendance for a class
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/mark", requireRole("teacher", "admin"), async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const body = await c.req.json();

		const classScheduleId = body.class_schedule_id;
		const dateStr = body.date; // YYYY-MM-DD
		const records: { student_id: string; status: "present" | "absent" | "late" }[] =
			body.records;

		// (a) Validate required fields
		if (!classScheduleId || !dateStr || !records || !Array.isArray(records) || records.length === 0) {
			return c.json(
				{ error: "class_schedule_id, date, and records (non-empty array) are required" },
				400,
			);
		}

		// (b) Look up classSchedule
		const schedule = await db.query.classSchedules.findFirst({
			where: and(
				eq(classSchedules.id, classScheduleId),
				eq(classSchedules.isActive, true),
			),
		});
		if (!schedule) {
			return c.json({ error: "Class schedule not found or inactive" }, 404);
		}

		// (c) If teacher, verify ownership
		if (role === "teacher" && schedule.teacherId !== userId) {
			return c.json({ error: "You are not assigned to this class" }, 403);
		}

		// (d) Validate date is today
		const todayStr = toDateString(new Date());
		if (dateStr !== todayStr) {
			return c.json({ error: "Attendance can only be marked for today" }, 400);
		}

		// (e) Check if already locked
		const lockedRecords = await db
			.select({ id: attendance.id })
			.from(attendance)
			.where(
				and(
					eq(attendance.classScheduleId, classScheduleId),
					eq(attendance.date, dateStr),
					eq(attendance.isLocked, true),
				),
			)
			.limit(1);

		if (lockedRecords.length > 0) {
			return c.json(
				{ error: "Attendance already locked for this class and date" },
				400,
			);
		}

		// (f) Upsert each record
		for (const record of records) {
			if (!record.student_id || !record.status) continue;
			await db
				.insert(attendance)
				.values({
					classScheduleId: classScheduleId,
					studentId: record.student_id,
					teacherId: userId,
					date: dateStr,
					status: record.status,
					markedAt: new Date(),
				})
				.onConflictDoUpdate({
					target: [
						attendance.classScheduleId,
						attendance.studentId,
						attendance.date,
					],
					set: {
						status: sql`excluded.status`,
						teacherId: sql`excluded.teacher_id`,
						markedAt: new Date(),
					},
				});
		}

		// (g) Lock all records for this class+date
		await db
			.update(attendance)
			.set({ isLocked: true })
			.where(
				and(
					eq(attendance.classScheduleId, classScheduleId),
					eq(attendance.date, dateStr),
				),
			);

		// (h) Consecutive absence check for students marked absent
		const absentStudentIds = records
			.filter((r) => r.status === "absent")
			.map((r) => r.student_id);

		for (const studentId of absentStudentIds) {
			try {
				// Get last 3 attendance records for this student
				const recentAttendance = await db
					.select({ status: attendance.status })
					.from(attendance)
					.where(eq(attendance.studentId, studentId))
					.orderBy(desc(attendance.date))
					.limit(3);

				if (
					recentAttendance.length === 3 &&
					recentAttendance.every((r) => r.status === "absent")
				) {
					// Find parent
					const parentLink = await db
						.select({ parentId: parentStudent.parentId })
						.from(parentStudent)
						.where(eq(parentStudent.studentId, studentId))
						.limit(1);

					if (parentLink.length > 0) {
						// Get student name
						const student = await db
							.select({ fullName: users.fullName })
							.from(users)
							.where(eq(users.id, studentId))
							.limit(1);

						// Get subject name from schedule
						const subjectInfo = await db
							.select({ subjectName: subjects.name })
							.from(classSchedules)
							.leftJoin(subjects, eq(classSchedules.subjectId, subjects.id))
							.where(eq(classSchedules.id, classScheduleId))
							.limit(1);

						const studentName = student[0]?.fullName ?? "Your child";
						const _subjectName = subjectInfo[0]?.subjectName ?? "a class";

						await db.insert(notifications).values({
							userId: parentLink[0].parentId,
							type: "attendance",
							title: "Attendance Alert",
							message: `Your child ${studentName} has been absent for 3 consecutive classes`,
							referenceId: studentId,
							referenceType: "student",
						});
					}
				}
			} catch (err) {
				// Don't fail the whole request for notification errors
				console.error("Error checking consecutive absences:", err);
			}
		}

		// (i) Return success
		return c.json({ success: true, marked: records.length });
	} catch (error) {
		console.error("Error marking attendance:", error);
		return c.json({ error: "Failed to mark attendance" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. PUT /:id - Admin-only edit of locked attendance
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id", requireRole("admin"), async (c: Context) => {
	try {
		const { role, branchId } = getAuthUser(c);
		const { id } = c.req.param();
		const body = await c.req.json();

		if (!body.status || !["present", "absent", "late"].includes(body.status)) {
			return c.json(
				{ error: "status is required and must be 'present', 'absent', or 'late'" },
				400,
			);
		}

		// Find attendance record
		const record = await db.query.attendance.findFirst({
			where: eq(attendance.id, id),
		});
		if (!record) {
			return c.json({ error: "Attendance record not found" }, 404);
		}

		// If admin (not superadmin), verify branch
		if (role === "admin" && branchId) {
			const schedule = await db.query.classSchedules.findFirst({
				where: eq(classSchedules.id, record.classScheduleId),
			});
			if (schedule && schedule.branchId !== branchId) {
				return c.json({ error: "Forbidden: record not in your branch" }, 403);
			}
		}

		const [updated] = await db
			.update(attendance)
			.set({ status: body.status })
			.where(eq(attendance.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error updating attendance:", error);
		return c.json({ error: "Failed to update attendance" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. GET / - Get attendance records with filters
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const { userId, role, branchId } = getAuthUser(c);
		const classScheduleId = c.req.query("class_schedule_id") ?? null;
		const studentId = c.req.query("student_id") ?? null;
		const dateFrom = c.req.query("date_from") ?? null;
		const dateTo = c.req.query("date_to") ?? null;
		const branchIdFilter = c.req.query("branch_id") ?? null;
		const page = parseInt(c.req.query("page") ?? "1", 10);
		const limit = parseInt(c.req.query("limit") ?? "20", 10);
		const offset = (page - 1) * limit;

		const conditions: any[] = [];

		// Apply query filters
		if (classScheduleId) {
			conditions.push(eq(attendance.classScheduleId, classScheduleId));
		}
		if (studentId) {
			conditions.push(eq(attendance.studentId, studentId));
		}
		if (dateFrom) {
			conditions.push(gte(attendance.date, dateFrom));
		}
		if (dateTo) {
			conditions.push(lte(attendance.date, dateTo));
		}

		// Role-based filtering
		if (role === "admin" || role === "superadmin") {
			// Admins can see all. If admin has branchId, filter by branch
			const effectiveBranch = branchIdFilter ?? (role === "admin" ? branchId : null);
			if (effectiveBranch) {
				conditions.push(eq(classSchedules.branchId, effectiveBranch));
			}
		} else if (role === "teacher") {
			conditions.push(eq(attendance.teacherId, userId));
		} else if (role === "student") {
			conditions.push(eq(attendance.studentId, userId));
		} else if (role === "parent") {
			const children = await db
				.select({ studentId: parentStudent.studentId })
				.from(parentStudent)
				.where(eq(parentStudent.parentId, userId));
			const childIds = children.map((ch) => ch.studentId);
			if (childIds.length === 0) {
				return c.json({ data: [], total: 0, page, limit });
			}
			conditions.push(inArray(attendance.studentId, childIds));
		}

		const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

		// Count total
		const [totalResult] = await db
			.select({ value: count() })
			.from(attendance)
			.leftJoin(classSchedules, eq(attendance.classScheduleId, classSchedules.id))
			.where(whereClause);

		// Fetch records with joins
		const records = await db
			.select({
				id: attendance.id,
				classScheduleId: attendance.classScheduleId,
				studentId: attendance.studentId,
				teacherId: attendance.teacherId,
				date: attendance.date,
				status: attendance.status,
				markedAt: attendance.markedAt,
				isLocked: attendance.isLocked,
				studentName: users.fullName,
				teacherName: sql<string>`(SELECT full_name FROM users WHERE id = ${attendance.teacherId})`.as('teacher_name'),
				subjectName: subjects.name,
				dayOfWeek: classSchedules.dayOfWeek,
				startTime: classSchedules.startTime,
				endTime: classSchedules.endTime,
			})
			.from(attendance)
			.leftJoin(users, eq(attendance.studentId, users.id))
			.leftJoin(classSchedules, eq(attendance.classScheduleId, classSchedules.id))
			.leftJoin(subjects, eq(classSchedules.subjectId, subjects.id))
			.where(whereClause)
			.orderBy(desc(attendance.date))
			.limit(limit)
			.offset(offset);

		return c.json({
			data: records,
			total: totalResult.value,
			page,
			limit,
		});
	} catch (error) {
		console.error("Error listing attendance:", error);
		return c.json({ error: "Failed to list attendance" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 4. GET /by-date - Get attendance for a specific date across classes
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/by-date", requireRole("teacher", "admin"), async (c: Context) => {
	try {
		const { userId, role, branchId } = getAuthUser(c);
		const dateStr = c.req.query("date");
		const branchIdFilter = c.req.query("branch_id") ?? null;

		if (!dateStr) {
			return c.json({ error: "date query parameter is required (YYYY-MM-DD)" }, 400);
		}

		const conditions: any[] = [eq(attendance.date, dateStr)];

		if (role === "teacher") {
			conditions.push(eq(attendance.teacherId, userId));
		} else if (role === "admin" && branchId) {
			conditions.push(eq(classSchedules.branchId, branchIdFilter ?? branchId));
		} else if (branchIdFilter) {
			conditions.push(eq(classSchedules.branchId, branchIdFilter));
		}

		const records = await db
			.select({
				id: attendance.id,
				classScheduleId: attendance.classScheduleId,
				studentId: attendance.studentId,
				status: attendance.status,
				studentName: users.fullName,
				subjectName: subjects.name,
				dayOfWeek: classSchedules.dayOfWeek,
				startTime: classSchedules.startTime,
				endTime: classSchedules.endTime,
			})
			.from(attendance)
			.leftJoin(users, eq(attendance.studentId, users.id))
			.leftJoin(classSchedules, eq(attendance.classScheduleId, classSchedules.id))
			.leftJoin(subjects, eq(classSchedules.subjectId, subjects.id))
			.where(and(...conditions));

		// Group by classScheduleId
		const classesMap: Record<
			string,
			{
				classScheduleId: string;
				subjectName: string | null;
				dayOfWeek: string | null;
				startTime: string | null;
				endTime: string | null;
				records: { studentId: string; studentName: string | null; status: string }[];
			}
		> = {};

		for (const r of records) {
			const csId = r.classScheduleId;
			if (!classesMap[csId]) {
				classesMap[csId] = {
					classScheduleId: csId,
					subjectName: r.subjectName,
					dayOfWeek: r.dayOfWeek,
					startTime: r.startTime,
					endTime: r.endTime,
					records: [],
				};
			}
			classesMap[csId].records.push({
				studentId: r.studentId,
				studentName: r.studentName,
				status: r.status,
			});
		}

		return c.json({ date: dateStr, classes: Object.values(classesMap) });
	} catch (error) {
		console.error("Error fetching attendance by date:", error);
		return c.json({ error: "Failed to fetch attendance by date" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 8. GET /student/:studentId/streak - Get current absence streak
//    (MUST be defined BEFORE /student/:studentId to avoid param matching)
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/student/:studentId/streak", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const { studentId } = c.req.param();

		// Same access control as student history endpoint
		if (role === "student") {
			if (studentId !== userId) {
				return c.json({ error: "Forbidden: you can only view your own data" }, 403);
			}
		} else if (role === "parent") {
			const link = await db
				.select({ id: parentStudent.id })
				.from(parentStudent)
				.where(
					and(
						eq(parentStudent.parentId, userId),
						eq(parentStudent.studentId, studentId),
					),
				)
				.limit(1);
			if (link.length === 0) {
				return c.json({ error: "Forbidden: student is not linked to you" }, 403);
			}
		} else if (role === "teacher") {
			const teacherBatchStudent = await db
				.select({ id: batchStudents.id })
				.from(batchStudents)
				.innerJoin(batches, eq(batchStudents.batchId, batches.id))
				.where(
					and(
						eq(batches.teacherId, userId),
						eq(batchStudents.studentId, studentId),
					),
				)
				.limit(1);
			if (teacherBatchStudent.length === 0) {
				return c.json({ error: "Forbidden: you do not teach this student" }, 403);
			}
		}
		// admin/superadmin: no restriction

		const records = await db
			.select({ status: attendance.status })
			.from(attendance)
			.where(eq(attendance.studentId, studentId))
			.orderBy(desc(attendance.date));

		let currentAbsenceStreak = 0;
		for (const r of records) {
			if (r.status === "absent") {
				currentAbsenceStreak++;
			} else {
				break;
			}
		}

		return c.json({ studentId, currentAbsenceStreak });
	} catch (error) {
		console.error("Error fetching absence streak:", error);
		return c.json({ error: "Failed to fetch absence streak" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 5. GET /student/:studentId - Get attendance history for a student
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/student/:studentId", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const { studentId } = c.req.param();
		const dateFrom = c.req.query("date_from") ?? null;
		const dateTo = c.req.query("date_to") ?? null;

		// Access control
		if (role === "student") {
			if (studentId !== userId) {
				return c.json({ error: "Forbidden: you can only view your own attendance" }, 403);
			}
		} else if (role === "parent") {
			const link = await db
				.select({ id: parentStudent.id })
				.from(parentStudent)
				.where(
					and(
						eq(parentStudent.parentId, userId),
						eq(parentStudent.studentId, studentId),
					),
				)
				.limit(1);
			if (link.length === 0) {
				return c.json({ error: "Forbidden: student is not linked to you" }, 403);
			}
		} else if (role === "teacher") {
			// Verify teacher teaches this student via batches
			const teacherBatchStudent = await db
				.select({ id: batchStudents.id })
				.from(batchStudents)
				.innerJoin(batches, eq(batchStudents.batchId, batches.id))
				.where(
					and(
						eq(batches.teacherId, userId),
						eq(batchStudents.studentId, studentId),
					),
				)
				.limit(1);
			if (teacherBatchStudent.length === 0) {
				return c.json({ error: "Forbidden: you do not teach this student" }, 403);
			}
		}
		// admin/superadmin: no restriction

		const conditions: any[] = [eq(attendance.studentId, studentId)];
		if (dateFrom) {
			conditions.push(gte(attendance.date, dateFrom));
		}
		if (dateTo) {
			conditions.push(lte(attendance.date, dateTo));
		}

		const records = await db
			.select({
				id: attendance.id,
				date: attendance.date,
				status: attendance.status,
				classScheduleId: attendance.classScheduleId,
				isLocked: attendance.isLocked,
				subjectName: subjects.name,
				dayOfWeek: classSchedules.dayOfWeek,
				startTime: classSchedules.startTime,
				endTime: classSchedules.endTime,
			})
			.from(attendance)
			.leftJoin(classSchedules, eq(attendance.classScheduleId, classSchedules.id))
			.leftJoin(subjects, eq(classSchedules.subjectId, subjects.id))
			.where(and(...conditions))
			.orderBy(desc(attendance.date));

		return c.json({ data: records });
	} catch (error) {
		console.error("Error fetching student attendance:", error);
		return c.json({ error: "Failed to fetch student attendance" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 6. GET /summary - Attendance summary stats
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/summary", async (c: Context) => {
	try {
		const { userId, role, branchId } = getAuthUser(c);
		const branchIdFilter = c.req.query("branch_id") ?? null;
		const dateFrom = c.req.query("date_from") ?? null;
		const dateTo = c.req.query("date_to") ?? null;
		let studentIdFilter = c.req.query("student_id") ?? null;
		const batchIdFilter = c.req.query("batch_id") ?? null;

		const conditions: any[] = [];

		// Role-based access
		if (role === "student") {
			studentIdFilter = userId; // force
		} else if (role === "parent") {
			const children = await db
				.select({ studentId: parentStudent.studentId })
				.from(parentStudent)
				.where(eq(parentStudent.parentId, userId));
			const childIds = children.map((ch) => ch.studentId);
			if (childIds.length === 0) {
				return c.json({
					totalClasses: 0,
					presentCount: 0,
					absentCount: 0,
					lateCount: 0,
					attendancePercentage: 0,
				});
			}
			if (studentIdFilter && childIds.includes(studentIdFilter)) {
				conditions.push(eq(attendance.studentId, studentIdFilter));
			} else {
				conditions.push(inArray(attendance.studentId, childIds));
			}
		} else if (role === "teacher") {
			if (studentIdFilter) {
				// Verify teacher teaches this student
				const link = await db
					.select({ id: batchStudents.id })
					.from(batchStudents)
					.innerJoin(batches, eq(batchStudents.batchId, batches.id))
					.where(
						and(
							eq(batches.teacherId, userId),
							eq(batchStudents.studentId, studentIdFilter),
						),
					)
					.limit(1);
				if (link.length > 0) {
					conditions.push(eq(attendance.studentId, studentIdFilter));
				} else {
					conditions.push(eq(attendance.teacherId, userId));
				}
			} else {
				conditions.push(eq(attendance.teacherId, userId));
			}
		} else {
			// admin/superadmin
			const effectiveBranch = branchIdFilter ?? (role === "admin" ? branchId : null);
			if (effectiveBranch) {
				conditions.push(eq(classSchedules.branchId, effectiveBranch));
			}
		}

		if (studentIdFilter && role !== "parent") {
			conditions.push(eq(attendance.studentId, studentIdFilter));
		}

		if (dateFrom) {
			conditions.push(gte(attendance.date, dateFrom));
		}
		if (dateTo) {
			conditions.push(lte(attendance.date, dateTo));
		}

		// If batch_id provided, get classSchedule IDs for that batch
		if (batchIdFilter) {
			const batchSchedules = await db
				.select({ id: classSchedules.id })
				.from(classSchedules)
				.where(eq(classSchedules.batchId, batchIdFilter));
			const scheduleIds = batchSchedules.map((s) => s.id);
			if (scheduleIds.length === 0) {
				return c.json({
					totalClasses: 0,
					presentCount: 0,
					absentCount: 0,
					lateCount: 0,
					attendancePercentage: 0,
				});
			}
			conditions.push(inArray(attendance.classScheduleId, scheduleIds));
		}

		const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

		const [result] = await db
			.select({
				totalClasses: sql<number>`count(*)::int`,
				presentCount: sql<number>`count(*) filter (where ${attendance.status} = 'present')::int`,
				absentCount: sql<number>`count(*) filter (where ${attendance.status} = 'absent')::int`,
				lateCount: sql<number>`count(*) filter (where ${attendance.status} = 'late')::int`,
			})
			.from(attendance)
			.leftJoin(classSchedules, eq(attendance.classScheduleId, classSchedules.id))
			.where(whereClause);

		const totalClasses = result?.totalClasses ?? 0;
		const presentCount = result?.presentCount ?? 0;
		const absentCount = result?.absentCount ?? 0;
		const lateCount = result?.lateCount ?? 0;
		const attendancePercentage =
			totalClasses > 0
				? Math.round(((presentCount + lateCount) / totalClasses) * 100)
				: 0;

		return c.json({
			totalClasses,
			presentCount,
			absentCount,
			lateCount,
			attendancePercentage,
		});
	} catch (error) {
		console.error("Error fetching attendance summary:", error);
		return c.json({ error: "Failed to fetch attendance summary" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 7. GET /pending - Teacher's classes where attendance hasn't been marked today
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/pending", requireRole("teacher", "admin"), async (c: Context) => {
	try {
		const { userId, role, branchId } = getAuthUser(c);
		const now = new Date();
		const todayDay = DAY_INDEX_MAP[now.getDay()];
		const todayStr = toDateString(now);

		const scheduleConditions: any[] = [
			eq(classSchedules.isActive, true),
			eq(classSchedules.dayOfWeek, todayDay),
		];

		if (role === "teacher") {
			scheduleConditions.push(eq(classSchedules.teacherId, userId));
		} else if (role === "admin" && branchId) {
			scheduleConditions.push(eq(classSchedules.branchId, branchId));
		}

		// LEFT JOIN attendance for today, filter where no attendance exists
		const results = await db
			.select({
				classScheduleId: classSchedules.id,
				batchName: batches.name,
				subjectName: subjects.name,
				teacherName: users.fullName,
				dayOfWeek: classSchedules.dayOfWeek,
				startTime: classSchedules.startTime,
				endTime: classSchedules.endTime,
				attendanceId: attendance.id,
			})
			.from(classSchedules)
			.leftJoin(batches, eq(classSchedules.batchId, batches.id))
			.leftJoin(subjects, eq(classSchedules.subjectId, subjects.id))
			.leftJoin(users, eq(classSchedules.teacherId, users.id))
			.leftJoin(
				attendance,
				and(
					eq(classSchedules.id, attendance.classScheduleId),
					eq(attendance.date, todayStr),
				),
			)
			.where(and(...scheduleConditions));

		// Filter where no attendance record exists (attendanceId is null)
		// and deduplicate by classScheduleId (LEFT JOIN may produce multiple rows)
		const seen = new Set<string>();
		const pending: {
			classScheduleId: string;
			batchName: string | null;
			subjectName: string | null;
			teacherName: string | null;
			dayOfWeek: string;
			startTime: string;
			endTime: string;
		}[] = [];

		// First pass: collect schedules that have attendance (to exclude them)
		const hasAttendance = new Set<string>();
		for (const r of results) {
			if (r.attendanceId !== null) {
				hasAttendance.add(r.classScheduleId);
			}
		}

		for (const r of results) {
			if (!hasAttendance.has(r.classScheduleId) && !seen.has(r.classScheduleId)) {
				seen.add(r.classScheduleId);
				pending.push({
					classScheduleId: r.classScheduleId,
					batchName: r.batchName,
					subjectName: r.subjectName,
					teacherName: r.teacherName,
					dayOfWeek: r.dayOfWeek,
					startTime: r.startTime,
					endTime: r.endTime,
				});
			}
		}

		return c.json({ data: pending });
	} catch (error) {
		console.error("Error fetching pending attendance:", error);
		return c.json({ error: "Failed to fetch pending attendance" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 9. GET /report - Admin consolidated attendance report
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/report", requireRole("admin"), async (c: Context) => {
	try {
		const { role, branchId } = getAuthUser(c);
		const branchIdFilter = c.req.query("branch_id") ?? null;
		const batchIdFilter = c.req.query("batch_id") ?? null;
		const dateFrom = c.req.query("date_from") ?? null;
		const dateTo = c.req.query("date_to") ?? null;

		const conditions: any[] = [];

		// Branch enforcement for admin
		const effectiveBranch = branchIdFilter ?? (role === "admin" ? branchId : null);
		if (effectiveBranch) {
			conditions.push(eq(classSchedules.branchId, effectiveBranch));
		}

		if (dateFrom) {
			conditions.push(gte(attendance.date, dateFrom));
		}
		if (dateTo) {
			conditions.push(lte(attendance.date, dateTo));
		}

		// If batch_id provided, get classSchedule IDs for that batch
		if (batchIdFilter) {
			const batchSchedules = await db
				.select({ id: classSchedules.id })
				.from(classSchedules)
				.where(eq(classSchedules.batchId, batchIdFilter));
			const scheduleIds = batchSchedules.map((s) => s.id);
			if (scheduleIds.length === 0) {
				return c.json({ data: [] });
			}
			conditions.push(inArray(attendance.classScheduleId, scheduleIds));
		}

		const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

		const reportRows = await db
			.select({
				studentId: attendance.studentId,
				studentName: users.fullName,
				totalClasses: sql<number>`count(*)::int`,
				present: sql<number>`count(*) filter (where ${attendance.status} = 'present')::int`,
				absent: sql<number>`count(*) filter (where ${attendance.status} = 'absent')::int`,
				late: sql<number>`count(*) filter (where ${attendance.status} = 'late')::int`,
			})
			.from(attendance)
			.innerJoin(users, eq(attendance.studentId, users.id))
			.innerJoin(classSchedules, eq(attendance.classScheduleId, classSchedules.id))
			.where(whereClause)
			.groupBy(attendance.studentId, users.fullName)
			.orderBy(users.fullName);

		const data = reportRows.map((row) => ({
			studentId: row.studentId,
			studentName: row.studentName,
			totalClasses: row.totalClasses,
			present: row.present,
			absent: row.absent,
			late: row.late,
			percentage:
				row.totalClasses > 0
					? Math.round(((row.present + row.late) / row.totalClasses) * 100)
					: 0,
		}));

		return c.json({ data });
	} catch (error) {
		console.error("Error fetching attendance report:", error);
		return c.json({ error: "Failed to fetch attendance report" }, 500);
	}
});

export default app;
