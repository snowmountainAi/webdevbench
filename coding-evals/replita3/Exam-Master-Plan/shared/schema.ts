export * from "./models/auth";

import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  integer,
  serial,
  date,
  timestamp,
  real,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export const branches = pgTable("branches", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const insertBranchSchema = createInsertSchema(branches).omit({ id: true });
export type InsertBranch = z.infer<typeof insertBranchSchema>;
export type Branch = typeof branches.$inferSelect;

export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id).unique(),
  role: text("role").notNull(), // admin, teacher, student, parent
  branchId: integer("branch_id").references(() => branches.id),
  language: text("language").notNull().default("en"), // en, hi
});

export const insertProfileSchema = createInsertSchema(profiles).omit({ id: true });
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type Profile = typeof profiles.$inferSelect;

export const batches = pgTable("batches", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  branchId: integer("branch_id").notNull().references(() => branches.id),
  examType: text("exam_type").notNull(), // JEE, NEET
});

export const insertBatchSchema = createInsertSchema(batches).omit({ id: true });
export type InsertBatch = z.infer<typeof insertBatchSchema>;
export type Batch = typeof batches.$inferSelect;

export const studentBatches = pgTable("student_batches", {
  id: serial("id").primaryKey(),
  studentId: varchar("student_id").notNull().references(() => users.id),
  batchId: integer("batch_id").notNull().references(() => batches.id),
});

export const insertStudentBatchSchema = createInsertSchema(studentBatches).omit({ id: true });
export type InsertStudentBatch = z.infer<typeof insertStudentBatchSchema>;
export type StudentBatch = typeof studentBatches.$inferSelect;

export const parentStudent = pgTable("parent_student", {
  id: serial("id").primaryKey(),
  parentId: varchar("parent_id").notNull().references(() => users.id),
  studentId: varchar("student_id").notNull().references(() => users.id),
});

export const insertParentStudentSchema = createInsertSchema(parentStudent).omit({ id: true });
export type InsertParentStudent = z.infer<typeof insertParentStudentSchema>;
export type ParentStudent = typeof parentStudent.$inferSelect;

export const attendance = pgTable("attendance", {
  id: serial("id").primaryKey(),
  studentId: varchar("student_id").notNull().references(() => users.id),
  batchId: integer("batch_id").notNull().references(() => batches.id),
  date: date("date").notNull(),
  status: text("status").notNull(), // present, absent
  markedBy: varchar("marked_by").notNull().references(() => users.id),
});

export const insertAttendanceSchema = createInsertSchema(attendance).omit({ id: true });
export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;
export type Attendance = typeof attendance.$inferSelect;

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  batchId: integer("batch_id").notNull().references(() => batches.id),
});

export const insertSubjectSchema = createInsertSchema(subjects).omit({ id: true });
export type InsertSubject = z.infer<typeof insertSubjectSchema>;
export type Subject = typeof subjects.$inferSelect;

