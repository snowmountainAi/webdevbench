import { pgTable, unique, serial, text, timestamp, uuid, boolean, index, foreignKey, integer, check, time, date, numeric, pgEnum } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const attendanceStatus = pgEnum("attendance_status", ['present', 'absent', 'late'])
export const dayOfWeek = pgEnum("day_of_week", ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'])
export const examType = pgEnum("exam_type", ['JEE', 'NEET'])
export const feeStatus = pgEnum("fee_status", ['pending', 'paid', 'overdue', 'partially_paid'])
export const notificationType = pgEnum("notification_type", ['attendance', 'fee', 'score', 'general'])
export const testStatus = pgEnum("test_status", ['draft', 'finalized'])
export const userRole = pgEnum("user_role", ['superadmin', 'admin', 'teacher', 'student', 'parent'])
export const userStatus = pgEnum("user_status", ['active', 'pending', 'suspended', 'rejected'])


export const migrations = pgTable("_migrations", {
	id: serial().primaryKey().notNull(),
	filename: text().notNull(),
	appliedAt: timestamp("applied_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("_migrations_filename_key").on(table.filename),
]);

export const branches = pgTable("branches", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	address: text(),
	city: text().default('Bangalore'),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});

export const users = pgTable("users", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	email: text().notNull(),
	qbUserId: text("qb_user_id"),
	role: userRole().notNull(),
	status: userStatus().default('pending').notNull(),
	fullName: text("full_name"),
	phone: text(),
	branchId: uuid("branch_id"),
	avatarUrl: text("avatar_url"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_users_branch_id").using("btree", table.branchId.asc().nullsLast().op("uuid_ops")),
	index("idx_users_email").using("btree", table.email.asc().nullsLast().op("text_ops")),
	index("idx_users_role").using("btree", table.role.asc().nullsLast().op("enum_ops")),
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "users_branch_id_fkey"
		}),
	unique("users_email_key").on(table.email),
]);

export const subjects = pgTable("subjects", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	examType: examType("exam_type").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});

export const rooms = pgTable("rooms", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	branchId: uuid("branch_id").notNull(),
	capacity: integer(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "rooms_branch_id_fkey"
		}),
]);

export const batches = pgTable("batches", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	branchId: uuid("branch_id").notNull(),
	subjectId: uuid("subject_id").notNull(),
	teacherId: uuid("teacher_id").notNull(),
	examType: examType("exam_type").notNull(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_batches_branch_id").using("btree", table.branchId.asc().nullsLast().op("uuid_ops")),
	index("idx_batches_teacher_id").using("btree", table.teacherId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "batches_branch_id_fkey"
		}),
	foreignKey({
			columns: [table.subjectId],
			foreignColumns: [subjects.id],
			name: "batches_subject_id_fkey"
		}),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [users.id],
			name: "batches_teacher_id_fkey"
		}),
]);

export const batchStudents = pgTable("batch_students", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	batchId: uuid("batch_id").notNull(),
	studentId: uuid("student_id").notNull(),
	enrolledAt: timestamp("enrolled_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_batch_students_batch_id").using("btree", table.batchId.asc().nullsLast().op("uuid_ops")),
	index("idx_batch_students_student_id").using("btree", table.studentId.asc().nullsLast().op("uuid_ops")),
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
	unique("batch_students_batch_student_unique").on(table.batchId, table.studentId),
]);

export const parentStudent = pgTable("parent_student", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	parentId: uuid("parent_id").notNull(),
	studentId: uuid("student_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [users.id],
			name: "parent_student_parent_id_fkey"
		}),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "parent_student_student_id_fkey"
		}),
	unique("parent_student_parent_student_unique").on(table.parentId, table.studentId),
]);

export const classSchedules = pgTable("class_schedules", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	batchId: uuid("batch_id").notNull(),
	roomId: uuid("room_id").notNull(),
	teacherId: uuid("teacher_id").notNull(),
	branchId: uuid("branch_id").notNull(),
	subjectId: uuid("subject_id").notNull(),
	dayOfWeek: dayOfWeek("day_of_week").notNull(),
	startTime: time("start_time").notNull(),
	endTime: time("end_time").notNull(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_class_schedules_batch_id").using("btree", table.batchId.asc().nullsLast().op("uuid_ops")),
	index("idx_class_schedules_branch_id").using("btree", table.branchId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "class_schedules_batch_id_fkey"
		}),
	foreignKey({
			columns: [table.roomId],
			foreignColumns: [rooms.id],
			name: "class_schedules_room_id_fkey"
		}),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [users.id],
			name: "class_schedules_teacher_id_fkey"
		}),
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "class_schedules_branch_id_fkey"
		}),
	foreignKey({
			columns: [table.subjectId],
			foreignColumns: [subjects.id],
			name: "class_schedules_subject_id_fkey"
		}),
	unique("class_schedules_room_conflict").on(table.roomId, table.dayOfWeek, table.startTime, table.endTime),
	unique("class_schedules_teacher_conflict").on(table.teacherId, table.dayOfWeek, table.startTime, table.endTime),
	check("class_schedules_time_check", sql`end_time > start_time`),
]);

