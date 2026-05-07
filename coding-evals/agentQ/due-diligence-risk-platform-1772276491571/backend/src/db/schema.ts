import { pgTable, unique, serial, text, timestamp, index, foreignKey, check, uuid, integer, boolean, real, jsonb, uniqueIndex } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const migrations = pgTable("_migrations", {
	id: serial().primaryKey().notNull(),
	filename: text().notNull(),
	appliedAt: timestamp("applied_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("_migrations_filename_key").on(table.filename),
]);

export const cases = pgTable("cases", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	caseName: text("case_name").notNull(),
	targetEntityName: text("target_entity_name").notNull(),
	entityType: text("entity_type").default('company').notNull(),
	investigationType: text("investigation_type").default('pre_investment').notNull(),
	priority: text().default('medium').notNull(),
	status: text().default('active').notNull(),
	pipelineStage: text("pipeline_stage").default('not_started').notNull(),
	riskScoreOverall: integer("risk_score_overall"),
	deadline: timestamp({ withTimezone: true, mode: 'string' }),
	notes: text(),
	createdBy: uuid("created_by"),
	lastActivityAt: timestamp("last_activity_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_cases_created_by").using("btree", table.createdBy.asc().nullsLast().op("uuid_ops")),
	index("idx_cases_last_activity_at").using("btree", table.lastActivityAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_cases_priority").using("btree", table.priority.asc().nullsLast().op("text_ops")),
	index("idx_cases_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_cases_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "cases_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "cases_created_by_fkey"
		}).onDelete("set null"),
	check("cases_entity_type_check", sql`entity_type = ANY (ARRAY['company'::text, 'individual'::text, 'partnership'::text, 'trust'::text, 'government_entity'::text])`),
	check("cases_investigation_type_check", sql`investigation_type = ANY (ARRAY['pre_investment'::text, 'post_investment'::text, 'annual_review'::text, 'incident_triggered'::text, 'regulatory_compliance'::text])`),
	check("cases_priority_check", sql`priority = ANY (ARRAY['critical'::text, 'high'::text, 'medium'::text, 'low'::text])`),
	check("cases_status_check", sql`status = ANY (ARRAY['active'::text, 'archived'::text, 'deleted'::text])`),
	check("cases_pipeline_stage_check", sql`pipeline_stage = ANY (ARRAY['not_started'::text, 'document_collection'::text, 'entity_extraction'::text, 'contradiction_analysis'::text, 'risk_scoring'::text, 'report_generation'::text, 'completed'::text])`),
]);

export const documents = pgTable("documents", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	fileName: text("file_name").notNull(),
	fileType: text("file_type").notNull(),
	fileSize: integer("file_size"),
	fileUrl: text("file_url"),
	storageKey: text("storage_key"),
	isImage: boolean("is_image").default(false).notNull(),
	extractedText: text("extracted_text"),
	extractionStatus: text("extraction_status").default('pending').notNull(),
	ocrStatus: text("ocr_status"),
	ocrConfidence: real("ocr_confidence"),
	visionAnalysisStatus: text("vision_analysis_status"),
	uploadedBy: uuid("uploaded_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_documents_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_documents_extraction_status").using("btree", table.extractionStatus.asc().nullsLast().op("text_ops")),
	index("idx_documents_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "documents_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "documents_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.uploadedBy],
			foreignColumns: [users.id],
			name: "documents_uploaded_by_fkey"
		}).onDelete("set null"),
	check("documents_extraction_status_check", sql`extraction_status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text])`),
	check("documents_ocr_status_check", sql`(ocr_status IS NULL) OR (ocr_status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text]))`),
	check("documents_vision_analysis_status_check", sql`(vision_analysis_status IS NULL) OR (vision_analysis_status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text]))`),
]);

