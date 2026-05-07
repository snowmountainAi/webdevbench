# VettAI - AI-Powered Due Diligence Platform

## Overview

VettAI is a multi-tenant, AI-powered due diligence and risk assessment platform built for investment analysts and compliance officers. It enables investment firms to evaluate companies, partnerships, and individuals before making financial commitments.

Key capabilities:
- **Multi-tenant workspace isolation** — each investment firm gets its own isolated workspace
- **Role-based access control** with 5 distinct roles enforced at the API level
- **AI analysis pipeline** with 4 stages: Entity Extraction, Contradiction Detection, Risk Scoring, and Report Generation
- **Credit system** for metered AI usage with atomic deduct-before-call, refund-on-failure semantics
- **Document ingestion** with OCR support for scanned PDFs and images
- **Audit trail** capturing every action for compliance purposes
- **Monte Carlo simulations** and temporal trajectory analysis for advanced risk modeling

The platform is designed for high-stakes financial decisions — AI outputs are always confidence-scored and flagged when uncertain, to minimize the risk of bad investment decisions.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Full-Stack Monorepo Structure

The project uses a monorepo with three main directories:
- `client/` — React frontend (Vite)
- `server/` — Express backend (Node.js)
- `shared/` — Shared TypeScript types and database schema (used by both)

This structure lets the frontend and backend share type definitions directly from `shared/schema.ts`, eliminating the need for a separate API contract layer.

### Frontend Architecture

- **Framework**: React with TypeScript, bundled via Vite
- **Routing**: Wouter (lightweight client-side router)
- **State/data fetching**: TanStack Query (React Query) with a centralized `queryClient`
- **UI components**: shadcn/ui (Radix UI primitives + Tailwind CSS)
- **Forms**: React Hook Form with Zod validation
- **Theming**: Custom `ThemeProvider` with light/dark mode persisted to `localStorage`
- **Charts**: Recharts wrapped with shadcn's `ChartContainer`

**Pages:**
- `dashboard` — summary stats, credit balance, active cases
- `cases` — create/manage investigation cases
- `case-detail` — upload documents, trigger AI stages, view results (entities, contradictions, risk scores, simulations)
- `reports` — list finalized and draft reports
- `report-detail` — view/edit report sections, version history, annotations, approve/finalize
- `audit-trail` — searchable log of all actions
- `settings` — workspace settings, user management, credit ledger
- `auth-page` — login form

### Backend Architecture

- **Framework**: Express.js running as a single HTTP server
- **Session management**: `express-session` with `connect-pg-simple` storing sessions in PostgreSQL
- **Authentication**: Session-based (username/password). Sessions stored in the database for persistence.
- **Role enforcement**: Middleware functions `requireAuth` and `requireRole` gate every protected endpoint at the API level — not just the UI.
- **File uploads**: Multer, stored locally in `uploads/` directory. Max 50MB per file. Allowed types: PDF, DOC, DOCX, TXT, CSV, XLSX, XLS.
- **Audit logging**: Middleware function `auditLog(action)` wraps routes to record every significant action with user, workspace, IP, method, path, and body (sanitized).
- **Build**: esbuild bundles the server into `dist/index.cjs`; Vite builds the client into `dist/public/`. In development, Vite runs in middleware mode inside the same Express server.

### Database Architecture

- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with `drizzle-zod` for automatic schema validation
- **Schema location**: `shared/schema.ts` — single source of truth for both frontend types and backend queries

**Core tables:**
| Table | Purpose |
|---|---|
| `workspaces` | Multi-tenant firm accounts; stores credits, SEBI registration, risk weight customization |
| `users` | Users with roles scoped to a workspace |
| `cases` | Investigation cases (one per due diligence target) |
| `documents` | Uploaded files linked to cases; OCR status tracked |
| `entity_extractions` | AI-extracted entities per document with confidence scores |
| `contradictions` | Cross-document conflicts with severity and document references |
| `risk_scores` | Multi-dimensional risk scores per case |
| `reports` | Due diligence reports with status (draft/approved/finalized) |
| `report_versions` | Immutable version history of report content |
| `credit_ledger` | Every credit transaction (deduct, refund, purchase) |
| `audit_logs` | Full audit trail of all user actions |
| `annotations` | Analyst notes on report sections |
| `simulations` | Monte Carlo and temporal trajectory simulation results |
| `conversations` / `messages` | Chat integration (Replit AI integration) |

### AI Integration

- **Provider**: OpenAI (GPT-4o) via `server/ai.ts`
- **Timeout**: 60 seconds per request, enforced with `AbortController`
- **Credit system**:
  - Credits deducted **before** the API call
  - Credits refunded **on failure or timeout** within the same DB transaction
  - Low credits (< 50) triggers an email alert to Firm Admin
- **AI pipeline stages**:
  1. **Entity Extraction** — 3 credits/document; extracts named entities, financial figures, regulatory references, confidence scores
  2. **Contradiction Detection** — 5 credits/case; cross-document conflict matrix
  3. **Risk Scoring** — 8 credits/case; multi-dimensional risk scores (Financial, Legal, Regulatory, etc.)
  4. **Report Generation** — 20 credits/case; reserved for Lead Analysts only

All AI responses are parsed as JSON with a `safeJsonParse` fallback to handle malformed outputs.

### Role-Based Access Control

Five roles with strictly enforced permissions:
| Role | Key Permissions |
|---|---|
| `firm_admin` | Manage workspace, users, credits, audit logs |
| `lead_analyst` | All case/document/AI operations + approve/finalize reports |
| `junior_analyst` | Same as lead except cannot approve/finalize reports, cannot trigger final report generation |
| `compliance_officer` | Read-only access to all completed reports and audit trails; can flag reports; can export logs |
| `viewer` | View specific shared reports only |

### Replit Integrations

The project includes pre-built Replit integration modules in `server/replit_integrations/` and `client/replit_integrations/`:
- **Chat**: Conversation and message storage, OpenAI streaming
- **Audio**: Voice recording, PCM16 playback via AudioWorklet, speech-to-text, TTS
- **Image**: Image generation and editing via `gpt-image-1`
- **Batch**: Rate-limited, retry-enabled batch processing utility

These are modular and can be registered optionally into the Express app.

## External Dependencies

### AI / ML
- **OpenAI API** (`openai` npm package) — GPT-4o for all due diligence analysis. Configured via environment variables `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL`.

### Database
- **PostgreSQL** — primary database. Requires `DATABASE_URL` environment variable.
- **`pg`** (node-postgres) — database driver
- **Drizzle ORM** — schema definition, migrations (`drizzle-kit push`), and query building

### Session Storage
- **`connect-pg-simple`** — stores Express sessions in PostgreSQL (`session` table, auto-created)
- **`express-session`** — session management; `SESSION_SECRET` environment variable required

### Email
- **Nodemailer** — for low-credits warning emails to Firm Admins (included in build allowlist)

### File Processing
- **Multer** — multipart file upload handling
- **`xlsx`** — Excel file parsing

### Payments
- **Stripe** — included in build allowlist, likely used for credit purchases

### Frontend Libraries
- **TanStack Query** — server state management and caching
- **Wouter** — client-side routing
- **React Hook Form + Zod** — form handling and validation
- **Radix UI** — accessible UI primitives
- **Tailwind CSS** — utility-first styling
- **Recharts** — data visualization

### Required Environment Variables
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | Express session signing secret |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | OpenAI API key |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | OpenAI base URL (Replit proxy) |