export const attendance = pgTable("attendance", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	classScheduleId: uuid("class_schedule_id").notNull(),
	studentId: uuid("student_id").notNull(),
	teacherId: uuid("teacher_id").notNull(),
	date: date().notNull(),
	status: attendanceStatus().notNull(),
	markedAt: timestamp("marked_at", { mode: 'string' }).defaultNow(),
	isLocked: boolean("is_locked").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_attendance_class_schedule_id").using("btree", table.classScheduleId.asc().nullsLast().op("uuid_ops")),
	index("idx_attendance_date").using("btree", table.date.asc().nullsLast().op("date_ops")),
	index("idx_attendance_student_id").using("btree", table.studentId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.classScheduleId],
			foreignColumns: [classSchedules.id],
			name: "attendance_class_schedule_id_fkey"
		}),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "attendance_student_id_fkey"
		}),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [users.id],
			name: "attendance_teacher_id_fkey"
		}),
	unique("attendance_schedule_student_date_unique").on(table.classScheduleId, table.studentId, table.date),
]);

export const tests = pgTable("tests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	batchId: uuid("batch_id").notNull(),
	subjectId: uuid("subject_id").notNull(),
	teacherId: uuid("teacher_id").notNull(),
	name: text().notNull(),
	maxMarks: integer("max_marks").notNull(),
	testDate: date("test_date").notNull(),
	status: testStatus().default('draft').notNull(),
	questionPaperKey: text("question_paper_key"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_tests_batch_id").using("btree", table.batchId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "tests_batch_id_fkey"
		}),
	foreignKey({
			columns: [table.subjectId],
			foreignColumns: [subjects.id],
			name: "tests_subject_id_fkey"
		}),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [users.id],
			name: "tests_teacher_id_fkey"
		}),
]);

export const testScores = pgTable("test_scores", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	testId: uuid("test_id").notNull(),
	studentId: uuid("student_id").notNull(),
	marksObtained: numeric("marks_obtained").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_test_scores_student_id").using("btree", table.studentId.asc().nullsLast().op("uuid_ops")),
	index("idx_test_scores_test_id").using("btree", table.testId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.testId],
			foreignColumns: [tests.id],
			name: "test_scores_test_id_fkey"
		}),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "test_scores_student_id_fkey"
		}),
	unique("test_scores_test_student_unique").on(table.testId, table.studentId),
]);

export const fees = pgTable("fees", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	studentId: uuid("student_id").notNull(),
	branchId: uuid("branch_id").notNull(),
	amount: numeric().notNull(),
	dueDate: date("due_date").notNull(),
	status: feeStatus().default('pending').notNull(),
	month: integer().notNull(),
	year: integer().notNull(),
	paidAt: timestamp("paid_at", { mode: 'string' }),
	markedBy: uuid("marked_by"),
	notes: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_fees_status").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	index("idx_fees_student_id").using("btree", table.studentId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [users.id],
			name: "fees_student_id_fkey"
		}),
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "fees_branch_id_fkey"
		}),
	foreignKey({
			columns: [table.markedBy],
			foreignColumns: [users.id],
			name: "fees_marked_by_fkey"
		}),
]);

export const studyMaterials = pgTable("study_materials", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	batchId: uuid("batch_id").notNull(),
	subjectId: uuid("subject_id").notNull(),
	teacherId: uuid("teacher_id").notNull(),
	title: text().notNull(),
	description: text(),
	fileKey: text("file_key").notNull(),
	fileName: text("file_name").notNull(),
	fileType: text("file_type").notNull(),
	fileSize: integer("file_size"),
	topic: text().notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_study_materials_batch_id").using("btree", table.batchId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "study_materials_batch_id_fkey"
		}),
	foreignKey({
			columns: [table.subjectId],
			foreignColumns: [subjects.id],
			name: "study_materials_subject_id_fkey"
		}),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [users.id],
			name: "study_materials_teacher_id_fkey"
		}),
]);

export const messages = pgTable("messages", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	senderId: uuid("sender_id").notNull(),
	receiverId: uuid("receiver_id").notNull(),
	content: text().notNull(),
	isRead: boolean("is_read").default(false),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_messages_receiver_id").using("btree", table.receiverId.asc().nullsLast().op("uuid_ops")),
	index("idx_messages_sender_id").using("btree", table.senderId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.senderId],
			foreignColumns: [users.id],
			name: "messages_sender_id_fkey"
		}),
	foreignKey({
			columns: [table.receiverId],
			foreignColumns: [users.id],
			name: "messages_receiver_id_fkey"
		}),
]);

export const notifications = pgTable("notifications", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	type: notificationType().notNull(),
	title: text().notNull(),
	message: text().notNull(),
	isRead: boolean("is_read").default(false),
	referenceId: uuid("reference_id"),
	referenceType: text("reference_type"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_notifications_is_read").using("btree", table.isRead.asc().nullsLast().op("bool_ops")),
	index("idx_notifications_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "notifications_user_id_fkey"
		}),
]);
