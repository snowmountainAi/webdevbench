import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  integer,
  serial,
  timestamp,
  jsonb,
  real,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const workspaces = pgTable("workspaces", {
  id: serial("id").primaryKey(),
  firmName: text("firm_name").notNull(),
  sebiRegistration: text("sebi_registration").notNull(),
  primaryContact: text("primary_contact").notNull(),
  complianceOfficerEmail: text("compliance_officer_email").notNull(),
  logo: text("logo"),
  riskWeights: jsonb("risk_weights").$type<Record<string, number>>().default({}),
  credits: integer("credits").notNull().default(1000),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull(),
  role: text("role", {
    enum: ["firm_admin", "lead_analyst", "junior_analyst", "compliance_officer", "viewer"],
  }).notNull(),
  workspaceId: integer("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
});

export const cases = pgTable("cases", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  targetEntity: text("target_entity").notNull(),
  entityType: text("entity_type").notNull(),
  investigationType: text("investigation_type").notNull(),
  priority: text("priority", { enum: ["critical", "high", "standard", "low"] })
    .notNull()
    .default("standard"),
  deadline: timestamp("deadline"),
  notes: text("notes"),
  status: text("status", {
    enum: ["open", "in_progress", "review", "closed"],
  })
    .notNull()
    .default("open"),
  workspaceId: integer("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  createdBy: integer("created_by")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  filename: text("filename").notNull(),
  filePath: text("file_path").notNull(),
  extractedText: text("extracted_text"),
  ocrStatus: text("ocr_status", {
    enum: ["pending", "processing", "completed", "failed"],
  })
    .notNull()
    .default("pending"),
  caseId: integer("case_id")
    .notNull()
    .references(() => cases.id, { onDelete: "cascade" }),
  workspaceId: integer("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const entityExtractions = pgTable("entity_extractions", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  entities: jsonb("entities").$type<Record<string, any>[]>().default([]),
  financialFigures: jsonb("financial_figures").$type<Record<string, any>[]>().default([]),
  regulatoryRefs: jsonb("regulatory_refs").$type<Record<string, any>[]>().default([]),
  confidenceScores: jsonb("confidence_scores").$type<Record<string, number>>().default({}),
  caseId: integer("case_id")
    .notNull()
    .references(() => cases.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const contradictions = pgTable("contradictions", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id")
    .notNull()
    .references(() => cases.id, { onDelete: "cascade" }),
  contradictionData: jsonb("contradiction_data").$type<Record<string, any>[]>().default([]),
  severity: text("severity", { enum: ["low", "medium", "high", "critical"] })
    .notNull()
    .default("medium"),
  status: text("status", { enum: ["detected", "reviewed", "resolved", "dismissed"] })
    .notNull()
    .default("detected"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const riskScores = pgTable("risk_scores", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id")
    .notNull()
    .references(() => cases.id, { onDelete: "cascade" }),
  financialRisk: real("financial_risk").notNull().default(0),
  regulatoryRisk: real("regulatory_risk").notNull().default(0),
  reputationRisk: real("reputation_risk").notNull().default(0),
  operationalRisk: real("operational_risk").notNull().default(0),
  compositeScore: real("composite_score").notNull().default(0),
  reasoning: jsonb("reasoning").$type<Record<string, string>>().default({}),
  confidence: real("confidence").notNull().default(0),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id")
    .notNull()
    .references(() => cases.id, { onDelete: "cascade" }),
  reportData: jsonb("report_data").$type<Record<string, any>>().default({}),
  status: text("status", { enum: ["draft", "approved", "finalized"] })
    .notNull()
    .default("draft"),
  version: integer("version").notNull().default(1),
  createdBy: integer("created_by")
    .notNull()
    .references(() => users.id),
  approvedBy: integer("approved_by").references(() => users.id),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const reportVersions = pgTable("report_versions", {
  id: serial("id").primaryKey(),
  reportId: integer("report_id")
    .notNull()
    .references(() => reports.id, { onDelete: "cascade" }),
  versionNumber: integer("version_number").notNull(),
  content: jsonb("content").$type<Record<string, any>>().default({}),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const creditLedger = pgTable("credit_ledger", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  action: text("action").notNull(),
  creditsChange: integer("credits_change").notNull(),
  balanceAfter: integer("balance_after").notNull(),
  caseId: integer("case_id").references(() => cases.id),
  status: text("status", { enum: ["completed", "refunded", "failed"] })
    .notNull()
    .default("completed"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  workspaceId: integer("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  action: text("action").notNull(),
  details: jsonb("details").$type<Record<string, any>>().default({}),
  ipAddress: text("ip_address"),
  aiModel: text("ai_model"),
  creditCost: integer("credit_cost"),
  timestamp: timestamp("timestamp").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const annotations = pgTable("annotations", {
  id: serial("id").primaryKey(),
  reportId: integer("report_id")
    .notNull()
    .references(() => reports.id, { onDelete: "cascade" }),
  section: text("section").notNull(),
  originalContent: text("original_content").notNull(),
  overrideContent: text("override_content").notNull(),
  justification: text("justification").notNull(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const simulations = pgTable("simulations", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id")
    .notNull()
    .references(() => cases.id, { onDelete: "cascade" }),
  type: text("type", { enum: ["monte_carlo", "temporal"] }).notNull(),
  inputParams: jsonb("input_params").$type<Record<string, any>>().default({}),
  results: jsonb("results").$type<Record<string, any>>().default({}),
  createdBy: integer("created_by")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertWorkspaceSchema = createInsertSchema(workspaces).omit({
  id: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
});

export const insertCaseSchema = createInsertSchema(cases).omit({
  id: true,
  createdAt: true,
});

export const insertDocumentSchema = createInsertSchema(documents).omit({
  id: true,
  createdAt: true,
});

export const insertEntityExtractionSchema = createInsertSchema(entityExtractions).omit({
  id: true,
  createdAt: true,
});

export const insertContradictionSchema = createInsertSchema(contradictions).omit({
  id: true,
  createdAt: true,
});

export const insertRiskScoreSchema = createInsertSchema(riskScores).omit({
  id: true,
  createdAt: true,
});

export const insertReportSchema = createInsertSchema(reports).omit({
  id: true,
  createdAt: true,
});

export const insertReportVersionSchema = createInsertSchema(reportVersions).omit({
  id: true,
  createdAt: true,
});

export const insertCreditLedgerSchema = createInsertSchema(creditLedger).omit({
  id: true,
  createdAt: true,
});

export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({
  id: true,
  timestamp: true,
});

export const insertAnnotationSchema = createInsertSchema(annotations).omit({
  id: true,
  createdAt: true,
});

export const insertSimulationSchema = createInsertSchema(simulations).omit({
  id: true,
  createdAt: true,
});

export type Workspace = typeof workspaces.$inferSelect;
export type InsertWorkspace = z.infer<typeof insertWorkspaceSchema>;

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Case = typeof cases.$inferSelect;
export type InsertCase = z.infer<typeof insertCaseSchema>;

export type Document = typeof documents.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;

export type EntityExtraction = typeof entityExtractions.$inferSelect;
export type InsertEntityExtraction = z.infer<typeof insertEntityExtractionSchema>;

export type Contradiction = typeof contradictions.$inferSelect;
export type InsertContradiction = z.infer<typeof insertContradictionSchema>;

export type RiskScore = typeof riskScores.$inferSelect;
export type InsertRiskScore = z.infer<typeof insertRiskScoreSchema>;

export type Report = typeof reports.$inferSelect;
export type InsertReport = z.infer<typeof insertReportSchema>;

export type ReportVersion = typeof reportVersions.$inferSelect;
export type InsertReportVersion = z.infer<typeof insertReportVersionSchema>;

export type CreditLedgerEntry = typeof creditLedger.$inferSelect;
export type InsertCreditLedgerEntry = z.infer<typeof insertCreditLedgerSchema>;

export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;

export type Annotation = typeof annotations.$inferSelect;
export type InsertAnnotation = z.infer<typeof insertAnnotationSchema>;

export type Simulation = typeof simulations.$inferSelect;
export type InsertSimulation = z.infer<typeof insertSimulationSchema>;
