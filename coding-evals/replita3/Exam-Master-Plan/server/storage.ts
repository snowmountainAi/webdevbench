import {
  type User,
  type Profile, type InsertProfile,
  type Branch, type InsertBranch,
  type Batch, type InsertBatch,
  type StudentBatch, type InsertStudentBatch,
  type ParentStudent, type InsertParentStudent,
  type Attendance, type InsertAttendance,
  type Subject, type InsertSubject,
  type Assignment, type InsertAssignment,
  type AssignmentSubmission, type InsertAssignmentSubmission,
  type Test, type InsertTest,
  type TestScore, type InsertTestScore,
  type Doubt, type InsertDoubt,
  type DoubtReply, type InsertDoubtReply,
  type FeePlan, type InsertFeePlan,
  type FeeRecord, type InsertFeeRecord,
  type Announcement, type InsertAnnouncement,
  type SmsLog, type InsertSmsLog,
  users, profiles, branches, batches, studentBatches, parentStudent,
  attendance, subjects, assignments, assignmentSubmissions,
  tests, testScores, doubts, doubtReplies,
  feePlans, feeRecords, announcements, smsLogs,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, isNull, or, avg, count } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;

  getProfile(userId: string): Promise<Profile | undefined>;
  createProfile(profile: InsertProfile): Promise<Profile>;
  updateProfile(userId: string, data: Partial<InsertProfile>): Promise<Profile | undefined>;

  getBranches(): Promise<Branch[]>;
  createBranch(branch: InsertBranch): Promise<Branch>;

  getBatches(): Promise<Batch[]>;
  getBatchesByBranch(branchId: number): Promise<Batch[]>;
  getBatch(id: number): Promise<Batch | undefined>;
  createBatch(batch: InsertBatch): Promise<Batch>;
  updateBatch(id: number, data: Partial<InsertBatch>): Promise<Batch | undefined>;
  deleteBatch(id: number): Promise<void>;

  getStudentBatches(studentId: string): Promise<StudentBatch[]>;
  getBatchStudents(batchId: number): Promise<StudentBatch[]>;
  addStudentToBatch(sb: InsertStudentBatch): Promise<StudentBatch>;
  removeStudentFromBatch(studentId: string, batchId: number): Promise<void>;

  getParentStudentLinks(parentId: string): Promise<ParentStudent[]>;
  getStudentParents(studentId: string): Promise<ParentStudent[]>;
  linkParentStudent(ps: InsertParentStudent): Promise<ParentStudent>;

  getAttendanceByBatchAndDate(batchId: number, date: string): Promise<Attendance[]>;
  getAttendanceByStudent(studentId: string): Promise<Attendance[]>;
  markAttendance(att: InsertAttendance): Promise<Attendance>;
  getAttendanceByBatch(batchId: number): Promise<Attendance[]>;

  getSubjects(): Promise<Subject[]>;
  getSubjectsByBatch(batchId: number): Promise<Subject[]>;
  getSubject(id: number): Promise<Subject | undefined>;
  createSubject(subject: InsertSubject): Promise<Subject>;

  getAssignments(): Promise<Assignment[]>;
  getAssignmentsByBatch(batchId: number): Promise<Assignment[]>;
  getAssignment(id: number): Promise<Assignment | undefined>;
  createAssignment(assignment: InsertAssignment): Promise<Assignment>;
  updateAssignment(id: number, data: Partial<InsertAssignment>): Promise<Assignment | undefined>;
  deleteAssignment(id: number): Promise<void>;

  getSubmissionsByAssignment(assignmentId: number): Promise<AssignmentSubmission[]>;
  getSubmissionsByStudent(studentId: string): Promise<AssignmentSubmission[]>;
  createSubmission(sub: InsertAssignmentSubmission): Promise<AssignmentSubmission>;

  getTests(): Promise<Test[]>;
  getTestsByBatch(batchId: number): Promise<Test[]>;
  getTest(id: number): Promise<Test | undefined>;
  createTest(test: InsertTest): Promise<Test>;
  updateTest(id: number, data: Partial<InsertTest>): Promise<Test | undefined>;
  deleteTest(id: number): Promise<void>;

  getTestScoresByTest(testId: number): Promise<TestScore[]>;
  getTestScoresByStudent(studentId: string): Promise<TestScore[]>;
  createTestScore(score: InsertTestScore): Promise<TestScore>;
  updateTestScore(id: number, score: number): Promise<TestScore | undefined>;

  getDoubts(): Promise<Doubt[]>;
  getDoubtsBySubject(subjectId: number): Promise<Doubt[]>;
  getDoubtsByStudent(studentId: string): Promise<Doubt[]>;
  getDoubt(id: number): Promise<Doubt | undefined>;
  createDoubt(doubt: InsertDoubt): Promise<Doubt>;

  getDoubtReplies(doubtId: number): Promise<DoubtReply[]>;
  createDoubtReply(reply: InsertDoubtReply): Promise<DoubtReply>;

  getFeePlans(): Promise<FeePlan[]>;
  createFeePlan(plan: InsertFeePlan): Promise<FeePlan>;

  getFeeRecordsByStudent(studentId: string): Promise<FeeRecord[]>;
  getFeeRecords(): Promise<FeeRecord[]>;
  createFeeRecord(record: InsertFeeRecord): Promise<FeeRecord>;
  updateFeeRecord(id: number, data: Partial<InsertFeeRecord>): Promise<FeeRecord | undefined>;

  getAnnouncements(): Promise<Announcement[]>;
  getAnnouncementsByBranch(branchId: number | null): Promise<Announcement[]>;
  createAnnouncement(ann: InsertAnnouncement): Promise<Announcement>;

  createSmsLog(log: InsertSmsLog): Promise<SmsLog>;

  getProfilesByRole(role: string): Promise<Profile[]>;
  getProfilesByBranch(branchId: number): Promise<Profile[]>;
  getLeaderboard(): Promise<{ studentId: string; avgScore: number; totalTests: number }[]>;
  getBranchAttendanceAverage(branchId: number): Promise<number>;
  getFeeCollectionStats(): Promise<{ totalCollected: number; totalOutstanding: number }>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getProfile(userId: string): Promise<Profile | undefined> {
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId));
    return profile;
  }

  async createProfile(profile: InsertProfile): Promise<Profile> {
    const [created] = await db.insert(profiles).values(profile).returning();
    return created;
  }

  async updateProfile(userId: string, data: Partial<InsertProfile>): Promise<Profile | undefined> {
    const [updated] = await db.update(profiles).set(data).where(eq(profiles.userId, userId)).returning();
    return updated;
  }

  async getBranches(): Promise<Branch[]> {
    return db.select().from(branches);
  }

  async createBranch(branch: InsertBranch): Promise<Branch> {
    const [created] = await db.insert(branches).values(branch).returning();
    return created;
  }

  async getBatches(): Promise<Batch[]> {
    return db.select().from(batches);
  }

  async getBatchesByBranch(branchId: number): Promise<Batch[]> {
    return db.select().from(batches).where(eq(batches.branchId, branchId));
  }

  async getBatch(id: number): Promise<Batch | undefined> {
    const [batch] = await db.select().from(batches).where(eq(batches.id, id));
    return batch;
  }

  async createBatch(batch: InsertBatch): Promise<Batch> {
    const [created] = await db.insert(batches).values(batch).returning();
    return created;
  }

  async updateBatch(id: number, data: Partial<InsertBatch>): Promise<Batch | undefined> {
    const [updated] = await db.update(batches).set(data).where(eq(batches.id, id)).returning();
    return updated;
  }

  async deleteBatch(id: number): Promise<void> {
    await db.delete(batches).where(eq(batches.id, id));
  }

  async getStudentBatches(studentId: string): Promise<StudentBatch[]> {
    return db.select().from(studentBatches).where(eq(studentBatches.studentId, studentId));
  }

  async getBatchStudents(batchId: number): Promise<StudentBatch[]> {
    return db.select().from(studentBatches).where(eq(studentBatches.batchId, batchId));
  }

  async addStudentToBatch(sb: InsertStudentBatch): Promise<StudentBatch> {
    const [created] = await db.insert(studentBatches).values(sb).returning();
    return created;
  }

  async removeStudentFromBatch(studentId: string, batchId: number): Promise<void> {
    await db.delete(studentBatches).where(
      and(eq(studentBatches.studentId, studentId), eq(studentBatches.batchId, batchId))
    );
  }

  async getParentStudentLinks(parentId: string): Promise<ParentStudent[]> {
    return db.select().from(parentStudent).where(eq(parentStudent.parentId, parentId));
  }

  async getStudentParents(studentId: string): Promise<ParentStudent[]> {
    return db.select().from(parentStudent).where(eq(parentStudent.studentId, studentId));
  }

  async linkParentStudent(ps: InsertParentStudent): Promise<ParentStudent> {
    const [created] = await db.insert(parentStudent).values(ps).returning();
    return created;
  }

  async getAttendanceByBatchAndDate(batchId: number, date: string): Promise<Attendance[]> {
    return db.select().from(attendance).where(
      and(eq(attendance.batchId, batchId), eq(attendance.date, date))
    );
  }

  async getAttendanceByStudent(studentId: string): Promise<Attendance[]> {
    return db.select().from(attendance).where(eq(attendance.studentId, studentId)).orderBy(desc(attendance.date));
  }

  async markAttendance(att: InsertAttendance): Promise<Attendance> {
    const [created] = await db.insert(attendance).values(att).returning();
    return created;
  }

  async getAttendanceByBatch(batchId: number): Promise<Attendance[]> {
    return db.select().from(attendance).where(eq(attendance.batchId, batchId)).orderBy(desc(attendance.date));
  }

  async getSubjects(): Promise<Subject[]> {
    return db.select().from(subjects);
  }

  async getSubjectsByBatch(batchId: number): Promise<Subject[]> {
    return db.select().from(subjects).where(eq(subjects.batchId, batchId));
  }

  async getSubject(id: number): Promise<Subject | undefined> {
    const [subject] = await db.select().from(subjects).where(eq(subjects.id, id));
    return subject;
  }

  async createSubject(subject: InsertSubject): Promise<Subject> {
    const [created] = await db.insert(subjects).values(subject).returning();
    return created;
  }

  async getAssignments(): Promise<Assignment[]> {
    return db.select().from(assignments).orderBy(desc(assignments.createdAt));
  }

  async getAssignmentsByBatch(batchId: number): Promise<Assignment[]> {
    return db.select().from(assignments).where(eq(assignments.batchId, batchId)).orderBy(desc(assignments.createdAt));
  }

  async getAssignment(id: number): Promise<Assignment | undefined> {
    const [assignment] = await db.select().from(assignments).where(eq(assignments.id, id));
    return assignment;
  }

  async createAssignment(assignment: InsertAssignment): Promise<Assignment> {
    const [created] = await db.insert(assignments).values(assignment).returning();
    return created;
  }

  async updateAssignment(id: number, data: Partial<InsertAssignment>): Promise<Assignment | undefined> {
    const [updated] = await db.update(assignments).set(data).where(eq(assignments.id, id)).returning();
    return updated;
  }

  async deleteAssignment(id: number): Promise<void> {
    await db.delete(assignments).where(eq(assignments.id, id));
  }

  async getSubmissionsByAssignment(assignmentId: number): Promise<AssignmentSubmission[]> {
    return db.select().from(assignmentSubmissions).where(eq(assignmentSubmissions.assignmentId, assignmentId));
  }

  async getSubmissionsByStudent(studentId: string): Promise<AssignmentSubmission[]> {
    return db.select().from(assignmentSubmissions).where(eq(assignmentSubmissions.studentId, studentId));
  }

  async createSubmission(sub: InsertAssignmentSubmission): Promise<AssignmentSubmission> {
    const [created] = await db.insert(assignmentSubmissions).values(sub).returning();
    return created;
  }

  async getTests(): Promise<Test[]> {
    return db.select().from(tests).orderBy(desc(tests.date));
  }

  async getTestsByBatch(batchId: number): Promise<Test[]> {
    return db.select().from(tests).where(eq(tests.batchId, batchId)).orderBy(desc(tests.date));
  }

  async getTest(id: number): Promise<Test | undefined> {
    const [test] = await db.select().from(tests).where(eq(tests.id, id));
    return test;
  }

  async createTest(test: InsertTest): Promise<Test> {
    const [created] = await db.insert(tests).values(test).returning();
    return created;
  }

  async updateTest(id: number, data: Partial<InsertTest>): Promise<Test | undefined> {
    const [updated] = await db.update(tests).set(data).where(eq(tests.id, id)).returning();
    return updated;
  }

  async deleteTest(id: number): Promise<void> {
    await db.delete(tests).where(eq(tests.id, id));
  }

  async getTestScoresByTest(testId: number): Promise<TestScore[]> {
    return db.select().from(testScores).where(eq(testScores.testId, testId));
  }

  async getTestScoresByStudent(studentId: string): Promise<TestScore[]> {
    return db.select().from(testScores).where(eq(testScores.studentId, studentId));
  }

  async createTestScore(score: InsertTestScore): Promise<TestScore> {
    const [created] = await db.insert(testScores).values(score).returning();
    return created;
  }

  async updateTestScore(id: number, score: number): Promise<TestScore | undefined> {
    const [updated] = await db.update(testScores).set({ score }).where(eq(testScores.id, id)).returning();
    return updated;
  }

  async getDoubts(): Promise<Doubt[]> {
    return db.select().from(doubts).orderBy(desc(doubts.createdAt));
  }

  async getDoubtsBySubject(subjectId: number): Promise<Doubt[]> {
    return db.select().from(doubts).where(eq(doubts.subjectId, subjectId)).orderBy(desc(doubts.createdAt));
  }

  async getDoubtsByStudent(studentId: string): Promise<Doubt[]> {
    return db.select().from(doubts).where(eq(doubts.studentId, studentId)).orderBy(desc(doubts.createdAt));
  }

  async getDoubt(id: number): Promise<Doubt | undefined> {
    const [doubt] = await db.select().from(doubts).where(eq(doubts.id, id));
    return doubt;
  }

  async createDoubt(doubt: InsertDoubt): Promise<Doubt> {
    const [created] = await db.insert(doubts).values(doubt).returning();
    return created;
  }

  async getDoubtReplies(doubtId: number): Promise<DoubtReply[]> {
    return db.select().from(doubtReplies).where(eq(doubtReplies.doubtId, doubtId)).orderBy(doubtReplies.createdAt);
  }

  async createDoubtReply(reply: InsertDoubtReply): Promise<DoubtReply> {
    const [created] = await db.insert(doubtReplies).values(reply).returning();
    return created;
  }

  async getFeePlans(): Promise<FeePlan[]> {
    return db.select().from(feePlans);
  }

  async createFeePlan(plan: InsertFeePlan): Promise<FeePlan> {
    const [created] = await db.insert(feePlans).values(plan).returning();
    return created;
  }

  async getFeeRecordsByStudent(studentId: string): Promise<FeeRecord[]> {
    return db.select().from(feeRecords).where(eq(feeRecords.studentId, studentId));
  }

  async getFeeRecords(): Promise<FeeRecord[]> {
    return db.select().from(feeRecords);
  }

  async createFeeRecord(record: InsertFeeRecord): Promise<FeeRecord> {
    const [created] = await db.insert(feeRecords).values(record).returning();
    return created;
  }

  async updateFeeRecord(id: number, data: Partial<InsertFeeRecord>): Promise<FeeRecord | undefined> {
    const [updated] = await db.update(feeRecords).set(data).where(eq(feeRecords.id, id)).returning();
    return updated;
  }

  async getAnnouncements(): Promise<Announcement[]> {
    return db.select().from(announcements).orderBy(desc(announcements.createdAt));
  }

  async getAnnouncementsByBranch(branchId: number | null): Promise<Announcement[]> {
    if (branchId === null) {
      return db.select().from(announcements)
        .where(isNull(announcements.branchId))
        .orderBy(desc(announcements.createdAt));
    }
    return db.select().from(announcements)
      .where(or(eq(announcements.branchId, branchId), isNull(announcements.branchId)))
      .orderBy(desc(announcements.createdAt));
  }

  async createAnnouncement(ann: InsertAnnouncement): Promise<Announcement> {
    const [created] = await db.insert(announcements).values(ann).returning();
    return created;
  }

  async createSmsLog(log: InsertSmsLog): Promise<SmsLog> {
    const [created] = await db.insert(smsLogs).values(log).returning();
    return created;
  }

  async getProfilesByRole(role: string): Promise<Profile[]> {
    return db.select().from(profiles).where(eq(profiles.role, role));
  }

  async getProfilesByBranch(branchId: number): Promise<Profile[]> {
    return db.select().from(profiles).where(eq(profiles.branchId, branchId));
  }

  async getLeaderboard(): Promise<{ studentId: string; avgScore: number; totalTests: number }[]> {
    const result = await db
      .select({
        studentId: testScores.studentId,
        avgScore: avg(testScores.score),
        totalTests: count(testScores.id),
      })
      .from(testScores)
      .groupBy(testScores.studentId)
      .orderBy(desc(avg(testScores.score)))
      .limit(10);

    return result.map(r => ({
      studentId: r.studentId,
      avgScore: Number(r.avgScore) || 0,
      totalTests: Number(r.totalTests) || 0,
    }));
  }

  async getBranchAttendanceAverage(branchId: number): Promise<number> {
    const branchBatches = await db.select({ id: batches.id }).from(batches).where(eq(batches.branchId, branchId));
    if (branchBatches.length === 0) return 0;

    const batchIds = branchBatches.map(b => b.id);
    const allAttendance = await db.select().from(attendance).where(
      sql`${attendance.batchId} = ANY(${batchIds})`
    );

    if (allAttendance.length === 0) return 0;
    const present = allAttendance.filter(a => a.status === "present").length;
    return (present / allAttendance.length) * 100;
  }

  async getFeeCollectionStats(): Promise<{ totalCollected: number; totalOutstanding: number }> {
    const allFees = await db.select().from(feeRecords);
    let totalCollected = 0;
    let totalOutstanding = 0;
    for (const fee of allFees) {
      if (fee.status === "paid") {
        totalCollected += fee.amount;
      } else {
        totalOutstanding += fee.amount;
      }
    }
    return { totalCollected, totalOutstanding };
  }
}

export const storage = new DatabaseStorage();
