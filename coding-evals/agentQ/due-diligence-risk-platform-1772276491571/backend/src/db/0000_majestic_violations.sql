-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
CREATE TYPE "public"."analysis_status" AS ENUM('processing', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."analyst_review_status" AS ENUM('pending', 'accepted', 'edited', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."case_priority" AS ENUM('critical', 'standard');--> statement-breakpoint
CREATE TYPE "public"."case_status" AS ENUM('active', 'archived', 'deleted');--> statement-breakpoint
CREATE TYPE "public"."confidence_level" AS ENUM('high', 'medium', 'low');--> statement-breakpoint
CREATE TYPE "public"."contradiction_category" AS ENUM('financial_conflict', 'date_inconsistency', 'entity_conflict', 'missing_information');--> statement-breakpoint
CREATE TYPE "public"."contradiction_severity" AS ENUM('critical', 'moderate', 'minor');--> statement-breakpoint
CREATE TYPE "public"."credit_action_type" AS ENUM('entity_extraction', 'vision_analysis', 'contradiction_detection', 'risk_scoring', 'report_generation', 'monte_carlo_simulation', 'temporal_simulation', 'manual_credit', 'purchase_credit', 'refund');--> statement-breakpoint
CREATE TYPE "public"."entity_extraction_type" AS ENUM('person', 'company', 'amount', 'date', 'location');--> statement-breakpoint
CREATE TYPE "public"."entity_type" AS ENUM('company', 'individual', 'partnership_firm');--> statement-breakpoint
CREATE TYPE "public"."extraction_status" AS ENUM('pending', 'processing', 'completed', 'failed', 'manual_review_required');--> statement-breakpoint
CREATE TYPE "public"."file_type" AS ENUM('pdf', 'docx', 'xlsx', 'jpg', 'png');--> statement-breakpoint
CREATE TYPE "public"."financial_metric" AS ENUM('revenue', 'profit', 'debt', 'investment_amount', 'growth_rate', 'debt_to_equity', 'net_worth');--> statement-breakpoint
CREATE TYPE "public"."image_quality" AS ENUM('good', 'fair', 'poor', 'unusable');--> statement-breakpoint
CREATE TYPE "public"."investigation_type" AS ENUM('pre_investment', 'vendor_onboarding', 'partner_due_diligence', 'regulatory_compliance');--> statement-breakpoint
CREATE TYPE "public"."membership_status" AS ENUM('active', 'pending', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."notification_type" AS ENUM('critical_contradiction', 'deadline_reminder', 'report_ready_for_review', 'report_flagged', 'report_changes_requested', 'low_credits', 'case_stale', 'general');--> statement-breakpoint
CREATE TYPE "public"."ocr_status" AS ENUM('not_needed', 'processing', 'completed', 'failed', 'low_confidence');--> statement-breakpoint
CREATE TYPE "public"."pipeline_stage" AS ENUM('not_started', 'extraction_complete', 'contradiction_complete', 'risk_scored', 'report_generated');--> statement-breakpoint
CREATE TYPE "public"."preferred_language" AS ENUM('en', 'hi');--> statement-breakpoint
CREATE TYPE "public"."purchase_request_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."recommendation_type" AS ENUM('proceed', 'proceed_with_conditions', 'do_not_proceed');--> statement-breakpoint
CREATE TYPE "public"."relationship_type" AS ENUM('person_to_company', 'company_to_company', 'ownership', 'directorship', 'investment');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('draft', 'ready_for_review', 'changes_requested', 'approved', 'flagged_for_compliance');--> statement-breakpoint
CREATE TYPE "public"."report_type" AS ENUM('draft', 'final');--> statement-breakpoint
CREATE TYPE "public"."risk_assessment_status" AS ENUM('processing', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."simulation_status" AS ENUM('processing', 'completed', 'failed', 'refused');--> statement-breakpoint
CREATE TYPE "public"."vision_analysis_status" AS ENUM('not_applicable', 'pending', 'processing', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."workspace_role" AS ENUM('firm_admin', 'lead_analyst', 'junior_analyst', 'compliance_officer', 'viewer');--> statement-breakpoint
CREATE TABLE "_migrations" (
	"id" serial PRIMARY KEY NOT NULL,
	"filename" text NOT NULL,
	"applied_at" timestamp DEFAULT now(),
	CONSTRAINT "_migrations_filename_key" UNIQUE("filename")
);
--> statement-breakpoint
CREATE TABLE "report_share_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid,
	"workspace_id" uuid,
	"created_by" uuid,
	"token" text NOT NULL,
	"password_hash" text,
	"expires_at" timestamp with time zone NOT NULL,
	"is_revoked" boolean DEFAULT false,
	"access_count" integer DEFAULT 0,
	"last_accessed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "report_share_links_token_key" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"full_name" text,
	"qb_user_id" text,
	"avatar_url" text,
	"preferred_language" "preferred_language" DEFAULT 'en',
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "users_email_key" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "workspace_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"workspace_id" uuid NOT NULL,
	"role" "workspace_role" NOT NULL,
	"status" "membership_status" DEFAULT 'active',
	"invited_by" uuid,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "workspace_memberships_user_id_workspace_id_key" UNIQUE("user_id","workspace_id")
);
--> statement-breakpoint
CREATE TABLE "workspaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"firm_name" text NOT NULL,
	"sebi_registration" text NOT NULL,
	"primary_contact_name" text,
	"primary_contact_email" text,
	"primary_contact_phone" text,
	"compliance_officer_email" text,
	"logo_key" text,
	"risk_weight_financial" integer DEFAULT 30,
	"risk_weight_regulatory" integer DEFAULT 25,
	"risk_weight_reputation" integer DEFAULT 20,
	"risk_weight_operational" integer DEFAULT 25,
	"credits_balance" integer DEFAULT 0 NOT NULL,
	"low_credit_warning_sent" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "workspaces_sebi_registration_key" UNIQUE("sebi_registration")
);
--> statement-breakpoint
CREATE TABLE "cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"created_by" uuid,
	"case_name" text NOT NULL,
	"target_entity_name" text NOT NULL,
	"entity_type" "entity_type",
	"investigation_type" "investigation_type",
	"priority" "case_priority" DEFAULT 'standard',
	"deadline" timestamp with time zone,
	"notes" text,
	"status" "case_status" DEFAULT 'active',
	"pipeline_stage" "pipeline_stage" DEFAULT 'not_started',
	"last_activity_at" timestamp with time zone DEFAULT now(),
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"workspace_id" uuid NOT NULL,
	"uploaded_by" uuid,
	"file_name" text NOT NULL,
	"file_key" text NOT NULL,
	"file_type" "file_type",
	"file_size_bytes" integer,
	"mime_type" text,
	"extraction_status" "extraction_status" DEFAULT 'pending',
	"ocr_status" "ocr_status" DEFAULT 'not_needed',
	"ocr_confidence" integer,
	"extracted_text" text,
	"is_image" boolean DEFAULT false,
	"vision_analysis_status" "vision_analysis_status" DEFAULT 'not_applicable',
	"page_count" integer,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "extracted_entities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid,
	"case_id" uuid,
	"workspace_id" uuid,
	"entity_type" "entity_extraction_type",
	"entity_value" text NOT NULL,
	"normalized_value" text,
	"confidence" integer NOT NULL,
	"is_low_confidence" boolean DEFAULT false,
	"analyst_review_status" "analyst_review_status" DEFAULT 'pending',
	"analyst_edited_value" text,
	"reviewed_by" uuid,
	"page_reference" text,
	"metadata_json" jsonb,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "extracted_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid,
	"case_id" uuid,
	"workspace_id" uuid,
	"source_entity_id" uuid,
	"target_entity_id" uuid,
	"relationship_type" "relationship_type",
	"confidence" integer,
	"page_reference" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "extracted_financials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid,
	"case_id" uuid,
	"workspace_id" uuid,
	"metric_name" "financial_metric",
	"metric_value_paise" bigint,
	"display_value" text,
	"currency" text DEFAULT 'INR',
	"financial_year" text,
	"period_start" date,
	"period_end" date,
	"confidence" integer,
	"page_reference" text,
	"analyst_review_status" "analyst_review_status" DEFAULT 'pending',
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "vision_analysis_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid,
	"workspace_id" uuid,
	"document_type_detected" text,
	"stamps_signatures_detected" text,
	"handwritten_notes" jsonb,
	"table_data_json" jsonb,
	"watermarks_detected" boolean DEFAULT false,
	"overall_confidence" integer,
	"image_quality_assessment" "image_quality",
	"raw_ai_response" jsonb,
	"ai_model_used" text,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "vision_analysis_results_document_id_key" UNIQUE("document_id")
);
--> statement-breakpoint
CREATE TABLE "extracted_regulatory_refs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid,
	"case_id" uuid,
	"workspace_id" uuid,
	"regulator" text NOT NULL,
	"reference_text" text NOT NULL,
	"section_or_filing" text,
	"confidence" integer,
	"page_reference" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "contradiction_analyses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid,
	"workspace_id" uuid,
	"triggered_by" uuid,
	"status" "analysis_status",
	"result_summary" text,
	"total_contradictions" integer DEFAULT 0,
	"critical_count" integer DEFAULT 0,
	"moderate_count" integer DEFAULT 0,
	"minor_count" integer DEFAULT 0,
	"ai_model_used" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "contradictions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_id" uuid,
	"case_id" uuid,
	"workspace_id" uuid,
	"severity" "contradiction_severity",
	"category" "contradiction_category",
	"description" text NOT NULL,
	"document_a_id" uuid,
	"document_a_page" text,
	"document_b_id" uuid,
	"document_b_page" text,
	"field_name" text,
	"value_a" text,
	"value_b" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "temporal_simulations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid,
	"workspace_id" uuid,
	"triggered_by" uuid,
	"input_timeline_json" jsonb,
	"trajectory_data_json" jsonb,
	"projection_quarters" integer DEFAULT 4,
	"status" "simulation_status",
	"refusal_reason" text,
	"ai_model_used" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "risk_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid,
	"workspace_id" uuid,
	"triggered_by" uuid,
	"financial_risk" integer,
	"financial_reasoning" text,
	"financial_evidence_json" jsonb,
	"financial_confidence" "confidence_level",
	"regulatory_risk" integer,
	"regulatory_reasoning" text,
	"regulatory_evidence_json" jsonb,
	"regulatory_confidence" "confidence_level",
	"reputation_risk" integer,
	"reputation_reasoning" text,
	"reputation_evidence_json" jsonb,
	"reputation_confidence" "confidence_level",
	"operational_risk" integer,
	"operational_reasoning" text,
	"operational_evidence_json" jsonb,
	"operational_confidence" "confidence_level",
	"composite_score" numeric,
	"has_high_risk_flag" boolean DEFAULT false,
	"weights_used_json" jsonb,
	"status" "risk_assessment_status",
	"ai_model_used" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid,
	"workspace_id" uuid,
	"created_by" uuid,
	"report_type" "report_type",
	"status" "report_status" DEFAULT 'draft',
	"current_version" integer DEFAULT 1,
	"content_json" jsonb,
	"recommendation" "recommendation_type",
	"overall_confidence" "confidence_level",
	"compliance_flag_note" text,
	"compliance_flagged_by" uuid,
	"compliance_flagged_at" timestamp with time zone,
	"review_feedback" text,
	"is_locked" boolean DEFAULT false,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"ai_model_used" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "monte_carlo_simulations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid,
	"workspace_id" uuid,
	"triggered_by" uuid,
	"input_assumptions_json" jsonb,
	"correlation_matrix_json" jsonb,
	"results_summary_json" jsonb,
	"histogram_data_json" jsonb,
	"sensitivity_data_json" jsonb,
	"scenario_count" integer DEFAULT 1000,
	"status" "simulation_status",
	"refusal_reason" text,
	"ai_model_used" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "report_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid,
	"version_number" integer NOT NULL,
	"content_json" jsonb,
	"created_by" uuid,
	"diff_from_previous" jsonb,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "report_versions_report_id_version_number_key" UNIQUE("report_id","version_number")
);
--> statement-breakpoint
CREATE TABLE "report_annotations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid,
	"workspace_id" uuid,
	"section_key" text NOT NULL,
	"original_ai_text" text,
	"override_text" text NOT NULL,
	"justification" text NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "credit_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" uuid,
	"action_type" "credit_action_type",
	"credit_amount" integer NOT NULL,
	"balance_after" integer NOT NULL,
	"case_id" uuid,
	"document_id" uuid,
	"description" text,
	"is_refund" boolean DEFAULT false,
	"related_ledger_id" uuid,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "credit_purchase_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid,
	"requested_by" uuid,
	"package_name" text,
	"amount_inr" integer,
	"credits_requested" integer,
	"payment_proof_key" text,
	"status" "purchase_request_status" DEFAULT 'pending',
	"reviewed_by" uuid,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" uuid,
	"user_email" text,
	"action" text NOT NULL,
	"entity_type" text,
	"entity_id" uuid,
	"before_json" jsonb,
	"after_json" jsonb,
	"ip_address" text,
	"user_agent" text,
	"ai_model_used" text,
	"credit_cost" integer,
	"metadata_json" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid,
	"user_id" uuid NOT NULL,
	"type" "notification_type",
	"title" text NOT NULL,
	"message" text NOT NULL,
	"is_read" boolean DEFAULT false,
	"related_entity_type" text,
	"related_entity_id" uuid,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "report_share_links" ADD CONSTRAINT "report_share_links_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_share_links" ADD CONSTRAINT "report_share_links_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_share_links" ADD CONSTRAINT "report_share_links_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_memberships" ADD CONSTRAINT "workspace_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_memberships" ADD CONSTRAINT "workspace_memberships_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_memberships" ADD CONSTRAINT "workspace_memberships_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cases" ADD CONSTRAINT "cases_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cases" ADD CONSTRAINT "cases_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_entities" ADD CONSTRAINT "extracted_entities_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_entities" ADD CONSTRAINT "extracted_entities_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_entities" ADD CONSTRAINT "extracted_entities_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_entities" ADD CONSTRAINT "extracted_entities_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_relationships" ADD CONSTRAINT "extracted_relationships_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_relationships" ADD CONSTRAINT "extracted_relationships_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_relationships" ADD CONSTRAINT "extracted_relationships_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_relationships" ADD CONSTRAINT "extracted_relationships_source_entity_id_fkey" FOREIGN KEY ("source_entity_id") REFERENCES "public"."extracted_entities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_relationships" ADD CONSTRAINT "extracted_relationships_target_entity_id_fkey" FOREIGN KEY ("target_entity_id") REFERENCES "public"."extracted_entities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_financials" ADD CONSTRAINT "extracted_financials_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_financials" ADD CONSTRAINT "extracted_financials_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_financials" ADD CONSTRAINT "extracted_financials_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vision_analysis_results" ADD CONSTRAINT "vision_analysis_results_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vision_analysis_results" ADD CONSTRAINT "vision_analysis_results_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_regulatory_refs" ADD CONSTRAINT "extracted_regulatory_refs_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_regulatory_refs" ADD CONSTRAINT "extracted_regulatory_refs_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_regulatory_refs" ADD CONSTRAINT "extracted_regulatory_refs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contradiction_analyses" ADD CONSTRAINT "contradiction_analyses_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contradiction_analyses" ADD CONSTRAINT "contradiction_analyses_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contradiction_analyses" ADD CONSTRAINT "contradiction_analyses_triggered_by_fkey" FOREIGN KEY ("triggered_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contradictions" ADD CONSTRAINT "contradictions_analysis_id_fkey" FOREIGN KEY ("analysis_id") REFERENCES "public"."contradiction_analyses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contradictions" ADD CONSTRAINT "contradictions_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contradictions" ADD CONSTRAINT "contradictions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contradictions" ADD CONSTRAINT "contradictions_document_a_id_fkey" FOREIGN KEY ("document_a_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contradictions" ADD CONSTRAINT "contradictions_document_b_id_fkey" FOREIGN KEY ("document_b_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "temporal_simulations" ADD CONSTRAINT "temporal_simulations_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "temporal_simulations" ADD CONSTRAINT "temporal_simulations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "temporal_simulations" ADD CONSTRAINT "temporal_simulations_triggered_by_fkey" FOREIGN KEY ("triggered_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_triggered_by_fkey" FOREIGN KEY ("triggered_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_compliance_flagged_by_fkey" FOREIGN KEY ("compliance_flagged_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monte_carlo_simulations" ADD CONSTRAINT "monte_carlo_simulations_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monte_carlo_simulations" ADD CONSTRAINT "monte_carlo_simulations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monte_carlo_simulations" ADD CONSTRAINT "monte_carlo_simulations_triggered_by_fkey" FOREIGN KEY ("triggered_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_versions" ADD CONSTRAINT "report_versions_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_versions" ADD CONSTRAINT "report_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_annotations" ADD CONSTRAINT "report_annotations_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_annotations" ADD CONSTRAINT "report_annotations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_annotations" ADD CONSTRAINT "report_annotations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_purchase_requests" ADD CONSTRAINT "credit_purchase_requests_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_purchase_requests" ADD CONSTRAINT "credit_purchase_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_purchase_requests" ADD CONSTRAINT "credit_purchase_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_report_share_links_token" ON "report_share_links" USING btree ("token" text_ops);--> statement-breakpoint
CREATE INDEX "idx_report_share_links_workspace_id" ON "report_share_links" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_users_email" ON "users" USING btree ("email" text_ops);--> statement-breakpoint
CREATE INDEX "idx_workspace_memberships_user_id" ON "workspace_memberships" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_workspace_memberships_workspace_id" ON "workspace_memberships" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_workspaces_sebi_registration" ON "workspaces" USING btree ("sebi_registration" text_ops);--> statement-breakpoint
CREATE INDEX "idx_cases_status" ON "cases" USING btree ("workspace_id" uuid_ops,"status" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_cases_workspace_id" ON "cases" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_documents_case_workspace" ON "documents" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_documents_extraction_status" ON "documents" USING btree ("extraction_status" enum_ops) WHERE (extraction_status <> 'completed'::extraction_status);--> statement-breakpoint
CREATE INDEX "idx_documents_workspace_id" ON "documents" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_extracted_entities_case_workspace" ON "extracted_entities" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_extracted_entities_workspace_id" ON "extracted_entities" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_extracted_relationships_case_workspace" ON "extracted_relationships" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_extracted_relationships_workspace_id" ON "extracted_relationships" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_extracted_financials_case_workspace" ON "extracted_financials" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_extracted_financials_workspace_id" ON "extracted_financials" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_vision_analysis_results_workspace_id" ON "vision_analysis_results" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_extracted_regulatory_refs_case_workspace" ON "extracted_regulatory_refs" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_extracted_regulatory_refs_workspace_id" ON "extracted_regulatory_refs" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_contradiction_analyses_workspace_id" ON "contradiction_analyses" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_contradictions_case_workspace" ON "contradictions" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_contradictions_workspace_id" ON "contradictions" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_temporal_simulations_case_workspace" ON "temporal_simulations" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_temporal_simulations_workspace_id" ON "temporal_simulations" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_risk_assessments_case_workspace" ON "risk_assessments" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_risk_assessments_workspace_id" ON "risk_assessments" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_reports_case_workspace" ON "reports" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_reports_workspace_id" ON "reports" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_monte_carlo_simulations_case_workspace" ON "monte_carlo_simulations" USING btree ("case_id" uuid_ops,"workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_monte_carlo_simulations_workspace_id" ON "monte_carlo_simulations" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_report_versions_report_id" ON "report_versions" USING btree ("report_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_report_annotations_workspace_id" ON "report_annotations" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_credit_ledger_workspace_id" ON "credit_ledger" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_credit_purchase_requests_workspace_id" ON "credit_purchase_requests" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_audit_logs_compliance_search" ON "audit_logs" USING btree ("workspace_id" timestamptz_ops,"action" text_ops,"created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_audit_logs_created_at" ON "audit_logs" USING btree ("created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_audit_logs_workspace_id" ON "audit_logs" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_notifications_user_id" ON "notifications" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_notifications_user_unread" ON "notifications" USING btree ("user_id" bool_ops,"is_read" uuid_ops) WHERE (is_read = false);--> statement-breakpoint
CREATE INDEX "idx_notifications_workspace_id" ON "notifications" USING btree ("workspace_id" uuid_ops);
*/