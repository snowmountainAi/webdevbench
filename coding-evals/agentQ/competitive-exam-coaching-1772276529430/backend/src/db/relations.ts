import { relations } from "drizzle-orm/relations";
import { branches, users, rooms, batches, subjects, batchStudents, parentStudent, classSchedules, attendance, tests, testScores, fees, studyMaterials, messages, notifications } from "./schema.ts";

export const usersRelations = relations(users, ({one, many}) => ({
	branch: one(branches, {
		fields: [users.branchId],
		references: [branches.id]
	}),
	batches: many(batches),
	batchStudents: many(batchStudents),
	parentStudents_parentId: many(parentStudent, {
		relationName: "parentStudent_parentId_users_id"
	}),
	parentStudents_studentId: many(parentStudent, {
		relationName: "parentStudent_studentId_users_id"
	}),
	classSchedules: many(classSchedules),
	attendances_studentId: many(attendance, {
		relationName: "attendance_studentId_users_id"
	}),
	attendances_teacherId: many(attendance, {
		relationName: "attendance_teacherId_users_id"
	}),
	tests: many(tests),
	testScores: many(testScores),
	fees_studentId: many(fees, {
		relationName: "fees_studentId_users_id"
	}),
	fees_markedBy: many(fees, {
		relationName: "fees_markedBy_users_id"
	}),
	studyMaterials: many(studyMaterials),
	messages_senderId: many(messages, {
		relationName: "messages_senderId_users_id"
	}),
	messages_receiverId: many(messages, {
		relationName: "messages_receiverId_users_id"
	}),
	notifications: many(notifications),
}));

export const branchesRelations = relations(branches, ({many}) => ({
	users: many(users),
	rooms: many(rooms),
	batches: many(batches),
	classSchedules: many(classSchedules),
	fees: many(fees),
}));

export const roomsRelations = relations(rooms, ({one, many}) => ({
	branch: one(branches, {
		fields: [rooms.branchId],
		references: [branches.id]
	}),
	classSchedules: many(classSchedules),
}));

export const batchesRelations = relations(batches, ({one, many}) => ({
	branch: one(branches, {
		fields: [batches.branchId],
		references: [branches.id]
	}),
	subject: one(subjects, {
		fields: [batches.subjectId],
		references: [subjects.id]
	}),
	user: one(users, {
		fields: [batches.teacherId],
		references: [users.id]
	}),
	batchStudents: many(batchStudents),
	classSchedules: many(classSchedules),
	tests: many(tests),
	studyMaterials: many(studyMaterials),
}));

export const subjectsRelations = relations(subjects, ({many}) => ({
	batches: many(batches),
	classSchedules: many(classSchedules),
	tests: many(tests),
	studyMaterials: many(studyMaterials),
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

export const parentStudentRelations = relations(parentStudent, ({one}) => ({
	user_parentId: one(users, {
		fields: [parentStudent.parentId],
		references: [users.id],
		relationName: "parentStudent_parentId_users_id"
	}),
	user_studentId: one(users, {
		fields: [parentStudent.studentId],
		references: [users.id],
		relationName: "parentStudent_studentId_users_id"
	}),
}));

export const classSchedulesRelations = relations(classSchedules, ({one, many}) => ({
	batch: one(batches, {
		fields: [classSchedules.batchId],
		references: [batches.id]
	}),
	room: one(rooms, {
		fields: [classSchedules.roomId],
		references: [rooms.id]
	}),
	user: one(users, {
		fields: [classSchedules.teacherId],
		references: [users.id]
	}),
	branch: one(branches, {
		fields: [classSchedules.branchId],
		references: [branches.id]
	}),
	subject: one(subjects, {
		fields: [classSchedules.subjectId],
		references: [subjects.id]
	}),
	attendances: many(attendance),
}));

export const attendanceRelations = relations(attendance, ({one}) => ({
	classSchedule: one(classSchedules, {
		fields: [attendance.classScheduleId],
		references: [classSchedules.id]
	}),
	user_studentId: one(users, {
		fields: [attendance.studentId],
		references: [users.id],
		relationName: "attendance_studentId_users_id"
	}),
	user_teacherId: one(users, {
		fields: [attendance.teacherId],
		references: [users.id],
		relationName: "attendance_teacherId_users_id"
	}),
}));

export const testsRelations = relations(tests, ({one, many}) => ({
	batch: one(batches, {
		fields: [tests.batchId],
		references: [batches.id]
	}),
	subject: one(subjects, {
		fields: [tests.subjectId],
		references: [subjects.id]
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

export const feesRelations = relations(fees, ({one}) => ({
	user_studentId: one(users, {
		fields: [fees.studentId],
		references: [users.id],
		relationName: "fees_studentId_users_id"
	}),
	branch: one(branches, {
		fields: [fees.branchId],
		references: [branches.id]
	}),
	user_markedBy: one(users, {
		fields: [fees.markedBy],
		references: [users.id],
		relationName: "fees_markedBy_users_id"
	}),
}));

export const studyMaterialsRelations = relations(studyMaterials, ({one}) => ({
	batch: one(batches, {
		fields: [studyMaterials.batchId],
		references: [batches.id]
	}),
	subject: one(subjects, {
		fields: [studyMaterials.subjectId],
		references: [subjects.id]
	}),
	user: one(users, {
		fields: [studyMaterials.teacherId],
		references: [users.id]
	}),
}));

export const messagesRelations = relations(messages, ({one}) => ({
	user_senderId: one(users, {
		fields: [messages.senderId],
		references: [users.id],
		relationName: "messages_senderId_users_id"
	}),
	user_receiverId: one(users, {
		fields: [messages.receiverId],
		references: [users.id],
		relationName: "messages_receiverId_users_id"
	}),
}));

export const notificationsRelations = relations(notifications, ({one}) => ({
	user: one(users, {
		fields: [notifications.userId],
		references: [users.id]
	}),
}));