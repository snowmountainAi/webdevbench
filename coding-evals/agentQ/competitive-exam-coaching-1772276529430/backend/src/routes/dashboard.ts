import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import {
	users,
	branches,
	batches,
	batchStudents,
	classSchedules,
	attendance,
	tests,
	testScores,
	fees,
	subjects,
	rooms,
	parentStudent,
	messages,
} from "../db/schema.ts";
import { eq, and, sql, desc, count, inArray, asc, gte, lte } from "drizzle-orm";
import { getAuthUser } from "../middleware/auth.ts";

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

function toDateString(d: Date): string {
	const yyyy = d.getFullYear();
	const mm = String(d.getMonth() + 1).padStart(2, "0");
	const dd = String(d.getDate()).padStart(2, "0");
	return `${yyyy}-${mm}-${dd}`;
}

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// 1. GET /admin — Admin / Superadmin Dashboard
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/admin", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);

		if (role !== "admin" && role !== "superadmin") {
			return c.json({ error: "Forbidden: Admin or Superadmin role required" }, 403);
		}

		// Get admin's branchId for filtering
		let userBranchId: string | null = null;
		if (role === "admin") {
			const [adminUser] = await db
				.select({ branchId: users.branchId })
				.from(users)
				.where(eq(users.id, userId));
			userBranchId = adminUser?.branchId ?? null;
		}

		const today = toDateString(new Date());
		const now = new Date();
		const monthStr = String(now.getMonth() + 1).padStart(2, "0");
		const yearStr = String(now.getFullYear());
		const monthPrefix = `${yearStr}-${monthStr}`;

		// --- attendance_summary ---
		const branchFilterForAttendance = userBranchId
			? and(eq(attendance.date, today), eq(classSchedules.branchId, userBranchId))
			: eq(attendance.date, today);

		const attendanceRows = await db
			.select({
				todayTotal: count(),
				todayPresent: sql<number>`COUNT(*) FILTER (WHERE ${attendance.status} IN ('present', 'late'))`,
				todayAbsent: sql<number>`COUNT(*) FILTER (WHERE ${attendance.status} = 'absent')`,
			})
			.from(attendance)
			.leftJoin(classSchedules, eq(attendance.classScheduleId, classSchedules.id))
			.where(branchFilterForAttendance);

		const attRow = attendanceRows[0];
		const todayTotal = Number(attRow?.todayTotal) || 0;
		const todayPresent = Number(attRow?.todayPresent) || 0;
		const todayAbsent = Number(attRow?.todayAbsent) || 0;
		const attendancePercentage = todayTotal > 0 ? Math.round((todayPresent / todayTotal) * 100 * 100) / 100 : 0;

		const attendance_summary = {
			today_present: todayPresent,
			today_absent: todayAbsent,
			today_total: todayTotal,
			percentage: attendancePercentage,
		};

		// --- fee_summary ---
		// fees table has month/year integer columns, use those for filtering
		const currentMonth = now.getMonth() + 1;
		const currentYear = now.getFullYear();

		const feeFilter = userBranchId
			? and(eq(fees.month, currentMonth), eq(fees.year, currentYear), eq(fees.branchId, userBranchId))
			: and(eq(fees.month, currentMonth), eq(fees.year, currentYear));

		const feeRows = await db
			.select({
				total_billed: sql<number>`COALESCE(SUM(${fees.amount}::numeric), 0)`,
				total_collected: sql<number>`COALESCE(SUM(CASE WHEN ${fees.status} = 'paid' THEN ${fees.amount}::numeric ELSE 0 END), 0)`,
				total_pending: sql<number>`COALESCE(SUM(CASE WHEN ${fees.status} = 'pending' THEN ${fees.amount}::numeric ELSE 0 END), 0)`,
				total_overdue: sql<number>`COALESCE(SUM(CASE WHEN ${fees.status} = 'overdue' THEN ${fees.amount}::numeric ELSE 0 END), 0)`,
			})
			.from(fees)
			.where(feeFilter);

		const fRow = feeRows[0];
		const fee_summary = {
			total_billed: Number(fRow?.total_billed) || 0,
			total_collected: Number(fRow?.total_collected) || 0,
			total_pending: Number(fRow?.total_pending) || 0,
			total_overdue: Number(fRow?.total_overdue) || 0,
		};

		// --- student_count ---
		const studentFilter = userBranchId
			? and(eq(users.role, "student"), eq(users.status, "active"), eq(users.branchId, userBranchId))
			: and(eq(users.role, "student"), eq(users.status, "active"));

		const [studentCountRow] = await db
			.select({ count: count() })
			.from(users)
			.where(studentFilter);
		const student_count = Number(studentCountRow?.count) || 0;

		// --- teacher_count ---
		const teacherFilter = userBranchId
			? and(eq(users.role, "teacher"), eq(users.status, "active"), eq(users.branchId, userBranchId))
			: and(eq(users.role, "teacher"), eq(users.status, "active"));

		const [teacherCountRow] = await db
			.select({ count: count() })
			.from(users)
			.where(teacherFilter);
		const teacher_count = Number(teacherCountRow?.count) || 0;

		// --- active_batches ---
		const batchFilter = userBranchId
			? and(eq(batches.isActive, true), eq(batches.branchId, userBranchId))
			: eq(batches.isActive, true);

		const [batchCountRow] = await db
			.select({ count: count() })
			.from(batches)
			.where(batchFilter);
		const active_batches = Number(batchCountRow?.count) || 0;

		// --- pending_approvals ---
		const pendingFilter = userBranchId
			? and(eq(users.status, "pending"), eq(users.branchId, userBranchId))
			: eq(users.status, "pending");

		const [pendingRow] = await db
			.select({ count: count() })
			.from(users)
			.where(pendingFilter);
		const pending_approvals = Number(pendingRow?.count) || 0;

		// --- recent_activity ---
		const activityFilter = userBranchId
			? eq(users.branchId, userBranchId)
			: undefined;

		const recent_activity = await db
			.select({
				id: users.id,
				fullName: users.fullName,
				role: users.role,
				createdAt: users.createdAt,
			})
			.from(users)
			.where(activityFilter)
			.orderBy(desc(users.createdAt))
			.limit(10);

		return c.json({
			attendance_summary,
			fee_summary,
			student_count,
			teacher_count,
			active_batches,
			pending_approvals,
			recent_activity,
		});
	} catch (error) {
		console.error("Admin dashboard error:", error);
		return c.json({ error: "Failed to load admin dashboard" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. GET /teacher — Teacher Dashboard
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/teacher", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);

		if (role !== "teacher" && role !== "superadmin") {
			return c.json({ error: "Forbidden: Teacher role required" }, 403);
		}

		const todayDay = DAY_INDEX_MAP[new Date().getDay()];
		const today = toDateString(new Date());

		// --- today_classes ---
		const todayClasses = await db
			.select({
				scheduleId: classSchedules.id,
				batchName: batches.name,
				subjectName: subjects.name,
				roomName: rooms.name,
				startTime: classSchedules.startTime,
				endTime: classSchedules.endTime,
			})
			.from(classSchedules)
			.leftJoin(batches, eq(classSchedules.batchId, batches.id))
			.leftJoin(subjects, eq(classSchedules.subjectId, subjects.id))
			.leftJoin(rooms, eq(classSchedules.roomId, rooms.id))
			.where(
				and(
					eq(classSchedules.teacherId, userId),
					eq(classSchedules.dayOfWeek, todayDay),
					eq(classSchedules.isActive, true),
				),
			)
			.orderBy(asc(classSchedules.startTime));

		// --- pending_tasks ---
		// Get today's schedule IDs for this teacher
		const teacherScheduleIds = todayClasses.map((cls) => cls.scheduleId);

		let unmarkedAttendance = 0;
		if (teacherScheduleIds.length > 0) {
			// Count schedules that have NO attendance records for today
			const markedSchedules = await db
				.select({ classScheduleId: attendance.classScheduleId })
				.from(attendance)
				.where(
					and(
						inArray(attendance.classScheduleId, teacherScheduleIds),
						eq(attendance.date, today),
					),
				)
				.groupBy(attendance.classScheduleId);

			const markedIds = new Set(markedSchedules.map((r) => r.classScheduleId));
			unmarkedAttendance = teacherScheduleIds.filter((id) => !markedIds.has(id)).length;
		}

		const [draftTestsRow] = await db
			.select({ count: count() })
			.from(tests)
			.where(and(eq(tests.teacherId, userId), eq(tests.status, "draft")));
		const draftTests = Number(draftTestsRow?.count) || 0;

		const pending_tasks = {
			unmarked_attendance: unmarkedAttendance,
			draft_tests: draftTests,
		};

		// --- recent_test_results ---
		const recentTests = await db
			.select({
				testId: tests.id,
				testName: tests.name,
				subjectName: subjects.name,
				maxMarks: tests.maxMarks,
				testDate: tests.testDate,
			})
			.from(tests)
			.leftJoin(subjects, eq(tests.subjectId, subjects.id))
			.where(and(eq(tests.teacherId, userId), eq(tests.status, "finalized")))
			.orderBy(desc(tests.testDate))
			.limit(3);

		const recent_test_results = [];
		for (const t of recentTests) {
			const [avgRow] = await db
				.select({
					avgScore: sql<number>`COALESCE(AVG(${testScores.marksObtained}::numeric), 0)`,
				})
				.from(testScores)
				.where(eq(testScores.testId, t.testId));

			recent_test_results.push({
				testId: t.testId,
				testName: t.testName,
				subjectName: t.subjectName,
				averageScore: Math.round((Number(avgRow?.avgScore) || 0) * 100) / 100,
				maxMarks: t.maxMarks,
				testDate: t.testDate,
			});
		}

		// --- my_batches_summary ---
		const teacherBatches = await db
			.select({
				batchId: batches.id,
				batchName: batches.name,
				subjectName: subjects.name,
			})
			.from(batches)
			.leftJoin(subjects, eq(batches.subjectId, subjects.id))
			.where(and(eq(batches.teacherId, userId), eq(batches.isActive, true)));

		const my_batches_summary = [];
		for (const b of teacherBatches) {
			const [studentCountRow] = await db
				.select({ count: count() })
				.from(batchStudents)
				.where(eq(batchStudents.batchId, b.batchId));

			my_batches_summary.push({
				batchId: b.batchId,
				batchName: b.batchName,
				subjectName: b.subjectName,
				studentCount: Number(studentCountRow?.count) || 0,
			});
		}

		return c.json({
			today_classes: todayClasses,
			pending_tasks,
			recent_test_results,
			my_batches_summary,
		});
	} catch (error) {
		console.error("Teacher dashboard error:", error);
		return c.json({ error: "Failed to load teacher dashboard" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. GET /student — Student Dashboard
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/student", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);

		if (role !== "student" && role !== "superadmin") {
			return c.json({ error: "Forbidden: Student role required" }, 403);
		}

		const todayDay = DAY_INDEX_MAP[new Date().getDay()];
		const today = toDateString(new Date());
		const now = new Date();
		const monthStr = String(now.getMonth() + 1).padStart(2, "0");
		const yearStr = String(now.getFullYear());
		const monthPrefix = `${yearStr}-${monthStr}`;

		// Get student's batch IDs
		const enrolledBatches = await db
			.select({ batchId: batchStudents.batchId })
			.from(batchStudents)
			.where(eq(batchStudents.studentId, userId));

		const batchIds = enrolledBatches.map((b) => b.batchId);

		// --- today_classes ---
		let today_classes: any[] = [];
		if (batchIds.length > 0) {
			today_classes = await db
				.select({
					scheduleId: classSchedules.id,
					batchName: batches.name,
					subjectName: subjects.name,
					teacherName: users.fullName,
					roomName: rooms.name,
					startTime: classSchedules.startTime,
					endTime: classSchedules.endTime,
				})
				.from(classSchedules)
				.leftJoin(batches, eq(classSchedules.batchId, batches.id))
				.leftJoin(subjects, eq(classSchedules.subjectId, subjects.id))
				.leftJoin(users, eq(classSchedules.teacherId, users.id))
				.leftJoin(rooms, eq(classSchedules.roomId, rooms.id))
				.where(
					and(
						inArray(classSchedules.batchId, batchIds),
						eq(classSchedules.dayOfWeek, todayDay),
						eq(classSchedules.isActive, true),
					),
				)
				.orderBy(asc(classSchedules.startTime));
		}

		// --- recent_scores ---
		const recent_scores = await db
			.select({
				testId: tests.id,
				testName: tests.name,
				subjectName: subjects.name,
				marksObtained: testScores.marksObtained,
				maxMarks: tests.maxMarks,
			})
			.from(testScores)
			.innerJoin(tests, eq(testScores.testId, tests.id))
			.leftJoin(subjects, eq(tests.subjectId, subjects.id))
			.where(
				and(
					eq(testScores.studentId, userId),
					eq(tests.status, "finalized"),
				),
			)
			.orderBy(desc(tests.testDate))
			.limit(5);

		const recentScoresFormatted = recent_scores.map((s) => {
			const marks = Number(s.marksObtained) || 0;
			const max = Number(s.maxMarks) || 1;
			return {
				testId: s.testId,
				testName: s.testName,
				subjectName: s.subjectName,
				marksObtained: marks,
				maxMarks: s.maxMarks,
				percentage: Math.round((marks / max) * 100 * 100) / 100,
			};
		});

		// --- attendance_summary ---
		const attendanceRows = await db
			.select({
				total_classes: count(),
				present: sql<number>`COUNT(*) FILTER (WHERE ${attendance.status} IN ('present', 'late'))`,
				absent: sql<number>`COUNT(*) FILTER (WHERE ${attendance.status} = 'absent')`,
			})
			.from(attendance)
			.where(
				and(
					eq(attendance.studentId, userId),
					sql`${attendance.date}::text LIKE ${monthPrefix + "%"}`,
				),
			);

		const attRow = attendanceRows[0];
		const totalClasses = Number(attRow?.total_classes) || 0;
		const presentCount = Number(attRow?.present) || 0;
		const absentCount = Number(attRow?.absent) || 0;
		const attPercentage = totalClasses > 0 ? Math.round((presentCount / totalClasses) * 100 * 100) / 100 : 0;

		const attendance_summary = {
			total_classes: totalClasses,
			present: presentCount,
			absent: absentCount,
			percentage: attPercentage,
		};

		// --- upcoming_tests ---
		const sevenDaysLater = new Date(now);
		sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);
		const sevenDaysLaterStr = toDateString(sevenDaysLater);

		let upcoming_tests: any[] = [];
		if (batchIds.length > 0) {
			upcoming_tests = await db
				.select({
					testId: tests.id,
					testName: tests.name,
					subjectName: subjects.name,
					testDate: tests.testDate,
					maxMarks: tests.maxMarks,
				})
				.from(tests)
				.leftJoin(subjects, eq(tests.subjectId, subjects.id))
				.where(
					and(
						inArray(tests.batchId, batchIds),
						gte(tests.testDate, today),
						lte(tests.testDate, sevenDaysLaterStr),
					),
				)
				.orderBy(asc(tests.testDate));
		}

		return c.json({
			today_classes,
			recent_scores: recentScoresFormatted,
			attendance_summary,
			upcoming_tests,
		});
	} catch (error) {
		console.error("Student dashboard error:", error);
		return c.json({ error: "Failed to load student dashboard" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 4. GET /parent — Parent Dashboard
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/parent", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);

		if (role !== "parent" && role !== "superadmin") {
			return c.json({ error: "Forbidden: Parent role required" }, 403);
		}

		// Find linked children
		const linkedChildren = await db
			.select({
				studentId: parentStudent.studentId,
			})
			.from(parentStudent)
			.where(eq(parentStudent.parentId, userId));

		if (linkedChildren.length === 0) {
			return c.json({
				message: "No children linked to your account",
				children: [],
				data: null,
			});
		}

		const childId = linkedChildren[0].studentId;

		// --- child_info ---
		const [childUser] = await db
			.select({
				childId: users.id,
				childName: users.fullName,
				branchId: users.branchId,
			})
			.from(users)
			.where(eq(users.id, childId));

		let branchName: string | null = null;
		if (childUser?.branchId) {
			const [branchRow] = await db
				.select({ name: branches.name })
				.from(branches)
				.where(eq(branches.id, childUser.branchId));
			branchName = branchRow?.name ?? null;
		}

		const enrolledBatches = await db
			.select({ batchName: batches.name })
			.from(batchStudents)
			.leftJoin(batches, eq(batchStudents.batchId, batches.id))
			.where(eq(batchStudents.studentId, childId));

		const child_info = {
			childId: childUser?.childId,
			childName: childUser?.childName,
			branchName,
			batches: enrolledBatches.map((b) => b.batchName),
		};

		// --- recent_attendance ---
		const recent_attendance = await db
			.select({
				date: attendance.date,
				status: attendance.status,
				subjectName: subjects.name,
			})
			.from(attendance)
			.leftJoin(classSchedules, eq(attendance.classScheduleId, classSchedules.id))
			.leftJoin(subjects, eq(classSchedules.subjectId, subjects.id))
			.where(eq(attendance.studentId, childId))
			.orderBy(desc(attendance.date))
			.limit(7);

		// --- fee_status ---
		const feeRows = await db
			.select({
				outstanding_amount: sql<number>`COALESCE(SUM(${fees.amount}::numeric - COALESCE(0, 0)), 0)`,
				overdue_count: sql<number>`COUNT(*) FILTER (WHERE ${fees.status} = 'overdue')`,
			})
			.from(fees)
			.where(
				and(
					eq(fees.studentId, childId),
					sql`${fees.status} IN ('pending', 'overdue')`,
				),
			);

		// Get next due date for pending fees
		const [nextDueRow] = await db
			.select({ nextDue: sql<string>`MIN(${fees.dueDate})` })
			.from(fees)
			.where(
				and(
					eq(fees.studentId, childId),
					eq(fees.status, "pending"),
				),
			);

		const fRow = feeRows[0];
		const fee_status = {
			outstanding_amount: Number(fRow?.outstanding_amount) || 0,
			next_due_date: nextDueRow?.nextDue ?? null,
			overdue_count: Number(fRow?.overdue_count) || 0,
		};

		// --- recent_scores ---
		const recentScores = await db
			.select({
				testName: tests.name,
				subjectName: subjects.name,
				marksObtained: testScores.marksObtained,
				maxMarks: tests.maxMarks,
			})
			.from(testScores)
			.innerJoin(tests, eq(testScores.testId, tests.id))
			.leftJoin(subjects, eq(tests.subjectId, subjects.id))
			.where(
				and(
					eq(testScores.studentId, childId),
					eq(tests.status, "finalized"),
				),
			)
			.orderBy(desc(tests.testDate))
			.limit(5);

		const recent_scores = recentScores.map((s) => {
			const marks = Number(s.marksObtained) || 0;
			const max = Number(s.maxMarks) || 1;
			return {
				testName: s.testName,
				subjectName: s.subjectName,
				marksObtained: marks,
				maxMarks: s.maxMarks,
				percentage: Math.round((marks / max) * 100 * 100) / 100,
			};
		});

		// --- unread_messages ---
		const [unreadRow] = await db
			.select({ count: count() })
			.from(messages)
			.where(
				and(
					eq(messages.receiverId, userId),
					eq(messages.isRead, false),
				),
			);
		const unread_messages = { count: Number(unreadRow?.count) || 0 };

		return c.json({
			child_info,
			recent_attendance,
			fee_status,
			recent_scores,
			unread_messages,
		});
	} catch (error) {
		console.error("Parent dashboard error:", error);
		return c.json({ error: "Failed to load parent dashboard" }, 500);
	}
});

export default app;
