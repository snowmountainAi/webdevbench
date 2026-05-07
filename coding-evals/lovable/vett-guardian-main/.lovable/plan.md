

# VettAI — AI-Powered Due Diligence & Risk Assessment Platform

## Phase 1: Foundation & Authentication
- **Self-service signup** with email/password authentication
- **Workspace creation** flow: firm name, SEBI registration number (validated: INZ + 9 digits), primary contact, compliance officer email, logo upload
- **Role system**: Firm Admin, Lead Analyst, Junior Analyst, Compliance Officer, Viewer — enforced at database level with RLS policies
- **User invitation** flow: Firm Admin invites users with assigned roles
- **Basic layout**: Sidebar navigation, workspace switcher, responsive design for mobile

## Phase 2: Investigation Cases & Document Management
- **Case creation**: Case name, target entity, entity type (Company/Individual/Partnership), investigation type, priority (Critical/Standard), deadline, notes
- **Case list** with filters (status, priority, deadline) and search
- **Document upload** to cases (PDF, DOCX, XLSX, images — max 50MB each, max 20 per case)
- **Document storage** using Supabase Storage with workspace-level isolation
- **Credit system**: Credit ledger per workspace, balance tracking, deduction/refund logic as atomic transactions
- **Audit trail**: Immutable append-only log capturing every action with timestamp (IST), user, action type, before/after values

## Phase 3: AI Analysis Pipeline (Stages 1-3)
- **Stage 1 — Entity Extraction** (3 credits/doc): AI extracts people, companies, amounts (₹ lakhs/crores), dates, regulatory references, relationships. Each item gets a confidence score; items below 60% flagged for analyst review
- **Stage 2 — Contradiction Detection** (5 credits/case): Cross-document comparison finding conflicting figures, date inconsistencies, missing data. Output as a contradiction matrix with severity levels
- **Stage 3 — Risk Scoring** (8 credits/case): Multi-dimensional scoring (Financial, Regulatory, Reputation, Operational — 1-10 each) with configurable weights. Reasoning chains and evidence citations for every score. Red banner for any dimension ≥ 8
- **Pipeline progress UI**: Visual tracker showing which stages are complete per case
- **60-second timeout** on all AI calls with graceful fallback and credit refund on failure
- **Low confidence flagging** throughout: "Analyst Review Required" markers

## Phase 4: Reports & Compliance
- **AI-Generated Due Diligence Report** (20 credits — Lead Analyst only): Executive Summary, Entity Profile, Financial Analysis, Risk Assessment, Contradictions & Red Flags, Recommendations (Proceed / Proceed with Conditions / Do Not Proceed)
- **Trust & safety**: Every AI block labeled with confidence, "AI-Generated — Verify Independently" banners, no fabricated data, hedged recommendations
- **Report versioning**: Last 5 versions stored with diff view between versions
- **Analyst annotations**: Manual overrides on any AI section with justification, tracked in audit trail
- **Junior Analyst restrictions**: Can create drafts only, cannot finalize/approve reports
- **PDF export**: Firm logo, page numbers ("Page X of Y"), AI-generated disclaimer banner
- **Audit log UI** for Compliance Officers: Searchable/filterable by date, user, action, case. CSV export

## Phase 5: AI Simulation Engine
- **Monte Carlo Risk Simulation** (15 credits — Lead Analyst only): Uses extracted financial variables, analyst can override inputs, generates 1,000 scenario paths with correlated variables. Outputs: probability density histogram, best/worst case scenarios, sensitivity analysis, 90% confidence interval
- **Temporal Trajectory Simulation** (10 credits): Requires 2+ documents from different time periods. Projects 4 quarters forward with widening confidence bands. Trajectory chart: solid historical line + shaded uncertainty cone
- **Simulation trust labels**: "AI-Simulated — Not Real-World Modeling", input assumptions displayed, refusal if < 3 financial variables available
- **Recharts visualizations** for histograms, sensitivity charts, and trajectory charts — included in PDF exports

## Phase 6: AI Vision & Document Intelligence
- **Multi-modal document analysis** (5 credits/doc): AI vision identifies document type from layout, extracts tables from images (complex financial tables with merged cells), detects stamps/signatures/watermarks
- **OCR with quality assessment**: If OCR confidence is low, flag as "Manual Review Required" instead of using unreliable text
- **Handwritten annotation detection**: Extracted separately with lower confidence threshold
- **Image quality refusal**: Graceful rejection if image is too blurry/dark for reliable analysis

## Phase 7: Scheduled Jobs & Notifications
- **Deadline alerts**: Email Lead Analyst 7 days before case deadline; Lead + Firm Admin at 2 days
- **Daily case summary**: 9 AM IST email to each analyst with active cases, pending analyses, approaching deadlines
- **Monthly credit report**: 1st of month to Firm Admin — consumption by user, analysis type, case; burn rate and projected runway
- **Stale case detection**: Reminder at 14 days inactivity, auto-archive at 30 days
- **Low credit warning**: Email when workspace credits drop below 50

## Phase 8: Dashboard & Polish
- **Workspace dashboard**: Active cases count, total documents, analyses run, risk score distribution (pie chart), credit consumption over time (line chart), upcoming deadlines (calendar view)
- **Case dashboard**: Document list with extraction status, pipeline progress visualization, current risk scores, contradictions summary
- **Full-text search** across all documents and reports within a workspace
- **Viewer role**: Shared report access for invited stakeholders — no access to cases, documents, or AI features
- **Indian financial context throughout**: ₹ with lakhs/crores formatting, April-March financial year, MCA/ROC reference detection