export const extractedEntities = pgTable("extracted_entities", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	documentId: uuid("document_id").notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	entityType: text("entity_type").notNull(),
	entityValue: text("entity_value").notNull(),
	confidence: real(),
	sourceLocation: text("source_location"),
	isVerified: boolean("is_verified").default(false).notNull(),
	verifiedBy: uuid("verified_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	entityMetadata: jsonb("entity_metadata"),
	confidenceScore: integer("confidence_score"),
	isLowConfidence: boolean("is_low_confidence").default(false),
	analystReviewStatus: text("analyst_review_status").default('pending'),
	reviewedBy: uuid("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	originalValue: text("original_value"),
	sourcePage: integer("source_page"),
}, (table) => [
	index("idx_extracted_entities_analyst_review_status").using("btree", table.analystReviewStatus.asc().nullsLast().op("text_ops")),
	index("idx_extracted_entities_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_extracted_entities_document_id").using("btree", table.documentId.asc().nullsLast().op("uuid_ops")),
	index("idx_extracted_entities_entity_type").using("btree", table.entityType.asc().nullsLast().op("text_ops")),
	index("idx_extracted_entities_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.reviewedBy],
			foreignColumns: [users.id],
			name: "extracted_entities_reviewed_by_fkey"
		}),
	foreignKey({
			columns: [table.documentId],
			foreignColumns: [documents.id],
			name: "extracted_entities_document_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "extracted_entities_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "extracted_entities_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.verifiedBy],
			foreignColumns: [users.id],
			name: "extracted_entities_verified_by_fkey"
		}).onDelete("set null"),
]);

export const contradictions = pgTable("contradictions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	documentAId: uuid("document_a_id"),
	documentBId: uuid("document_b_id"),
	contradictionType: text("contradiction_type").notNull(),
	severity: text().default('medium').notNull(),
	description: text().notNull(),
	textA: text("text_a"),
	textB: text("text_b"),
	aiExplanation: text("ai_explanation"),
	status: text().default('pending').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	analysisId: uuid("analysis_id"),
	category: text(),
	documentAReference: text("document_a_reference"),
	documentAValue: text("document_a_value"),
	documentBReference: text("document_b_reference"),
	documentBValue: text("document_b_value"),
	aiReasoning: text("ai_reasoning"),
}, (table) => [
	index("idx_contradictions_analysis_id").using("btree", table.analysisId.asc().nullsLast().op("uuid_ops")),
	index("idx_contradictions_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_contradictions_severity").using("btree", table.severity.asc().nullsLast().op("text_ops")),
	index("idx_contradictions_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_contradictions_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "contradictions_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "contradictions_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.documentAId],
			foreignColumns: [documents.id],
			name: "contradictions_document_a_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.documentBId],
			foreignColumns: [documents.id],
			name: "contradictions_document_b_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.analysisId],
			foreignColumns: [contradictionAnalyses.id],
			name: "contradictions_analysis_id_fkey"
		}).onDelete("cascade"),
	check("contradictions_severity_check", sql`severity = ANY (ARRAY['critical'::text, 'high'::text, 'medium'::text, 'low'::text])`),
	check("contradictions_status_check", sql`status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'dismissed'::text, 'resolved'::text])`),
]);

export const riskDimensions = pgTable("risk_dimensions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	assessmentId: uuid("assessment_id").notNull(),
	dimensionName: text("dimension_name").notNull(),
	score: integer(),
	reasoning: text(),
	evidence: text(),
	confidence: real(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_risk_dimensions_assessment_id").using("btree", table.assessmentId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.assessmentId],
			foreignColumns: [riskAssessments.id],
			name: "risk_dimensions_assessment_id_fkey"
		}).onDelete("cascade"),
]);

