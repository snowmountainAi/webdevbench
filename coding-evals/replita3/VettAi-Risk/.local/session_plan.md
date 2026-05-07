# Objective
Build VettAI - an AI-powered due diligence and risk assessment platform for investment analysts and compliance officers. Features multi-tenant workspaces, role-based access, investigation cases, AI analysis pipelines (entity extraction, contradiction detection, risk scoring, report generation), credit system, audit trails, and rich dashboards.

# Tasks

### T001: Database Schema & Types
- **Blocked By**: []
- **Details**:
  - Define complete Drizzle schema in `shared/schema.ts` with all tables:
    - `workspaces`: firm name, SEBI registration (INZ + 9 digits), primary contact, compliance officer email, logo, risk weights config (JSON), credits
    - `users`: username, password (hashed), email, role (firm_admin/lead_analyst/junior_analyst/compliance_officer/viewer), workspace_id
    - `cases`: name, target entity, entity type, investigation type, priority, deadline, notes, status, workspace_id, created_by
    - `documents`: filename, file_path, extracted_text, ocr_status, case_id, workspace_id
    - `entity_extractions`: document_id, entities (JSON), financial_figures (JSON), regulatory_refs (JSON), confidence_scores (JSON), case_id
    - `contradictions`: case_id, contradiction_data (JSON), severity, status
    - `risk_scores`: case_id, financial_risk, regulatory_risk, reputation_risk, operational_risk, composite_score, reasoning (JSON), confidence
    - `reports`: case_id, report_data (JSON), status (draft/approved/finalized), version, created_by, approved_by
    - `report_versions`: report_id, version_number, content (JSON), created_at
    - `credit_ledger`: workspace_id, user_id, action, credits_change, balance_after, case_id, status
    - `audit_logs`: workspace_id, user_id, action, details (JSON), ip_address, ai_model, credit_cost, timestamp
    - `annotations`: report_id, section, original_content, override_content, justification, user_id
    - `simulations`: case_id, type (monte_carlo/temporal), input_params (JSON), results (JSON), created_by
  - Create insert schemas with drizzle-zod for each table
  - Export all types
  - Create `server/db.ts` with drizzle connection using DATABASE_URL
  - Files: `shared/schema.ts`, `server/db.ts`
  - Acceptance: All schemas compile, types are exported, db connection works

### T002: Storage Interface & Database Migration
- **Blocked By**: [T001]
- **Details**:
  - Create comprehensive `server/storage.ts` with IStorage interface and DatabaseStorage implementation
  - CRUD operations for all entities: workspaces, users, cases, documents, extractions, contradictions, risk scores, reports, credit ledger, audit logs, annotations, simulations
  - Credit system methods: deductCredits, refundCredits, getBalance, getCreditHistory
  - Audit log methods: append-only log creation, search/filter
  - Push schema to database using `drizzle-kit push`
  - Seed with demo workspace, users (all roles), sample cases, and initial credits
  - Files: `server/storage.ts`
  - Acceptance: All CRUD operations work, seed data loaded, credits system functional

### T003: Backend API Routes & AI Pipeline
- **Blocked By**: [T002]
- **Details**:
  - Authentication routes: login, logout, current user session
  - Workspace routes: CRUD, settings, credit management
  - Case routes: CRUD, status updates, document uploads
  - Document routes: upload (with text extraction placeholder), list, delete
  - AI Analysis routes with credit deduction/refund pattern:
    - POST /api/cases/:id/extract - Entity extraction (3 credits/doc) using OpenAI
    - POST /api/cases/:id/contradictions - Cross-doc contradiction detection (5 credits)
    - POST /api/cases/:id/risk-score - Multi-dimensional risk scoring (8 credits)
    - POST /api/cases/:id/report - Full due diligence report generation (20 credits, lead only)
    - POST /api/cases/:id/simulate/monte-carlo - Monte Carlo simulation (15 credits, lead only)
    - POST /api/cases/:id/simulate/temporal - Temporal trajectory (10 credits)
  - Role enforcement middleware
  - Audit logging middleware
  - Dashboard data routes: workspace stats, case stats, credit consumption
  - Report routes: versions, annotations, approve/finalize
  - Audit log routes: search, filter, export CSV
  - Use OpenAI from `server/replit_integrations/chat/routes.ts` pattern with `openai` client
  - All AI calls have 60s timeout
  - Files: `server/routes.ts`, `server/middleware.ts`, `server/ai.ts`
  - Acceptance: All endpoints respond correctly, role enforcement works, AI pipeline functional

