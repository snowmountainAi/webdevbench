import { relations } from "drizzle-orm/relations";
import { batches, attendance, users, notifications, assignments, branches, batchStudents, batchTeachers, parentStudents, assignmentSubmissions, tests, testScores, studentFees, feePlans, doubts, doubtReplies, announcements } from "./schema.ts";

export const attendanceRelations = relations(attendance, ({one}) => ({
	batch: one(batches, {
		fields: [attendance.batchId],
		references: [batches.id]
	}),
	user_studentId: one(users, {
		fields: [attendance.studentId],
		references: [users.id],
		relationName: "attendance_studentId_users_id"
	}),
	user_markedBy: one(users, {
		fields: [attendance.markedBy],
		references: [users.id],
		relationName: "attendance_markedBy_users_id"
	}),
}));

export const batchesRelations = relations(batches, ({one, many}) => ({
	attendances: many(attendance),
	assignments: many(assignments),
	branch: one(branches, {
		fields: [batches.branchId],
		references: [branches.id]
	}),
	batchStudents: many(batchStudents),
	batchTeachers: many(batchTeachers),
	tests: many(tests),
	doubts: many(doubts),
}));

export const usersRelations = relations(users, ({one, many}) => ({
	attendances_studentId: many(attendance, {
		relationName: "attendance_studentId_users_id"
	}),
	attendances_markedBy: many(attendance, {
		relationName: "attendance_markedBy_users_id"
	}),
	notifications: many(notifications),
	assignments: many(assignments),
	branch: one(branches, {
		fields: [users.branchId],
		references: [branches.id]
	}),
	batchStudents: many(batchStudents),
	batchTeachers: many(batchTeachers),
	parentStudents_parentId: many(parentStudents, {
		relationName: "parentStudents_parentId_users_id"
	}),
	parentStudents_studentId: many(parentStudents, {
		relationName: "parentStudents_studentId_users_id"
	}),
	assignmentSubmissions: many(assignmentSubmissions),
	tests: many(tests),
	testScores: many(testScores),
	studentFees: many(studentFees),
	doubts_studentId: many(doubts, {
		relationName: "doubts_studentId_users_id"
	}),
	doubts_resolvedBy: many(doubts, {
		relationName: "doubts_resolvedBy_users_id"
	}),
	doubtReplies: many(doubtReplies),
	announcements: many(announcements),
}));

export const notificationsRelations = relations(notifications, ({one}) => ({
	user: one(users, {
		fields: [notifications.userId],
		references: [users.id]
	}),
}));

export const assignmentsRelations = relations(assignments, ({one, many}) => ({
	batch: one(batches, {
		fields: [assignments.batchId],
		references: [batches.id]
	}),
	user: one(users, {
		fields: [assignments.teacherId],
		references: [users.id]
	}),
	assignmentSubmissions: many(assignmentSubmissions),
}));

export const branchesRelations = relations(branches, ({many}) => ({
	users: many(users),
	batches: many(batches),
}));

export const batchStudentsRelations = relations(batchStudents, ({one}) => ({
	batch: one(batches, {
		fields: [batchStudents.batchId],
		references: [batches.id]
	}),
	user: one(users, {
		fields: [batchStudents.studentId],
		references: [users.id]
	}),
}));

export const batchTeachersRelations = relations(batchTeachers, ({one}) => ({
	batch: one(batches, {
		fields: [batchTeachers.batchId],
		references: [batches.id]
	}),
	user: one(users, {
		fields: [batchTeachers.teacherId],
		references: [users.id]
	}),
}));

export const parentStudentsRelations = relations(parentStudents, ({one}) => ({
	user_parentId: one(users, {
		fields: [parentStudents.parentId],
		references: [users.id],
		relationName: "parentStudents_parentId_users_id"
	}),
	user_studentId: one(users, {
		fields: [parentStudents.studentId],
		references: [users.id],
		relationName: "parentStudents_studentId_users_id"
	}),
}));

export const assignmentSubmissionsRelations = relations(assignmentSubmissions, ({one}) => ({
	assignment: one(assignments, {
		fields: [assignmentSubmissions.assignmentId],
		references: [assignments.id]
	}),
	user: one(users, {
		fields: [assignmentSubmissions.studentId],
		references: [users.id]
	}),
}));

export const testsRelations = relations(tests, ({one, many}) => ({
	batch: one(batches, {
		fields: [tests.batchId],
		references: [batches.id]
	}),
	user: one(users, {
		fields: [tests.teacherId],
		references: [users.id]
	}),
	testScores: many(testScores),
}));

export const testScoresRelations = relations(testScores, ({one}) => ({
	test: one(tests, {
		fields: [testScores.testId],
		references: [tests.id]
	}),
	user: one(users, {
		fields: [testScores.studentId],
		references: [users.id]
	}),
}));

export const studentFeesRelations = relations(studentFees, ({one}) => ({
	user: one(users, {
		fields: [studentFees.studentId],
		references: [users.id]
	}),
	feePlan: one(feePlans, {
		fields: [studentFees.feePlanId],
		references: [feePlans.id]
	}),
}));

export const feePlansRelations = relations(feePlans, ({many}) => ({
	studentFees: many(studentFees),
}));

export const doubtsRelations = relations(doubts, ({one, many}) => ({
	batch: one(batches, {
		fields: [doubts.batchId],
		references: [batches.id]
	}),
	user_studentId: one(users, {
		fields: [doubts.studentId],
		references: [users.id],
		relationName: "doubts_studentId_users_id"
	}),
	user_resolvedBy: one(users, {
		fields: [doubts.resolvedBy],
		references: [users.id],
		relationName: "doubts_resolvedBy_users_id"
	}),
	doubtReplies: many(doubtReplies),
}));

export const doubtRepliesRelations = relations(doubtReplies, ({one}) => ({
	doubt: one(doubts, {
		fields: [doubtReplies.doubtId],
		references: [doubts.id]
	}),
	user: one(users, {
		fields: [doubtReplies.userId],
		references: [users.id]
	}),
}));

export const announcementsRelations = relations(announcements, ({one}) => ({
	user: one(users, {
		fields: [announcements.createdBy],
		references: [users.id]
	}),
}));