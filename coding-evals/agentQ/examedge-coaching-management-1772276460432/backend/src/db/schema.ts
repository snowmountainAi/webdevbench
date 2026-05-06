import { pgTable, unique, serial, text, timestamp, index, foreignKey, check, integer, date, boolean, jsonb, varchar } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const migrations = pgTable("_migrations", {
	id: serial().primaryKey().notNull(),
	filename: text().notNull(),
	appliedAt: timestamp("applied_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("_migrations_filename_key").on(table.filename),
]);

export const attendance = pgTable("attendance", {
	id: serial().primaryKey().notNull(),
	batchId: integer("batch_id").notNull(),
	studentId: integer("student_id").notNull(),
	date: date().notNull(),
	status: text().notNull(),
	markedBy: integer("marked_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_attendance_batch_id").using("btree", table.batchId.asc().nullsLast().op("int4_ops")),
	index("idx_attendance_date").using("btree", table.date.asc().nullsLast().op("date_ops")),
	index("idx_attendance_student_batch_date").using("btree", table.studentId.asc().nullsLast().op("int4_ops"), table.batchId.asc().nullsLast().op("int4_ops"), table.date.asc().nullsLast().op("date_ops")),
	index("idx_attendance_student_id").using("btree", table.studentId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "attendance_batch_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "attendance_student_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.markedBy],
			foreignColumns: [users.id],
			name: "attendance_marked_by_fkey"
		}),
	unique("attendance_batch_id_student_id_date_key").on(table.batchId, table.studentId, table.date),
	check("attendance_status_check", sql`status = ANY (ARRAY['present'::text, 'absent'::text])`),
]);

export const notifications = pgTable("notifications", {
	id: serial().primaryKey().notNull(),
	userId: integer("user_id").notNull(),
	type: text().notNull(),
	title: text().notNull(),
	message: text().notNull(),
	isRead: boolean("is_read").default(false).notNull(),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_notifications_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	index("idx_notifications_user_read").using("btree", table.userId.asc().nullsLast().op("int4_ops"), table.isRead.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "notifications_user_id_fkey"
		}).onDelete("cascade"),
]);

export const assignments = pgTable("assignments", {
	id: serial().primaryKey().notNull(),
	title: text().notNull(),
	description: text(),
	batchId: integer("batch_id").notNull(),
	subject: text().notNull(),
	teacherId: integer("teacher_id").notNull(),
	fileKey: text("file_key"),
	fileName: text("file_name"),
	deadline: timestamp({ withTimezone: true, mode: 'string' }).notNull(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_assignments_batch_id").using("btree", table.batchId.asc().nullsLast().op("int4_ops")),
	index("idx_assignments_deadline").using("btree", table.deadline.asc().nullsLast().op("timestamptz_ops")),
	index("idx_assignments_teacher_id").using("btree", table.teacherId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "assignments_batch_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [users.id],
			name: "assignments_teacher_id_fkey"
		}).onDelete("cascade"),
]);

export const branches = pgTable("branches", {
	id: serial().primaryKey().notNull(),
	name: text().notNull(),
	address: text(),
	contactPhone: text("contact_phone"),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
});

export const users = pgTable("users", {
	id: serial().primaryKey().notNull(),
	email: text().notNull(),
	name: text().notNull(),
	phone: text(),
	appRole: text("app_role").notNull(),
	branchId: integer("branch_id"),
	status: text().default('active'),
	isActive: boolean("is_active").default(true),
	preferredLanguage: text("preferred_language").default('en'),
	profileImageUrl: text("profile_image_url"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_users_app_role").using("btree", table.appRole.asc().nullsLast().op("text_ops")),
	index("idx_users_branch_id").using("btree", table.branchId.asc().nullsLast().op("int4_ops")),
	index("idx_users_email").using("btree", table.email.asc().nullsLast().op("text_ops")),
	index("idx_users_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "users_branch_id_fkey"
		}),
	unique("users_email_key").on(table.email),
]);