export const users = pgTable("users", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	email: text().notNull(),
	qbUserId: text("qb_user_id"),
	avatarUrl: text("avatar_url"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	name: text(),
	status: text().default('pending').notNull(),
	role: text().default('user').notNull(),
}, (table) => [
	index("idx_users_email").using("btree", table.email.asc().nullsLast().op("text_ops")),
	index("idx_users_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	unique("users_email_unique").on(table.email),
]);

export const riskAssessments = pgTable("risk_assessments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	overallScore: integer("overall_score"),
	assessmentData: jsonb("assessment_data"),
	status: text().default('draft').notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	triggeredBy: uuid("triggered_by"),
	financialScore: integer("financial_score"),
	financialReasoning: text("financial_reasoning"),
	financialEvidence: jsonb("financial_evidence"),
	financialConfidence: text("financial_confidence"),
	regulatoryScore: integer("regulatory_score"),
	regulatoryReasoning: text("regulatory_reasoning"),
	regulatoryEvidence: jsonb("regulatory_evidence"),
	regulatoryConfidence: text("regulatory_confidence"),
	reputationScore: integer("reputation_score"),
	reputationReasoning: text("reputation_reasoning"),
	reputationEvidence: jsonb("reputation_evidence"),
	reputationConfidence: text("reputation_confidence"),
	operationalScore: integer("operational_score"),
	operationalReasoning: text("operational_reasoning"),
	operationalEvidence: jsonb("operational_evidence"),
	operationalConfidence: text("operational_confidence"),
	compositeScore: real("composite_score"),
	weightFinancial: integer("weight_financial"),
	weightRegulatory: integer("weight_regulatory"),
	weightReputation: integer("weight_reputation"),
	weightOperational: integer("weight_operational"),
	aiModelUsed: text("ai_model_used"),
	creditsCharged: integer("credits_charged"),
	ledgerEntryId: uuid("ledger_entry_id"),
}, (table) => [
	index("idx_risk_assessments_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_risk_assessments_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "risk_assessments_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "risk_assessments_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "risk_assessments_created_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.triggeredBy],
			foreignColumns: [users.id],
			name: "risk_assessments_triggered_by_fkey"
		}),
	foreignKey({
			columns: [table.ledgerEntryId],
			foreignColumns: [creditLedger.id],
			name: "risk_assessments_ledger_entry_id_fkey"
		}),
	check("risk_assessments_status_check", sql`status = ANY (ARRAY['draft'::text, 'in_progress'::text, 'processing'::text, 'completed'::text, 'failed'::text, 'approved'::text])`),
]);

export const reports = pgTable("reports", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	reportType: text("report_type").default('due_diligence').notNull(),
	title: text().notNull(),
	contentJson: jsonb("content_json"),
	status: text().default('draft').notNull(),
	version: integer().default(1).notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	feedback: text(),
	previousStatusBeforeFlag: text("previous_status_before_flag"),
	isLocked: boolean("is_locked").default(false).notNull(),
}, (table) => [
	index("idx_reports_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_reports_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "reports_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "reports_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "reports_created_by_fkey"
		}).onDelete("set null"),
	check("reports_status_check", sql`status = ANY (ARRAY['draft'::text, 'in_progress'::text, 'completed'::text, 'approved'::text, 'published'::text, 'ready_for_review'::text, 'changes_requested'::text, 'flagged'::text])`),
]);

export const searchIndex = pgTable("search_index", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	caseId: uuid("case_id"),
	documentId: uuid("document_id"),
	contentType: text("content_type").notNull(),
	contentText: text("content_text").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_search_index_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_search_index_document_id").using("btree", table.documentId.asc().nullsLast().op("uuid_ops")),
	index("idx_search_index_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.documentId],
			foreignColumns: [documents.id],
			name: "search_index_document_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "search_index_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "search_index_case_id_fkey"
		}).onDelete("cascade"),
]);

export const reportVersions = pgTable("report_versions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	reportId: uuid("report_id").notNull(),
	versionNumber: integer("version_number").notNull(),
	contentJson: jsonb("content_json"),
	createdBy: uuid("created_by"),
	changeDescription: text("change_description"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_report_versions_report_id").using("btree", table.reportId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.reportId],
			foreignColumns: [reports.id],
			name: "report_versions_report_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "report_versions_created_by_fkey"
		}).onDelete("set null"),
]);

export const reportAnnotations = pgTable("report_annotations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	reportId: uuid("report_id").notNull(),
	sectionKey: text("section_key").notNull(),
	originalContent: text("original_content"),
	overrideText: text("override_text").notNull(),
	justification: text().notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_report_annotations_report_id").using("btree", table.reportId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.reportId],
			foreignColumns: [reports.id],
			name: "report_annotations_report_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "report_annotations_created_by_fkey"
		}).onDelete("set null"),
]);

