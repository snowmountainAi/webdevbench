# VettAI - Product Requirements Document

## Project Overview
VettAI is an AI-powered due diligence and risk assessment platform for Indian investment firms. It helps investment analysts and compliance officers evaluate companies, partnerships, and individuals before making financial commitments.

## Original Problem Statement
Build a comprehensive due diligence platform with:
- Multi-tenant workspace system with SEBI registration validation
- Role-based access control (Firm Admin, Lead Analyst, Junior Analyst, Compliance Officer, Viewer)
- Investigation case management with document upload
- Multi-stage AI analysis pipeline (Entity Extraction, Contradiction Detection, Risk Scoring, Report Generation)
- Monte Carlo risk simulation
- Credit-based usage tracking
- Audit trail for compliance

## User Personas

### 1. Firm Administrator
- Manages workspace settings, users, credit allocation
- Oversees audit logs
- Configures risk weights

### 2. Lead Analyst
- Creates and manages investigation cases
- Uploads and analyzes documents
- Triggers all AI analyses including Final Report (20 credits)
- Approves and finalizes reports

### 3. Junior Analyst
- Creates and manages investigation cases
- Uploads and analyzes documents
- Cannot approve/finalize reports
- Cannot trigger Final Report generation

### 4. Compliance Officer
- Read-only access to all completed reports
- Access to full audit trail
- Can flag reports for review
- Cannot trigger AI analysis or modify reports

### 5. Viewer
- View specific shared reports only
- No access to cases, documents, or AI features

## Core Requirements (Static)

### Authentication & Authorization
- [x] Emergent Google OAuth integration
- [x] Role-based access control at API level
- [x] Session management with httpOnly cookies
- [x] 7-day session expiry

### Workspace Management
- [x] Multi-tenant isolation
- [x] SEBI registration validation (INZ followed by 9 digits)
- [x] Credit system with 1000 initial credits
- [x] Configurable risk weights

### Case Management
- [x] Create/Read/Update cases
- [x] Entity types: Company, Individual, Partnership Firm
- [x] Investigation types: Pre-Investment, Vendor Onboarding, Partner DD, Regulatory
- [x] Priority levels: Critical, Standard
- [x] Deadline tracking

### Document Management
- [x] Upload documents (PDF, DOCX, XLSX, PNG, JPG, JPEG, WEBP)
- [x] 50MB max file size
- [x] 20 documents per case limit
- [x] Status tracking (pending, extracted, ocr_unreliable, failed)

### AI Analysis Pipeline
- [x] Entity Extraction (3 credits/document)
- [x] Contradiction Detection (5 credits/case)
- [x] Risk Scoring (8 credits/case)
- [x] Final Report Generation (20 credits, Lead+ only)
- [x] Monte Carlo Simulation (15 credits, Lead+ only)
- [x] Credit deduction before API call, refund on failure

### Dashboard & Analytics
- [x] Workspace overview metrics
- [x] Risk distribution visualization
- [x] Credit consumption tracking
- [x] Upcoming deadlines calendar
- [x] Case-specific pipeline progress

### Audit Trail
- [x] Immutable, append-only log
- [x] Track all user actions with timestamps
- [x] IP address logging
- [x] AI model tracking for AI actions
- [x] CSV export capability

## What's Been Implemented (MVP - Feb 27, 2026)

### Backend (FastAPI)
- Complete REST API with 30+ endpoints
- MongoDB integration with proper _id exclusion
- Emergent Google OAuth authentication
- Role-based middleware
- Credit system with ledger tracking
- AI integration using Gemini 3 Flash (emergentintegrations)
- Document upload with type validation
- All CRUD operations for workspaces, cases, documents
- Analysis endpoints for all pipeline stages
- Audit trail logging
- Dashboard metrics endpoints

### Frontend (React)
- Professional landing page with Chivo + IBM Plex Sans fonts
- Authentication flow with Google OAuth
- Workspace onboarding with SEBI validation
- Dashboard with metrics, charts, credit display
- Cases list with filters (status, priority, type, search)
- Case detail page with:
  - Document upload
  - Pipeline status visualization
  - Analysis triggers
  - Risk score display
  - Contradiction viewer
- Settings page with:
  - Workspace configuration
  - User management
  - Risk weight customization
- Audit trail viewer with date filters
- Responsive design for mobile

### UI/UX
- Swiss/High-Contrast design aesthetic
- Professional color scheme (Slate-900 primary)
- Risk color coding (Red/Amber/Green)
- Loading states and skeleton screens
- Toast notifications (sonner)
- Shadcn UI components

## Prioritized Backlog

### P0 (Critical - Next Sprint)
- [ ] PDF export with firm branding
- [ ] Vision analysis for image documents
- [ ] Temporal trajectory simulation
- [ ] Email notifications (deadline alerts, daily summaries)

### P1 (High Priority)
- [ ] Report versioning with diff view
- [ ] Analyst annotations/overrides on reports
- [ ] Full-text search across documents
- [ ] Hindi/English UI toggle

### P2 (Medium Priority)
- [ ] Scheduled jobs (deadline alerts, stale case detection)
- [ ] Monthly credit reports
- [ ] Low credits warning emails
- [ ] Case sharing for Viewers

## Technical Architecture

### Tech Stack
- **Frontend**: React 19, Tailwind CSS, Shadcn UI, Recharts
- **Backend**: FastAPI, Motor (async MongoDB)
- **Database**: MongoDB
- **AI**: Gemini 3 Flash via emergentintegrations
- **Auth**: Emergent Google OAuth
- **Email**: Resend (configured, not yet implemented)

### API Structure
All backend routes prefixed with `/api`
- `/api/auth/*` - Authentication
- `/api/workspaces/*` - Workspace management
- `/api/cases/*` - Case CRUD
- `/api/documents/*` - Document operations
- `/api/reports/*` - Report management
- `/api/audit-trail` - Audit log
- `/api/dashboard/*` - Dashboard metrics
- `/api/search` - Full-text search

### Environment Variables
- `MONGO_URL` - MongoDB connection
- `DB_NAME` - Database name
- `EMERGENT_LLM_KEY` - AI integration key
- `REACT_APP_BACKEND_URL` - Frontend API base

## Next Action Items

1. **PDF Export**: Implement PDF generation with firm logo and page numbers
2. **Vision Analysis**: Add Gemini vision for scanned document analysis
3. **Email Integration**: Connect Resend for notifications
4. **Report Annotations**: Allow analysts to add manual overrides
5. **Search**: Implement full-text search with MongoDB text indexes