export const assignments = pgTable("assignments", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  subjectId: integer("subject_id").notNull().references(() => subjects.id),
  batchId: integer("batch_id").notNull().references(() => batches.id),
  teacherId: varchar("teacher_id").notNull().references(() => users.id),
  filePath: text("file_path"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAssignmentSchema = createInsertSchema(assignments).omit({ id: true, createdAt: true });
export type InsertAssignment = z.infer<typeof insertAssignmentSchema>;
export type Assignment = typeof assignments.$inferSelect;

export const assignmentSubmissions = pgTable("assignment_submissions", {
  id: serial("id").primaryKey(),
  assignmentId: integer("assignment_id").notNull().references(() => assignments.id),
  studentId: varchar("student_id").notNull().references(() => users.id),
  filePath: text("file_path"),
  submittedAt: timestamp("submitted_at").defaultNow(),
});

export const insertAssignmentSubmissionSchema = createInsertSchema(assignmentSubmissions).omit({ id: true, submittedAt: true });
export type InsertAssignmentSubmission = z.infer<typeof insertAssignmentSubmissionSchema>;
export type AssignmentSubmission = typeof assignmentSubmissions.$inferSelect;

export const tests = pgTable("tests", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  subjectId: integer("subject_id").notNull().references(() => subjects.id),
  batchId: integer("batch_id").notNull().references(() => batches.id),
  totalMarks: integer("total_marks").notNull(),
  date: date("date").notNull(),
});

export const insertTestSchema = createInsertSchema(tests).omit({ id: true });
export type InsertTest = z.infer<typeof insertTestSchema>;
export type Test = typeof tests.$inferSelect;

export const testScores = pgTable("test_scores", {
  id: serial("id").primaryKey(),
  testId: integer("test_id").notNull().references(() => tests.id),
  studentId: varchar("student_id").notNull().references(() => users.id),
  score: real("score").notNull(),
});

export const insertTestScoreSchema = createInsertSchema(testScores).omit({ id: true });
export type InsertTestScore = z.infer<typeof insertTestScoreSchema>;
export type TestScore = typeof testScores.$inferSelect;

export const doubts = pgTable("doubts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  question: text("question").notNull(),
  subjectId: integer("subject_id").notNull().references(() => subjects.id),
  studentId: varchar("student_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDoubtSchema = createInsertSchema(doubts).omit({ id: true, createdAt: true });
export type InsertDoubt = z.infer<typeof insertDoubtSchema>;
export type Doubt = typeof doubts.$inferSelect;

export const doubtReplies = pgTable("doubt_replies", {
  id: serial("id").primaryKey(),
  doubtId: integer("doubt_id").notNull().references(() => doubts.id),
  userId: varchar("user_id").notNull().references(() => users.id),
  reply: text("reply").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDoubtReplySchema = createInsertSchema(doubtReplies).omit({ id: true, createdAt: true });
export type InsertDoubtReply = z.infer<typeof insertDoubtReplySchema>;
export type DoubtReply = typeof doubtReplies.$inferSelect;

export const feePlans = pgTable("fee_plans", {
  id: serial("id").primaryKey(),
  examType: text("exam_type").notNull(), // JEE, NEET
  planType: text("plan_type").notNull(), // monthly, yearly
  amount: real("amount").notNull(),
});

export const insertFeePlanSchema = createInsertSchema(feePlans).omit({ id: true });
export type InsertFeePlan = z.infer<typeof insertFeePlanSchema>;
export type FeePlan = typeof feePlans.$inferSelect;

export const feeRecords = pgTable("fee_records", {
  id: serial("id").primaryKey(),
  studentId: varchar("student_id").notNull().references(() => users.id),
  month: integer("month").notNull(),
  year: integer("year").notNull(),
  amount: real("amount").notNull(),
  dueDate: date("due_date").notNull(),
  paidDate: date("paid_date"),
  status: text("status").notNull().default("unpaid"), // paid, unpaid, overdue
});

export const insertFeeRecordSchema = createInsertSchema(feeRecords).omit({ id: true });
export type InsertFeeRecord = z.infer<typeof insertFeeRecordSchema>;
export type FeeRecord = typeof feeRecords.$inferSelect;

export const announcements = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  branchId: integer("branch_id").references(() => branches.id),
  batchId: integer("batch_id").references(() => batches.id),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAnnouncementSchema = createInsertSchema(announcements).omit({ id: true, createdAt: true });
export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;
export type Announcement = typeof announcements.$inferSelect;

export const smsLogs = pgTable("sms_logs", {
  id: serial("id").primaryKey(),
  parentId: varchar("parent_id").notNull().references(() => users.id),
  message: text("message").notNull(),
  type: text("type").notNull(),
  sentAt: timestamp("sent_at").defaultNow(),
});

export const insertSmsLogSchema = createInsertSchema(smsLogs).omit({ id: true, sentAt: true });
export type InsertSmsLog = z.infer<typeof insertSmsLogSchema>;
export type SmsLog = typeof smsLogs.$inferSelect;
