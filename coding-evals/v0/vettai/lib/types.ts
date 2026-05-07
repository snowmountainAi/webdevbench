// VettAI Type Definitions

export type UserRole = 'firm_admin' | 'lead_analyst' | 'junior_analyst' | 'compliance_officer' | 'viewer'

export interface User {
  id: string
  email: string
  name: string
  role: UserRole
  workspaceId: string
  avatarUrl?: string
  createdAt: Date
}

export interface Workspace {
  id: string
  firmName: string
  sebiRegistrationNumber: string // INZ followed by 9 digits
  primaryContact: string
  complianceOfficerEmail: string
  logoUrl?: string
  credits: number
  riskWeights: RiskWeights
  createdAt: Date
}

export interface RiskWeights {
  financial: number // default 30%
  regulatory: number // default 25%
  reputation: number // default 20%
  operational: number // default 25%
}

export type EntityType = 'company' | 'individual' | 'partnership_firm'
export type InvestigationType = 'pre_investment' | 'vendor_onboarding' | 'partner_due_diligence' | 'regulatory_compliance'
export type CasePriority = 'critical' | 'standard'
export type CaseStatus = 'active' | 'archived' | 'completed'

export interface Case {
  id: string
  workspaceId: string
  name: string
  targetEntityName: string
  entityType: EntityType
  investigationType: InvestigationType
  priority: CasePriority
  status: CaseStatus
  deadline: Date
  notes?: string
  createdBy: string
  createdAt: Date
  updatedAt: Date
}

export type DocumentStatus = 'uploading' | 'processing' | 'extracted' | 'ocr_unreliable' | 'failed'

export interface Document {
  id: string
  caseId: string
  fileName: string
  fileType: string
  fileSize: number
  status: DocumentStatus
  extractedText?: string
  ocrConfidence?: number
  uploadedBy: string
  uploadedAt: Date
}

export type ConfidenceLevel = 'high' | 'medium' | 'low'
export type ContradictionSeverity = 'critical' | 'moderate' | 'minor'

export interface ExtractedEntity {
  id: string
  documentId: string
  type: 'person' | 'company' | 'amount' | 'date' | 'location' | 'regulatory_reference'
  value: string
  confidence: number // 0-100
  pageReference?: number
}

export interface EntityRelationship {
  id: string
  sourceEntityId: string
  targetEntityId: string
  relationshipType: string
  confidence: number
}

export interface FinancialFigure {
  id: string
  documentId: string
  type: 'revenue' | 'profit' | 'debt' | 'investment_amount' | 'other'
  value: number
  currency: 'INR'
  period?: string // e.g., "FY 2023-24"
  confidence: number
}

export interface Contradiction {
  id: string
  caseId: string
  severity: ContradictionSeverity
  description: string
  documents: Array<{
    documentId: string
    pageReference?: number
    excerpt: string
  }>
  resolvedAt?: Date
  resolvedBy?: string
}

export interface RiskScore {
  id: string
  caseId: string
  financialRisk: number // 1-10
  regulatoryRisk: number // 1-10
  reputationRisk: number // 1-10
  operationalRisk: number // 1-10
  compositeScore: number // weighted average
  reasoning: {
    financial: { reasoning: string; evidence: string[]; confidence: ConfidenceLevel }
    regulatory: { reasoning: string; evidence: string[]; confidence: ConfidenceLevel }
    reputation: { reasoning: string; evidence: string[]; confidence: ConfidenceLevel }
    operational: { reasoning: string; evidence: string[]; confidence: ConfidenceLevel }
  }
  hasHighRiskFlag: boolean // any dimension >= 8
  generatedAt: Date
}

export type ReportStatus = 'draft' | 'pending_review' | 'approved' | 'rejected'

export interface DueDiligenceReport {
  id: string
  caseId: string
  version: number
  status: ReportStatus
  executiveSummary: string
  entityProfile: string
  financialAnalysis: string
  riskAssessment: string
  contradictionsAndRedFlags: string
  recommendation: 'proceed' | 'proceed_with_conditions' | 'do_not_proceed'
  appendix: string
  manualAnnotations: ManualAnnotation[]
  createdBy: string
  createdAt: Date
  approvedBy?: string
  approvedAt?: Date
}

export interface ManualAnnotation {
  id: string
  reportId: string
  section: string
  originalContent: string
  overrideContent: string
  justification: string
  createdBy: string
  createdAt: Date
}

export interface CreditTransaction {
  id: string
  workspaceId: string
  userId: string
  caseId?: string
  action: string
  creditCost: number
  refunded: boolean
  refundedAt?: Date
  createdAt: Date
}

export type AuditActionType = 
  | 'case_created' 
  | 'document_uploaded' 
  | 'analysis_triggered' 
  | 'report_generated' 
  | 'report_approved' 
  | 'report_modified' 
  | 'user_added' 
  | 'credits_added'
  | 'settings_changed'

export interface AuditLogEntry {
  id: string
  workspaceId: string
  userId: string
  userName: string
  actionType: AuditActionType
  description: string
  metadata: Record<string, unknown>
  ipAddress: string
  aiModelUsed?: string
  creditCost?: number
  createdAt: Date
}

export interface SimulationResult {
  id: string
  caseId: string
  type: 'monte_carlo' | 'temporal_trajectory'
  inputAssumptions: Record<string, number>
  scenarioCount: number
  results: {
    distribution: number[]
    worstCase: { percentile: number; riskScore: number; description: string }
    bestCase: { percentile: number; riskScore: number; description: string }
    confidenceInterval: { lower: number; upper: number; confidence: number }
    sensitivityAnalysis: Array<{ variable: string; impact: number }>
  }
  createdBy: string
  createdAt: Date
}

// Analysis stage statuses
export type AnalysisStage = 'entity_extraction' | 'contradiction_detection' | 'risk_scoring' | 'report_generation' | 'monte_carlo' | 'temporal_trajectory' | 'vision_analysis'

export interface AnalysisProgress {
  caseId: string
  stages: Record<AnalysisStage, {
    status: 'pending' | 'running' | 'completed' | 'failed'
    startedAt?: Date
    completedAt?: Date
    error?: string
  }>
}

// Credit costs
export const CREDIT_COSTS: Record<AnalysisStage, number> = {
  entity_extraction: 3, // per document
  contradiction_detection: 5, // per case
  risk_scoring: 8, // per case
  report_generation: 20, // per case, Lead Analyst only
  monte_carlo: 15, // per run, Lead Analyst only
  temporal_trajectory: 10, // per run
  vision_analysis: 5, // per document
}

// Format Indian currency
export function formatINR(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`
  } else if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`
  }
  return `₹${amount.toLocaleString('en-IN')}`
}

// Validate SEBI registration number
export function validateSEBI(registration: string): boolean {
  return /^INZ\d{9}$/.test(registration)
}