### T004: Frontend - Auth, Layout, Theme & Sidebar
- **Blocked By**: []
- **Details**:
  - Set up professional dark/light theme with financial industry color scheme in tailwind.config.ts
  - Update index.css colors: deep navy primary, sophisticated grays, clear status colors for risk levels
  - Create ThemeProvider component
  - Create login page with workspace-aware auth (beautiful, polished design)
  - Create AppSidebar using shadcn sidebar with navigation:
    - Dashboard, Cases, Reports, Audit Trail, Settings sections
    - User info display, role badge, workspace name
    - Credit balance display
  - Create App.tsx with SidebarProvider, routing for all pages
  - Create header with workspace name, user menu, theme toggle
  - Mobile responsive layout
  - Files: `client/src/App.tsx`, `client/src/components/app-sidebar.tsx`, `client/src/pages/auth-page.tsx`, `client/src/components/theme-provider.tsx`, `client/src/hooks/use-auth.ts`, `client/src/lib/auth.ts`, `tailwind.config.ts`
  - Acceptance: Login works, sidebar navigation functional, theme switching works, responsive

### T005: Frontend - Dashboard Page
- **Blocked By**: [T004]
- **Details**:
  - Build stunning dashboard with:
    - Summary cards: active cases, total documents, analyses run, credit balance
    - Risk score distribution pie chart (using recharts)
    - Credit consumption line chart over time
    - Upcoming deadlines calendar/list view
    - Recent activity feed
    - Quick actions: create case, run analysis
  - Per-case mini cards showing pipeline progress (which AI stages complete)
  - Indian financial formatting (lakhs/crores)
  - All with proper loading/empty/error states
  - Beautiful data visualizations with chart colors from theme
  - Files: `client/src/pages/dashboard.tsx`, `client/src/components/dashboard/*`
  - Acceptance: Dashboard renders with all charts, data loads from API, responsive

### T006: Frontend - Cases & Documents Pages
- **Blocked By**: [T004]
- **Details**:
  - Cases list page:
    - Filterable/sortable table with case name, entity, type, priority, status, deadline
    - Priority badges (Critical=red, Standard=blue)
    - Status indicators
    - Create case dialog with full form (case name, target entity, entity type dropdown, investigation type dropdown, priority, deadline, notes)
  - Case detail page:
    - Case header with status, priority badge, deadline countdown
    - Document upload zone (drag & drop, file type validation)
    - Document list with extraction status indicators
    - AI Analysis Pipeline Progress - visual stepper showing stages 1-4
    - Trigger analysis buttons (role-gated)
    - Risk score dashboard cards (4 dimensions + composite)
    - HIGH RISK banner when any score >= 8
    - Contradiction matrix display
    - Report section with version history, annotation capability
  - All with proper role-based visibility
  - Files: `client/src/pages/cases.tsx`, `client/src/pages/case-detail.tsx`, `client/src/components/cases/*`
  - Acceptance: Full case management flow works, document upload functional, analysis triggers work

### T007: Frontend - Reports, Audit Trail & Settings Pages
- **Blocked By**: [T004]
- **Details**:
  - Reports page:
    - List of all generated reports with status badges
    - Report detail view with structured sections (Executive Summary, Entity Profile, Financial Analysis, Risk Assessment, Contradictions, Recommendations)
    - "AI-Generated" confidence indicators on each section
    - Analyst annotation/override interface with justification field
    - Version history with diff view (last 5 versions)
    - Approve/finalize buttons (role-gated)
    - PDF export button
  - Audit Trail page (Compliance Officer focused):
    - Searchable, filterable audit log table
    - Filters: date range, user, action type, case
    - CSV export button
    - Immutable display (no edit/delete UI)
  - Settings page:
    - Workspace settings (firm name, SEBI number, logo, risk weights)
    - User management (invite, role assignment)
    - Credit management view
  - Simulation results display:
    - Monte Carlo histogram with confidence intervals
    - Sensitivity analysis chart
    - Temporal trajectory chart with confidence cone
  - Files: `client/src/pages/reports.tsx`, `client/src/pages/report-detail.tsx`, `client/src/pages/audit-trail.tsx`, `client/src/pages/settings.tsx`, `client/src/components/simulations/*`
  - Acceptance: All pages render correctly, role-based UI works, audit trail searchable