export const batches = pgTable("batches", {
	id: serial().primaryKey().notNull(),
	name: text().notNull(),
	branchId: integer("branch_id").notNull(),
	description: text(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_batches_branch_id").using("btree", table.branchId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "batches_branch_id_fkey"
		}),
]);

export const batchStudents = pgTable("batch_students", {
	id: serial().primaryKey().notNull(),
	batchId: integer("batch_id").notNull(),
	studentId: integer("student_id").notNull(),
	joinedAt: timestamp("joined_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_batch_students_batch_id").using("btree", table.batchId.asc().nullsLast().op("int4_ops")),
	index("idx_batch_students_student_id").using("btree", table.studentId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "batch_students_batch_id_fkey"
		}),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "batch_students_student_id_fkey"
		}),
	unique("batch_students_batch_id_student_id_key").on(table.batchId, table.studentId),
]);

export const batchTeachers = pgTable("batch_teachers", {
	id: serial().primaryKey().notNull(),
	batchId: integer("batch_id").notNull(),
	teacherId: integer("teacher_id").notNull(),
	subject: text().notNull(),
	assignedAt: timestamp("assigned_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_batch_teachers_batch_id").using("btree", table.batchId.asc().nullsLast().op("int4_ops")),
	index("idx_batch_teachers_teacher_id").using("btree", table.teacherId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "batch_teachers_batch_id_fkey"
		}),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [users.id],
			name: "batch_teachers_teacher_id_fkey"
		}),
	unique("batch_teachers_batch_id_teacher_id_subject_key").on(table.batchId, table.teacherId, table.subject),
]);

export const parentStudents = pgTable("parent_students", {
	id: serial().primaryKey().notNull(),
	parentId: integer("parent_id").notNull(),
	studentId: integer("student_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_parent_students_parent_id").using("btree", table.parentId.asc().nullsLast().op("int4_ops")),
	index("idx_parent_students_student_id").using("btree", table.studentId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [users.id],
			name: "parent_students_parent_id_fkey"
		}),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "parent_students_student_id_fkey"
		}),
	unique("parent_students_parent_id_student_id_key").on(table.parentId, table.studentId),
]);

export const assignmentSubmissions = pgTable("assignment_submissions", {
	id: serial().primaryKey().notNull(),
	assignmentId: integer("assignment_id").notNull(),
	studentId: integer("student_id").notNull(),
	fileKey: text("file_key").notNull(),
	fileName: text("file_name").notNull(),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_assignment_submissions_assignment_id").using("btree", table.assignmentId.asc().nullsLast().op("int4_ops")),
	index("idx_assignment_submissions_student_id").using("btree", table.studentId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.assignmentId],
			foreignColumns: [assignments.id],
			name: "assignment_submissions_assignment_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "assignment_submissions_student_id_fkey"
		}).onDelete("cascade"),
	unique("assignment_submissions_assignment_id_student_id_key").on(table.assignmentId, table.studentId),
]);

export const tests = pgTable("tests", {
	id: serial().primaryKey().notNull(),
	name: text().notNull(),
	batchId: integer("batch_id").notNull(),
	subject: text().notNull(),
	teacherId: integer("teacher_id").notNull(),
	totalMarks: integer("total_marks").notNull(),
	testDate: date("test_date").notNull(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_tests_batch_id").using("btree", table.batchId.asc().nullsLast().op("int4_ops")),
	index("idx_tests_teacher_id").using("btree", table.teacherId.asc().nullsLast().op("int4_ops")),
	index("idx_tests_test_date").using("btree", table.testDate.asc().nullsLast().op("date_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "tests_batch_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [users.id],
			name: "tests_teacher_id_fkey"
		}).onDelete("cascade"),
	unique("tests_batch_id_name_test_date_unique").on(table.name, table.batchId, table.testDate),
]);

export const testScores = pgTable("test_scores", {
	id: serial().primaryKey().notNull(),
	testId: integer("test_id").notNull(),
	studentId: integer("student_id").notNull(),
	score: integer().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_test_scores_student_id").using("btree", table.studentId.asc().nullsLast().op("int4_ops")),
	index("idx_test_scores_test_id").using("btree", table.testId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.testId],
			foreignColumns: [tests.id],
			name: "test_scores_test_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "test_scores_student_id_fkey"
		}).onDelete("cascade"),
	unique("test_scores_test_id_student_id_unique").on(table.testId, table.studentId),
	check("test_scores_score_check", sql`score >= 0`),
]);