export const reportShareLinks = pgTable("report_share_links", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	reportId: uuid("report_id").notNull(),
	token: text().notNull(),
	passwordHash: text("password_hash"),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	isRevoked: boolean("is_revoked").default(false).notNull(),
	accessCount: integer("access_count").default(0).notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_report_share_links_report_id").using("btree", table.reportId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("idx_report_share_links_token").using("btree", table.token.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.reportId],
			foreignColumns: [reports.id],
			name: "report_share_links_report_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "report_share_links_created_by_fkey"
		}).onDelete("set null"),
	unique("report_share_links_token_key").on(table.token),
]);

export const notifications = pgTable("notifications", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	userId: uuid("user_id").notNull(),
	type: text().notNull(),
	title: text().notNull(),
	message: text().notNull(),
	relatedEntityType: text("related_entity_type"),
	relatedEntityId: text("related_entity_id"),
	readAt: timestamp("read_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_notifications_read_at").using("btree", table.readAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_notifications_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	index("idx_notifications_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "notifications_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "notifications_user_id_fkey"
		}).onDelete("cascade"),
]);

export const creditPurchaseRequests = pgTable("credit_purchase_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	requestedBy: uuid("requested_by").notNull(),
	packageName: text("package_name").notNull(),
	creditsAmount: integer("credits_amount").notNull(),
	priceInr: integer("price_inr").notNull(),
	paymentProofS3Key: text("payment_proof_s3_key"),
	status: text().default('pending').notNull(),
	reviewedBy: uuid("reviewed_by"),
	reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: 'string' }),
	rejectionReason: text("rejection_reason"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_credit_purchase_requests_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_credit_purchase_requests_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "credit_purchase_requests_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.requestedBy],
			foreignColumns: [users.id],
			name: "credit_purchase_requests_requested_by_fkey"
		}),
	foreignKey({
			columns: [table.reviewedBy],
			foreignColumns: [users.id],
			name: "credit_purchase_requests_reviewed_by_fkey"
		}),
	check("credit_purchase_requests_status_check", sql`status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])`),
]);

export const analysisResults = pgTable("analysis_results", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	type: text().notNull(),
	status: text().default('pending').notNull(),
	resultData: jsonb("result_data"),
	aiModelUsed: text("ai_model_used"),
	creditCost: integer("credit_cost"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_analysis_results_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_analysis_results_type").using("btree", table.type.asc().nullsLast().op("text_ops")),
	index("idx_analysis_results_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "analysis_results_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "analysis_results_workspace_id_fkey"
		}).onDelete("cascade"),
]);

export const monteCarloSimulations = pgTable("monte_carlo_simulations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	triggeredBy: uuid("triggered_by").notNull(),
	status: text().default('processing').notNull(),
	inputAssumptions: jsonb("input_assumptions"),
	confidenceInterval: jsonb("confidence_interval"),
	sensitivityAnalysis: jsonb("sensitivity_analysis"),
	aiModelUsed: text("ai_model_used"),
	disclaimer: text().default('AI-Simulated — Based on Extracted Data, Not Real-World Modeling'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	analystOverrides: jsonb("analyst_overrides"),
	customAssumptions: jsonb("custom_assumptions"),
	histogramData: jsonb("histogram_data"),
	scenarioBest: jsonb("scenario_best"),
	scenarioMedian: jsonb("scenario_median"),
	scenarioWorst: jsonb("scenario_worst"),
	errorMessage: text("error_message"),
	creditsCharged: integer("credits_charged").default(15),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("idx_monte_carlo_simulations_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_monte_carlo_simulations_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_monte_carlo_simulations_triggered_by").using("btree", table.triggeredBy.asc().nullsLast().op("uuid_ops")),
	index("idx_monte_carlo_simulations_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "monte_carlo_simulations_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "monte_carlo_simulations_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.triggeredBy],
			foreignColumns: [users.id],
			name: "monte_carlo_simulations_triggered_by_fkey"
		}),
	check("monte_carlo_simulations_status_check", sql`status = ANY (ARRAY['processing'::text, 'completed'::text, 'failed'::text])`),
]);

