import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated, registerAuthRoutes } from "./replit_integrations/auth";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { db } from "./db";
import { eq } from "drizzle-orm";
import {
  users,
  insertProfileSchema,
  insertBatchSchema,
  insertStudentBatchSchema,
  insertAttendanceSchema,
  insertAssignmentSchema,
  insertAssignmentSubmissionSchema,
  insertTestSchema,
  insertTestScoreSchema,
  insertDoubtSchema,
  insertDoubtReplySchema,
  insertAnnouncementSchema,
} from "@shared/schema";

function getUserId(req: Request): string {
  return (req.user as any)?.claims?.sub;
}

async function requireRole(req: Request, res: Response, ...roles: string[]): Promise<boolean> {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ message: "Unauthorized" });
    return false;
  }
  const profile = await storage.getProfile(userId);
  if (!profile || !roles.includes(profile.role)) {
    res.status(403).json({ message: "Forbidden" });
    return false;
  }
  return true;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);
  registerObjectStorageRoutes(app);

  app.get("/api/profile", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      const profile = await storage.getProfile(userId);
      if (!profile) {
        return res.json(null);
      }
      res.json(profile);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch profile" });
    }
  });

  app.post("/api/profile", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      const existing = await storage.getProfile(userId);
      if (existing) {
        return res.status(400).json({ message: "Profile already exists" });
      }

      if (req.body.role === "admin" && req.body.adminCode !== "EXAMEDGE2024") {
        return res.status(403).json({ message: "Invalid admin access code" });
      }

      const { adminCode, batchIds, childEmail, ...profileData } = req.body;
      const parsed = insertProfileSchema.parse({ ...profileData, userId });
      const profile = await storage.createProfile(parsed);

      if (req.body.role === "student" && Array.isArray(batchIds)) {
        for (const batchId of batchIds) {
          await storage.addStudentToBatch({ studentId: userId, batchId: Number(batchId) });
        }
      }

      if (req.body.role === "parent" && childEmail) {
        const allUsers = await db.select().from(users).where(eq(users.email, childEmail));
        if (allUsers.length > 0) {
          const childUser = allUsers[0];
          const childProfile = await storage.getProfile(childUser.id);
          if (childProfile && childProfile.role === "student") {
            await storage.linkParentStudent({ parentId: userId, studentId: childUser.id });
          }
        }
      }

      res.json(profile);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Invalid profile data" });
    }
  });

  app.patch("/api/profile", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      const profile = await storage.updateProfile(userId, req.body);
      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }
      res.json(profile);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to update profile" });
    }
  });

  app.get("/api/branches", isAuthenticated, async (_req: Request, res: Response) => {
    try {
      const branchesList = await storage.getBranches();
      res.json(branchesList);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch branches" });
    }
  });

  app.get("/api/batches", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const branchId = req.query.branchId ? Number(req.query.branchId) : undefined;
      if (branchId) {
        const batchesList = await storage.getBatchesByBranch(branchId);
        return res.json(batchesList);
      }
      const batchesList = await storage.getBatches();
      res.json(batchesList);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch batches" });
    }
  });

  app.get("/api/subjects", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const batchId = req.query.batchId ? Number(req.query.batchId) : undefined;
      if (batchId) {
        const subjectsList = await storage.getSubjectsByBatch(batchId);
        return res.json(subjectsList);
      }
      const subjectsList = await storage.getSubjects();
      res.json(subjectsList);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch subjects" });
    }
  });

  app.get("/api/fee-plans", isAuthenticated, async (_req: Request, res: Response) => {
    try {
      const plans = await storage.getFeePlans();
      res.json(plans);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch fee plans" });
    }
  });

  // Admin routes
  app.get("/api/admin/dashboard", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const branchesList = await storage.getBranches();
      const branchAttendance = await Promise.all(
        branchesList.map(async (branch) => ({
          branchId: branch.id,
          branchName: branch.name,
          average: await storage.getBranchAttendanceAverage(branch.id),
        }))
      );
      const feeStats = await storage.getFeeCollectionStats();
      const allStudents = await storage.getProfilesByRole("student");
      const allTeachers = await storage.getProfilesByRole("teacher");
      const testsList = await storage.getTests();

      const upcomingTests = await Promise.all(
        testsList.slice(0, 5).map(async (test) => {
          const batch = await storage.getBatch(test.batchId);
          const subjectsList = await storage.getSubjectsByBatch(test.batchId);
          const subject = subjectsList.find(s => s.id === test.subjectId);
          return {
            id: test.id,
            name: test.name,
            date: test.date,
            batchName: batch?.name || "Unknown",
            subjectName: subject?.name || "Unknown",
          };
        })
      );

      res.json({
        branchAttendance,
        feeCollected: feeStats.totalCollected,
        feeOutstanding: feeStats.totalOutstanding,
        totalStudents: allStudents.length,
        totalTeachers: allTeachers.length,
        totalBranches: branchesList.length,
        upcomingTests,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch dashboard data" });
    }
  });

  app.get("/api/admin/students", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const students = await storage.getProfilesByRole("student");
      const studentsWithUser = await Promise.all(
        students.map(async (s) => {
          const user = await storage.getUser(s.userId);
          const studentBatchesList = await storage.getStudentBatches(s.userId);
          return { ...s, user, batches: studentBatchesList };
        })
      );
      res.json(studentsWithUser);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch students" });
    }
  });

  app.get("/api/admin/teachers", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const teachers = await storage.getProfilesByRole("teacher");
      const teachersWithUser = await Promise.all(
        teachers.map(async (t) => {
          const user = await storage.getUser(t.userId);
          return { ...t, user };
        })
      );
      res.json(teachersWithUser);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch teachers" });
    }
  });

  app.post("/api/admin/assign-batch", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const parsed = insertStudentBatchSchema.parse(req.body);
      const result = await storage.addStudentToBatch(parsed);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to assign batch" });
    }
  });

  app.delete("/api/admin/remove-batch", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const { studentId, batchId } = req.body;
      await storage.removeStudentFromBatch(studentId, Number(batchId));
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to remove from batch" });
    }
  });

  app.get("/api/admin/fee-report", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const allFees = await storage.getFeeRecords();
      const feeStats = await storage.getFeeCollectionStats();
      res.json({ records: allFees, stats: feeStats });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch fee report" });
    }
  });

  app.post("/api/admin/batches", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const parsed = insertBatchSchema.parse(req.body);
      const batch = await storage.createBatch(parsed);
      res.json(batch);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to create batch" });
    }
  });

  app.patch("/api/admin/batches/:id", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const id = Number(req.params.id);
      const batch = await storage.updateBatch(id, req.body);
      if (!batch) return res.status(404).json({ message: "Batch not found" });
      res.json(batch);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to update batch" });
    }
  });

  app.delete("/api/admin/batches/:id", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const id = Number(req.params.id);
      await storage.deleteBatch(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to delete batch" });
    }
  });

  // Route for teacher attendance page to get students in a batch
  app.get("/api/attendance/students/:batchId", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const batchId = Number(req.params.batchId);
      if (!batchId) return res.status(400).json({ message: "batchId required" });
      const studentBatchesList = await storage.getBatchStudents(batchId);
      const studentsWithInfo = await Promise.all(
        studentBatchesList.map(async (sb) => {
          const user = await storage.getUser(sb.studentId);
          return {
            id: sb.studentId,
            firstName: user?.firstName || null,
            lastName: user?.lastName || null,
            email: user?.email || null,
          };
        })
      );
      res.json(studentsWithInfo);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch students" });
    }
  });

  // Teacher routes
  app.get("/api/teacher/batches", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher"))) return;
    try {
      const userId = getUserId(req);
      const profile = await storage.getProfile(userId);
      if (!profile || !profile.branchId) {
        return res.json([]);
      }
      const batchesList = await storage.getBatchesByBranch(profile.branchId);
      res.json(batchesList);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch teacher batches" });
    }
  });

  app.post("/api/attendance", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const userId = getUserId(req);
      const { batchId, date, records } = req.body;
      if (!Array.isArray(records)) {
        return res.status(400).json({ message: "records must be an array" });
      }
      if (!batchId || !date) {
        return res.status(400).json({ message: "batchId and date are required" });
      }
      const results = [];
      for (const record of records) {
        const parsed = insertAttendanceSchema.parse({
          ...record,
          batchId: Number(batchId),
          date,
          markedBy: userId,
        });
        const result = await storage.markAttendance(parsed);
        results.push(result);
      }
      res.json(results);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to mark attendance" });
    }
  });

  app.get("/api/attendance/:batchId", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const batchId = Number(req.params.batchId);
      const date = req.query.date as string | undefined;
      if (date) {
        const records = await storage.getAttendanceByBatchAndDate(batchId, date);
        return res.json(records);
      }
      const records = await storage.getAttendanceByBatch(batchId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch attendance" });
    }
  });

  app.get("/api/batch-students/:batchId", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const batchId = Number(req.params.batchId);
      const studentBatchesList = await storage.getBatchStudents(batchId);
      const studentsWithInfo = await Promise.all(
        studentBatchesList.map(async (sb) => {
          const user = await storage.getUser(sb.studentId);
          const profile = await storage.getProfile(sb.studentId);
          return { ...sb, user, profile };
        })
      );
      res.json(studentsWithInfo);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch batch students" });
    }
  });

  // Assignments CRUD
  app.get("/api/assignments", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const batchId = req.query.batchId ? Number(req.query.batchId) : undefined;
      if (batchId) {
        const list = await storage.getAssignmentsByBatch(batchId);
        return res.json(list);
      }
      const list = await storage.getAssignments();
      res.json(list);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch assignments" });
    }
  });

  app.get("/api/assignments/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const assignment = await storage.getAssignment(id);
      if (!assignment) return res.status(404).json({ message: "Assignment not found" });
      res.json(assignment);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch assignment" });
    }
  });

  app.post("/api/assignments", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const userId = getUserId(req);
      const parsed = insertAssignmentSchema.parse({ ...req.body, teacherId: userId });
      const assignment = await storage.createAssignment(parsed);
      res.json(assignment);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to create assignment" });
    }
  });

  app.patch("/api/assignments/:id", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const id = Number(req.params.id);
      const assignment = await storage.updateAssignment(id, req.body);
      if (!assignment) return res.status(404).json({ message: "Assignment not found" });
      res.json(assignment);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to update assignment" });
    }
  });

  app.delete("/api/assignments/:id", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const id = Number(req.params.id);
      await storage.deleteAssignment(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to delete assignment" });
    }
  });

  app.get("/api/assignments/:id/submissions", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const assignmentId = Number(req.params.id);
      const submissions = await storage.getSubmissionsByAssignment(assignmentId);
      const submissionsWithUser = await Promise.all(
        submissions.map(async (s) => {
          const user = await storage.getUser(s.studentId);
          return { ...s, user };
        })
      );
      res.json(submissionsWithUser);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch submissions" });
    }
  });

  // Tests CRUD
  app.get("/api/tests", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const batchId = req.query.batchId ? Number(req.query.batchId) : undefined;
      if (batchId) {
        const list = await storage.getTestsByBatch(batchId);
        return res.json(list);
      }
      const list = await storage.getTests();
      res.json(list);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tests" });
    }
  });

  app.get("/api/tests/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const test = await storage.getTest(id);
      if (!test) return res.status(404).json({ message: "Test not found" });
      res.json(test);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch test" });
    }
  });

  app.post("/api/tests", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const parsed = insertTestSchema.parse(req.body);
      const test = await storage.createTest(parsed);
      res.json(test);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to create test" });
    }
  });

  app.patch("/api/tests/:id", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const id = Number(req.params.id);
      const test = await storage.updateTest(id, req.body);
      if (!test) return res.status(404).json({ message: "Test not found" });
      res.json(test);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to update test" });
    }
  });

  app.delete("/api/tests/:id", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const id = Number(req.params.id);
      await storage.deleteTest(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to delete test" });
    }
  });

  // Test scores
  app.post("/api/test-scores", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const scores = req.body.scores;
      if (Array.isArray(scores)) {
        const results = [];
        for (const score of scores) {
          const parsed = insertTestScoreSchema.parse(score);
          const result = await storage.createTestScore(parsed);
          results.push(result);
        }
        return res.json(results);
      }
      const parsed = insertTestScoreSchema.parse(req.body);
      const result = await storage.createTestScore(parsed);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to create test score" });
    }
  });

  app.patch("/api/test-scores/:id", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "teacher", "admin"))) return;
    try {
      const id = Number(req.params.id);
      const { score } = req.body;
      const result = await storage.updateTestScore(id, score);
      if (!result) return res.status(404).json({ message: "Test score not found" });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to update test score" });
    }
  });

  app.get("/api/test-scores/:testId", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const testId = Number(req.params.testId);
      const scores = await storage.getTestScoresByTest(testId);
      const scoresWithUser = await Promise.all(
        scores.map(async (s) => {
          const user = await storage.getUser(s.studentId);
          return { ...s, user };
        })
      );
      res.json(scoresWithUser);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch test scores" });
    }
  });

  // Student routes
  app.get("/api/student/attendance", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "student"))) return;
    try {
      const userId = getUserId(req);
      const records = await storage.getAttendanceByStudent(userId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch attendance" });
    }
  });

  app.get("/api/student/assignments", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "student"))) return;
    try {
      const userId = getUserId(req);
      const studentBatchesList = await storage.getStudentBatches(userId);
      const allAssignments = [];
      for (const sb of studentBatchesList) {
        const batchAssignments = await storage.getAssignmentsByBatch(sb.batchId);
        allAssignments.push(...batchAssignments);
      }
      const submissions = await storage.getSubmissionsByStudent(userId);
      const submissionMap = new Map(submissions.map((s) => [s.assignmentId, s]));
      const result = allAssignments.map((a) => ({
        ...a,
        submission: submissionMap.get(a.id) || null,
      }));
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch assignments" });
    }
  });

  app.post("/api/student/submissions", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "student"))) return;
    try {
      const userId = getUserId(req);
      const parsed = insertAssignmentSubmissionSchema.parse({ ...req.body, studentId: userId });
      const submission = await storage.createSubmission(parsed);
      res.json(submission);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to submit assignment" });
    }
  });

  app.get("/api/student/scores", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "student"))) return;
    try {
      const userId = getUserId(req);
      const scores = await storage.getTestScoresByStudent(userId);
      const scoresWithTest = await Promise.all(
        scores.map(async (s) => {
          const test = await storage.getTest(s.testId);
          return { ...s, test };
        })
      );
      res.json(scoresWithTest);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch scores" });
    }
  });

  app.get("/api/student/batches", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "student"))) return;
    try {
      const userId = getUserId(req);
      const studentBatchesList = await storage.getStudentBatches(userId);
      const batchesWithInfo = await Promise.all(
        studentBatchesList.map(async (sb) => {
          const batch = await storage.getBatch(sb.batchId);
          return { ...sb, batch };
        })
      );
      res.json(batchesWithInfo);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student batches" });
    }
  });

  // Doubts CRUD
  app.get("/api/doubts", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const subjectId = req.query.subjectId ? Number(req.query.subjectId) : undefined;
      const studentId = req.query.studentId as string | undefined;
      if (subjectId) {
        const list = await storage.getDoubtsBySubject(subjectId);
        return res.json(list);
      }
      if (studentId) {
        const list = await storage.getDoubtsByStudent(studentId);
        return res.json(list);
      }
      const list = await storage.getDoubts();
      res.json(list);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch doubts" });
    }
  });

  app.get("/api/doubts/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const doubt = await storage.getDoubt(id);
      if (!doubt) return res.status(404).json({ message: "Doubt not found" });
      const replies = await storage.getDoubtReplies(id);
      const repliesWithUser = await Promise.all(
        replies.map(async (r) => {
          const user = await storage.getUser(r.userId);
          return { ...r, user };
        })
      );
      const studentUser = await storage.getUser(doubt.studentId);
      res.json({ ...doubt, replies: repliesWithUser, studentUser });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch doubt" });
    }
  });

  app.post("/api/doubts", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "student"))) return;
    try {
      const userId = getUserId(req);
      const parsed = insertDoubtSchema.parse({ ...req.body, studentId: userId });
      const doubt = await storage.createDoubt(parsed);
      res.json(doubt);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to create doubt" });
    }
  });

  app.post("/api/doubts/:id/replies", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "student", "teacher", "admin"))) return;
    try {
      const userId = getUserId(req);
      const doubtId = Number(req.params.id);
      const parsed = insertDoubtReplySchema.parse({ ...req.body, doubtId, userId });
      const reply = await storage.createDoubtReply(parsed);
      res.json(reply);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to create reply" });
    }
  });

  // Parent routes
  app.get("/api/parent/child", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "parent"))) return;
    try {
      const userId = getUserId(req);
      const links = await storage.getParentStudentLinks(userId);
      if (links.length === 0) {
        return res.json(null);
      }
      const childId = links[0].studentId;
      const childUser = await storage.getUser(childId);
      const childProfile = await storage.getProfile(childId);
      const childBatches = await storage.getStudentBatches(childId);
      res.json({ user: childUser, profile: childProfile, batches: childBatches, links });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch child info" });
    }
  });

  app.get("/api/parent/attendance", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "parent"))) return;
    try {
      const userId = getUserId(req);
      const links = await storage.getParentStudentLinks(userId);
      if (links.length === 0) {
        return res.json([]);
      }
      const childId = links[0].studentId;
      const records = await storage.getAttendanceByStudent(childId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch child attendance" });
    }
  });

  app.get("/api/parent/scores", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "parent"))) return;
    try {
      const userId = getUserId(req);
      const links = await storage.getParentStudentLinks(userId);
      if (links.length === 0) {
        return res.json([]);
      }
      const childId = links[0].studentId;
      const scores = await storage.getTestScoresByStudent(childId);
      const scoresWithTest = await Promise.all(
        scores.map(async (s) => {
          const test = await storage.getTest(s.testId);
          return { ...s, test };
        })
      );
      res.json(scoresWithTest);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch child scores" });
    }
  });

  app.get("/api/parent/fees", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "parent"))) return;
    try {
      const userId = getUserId(req);
      const links = await storage.getParentStudentLinks(userId);
      if (links.length === 0) {
        return res.json([]);
      }
      const childId = links[0].studentId;
      const records = await storage.getFeeRecordsByStudent(childId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch child fees" });
    }
  });

  app.post("/api/parent/link", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "parent"))) return;
    try {
      const userId = getUserId(req);
      const { studentId } = req.body;
      if (!studentId) {
        return res.status(400).json({ message: "studentId is required" });
      }
      const studentProfile = await storage.getProfile(studentId);
      if (!studentProfile || studentProfile.role !== "student") {
        return res.status(400).json({ message: "Invalid student ID" });
      }
      const link = await storage.linkParentStudent({ parentId: userId, studentId });
      res.json(link);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to link parent to student" });
    }
  });

  // Leaderboard - returns { studentId, studentName, branchName, averageScore, totalTests }
  app.get("/api/leaderboard", isAuthenticated, async (_req: Request, res: Response) => {
    try {
      const leaderboard = await storage.getLeaderboard();
      const branchesList = await storage.getBranches();
      const branchMap = Object.fromEntries(branchesList.map(b => [b.id, b.name]));

      const result = await Promise.all(
        leaderboard.map(async (entry) => {
          const user = await storage.getUser(entry.studentId);
          const profile = await storage.getProfile(entry.studentId);
          const studentName = user
            ? `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email || "Unknown"
            : "Unknown";
          return {
            studentId: entry.studentId,
            studentName,
            branchName: profile?.branchId ? branchMap[profile.branchId] || "Unknown" : "Unknown",
            averageScore: entry.avgScore || 0,
            totalTests: entry.totalTests || 0,
          };
        })
      );
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch leaderboard" });
    }
  });

  // Announcements
  app.get("/api/announcements", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      const profile = await storage.getProfile(userId);
      if (profile && profile.role === "admin") {
        const list = await storage.getAnnouncements();
        return res.json(list);
      }
      if (profile && profile.branchId) {
        const list = await storage.getAnnouncementsByBranch(profile.branchId);
        return res.json(list);
      }
      const list = await storage.getAnnouncementsByBranch(null);
      res.json(list);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch announcements" });
    }
  });

  app.post("/api/announcements", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const userId = getUserId(req);
      const parsed = insertAnnouncementSchema.parse({ ...req.body, createdBy: userId });
      const announcement = await storage.createAnnouncement(parsed);
      res.json(announcement);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to create announcement" });
    }
  });

  // Fee routes - /api/fees/my must come before /api/fees/:studentId
  app.get("/api/fees/my", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getFeeRecordsByStudent(userId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch fee records" });
    }
  });

  app.get("/api/fees/:studentId", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const studentId = req.params.studentId as string;
      const records = await storage.getFeeRecordsByStudent(studentId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch fee records" });
    }
  });

  app.post("/api/fees/mark-paid", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const { feeRecordId, paidDate } = req.body;
      if (!feeRecordId) {
        return res.status(400).json({ message: "feeRecordId is required" });
      }
      const record = await storage.updateFeeRecord(Number(feeRecordId), {
        status: "paid",
        paidDate: paidDate || new Date().toISOString().split("T")[0],
      });
      if (!record) return res.status(404).json({ message: "Fee record not found" });
      res.json(record);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to mark fee as paid" });
    }
  });

  app.post("/api/fees", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const { insertFeeRecordSchema } = await import("@shared/schema");
      const parsed = insertFeeRecordSchema.parse(req.body);
      const record = await storage.createFeeRecord(parsed);
      res.json(record);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to create fee record" });
    }
  });

  // Get all profiles (for admin lookups)
  app.get("/api/profiles", isAuthenticated, async (req: Request, res: Response) => {
    if (!(await requireRole(req, res, "admin"))) return;
    try {
      const role = req.query.role as string | undefined;
      const branchId = req.query.branchId ? Number(req.query.branchId) : undefined;
      if (role) {
        const list = await storage.getProfilesByRole(role);
        return res.json(list);
      }
      if (branchId) {
        const list = await storage.getProfilesByBranch(branchId);
        return res.json(list);
      }
      res.status(400).json({ message: "Provide role or branchId query parameter" });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch profiles" });
    }
  });

  return httpServer;
}
