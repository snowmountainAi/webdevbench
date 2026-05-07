import { eq, and, desc, gte, lte, like, sql } from "drizzle-orm";
import { db } from "./db";
import {
  workspaces,
  users,
  cases,
  documents,
  entityExtractions,
  contradictions,
  riskScores,
  reports,
  reportVersions,
  creditLedger,
  auditLogs,
  annotations,
  simulations,
  type Workspace,
  type InsertWorkspace,
  type User,
  type InsertUser,
  type Case,
  type InsertCase,
  type Document,
  type InsertDocument,
  type EntityExtraction,
  type InsertEntityExtraction,
  type Contradiction,
  type InsertContradiction,
  type RiskScore,
  type InsertRiskScore,
  type Report,
  type InsertReport,
  type ReportVersion,
  type InsertReportVersion,
  type CreditLedgerEntry,
  type InsertCreditLedgerEntry,
  type AuditLog,
  type InsertAuditLog,
  type Annotation,
  type InsertAnnotation,
  type Simulation,
  type InsertSimulation,
} from "@shared/schema";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getUsersByWorkspace(workspaceId: number): Promise<User[]>;
  updateUser(id: number, data: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(id: number): Promise<void>;

  getWorkspace(id: number): Promise<Workspace | undefined>;
  createWorkspace(workspace: InsertWorkspace): Promise<Workspace>;
  updateWorkspace(id: number, data: Partial<InsertWorkspace>): Promise<Workspace | undefined>;
  deleteWorkspace(id: number): Promise<void>;
  getAllWorkspaces(): Promise<Workspace[]>;

  getCase(id: number): Promise<Case | undefined>;
  getCasesByWorkspace(workspaceId: number): Promise<Case[]>;
  createCase(c: InsertCase): Promise<Case>;
  updateCase(id: number, data: Partial<InsertCase>): Promise<Case | undefined>;
  deleteCase(id: number): Promise<void>;

  getDocument(id: number): Promise<Document | undefined>;
  getDocumentsByCase(caseId: number): Promise<Document[]>;
  createDocument(doc: InsertDocument): Promise<Document>;
  updateDocument(id: number, data: Partial<InsertDocument>): Promise<Document | undefined>;
  deleteDocument(id: number): Promise<void>;

  getEntityExtraction(id: number): Promise<EntityExtraction | undefined>;
  getExtractionsByCase(caseId: number): Promise<EntityExtraction[]>;
  getExtractionsByDocument(documentId: number): Promise<EntityExtraction[]>;
  createEntityExtraction(extraction: InsertEntityExtraction): Promise<EntityExtraction>;

  getContradiction(id: number): Promise<Contradiction | undefined>;
  getContradictionsByCase(caseId: number): Promise<Contradiction[]>;
  createContradiction(contradiction: InsertContradiction): Promise<Contradiction>;
  updateContradiction(id: number, data: Partial<InsertContradiction>): Promise<Contradiction | undefined>;

  getRiskScore(id: number): Promise<RiskScore | undefined>;
  getRiskScoresByCase(caseId: number): Promise<RiskScore[]>;
  createRiskScore(score: InsertRiskScore): Promise<RiskScore>;

  getReport(id: number): Promise<Report | undefined>;
  getReportsByCase(caseId: number): Promise<Report[]>;
  getReportsByWorkspace(workspaceId: number): Promise<Report[]>;
  createReport(report: InsertReport): Promise<Report>;
  updateReport(id: number, data: Partial<InsertReport>): Promise<Report | undefined>;

  getReportVersion(id: number): Promise<ReportVersion | undefined>;
  getReportVersionsByReport(reportId: number): Promise<ReportVersion[]>;
  createReportVersion(version: InsertReportVersion): Promise<ReportVersion>;

  deductCredits(workspaceId: number, userId: number, amount: number, action: string, caseId?: number): Promise<CreditLedgerEntry>;
  refundCredits(workspaceId: number, userId: number, amount: number, action: string, caseId?: number): Promise<CreditLedgerEntry>;
  getBalance(workspaceId: number): Promise<number>;
  getCreditHistory(workspaceId: number): Promise<CreditLedgerEntry[]>;

  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(workspaceId: number, filters?: {
    userId?: number;
    action?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<AuditLog[]>;

  getAnnotation(id: number): Promise<Annotation | undefined>;
  getAnnotationsByReport(reportId: number): Promise<Annotation[]>;
  createAnnotation(annotation: InsertAnnotation): Promise<Annotation>;
  updateAnnotation(id: number, data: Partial<InsertAnnotation>): Promise<Annotation | undefined>;

  getSimulation(id: number): Promise<Simulation | undefined>;
  getSimulationsByCase(caseId: number): Promise<Simulation[]>;
  createSimulation(simulation: InsertSimulation): Promise<Simulation>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [created] = await db.insert(users).values(user).returning();
    return created;
  }

  async getUsersByWorkspace(workspaceId: number): Promise<User[]> {
    return db.select().from(users).where(eq(users.workspaceId, workspaceId));
  }

  async updateUser(id: number, data: Partial<InsertUser>): Promise<User | undefined> {
    const [updated] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return updated;
  }

  async deleteUser(id: number): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async getWorkspace(id: number): Promise<Workspace | undefined> {
    const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, id));
    return workspace;
  }

  async createWorkspace(workspace: InsertWorkspace): Promise<Workspace> {
    const [created] = await db.insert(workspaces).values(workspace).returning();
    return created;
  }

  async updateWorkspace(id: number, data: Partial<InsertWorkspace>): Promise<Workspace | undefined> {
    const [updated] = await db.update(workspaces).set(data).where(eq(workspaces.id, id)).returning();
    return updated;
  }

  async deleteWorkspace(id: number): Promise<void> {
    await db.delete(workspaces).where(eq(workspaces.id, id));
  }

  async getAllWorkspaces(): Promise<Workspace[]> {
    return db.select().from(workspaces);
  }

  async getCase(id: number): Promise<Case | undefined> {
    const [c] = await db.select().from(cases).where(eq(cases.id, id));
    return c;
  }

  async getCasesByWorkspace(workspaceId: number): Promise<Case[]> {
    return db.select().from(cases).where(eq(cases.workspaceId, workspaceId)).orderBy(desc(cases.createdAt));
  }

  async createCase(c: InsertCase): Promise<Case> {
    const [created] = await db.insert(cases).values(c).returning();
    return created;
  }

  async updateCase(id: number, data: Partial<InsertCase>): Promise<Case | undefined> {
    const [updated] = await db.update(cases).set(data).where(eq(cases.id, id)).returning();
    return updated;
  }

  async deleteCase(id: number): Promise<void> {
    await db.delete(cases).where(eq(cases.id, id));
  }

  async getDocument(id: number): Promise<Document | undefined> {
    const [doc] = await db.select().from(documents).where(eq(documents.id, id));
    return doc;
  }

  async getDocumentsByCase(caseId: number): Promise<Document[]> {
    return db.select().from(documents).where(eq(documents.caseId, caseId)).orderBy(desc(documents.createdAt));
  }

  async createDocument(doc: InsertDocument): Promise<Document> {
    const [created] = await db.insert(documents).values(doc).returning();
    return created;
  }

  async updateDocument(id: number, data: Partial<InsertDocument>): Promise<Document | undefined> {
    const [updated] = await db.update(documents).set(data).where(eq(documents.id, id)).returning();
    return updated;
  }

  async deleteDocument(id: number): Promise<void> {
    await db.delete(documents).where(eq(documents.id, id));
  }

  async getEntityExtraction(id: number): Promise<EntityExtraction | undefined> {
    const [extraction] = await db.select().from(entityExtractions).where(eq(entityExtractions.id, id));
    return extraction;
  }

  async getExtractionsByCase(caseId: number): Promise<EntityExtraction[]> {
    return db.select().from(entityExtractions).where(eq(entityExtractions.caseId, caseId));
  }

  async getExtractionsByDocument(documentId: number): Promise<EntityExtraction[]> {
    return db.select().from(entityExtractions).where(eq(entityExtractions.documentId, documentId));
  }

  async createEntityExtraction(extraction: InsertEntityExtraction): Promise<EntityExtraction> {
    const [created] = await db.insert(entityExtractions).values(extraction).returning();
    return created;
  }

  async getContradiction(id: number): Promise<Contradiction | undefined> {
    const [c] = await db.select().from(contradictions).where(eq(contradictions.id, id));
    return c;
  }

  async getContradictionsByCase(caseId: number): Promise<Contradiction[]> {
    return db.select().from(contradictions).where(eq(contradictions.caseId, caseId));
  }

  async createContradiction(contradiction: InsertContradiction): Promise<Contradiction> {
    const [created] = await db.insert(contradictions).values(contradiction).returning();
    return created;
  }

  async updateContradiction(id: number, data: Partial<InsertContradiction>): Promise<Contradiction | undefined> {
    const [updated] = await db.update(contradictions).set(data).where(eq(contradictions.id, id)).returning();
    return updated;
  }

  async getRiskScore(id: number): Promise<RiskScore | undefined> {
    const [score] = await db.select().from(riskScores).where(eq(riskScores.id, id));
    return score;
  }

  async getRiskScoresByCase(caseId: number): Promise<RiskScore[]> {
    return db.select().from(riskScores).where(eq(riskScores.caseId, caseId)).orderBy(desc(riskScores.createdAt));
  }

  async createRiskScore(score: InsertRiskScore): Promise<RiskScore> {
    const [created] = await db.insert(riskScores).values(score).returning();
    return created;
  }

  async getReport(id: number): Promise<Report | undefined> {
    const [report] = await db.select().from(reports).where(eq(reports.id, id));
    return report;
  }

  async getReportsByCase(caseId: number): Promise<Report[]> {
    return db.select().from(reports).where(eq(reports.caseId, caseId)).orderBy(desc(reports.createdAt));
  }

  async getReportsByWorkspace(workspaceId: number): Promise<Report[]> {
    const workspaceCases = await this.getCasesByWorkspace(workspaceId);
    const caseIds = workspaceCases.map(c => c.id);
    if (caseIds.length === 0) return [];
    const allReports: Report[] = [];
    for (const caseId of caseIds) {
      const caseReports = await this.getReportsByCase(caseId);
      allReports.push(...caseReports);
    }
    return allReports;
  }

  async createReport(report: InsertReport): Promise<Report> {
    const [created] = await db.insert(reports).values(report).returning();
    return created;
  }

  async updateReport(id: number, data: Partial<InsertReport>): Promise<Report | undefined> {
    const [updated] = await db.update(reports).set(data).where(eq(reports.id, id)).returning();
    return updated;
  }

  async getReportVersion(id: number): Promise<ReportVersion | undefined> {
    const [version] = await db.select().from(reportVersions).where(eq(reportVersions.id, id));
    return version;
  }

  async getReportVersionsByReport(reportId: number): Promise<ReportVersion[]> {
    return db.select().from(reportVersions).where(eq(reportVersions.reportId, reportId)).orderBy(desc(reportVersions.createdAt));
  }

  async createReportVersion(version: InsertReportVersion): Promise<ReportVersion> {
    const [created] = await db.insert(reportVersions).values(version).returning();
    return created;
  }

  async deductCredits(workspaceId: number, userId: number, amount: number, action: string, caseId?: number): Promise<CreditLedgerEntry> {
    const workspace = await this.getWorkspace(workspaceId);
    if (!workspace) throw new Error("Workspace not found");
    if (workspace.credits < amount) throw new Error("Insufficient credits");

    const newBalance = workspace.credits - amount;
    await this.updateWorkspace(workspaceId, { credits: newBalance } as any);

    const entry: InsertCreditLedgerEntry = {
      workspaceId,
      userId,
      action,
      creditsChange: -amount,
      balanceAfter: newBalance,
      caseId: caseId || null,
      status: "completed",
    };
    const [created] = await db.insert(creditLedger).values(entry).returning();
    return created;
  }

  async refundCredits(workspaceId: number, userId: number, amount: number, action: string, caseId?: number): Promise<CreditLedgerEntry> {
    const workspace = await this.getWorkspace(workspaceId);
    if (!workspace) throw new Error("Workspace not found");

    const newBalance = workspace.credits + amount;
    await this.updateWorkspace(workspaceId, { credits: newBalance } as any);

    const entry: InsertCreditLedgerEntry = {
      workspaceId,
      userId,
      action: `refund_${action}`,
      creditsChange: amount,
      balanceAfter: newBalance,
      caseId: caseId || null,
      status: "refunded",
    };
    const [created] = await db.insert(creditLedger).values(entry).returning();
    return created;
  }

  async getBalance(workspaceId: number): Promise<number> {
    const workspace = await this.getWorkspace(workspaceId);
    if (!workspace) throw new Error("Workspace not found");
    return workspace.credits;
  }

  async getCreditHistory(workspaceId: number): Promise<CreditLedgerEntry[]> {
    return db.select().from(creditLedger).where(eq(creditLedger.workspaceId, workspaceId)).orderBy(desc(creditLedger.createdAt));
  }

  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const [created] = await db.insert(auditLogs).values(log).returning();
    return created;
  }

  async getAuditLogs(workspaceId: number, filters?: {
    userId?: number;
    action?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<AuditLog[]> {
    const conditions = [eq(auditLogs.workspaceId, workspaceId)];

    if (filters?.userId) {
      conditions.push(eq(auditLogs.userId, filters.userId));
    }
    if (filters?.action) {
      conditions.push(like(auditLogs.action, `%${filters.action}%`));
    }
    if (filters?.startDate) {
      conditions.push(gte(auditLogs.timestamp, filters.startDate));
    }
    if (filters?.endDate) {
      conditions.push(lte(auditLogs.timestamp, filters.endDate));
    }

    return db.select().from(auditLogs).where(and(...conditions)).orderBy(desc(auditLogs.timestamp));
  }

  async getAnnotation(id: number): Promise<Annotation | undefined> {
    const [annotation] = await db.select().from(annotations).where(eq(annotations.id, id));
    return annotation;
  }

  async getAnnotationsByReport(reportId: number): Promise<Annotation[]> {
    return db.select().from(annotations).where(eq(annotations.reportId, reportId));
  }

  async createAnnotation(annotation: InsertAnnotation): Promise<Annotation> {
    const [created] = await db.insert(annotations).values(annotation).returning();
    return created;
  }

  async updateAnnotation(id: number, data: Partial<InsertAnnotation>): Promise<Annotation | undefined> {
    const [updated] = await db.update(annotations).set(data).where(eq(annotations.id, id)).returning();
    return updated;
  }

  async getSimulation(id: number): Promise<Simulation | undefined> {
    const [sim] = await db.select().from(simulations).where(eq(simulations.id, id));
    return sim;
  }

  async getSimulationsByCase(caseId: number): Promise<Simulation[]> {
    return db.select().from(simulations).where(eq(simulations.caseId, caseId)).orderBy(desc(simulations.createdAt));
  }

  async createSimulation(simulation: InsertSimulation): Promise<Simulation> {
    const [created] = await db.insert(simulations).values(simulation).returning();
    return created;
  }
}

export const storage = new DatabaseStorage();