export const temporalSimulations = pgTable("temporal_simulations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	triggeredBy: uuid("triggered_by").notNull(),
	status: text().default('processing').notNull(),
	aiModelUsed: text("ai_model_used"),
	disclaimer: text().default('Projected trends based on historical document data. Not a forecast.'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	inputData: jsonb("input_data"),
	metrics: jsonb(),
	errorMessage: text("error_message"),
	creditsCharged: integer("credits_charged").default(10),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("idx_temporal_simulations_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_temporal_simulations_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_temporal_simulations_triggered_by").using("btree", table.triggeredBy.asc().nullsLast().op("uuid_ops")),
	index("idx_temporal_simulations_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "temporal_simulations_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "temporal_simulations_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.triggeredBy],
			foreignColumns: [users.id],
			name: "temporal_simulations_triggered_by_fkey"
		}),
	check("temporal_simulations_status_check", sql`status = ANY (ARRAY['processing'::text, 'completed'::text, 'failed'::text])`),
]);

export const extractedRelationships = pgTable("extracted_relationships", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	documentId: uuid("document_id").notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	sourceEntityId: uuid("source_entity_id"),
	targetEntityId: uuid("target_entity_id"),
	relationshipType: text("relationship_type").notNull(),
	confidenceScore: integer("confidence_score"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_extracted_relationships_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_extracted_relationships_document_id").using("btree", table.documentId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.documentId],
			foreignColumns: [documents.id],
			name: "extracted_relationships_document_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "extracted_relationships_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "extracted_relationships_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sourceEntityId],
			foreignColumns: [extractedEntities.id],
			name: "extracted_relationships_source_entity_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.targetEntityId],
			foreignColumns: [extractedEntities.id],
			name: "extracted_relationships_target_entity_id_fkey"
		}).onDelete("cascade"),
]);

export const extractedFinancials = pgTable("extracted_financials", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	documentId: uuid("document_id").notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	metricName: text("metric_name").notNull(),
	metricValue: text("metric_value").notNull(),
	numericValue: real("numeric_value"),
	currency: text().default('INR'),
	period: text(),
	confidenceScore: integer("confidence_score"),
	sourcePage: integer("source_page"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_extracted_financials_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_extracted_financials_document_id").using("btree", table.documentId.asc().nullsLast().op("uuid_ops")),
	index("idx_extracted_financials_metric_name").using("btree", table.metricName.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.documentId],
			foreignColumns: [documents.id],
			name: "extracted_financials_document_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "extracted_financials_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "extracted_financials_workspace_id_fkey"
		}).onDelete("cascade"),
]);

export const creditLedger = pgTable("credit_ledger", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	changeAmount: integer("change_amount").notNull(),
	balanceAfter: integer("balance_after").notNull(),
	description: text(),
	triggeredBy: uuid("triggered_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	referenceType: text("reference_type"),
	referenceId: text("reference_id"),
	userId: uuid("user_id"),
	actionType: text("action_type"),
	caseId: uuid("case_id"),
	documentId: uuid("document_id"),
	isRefund: boolean("is_refund").default(false),
	relatedLedgerId: uuid("related_ledger_id"),
	aiModelUsed: text("ai_model_used"),
}, (table) => [
	index("idx_credit_ledger_action_type").using("btree", table.actionType.asc().nullsLast().op("text_ops")),
	index("idx_credit_ledger_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_credit_ledger_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_credit_ledger_triggered_by").using("btree", table.triggeredBy.asc().nullsLast().op("uuid_ops")),
	index("idx_credit_ledger_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	index("idx_credit_ledger_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "credit_ledger_user_id_fkey"
		}),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "credit_ledger_case_id_fkey"
		}),
	foreignKey({
			columns: [table.documentId],
			foreignColumns: [documents.id],
			name: "credit_ledger_document_id_fkey"
		}),
	foreignKey({
			columns: [table.relatedLedgerId],
			foreignColumns: [table.id],
			name: "credit_ledger_related_ledger_id_fkey"
		}),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "credit_ledger_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.triggeredBy],
			foreignColumns: [users.id],
			name: "credit_ledger_triggered_by_fkey"
		}).onDelete("set null"),
]);

export const workspaces = pgTable("workspaces", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	sebiRegistrationNumber: text("sebi_registration_number"),
	primaryContactName: text("primary_contact_name"),
	primaryContactEmail: text("primary_contact_email"),
	primaryContactPhone: text("primary_contact_phone"),
	complianceOfficerEmail: text("compliance_officer_email"),
	logoUrl: text("logo_url"),
	riskWeights: jsonb("risk_weights"),
	subscriptionTier: text("subscription_tier").default('free').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_workspaces_subscription_tier").using("btree", table.subscriptionTier.asc().nullsLast().op("text_ops")),
]);