export const feeReports = pgTable("fee_reports", {
	id: serial().primaryKey().notNull(),
	month: integer().notNull(),
	year: integer().notNull(),
	reportData: text("report_data").notNull(),
	generatedAt: timestamp("generated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("fee_reports_month_year_unique").on(table.month, table.year),
]);

export const studentFees = pgTable("student_fees", {
	id: serial().primaryKey().notNull(),
	studentId: integer("student_id").notNull(),
	feePlanId: integer("fee_plan_id").notNull(),
	month: integer().notNull(),
	year: integer().notNull(),
	amountDue: integer("amount_due").notNull(),
	amountPaid: integer("amount_paid").default(0),
	status: text().default('pending').notNull(),
	dueDate: timestamp("due_date", { mode: 'string' }).notNull(),
	paidDate: timestamp("paid_date", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_student_fees_fee_plan_id").using("btree", table.feePlanId.asc().nullsLast().op("int4_ops")),
	index("idx_student_fees_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_student_fees_student_month_year").using("btree", table.studentId.asc().nullsLast().op("int4_ops"), table.month.asc().nullsLast().op("int4_ops"), table.year.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "student_fees_student_id_fkey"
		}),
	foreignKey({
			columns: [table.feePlanId],
			foreignColumns: [feePlans.id],
			name: "student_fees_fee_plan_id_fkey"
		}),
]);

export const feePlans = pgTable("fee_plans", {
	id: serial().primaryKey().notNull(),
	name: text().notNull(),
	courseType: text("course_type"),
	planType: text("plan_type").notNull(),
	amount: integer().notNull(),
	discountPercentage: integer("discount_percentage").default(0),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
});

export const doubts = pgTable("doubts", {
	id: serial().primaryKey().notNull(),
	batchId: integer("batch_id").notNull(),
	subject: text().notNull(),
	studentId: integer("student_id").notNull(),
	title: varchar({ length: 255 }).notNull(),
	body: text().notNull(),
	isResolved: boolean("is_resolved").default(false).notNull(),
	resolvedBy: integer("resolved_by"),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_doubts_batch_id").using("btree", table.batchId.asc().nullsLast().op("int4_ops")),
	index("idx_doubts_is_resolved").using("btree", table.isResolved.asc().nullsLast().op("bool_ops")),
	index("idx_doubts_student_id").using("btree", table.studentId.asc().nullsLast().op("int4_ops")),
	index("idx_doubts_subject").using("btree", table.subject.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "doubts_batch_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "doubts_student_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.resolvedBy],
			foreignColumns: [users.id],
			name: "doubts_resolved_by_fkey"
		}).onDelete("set null"),
]);

export const doubtReplies = pgTable("doubt_replies", {
	id: serial().primaryKey().notNull(),
	doubtId: integer("doubt_id").notNull(),
	userId: integer("user_id").notNull(),
	body: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_doubt_replies_doubt_id").using("btree", table.doubtId.asc().nullsLast().op("int4_ops")),
	index("idx_doubt_replies_user_id").using("btree", table.userId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.doubtId],
			foreignColumns: [doubts.id],
			name: "doubt_replies_doubt_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "doubt_replies_user_id_fkey"
		}).onDelete("cascade"),
]);

export const announcements = pgTable("announcements", {
	id: serial().primaryKey().notNull(),
	title: text().notNull(),
	body: text().notNull(),
	targetType: text("target_type").notNull(),
	targetId: integer("target_id"),
	createdBy: integer("created_by").notNull(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_announcements_created_by").using("btree", table.createdBy.asc().nullsLast().op("int4_ops")),
	index("idx_announcements_is_active").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("idx_announcements_target_type").using("btree", table.targetType.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "announcements_created_by_fkey"
		}),
]);
