import { relations } from "drizzle-orm/relations";
import { workspaces, cases, users, documents, extractedEntities, contradictions, contradictionAnalyses, riskAssessments, riskDimensions, creditLedger, reports, searchIndex, reportVersions, reportAnnotations, reportShareLinks, notifications, creditPurchaseRequests, analysisResults, monteCarloSimulations, temporalSimulations, extractedRelationships, extractedFinancials, workspaceMemberships, visionAnalysisResults, auditTrail } from "./schema.ts";

export const casesRelations = relations(cases, ({one, many}) => ({
	workspace: one(workspaces, {
		fields: [cases.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [cases.createdBy],
		references: [users.id]
	}),
	documents: many(documents),
	extractedEntities: many(extractedEntities),
	contradictions: many(contradictions),
	riskAssessments: many(riskAssessments),
	reports: many(reports),
	searchIndices: many(searchIndex),
	analysisResults: many(analysisResults),
	monteCarloSimulations: many(monteCarloSimulations),
	temporalSimulations: many(temporalSimulations),
	extractedRelationships: many(extractedRelationships),
	extractedFinancials: many(extractedFinancials),
	creditLedgers: many(creditLedger),
	visionAnalysisResults: many(visionAnalysisResults),
	contradictionAnalyses: many(contradictionAnalyses),
}));

export const workspacesRelations = relations(workspaces, ({many}) => ({
	cases: many(cases),
	documents: many(documents),
	extractedEntities: many(extractedEntities),
	contradictions: many(contradictions),
	riskAssessments: many(riskAssessments),
	reports: many(reports),
	searchIndices: many(searchIndex),
	notifications: many(notifications),
	creditPurchaseRequests: many(creditPurchaseRequests),
	analysisResults: many(analysisResults),
	monteCarloSimulations: many(monteCarloSimulations),
	temporalSimulations: many(temporalSimulations),
	extractedRelationships: many(extractedRelationships),
	extractedFinancials: many(extractedFinancials),
	creditLedgers: many(creditLedger),
	workspaceMemberships: many(workspaceMemberships),
	visionAnalysisResults: many(visionAnalysisResults),
	contradictionAnalyses: many(contradictionAnalyses),
	auditTrails: many(auditTrail),
}));

export const usersRelations = relations(users, ({many}) => ({
	cases: many(cases),
	documents: many(documents),
	extractedEntities_reviewedBy: many(extractedEntities, {
		relationName: "extractedEntities_reviewedBy_users_id"
	}),
	extractedEntities_verifiedBy: many(extractedEntities, {
		relationName: "extractedEntities_verifiedBy_users_id"
	}),
	riskAssessments_createdBy: many(riskAssessments, {
		relationName: "riskAssessments_createdBy_users_id"
	}),
	riskAssessments_triggeredBy: many(riskAssessments, {
		relationName: "riskAssessments_triggeredBy_users_id"
	}),
	reports: many(reports),
	reportVersions: many(reportVersions),
	reportAnnotations: many(reportAnnotations),
	reportShareLinks: many(reportShareLinks),
	notifications: many(notifications),
	creditPurchaseRequests_requestedBy: many(creditPurchaseRequests, {
		relationName: "creditPurchaseRequests_requestedBy_users_id"
	}),
	creditPurchaseRequests_reviewedBy: many(creditPurchaseRequests, {
		relationName: "creditPurchaseRequests_reviewedBy_users_id"
	}),
	monteCarloSimulations: many(monteCarloSimulations),
	temporalSimulations: many(temporalSimulations),
	creditLedgers_userId: many(creditLedger, {
		relationName: "creditLedger_userId_users_id"
	}),
	creditLedgers_triggeredBy: many(creditLedger, {
		relationName: "creditLedger_triggeredBy_users_id"
	}),
	workspaceMemberships: many(workspaceMemberships),
	contradictionAnalyses: many(contradictionAnalyses),
	auditTrails: many(auditTrail),
}));

export const documentsRelations = relations(documents, ({one, many}) => ({
	case: one(cases, {
		fields: [documents.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [documents.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [documents.uploadedBy],
		references: [users.id]
	}),
	extractedEntities: many(extractedEntities),
	contradictions_documentAId: many(contradictions, {
		relationName: "contradictions_documentAId_documents_id"
	}),
	contradictions_documentBId: many(contradictions, {
		relationName: "contradictions_documentBId_documents_id"
	}),
	searchIndices: many(searchIndex),
	extractedRelationships: many(extractedRelationships),
	extractedFinancials: many(extractedFinancials),
	creditLedgers: many(creditLedger),
	visionAnalysisResults: many(visionAnalysisResults),
}));

export const extractedEntitiesRelations = relations(extractedEntities, ({one, many}) => ({
	user_reviewedBy: one(users, {
		fields: [extractedEntities.reviewedBy],
		references: [users.id],
		relationName: "extractedEntities_reviewedBy_users_id"
	}),
	document: one(documents, {
		fields: [extractedEntities.documentId],
		references: [documents.id]
	}),
	case: one(cases, {
		fields: [extractedEntities.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [extractedEntities.workspaceId],
		references: [workspaces.id]
	}),
	user_verifiedBy: one(users, {
		fields: [extractedEntities.verifiedBy],
		references: [users.id],
		relationName: "extractedEntities_verifiedBy_users_id"
	}),
	extractedRelationships_sourceEntityId: many(extractedRelationships, {
		relationName: "extractedRelationships_sourceEntityId_extractedEntities_id"
	}),
	extractedRelationships_targetEntityId: many(extractedRelationships, {
		relationName: "extractedRelationships_targetEntityId_extractedEntities_id"
	}),
}));

export const contradictionsRelations = relations(contradictions, ({one}) => ({
	case: one(cases, {
		fields: [contradictions.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [contradictions.workspaceId],
		references: [workspaces.id]
	}),
	document_documentAId: one(documents, {
		fields: [contradictions.documentAId],
		references: [documents.id],
		relationName: "contradictions_documentAId_documents_id"
	}),
	document_documentBId: one(documents, {
		fields: [contradictions.documentBId],
		references: [documents.id],
		relationName: "contradictions_documentBId_documents_id"
	}),
	contradictionAnalysis: one(contradictionAnalyses, {
		fields: [contradictions.analysisId],
		references: [contradictionAnalyses.id]
	}),
}));

export const contradictionAnalysesRelations = relations(contradictionAnalyses, ({one, many}) => ({
	contradictions: many(contradictions),
	case: one(cases, {
		fields: [contradictionAnalyses.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [contradictionAnalyses.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [contradictionAnalyses.triggeredBy],
		references: [users.id]
	}),
	creditLedger: one(creditLedger, {
		fields: [contradictionAnalyses.ledgerEntryId],
		references: [creditLedger.id]
	}),
}));

export const riskDimensionsRelations = relations(riskDimensions, ({one}) => ({
	riskAssessment: one(riskAssessments, {
		fields: [riskDimensions.assessmentId],
		references: [riskAssessments.id]
	}),
}));

export const riskAssessmentsRelations = relations(riskAssessments, ({one, many}) => ({
	riskDimensions: many(riskDimensions),
	case: one(cases, {
		fields: [riskAssessments.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [riskAssessments.workspaceId],
		references: [workspaces.id]
	}),
	user_createdBy: one(users, {
		fields: [riskAssessments.createdBy],
		references: [users.id],
		relationName: "riskAssessments_createdBy_users_id"
	}),
	user_triggeredBy: one(users, {
		fields: [riskAssessments.triggeredBy],
		references: [users.id],
		relationName: "riskAssessments_triggeredBy_users_id"
	}),
	creditLedger: one(creditLedger, {
		fields: [riskAssessments.ledgerEntryId],
		references: [creditLedger.id]
	}),
}));

export const creditLedgerRelations = relations(creditLedger, ({one, many}) => ({
	riskAssessments: many(riskAssessments),
	user_userId: one(users, {
		fields: [creditLedger.userId],
		references: [users.id],
		relationName: "creditLedger_userId_users_id"
	}),
	case: one(cases, {
		fields: [creditLedger.caseId],
		references: [cases.id]
	}),
	document: one(documents, {
		fields: [creditLedger.documentId],
		references: [documents.id]
	}),
	creditLedger: one(creditLedger, {
		fields: [creditLedger.relatedLedgerId],
		references: [creditLedger.id],
		relationName: "creditLedger_relatedLedgerId_creditLedger_id"
	}),
	creditLedgers: many(creditLedger, {
		relationName: "creditLedger_relatedLedgerId_creditLedger_id"
	}),
	workspace: one(workspaces, {
		fields: [creditLedger.workspaceId],
		references: [workspaces.id]
	}),
	user_triggeredBy: one(users, {
		fields: [creditLedger.triggeredBy],
		references: [users.id],
		relationName: "creditLedger_triggeredBy_users_id"
	}),
	contradictionAnalyses: many(contradictionAnalyses),
}));

export const reportsRelations = relations(reports, ({one, many}) => ({
	case: one(cases, {
		fields: [reports.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [reports.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [reports.createdBy],
		references: [users.id]
	}),
	reportVersions: many(reportVersions),
	reportAnnotations: many(reportAnnotations),
	reportShareLinks: many(reportShareLinks),
}));

export const searchIndexRelations = relations(searchIndex, ({one}) => ({
	document: one(documents, {
		fields: [searchIndex.documentId],
		references: [documents.id]
	}),
	workspace: one(workspaces, {
		fields: [searchIndex.workspaceId],
		references: [workspaces.id]
	}),
	case: one(cases, {
		fields: [searchIndex.caseId],
		references: [cases.id]
	}),
}));

export const reportVersionsRelations = relations(reportVersions, ({one}) => ({
	report: one(reports, {
		fields: [reportVersions.reportId],
		references: [reports.id]
	}),
	user: one(users, {
		fields: [reportVersions.createdBy],
		references: [users.id]
	}),
}));

export const reportAnnotationsRelations = relations(reportAnnotations, ({one}) => ({
	report: one(reports, {
		fields: [reportAnnotations.reportId],
		references: [reports.id]
	}),
	user: one(users, {
		fields: [reportAnnotations.createdBy],
		references: [users.id]
	}),
}));

export const reportShareLinksRelations = relations(reportShareLinks, ({one}) => ({
	report: one(reports, {
		fields: [reportShareLinks.reportId],
		references: [reports.id]
	}),
	user: one(users, {
		fields: [reportShareLinks.createdBy],
		references: [users.id]
	}),
}));

export const notificationsRelations = relations(notifications, ({one}) => ({
	workspace: one(workspaces, {
		fields: [notifications.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [notifications.userId],
		references: [users.id]
	}),
}));

export const creditPurchaseRequestsRelations = relations(creditPurchaseRequests, ({one}) => ({
	workspace: one(workspaces, {
		fields: [creditPurchaseRequests.workspaceId],
		references: [workspaces.id]
	}),
	user_requestedBy: one(users, {
		fields: [creditPurchaseRequests.requestedBy],
		references: [users.id],
		relationName: "creditPurchaseRequests_requestedBy_users_id"
	}),
	user_reviewedBy: one(users, {
		fields: [creditPurchaseRequests.reviewedBy],
		references: [users.id],
		relationName: "creditPurchaseRequests_reviewedBy_users_id"
	}),
}));

export const analysisResultsRelations = relations(analysisResults, ({one}) => ({
	case: one(cases, {
		fields: [analysisResults.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [analysisResults.workspaceId],
		references: [workspaces.id]
	}),
}));

export const monteCarloSimulationsRelations = relations(monteCarloSimulations, ({one}) => ({
	case: one(cases, {
		fields: [monteCarloSimulations.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [monteCarloSimulations.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [monteCarloSimulations.triggeredBy],
		references: [users.id]
	}),
}));

export const temporalSimulationsRelations = relations(temporalSimulations, ({one}) => ({
	case: one(cases, {
		fields: [temporalSimulations.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [temporalSimulations.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [temporalSimulations.triggeredBy],
		references: [users.id]
	}),
}));

export const extractedRelationshipsRelations = relations(extractedRelationships, ({one}) => ({
	document: one(documents, {
		fields: [extractedRelationships.documentId],
		references: [documents.id]
	}),
	case: one(cases, {
		fields: [extractedRelationships.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [extractedRelationships.workspaceId],
		references: [workspaces.id]
	}),
	extractedEntity_sourceEntityId: one(extractedEntities, {
		fields: [extractedRelationships.sourceEntityId],
		references: [extractedEntities.id],
		relationName: "extractedRelationships_sourceEntityId_extractedEntities_id"
	}),
	extractedEntity_targetEntityId: one(extractedEntities, {
		fields: [extractedRelationships.targetEntityId],
		references: [extractedEntities.id],
		relationName: "extractedRelationships_targetEntityId_extractedEntities_id"
	}),
}));

export const extractedFinancialsRelations = relations(extractedFinancials, ({one}) => ({
	document: one(documents, {
		fields: [extractedFinancials.documentId],
		references: [documents.id]
	}),
	case: one(cases, {
		fields: [extractedFinancials.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [extractedFinancials.workspaceId],
		references: [workspaces.id]
	}),
}));

export const workspaceMembershipsRelations = relations(workspaceMemberships, ({one}) => ({
	workspace: one(workspaces, {
		fields: [workspaceMemberships.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [workspaceMemberships.userId],
		references: [users.id]
	}),
}));

export const visionAnalysisResultsRelations = relations(visionAnalysisResults, ({one}) => ({
	document: one(documents, {
		fields: [visionAnalysisResults.documentId],
		references: [documents.id]
	}),
	case: one(cases, {
		fields: [visionAnalysisResults.caseId],
		references: [cases.id]
	}),
	workspace: one(workspaces, {
		fields: [visionAnalysisResults.workspaceId],
		references: [workspaces.id]
	}),
}));

export const auditTrailRelations = relations(auditTrail, ({one}) => ({
	workspace: one(workspaces, {
		fields: [auditTrail.workspaceId],
		references: [workspaces.id]
	}),
	user: one(users, {
		fields: [auditTrail.userId],
		references: [users.id]
	}),
}));