export const workspaceMemberships = pgTable("workspace_memberships", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	userId: uuid("user_id").notNull(),
	role: text().default('viewer').notNull(),
	status: text().default('pending').notNull(),
	joinedAt: timestamp("joined_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_workspace_memberships_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	index("idx_workspace_memberships_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("idx_workspace_memberships_workspace_user").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops"), table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "workspace_memberships_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "workspace_memberships_user_id_fkey"
		}).onDelete("cascade"),
	unique("workspace_memberships_workspace_user_unique").on(table.workspaceId, table.userId),
]);

export const visionAnalysisResults = pgTable("vision_analysis_results", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	documentId: uuid("document_id").notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	detectedDocumentType: text("detected_document_type"),
	extractedTables: jsonb("extracted_tables"),
	stampsSignatures: jsonb("stamps_signatures"),
	handwrittenNotes: jsonb("handwritten_notes"),
	imageQuality: text("image_quality"),
	refusalMessage: text("refusal_message"),
	aiModelUsed: text("ai_model_used"),
	creditsCharged: integer("credits_charged"),
	analysisStatus: text("analysis_status").default('processing'),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_vision_analysis_results_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_vision_analysis_results_document_id").using("btree", table.documentId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.documentId],
			foreignColumns: [documents.id],
			name: "vision_analysis_results_document_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "vision_analysis_results_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "vision_analysis_results_workspace_id_fkey"
		}).onDelete("cascade"),
	check("vision_analysis_results_image_quality_check", sql`(image_quality IS NULL) OR (image_quality = ANY (ARRAY['good'::text, 'fair'::text, 'poor'::text, 'unusable'::text]))`),
	check("vision_analysis_results_analysis_status_check", sql`analysis_status = ANY (ARRAY['processing'::text, 'completed'::text, 'failed'::text, 'refunded'::text])`),
]);

export const contradictionAnalyses = pgTable("contradiction_analyses", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	caseId: uuid("case_id").notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	triggeredBy: uuid("triggered_by").notNull(),
	status: text().default('processing'),
	totalContradictions: integer("total_contradictions").default(0),
	criticalCount: integer("critical_count").default(0),
	moderateCount: integer("moderate_count").default(0),
	minorCount: integer("minor_count").default(0),
	aiModelUsed: text("ai_model_used"),
	creditsCharged: integer("credits_charged"),
	ledgerEntryId: uuid("ledger_entry_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_contradiction_analyses_case_id").using("btree", table.caseId.asc().nullsLast().op("uuid_ops")),
	index("idx_contradiction_analyses_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.caseId],
			foreignColumns: [cases.id],
			name: "contradiction_analyses_case_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "contradiction_analyses_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.triggeredBy],
			foreignColumns: [users.id],
			name: "contradiction_analyses_triggered_by_fkey"
		}),
	foreignKey({
			columns: [table.ledgerEntryId],
			foreignColumns: [creditLedger.id],
			name: "contradiction_analyses_ledger_entry_id_fkey"
		}),
	check("contradiction_analyses_status_check", sql`status = ANY (ARRAY['processing'::text, 'completed'::text, 'failed'::text])`),
]);

export const auditTrail = pgTable("audit_trail", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	userId: uuid("user_id"),
	action: text().notNull(),
	entityType: text("entity_type").default('').notNull(),
	entityId: text("entity_id"),
	beforeState: jsonb("before_state"),
	afterState: jsonb("after_state"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	ipAddress: text("ip_address"),
	metadata: jsonb(),
	userEmail: text("user_email"),
	aiModelUsed: text("ai_model_used"),
	creditCost: integer("credit_cost"),
}, (table) => [
	index("idx_audit_trail_action").using("btree", table.action.asc().nullsLast().op("text_ops")),
	index("idx_audit_trail_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_audit_trail_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	index("idx_audit_trail_workspace_id").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "audit_trail_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "audit_trail_user_id_fkey"
		}).onDelete("set null"),
]);
