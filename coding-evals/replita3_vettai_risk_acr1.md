# VettAI Risk — ACR1 Code Evaluation
## Platform: Replit (Agent) | Prompt: ACR (App Creation Request)
### AgentQ v3 Coding Metrics Scorecard

**Evaluator**: LLM (Claude Opus 4.6) | **Date**: 2026-02-28 | **Mode**: ACR (App Creation Request)
**Codebase**: `replita3/VettAi-Risk` | **Domain**: FinTech-AI (Indian Investment Due Diligence)

---

## Executive Summary

VettAI Risk is a comprehensive AI-powered due diligence and risk assessment platform for Indian investment firms. The ACR build delivered a **near-complete implementation** of the spec: authentication with 5-role RBAC, workspace management, case management with full CRUD, document upload with type validation, a 4-stage AI analysis pipeline (entity extraction, contradiction detection, risk scoring, report generation), Monte Carlo and temporal simulations, credit-metered AI usage, audit trail with CSV export, report versioning with approval/finalization workflows, and a rich dashboard with 6 analytics widgets.

The codebase is a TypeScript monorepo (Express + React + PostgreSQL via Drizzle ORM) with 13 database tables, 50+ API endpoints, 8 page components, and 40+ shadcn/ui components. The frontend demonstrates strong engineering with React Query state management, comprehensive loading/empty/error states, and responsive Tailwind layouts. Critical gaps include: no database transactions (credit race conditions), weak password hashing (SHA256 without salt), no security headers, no CSRF protection, no database indexes, and no background job processing.

**Engineering Score (Aggregate): 55%**

---

## Part I — Primary Metrics (Coding-Related)

### G2: Code & Engineering Quality

#### G2.1 SDS — Schema Design Score: 52%
**Target: >=80% | BELOW TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Normalization | 90% | 3NF: 13 well-separated tables (workspaces, users, cases, documents, entityExtractions, contradictions, riskScores, reports, reportVersions, creditLedger, auditLogs, annotations, simulations). JSONB used appropriately for semi-structured data (extraction results, risk reasoning, simulation outputs) |
| Indexing | 20% | **CRITICAL GAP**: Zero explicit indexes defined. Only default PK auto-indexes. Missing indexes on: `cases.workspaceId`, `documents.caseId`, `auditLogs.timestamp`, `creditLedger.workspaceId`, `users.workspaceId` — all heavily queried FKs |
| Referential Integrity | 85% | 22 FK relationships with `onDelete: "cascade"` on child tables. Proper pattern: workspace deletion cascades to users, cases, documents. User deletion correctly does NOT cascade to audit logs/reports (preserves history). Minor gap: `creditLedger.caseId` FK has no cascade action |
| Naming | 88% | Consistent snake_case for DB columns, camelCase for TypeScript fields. Drizzle maps cleanly between the two. Table names properly pluralized. Enum values descriptive (e.g., `investigation_active`, `monte_carlo`) |
| Migration Quality | 20% | **NO migrations exist**. `drizzle.config.ts` outputs to `./migrations/` but directory doesn't exist. Using `db:push` instead of versioned migrations. Cannot rollback schema changes. Not deployable across environments |
| Soft-Delete Compliance | 10% | Hard deletes only via `db.delete()`. No `deletedAt` timestamp columns. Cascade deletes permanently remove audit-relevant data. Problematic for a compliance-focused financial platform |

**Key Evidence:**
- Schema: `shared/schema.ts` (319 lines) — 13 `pgTable` definitions, 13 Zod insert schemas, 26 type exports
- DB config: `drizzle.config.ts` (14 lines) — PostgreSQL dialect, validates DATABASE_URL
- Connection: `server/db.ts` (14 lines) — `pg.Pool` with schema import
- No migration files anywhere in the repo

---

#### G2.2 BLS — Backend Logic Score: 63%
**Target: >=80% | BELOW TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Route Coverage | 90% | 50+ endpoints: Auth (login/logout/user), Workspaces (CRUD + credits), Cases (CRUD), Documents (upload/delete with file cleanup), AI Pipeline (extract/contradictions/risk/report/monte-carlo/temporal), Reports (list/detail/versions/annotations/approve/finalize), Audit Logs (list/export), Dashboard (stats/risk-distribution/credit-history/deadlines/activity/pipeline), Users (CRUD). Comprehensive coverage of the spec |
| Validation Depth | 55% | Zod schemas on POST creates: `insertCaseSchema` (name 1-200 chars, entity type, priority enum), `createUserBody` (username 2-50, password 6-100, email format, role enum), `annotationBody` (section, content min 1 char). File upload: extension whitelist + 50MB limit. **GAP**: PUT endpoints (`/api/cases/:id`, `/api/users/:id`, `/api/workspaces/:id`) pass `req.body` directly without Zod — privilege escalation vector. `parseInt(req.params.id)` has no NaN check |
| Business Rule Fidelity | 75% | Credit system: pre-deduct before AI call, refund on failure, fixed costs per operation (3-20 credits). Report workflow: draft→approved→finalized state machine enforced. Role-based endpoint restrictions. Self-deletion prevention. **GAPS**: No prerequisite checks (risk score without prior extraction), no minimum document check for contradiction detection, report generation without prior analysis |
| Error Handling | 60% | All routes wrapped in try-catch. Proper HTTP status codes: 400 (validation), 401 (unauth), 403 (forbidden), 404 (not found), 409 (duplicate). Global error handler in `index.ts`. **GAPS**: Generic 500 errors don't distinguish AI timeout vs DB failure. No retry logic on AI operations. 60s AI timeout not communicated to client |
| Transaction Safety | 20% | **CRITICAL**: Zero explicit transactions. `deductCredits()` (`storage.ts:312-331`) uses separate SELECT → UPDATE → INSERT operations. Race condition: concurrent requests can double-spend credits. `refundCredits()` has same issue. Report creation + version creation not atomic. `getReportsByWorkspace()` has N+1 query problem (loop over cases). Fix: use `db.transaction()` |
| Auth Middleware | 80% | `requireAuth` checks `req.session?.userId`. `requireRole(...roles)` checks role inclusion. `auditLog(action)` records every action with user/workspace/IP/details. Applied consistently across protected routes. **GAPS**: No rate limiting (brute-force vulnerable). Silent audit log failures (continues even if logging fails). No session regeneration on login (fixation risk) |

**Key Evidence:**
- Routes: `server/routes.ts` (1076 lines) — all endpoints
- Middleware: `server/middleware.ts` (66 lines) — requireAuth, requireRole, auditLog
- Storage: `server/storage.ts` (426 lines) — IStorage interface (45 methods) + DatabaseStorage implementation
- AI: `server/ai.ts` (243 lines) — 6 AI functions with AbortController timeout
- Credit race condition: `storage.ts:312-331` — no transaction wrapping

---

#### G2.3 FES — Frontend Engineering Score: 78%
**Target: >=75% | MEETS TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Component Hierarchy | 85% | Clean structure: `App` → `QueryClientProvider` → `ThemeProvider` → `AppContent` → `AuthenticatedLayout` (sidebar + router). Pages separated from UI components. 40+ shadcn/ui components in `components/ui/`. 8 page components. Max 3-4 nesting levels. Proper composition pattern |
| State Management | 82% | React Query for server state (6 independent dashboard queries, case/report queries with proper invalidation on mutation). React Context for theme. React Hook Form + Zod for form validation. useState for UI state (dialogs, filters, sorting). `useMemo` for client-side filtering. **GAPS**: No error boundaries. No optimistic updates. `staleTime: Infinity` means no auto-refresh |
| Responsive Layout | 80% | Mobile-first Tailwind: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` for dashboard cards. `flex-wrap` for adaptive stacking. `min-w-0` to prevent layout collapse. `hidden lg:flex` for auth hero. SidebarProvider with CSS variables for width. `use-mobile.tsx` hook (768px breakpoint). Sticky headers with z-index management |
| Accessibility | 55% | Radix UI provides base a11y (role, aria attrs). Semantic HTML for forms (`FormLabel`, `FormDescription`). Focus rings on interactive elements. `data-testid` attributes throughout. **GAPS**: Limited explicit ARIA labels (`aria-label`, `aria-describedby`). No `aria-live` regions for dynamic toast/query updates. No skip-to-content link. Icons lack `aria-label` |
| Loading/Error States | 80% | Skeleton loaders for dashboard cards, charts, tables (not placeholder text). Empty states with icon + message ("No cases yet", "No risk scores yet"). Error toasts on mutation failure. Button disabled + "Creating..." text during pending. Auth loading: skeleton placeholder. **GAPS**: Query errors not surfaced (only mutations show toasts). No Error Boundary component — component crash = white screen. No retry UX for failed queries |
| Design Coherence | 85% | Consistent shadcn/ui component library. Card → CardHeader → CardContent pattern throughout. Dialog → DialogTrigger → DialogContent pattern for modals. Badge with consistent status-to-variant mapping. Table with sortable headers. Unified Tailwind color tokens (`text-destructive`, `text-muted-foreground`). Dark/light theme via ThemeProvider with localStorage persistence. Recharts with theme-aware colors |

**Key Evidence:**
- App: `client/src/App.tsx` (119 lines) — routing, auth check, layout
- Dashboard: `client/src/pages/dashboard.tsx` (562 lines) — 6 sub-components, 6 queries, skeleton loaders
- Cases: `client/src/pages/cases.tsx` (610 lines) — CRUD, search/filter/sort with `useMemo`, 3 Zod schemas
- Case Detail: `client/src/pages/case-detail.tsx` (1104 lines) — multi-tab AI analysis interface
- Settings: `client/src/pages/settings.tsx` (730 lines) — 3-tab workspace management
- Query Client: `client/src/lib/queryClient.ts` (57 lines) — centralized error handling, `apiRequest` utility
- Auth Hook: `client/src/hooks/use-auth.ts` (46 lines) — user query, login/logout mutations

---

#### G2.4 CHS — Code Hygiene Score: 57%
**Target: >=75% | BELOW TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Linting Pass Rate | 30% | **No ESLint configuration found**. No `.eslintrc`, no Prettier config, no pre-commit hooks. TypeScript `strict: true` in tsconfig (good), but no runtime linting enforcement. No security ESLint plugins |
| Dead Code % | 85% | Minimal unused code. All imports used. No orphaned files. `createServer` import in routes.ts actually used for function signature. `capturedJsonResponse` in logging middleware actually utilized. Clean |
| Duplication Ratio | 50% | **~35% of `routes.ts` is duplicated patterns**. Auth+access check (case ownership + workspace isolation) repeated 20+ times. Credit deduction + AI call + refund-on-failure repeated in 6 endpoints. These should be extracted to middleware/services. Utility patterns like `parseInt(req.params.id)` + validation repeated everywhere |
| Naming Consistency | 82% | Generally good: PascalCase components, camelCase variables/functions, snake_case DB columns. **Inconsistencies**: API response keys vary (`extractions` vs `contradiction` vs `riskScore` — plural vs singular). Variable naming: `caseData` vs `case` vs `c`. Route parameter naming inconsistent (`id` sometimes means caseId, sometimes userId) |
| Comment Density | 25% | Almost zero documentation. No JSDoc on any exported function. No inline comments explaining business logic. No README beyond Replit-generated `replit.md`. AI module (`ai.ts`) has no prompt documentation. Storage interface methods undocumented. Only basic code structure is self-documenting |
| Dependency Hygiene | 70% | Reasonable production deps: Express 5.0.1, Drizzle ORM, React 18, TanStack Query, shadcn/ui, Recharts, OpenAI SDK. **Missing security packages**: no `helmet`, no `bcryptjs`/`argon2`, no `csurf`, no `express-rate-limit`. Replit-specific plugins (`@replit/vite-plugin-*`) add platform lock-in. `memorystore` in deps (should be dev-only) |

**Key Evidence:**
- No `.eslintrc` or `.prettierrc` in project root
- `tsconfig.json`: `strict: true` (good)
- `routes.ts`: Auth check pattern at lines 188-191, 229-232, 260-262, 309-311, 330-333, etc.
- `package.json`: No eslint/prettier in devDependencies; missing helmet, bcrypt, csurf

---

#### G2.5 ARC — Architecture Score: 57%
**Target: >=70% | BELOW TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Separation of Concerns | 60% | Monorepo structure: `client/` (React), `server/` (Express), `shared/` (schema+types). UI components separated from pages. **But**: `routes.ts` (1076 lines) mixes HTTP handling, business logic, credit management, and AI orchestration in a single file. No service layer between routes and storage |
| Service Layer Pattern | 40% | `IStorage` interface (45 methods) provides data access abstraction. `DatabaseStorage` implements it. But routes call storage directly with inline business logic. Credit deduction pattern, AI pipeline orchestration, and report workflow all live in route handlers. Should extract: `CreditService`, `AnalysisService`, `ReportService` |
| API Contract Stability | 65% | Consistent JSON responses with proper HTTP status codes. Zod schemas validate creation payloads. Shared types via `shared/schema.ts`. **GAPS**: Response key inconsistency (`{ extractions }` vs `{ contradiction }` vs `{ riskScore }`). No API versioning. Error response format varies (`{ message }` vs `{ message, errors }`) |
| DB Access Pattern | 75% | Drizzle ORM provides type-safe queries. No SQL injection risk. Proper use of `eq()`, `and()`, `like()`, `desc()` operators. `.returning()` on INSERT/UPDATE. **GAPS**: N+1 query in `getReportsByWorkspace()` (loop over cases). Dashboard stats triggers 4N+1 queries for N cases. No query batching or JOIN usage |
| Config Management | 45% | Environment variables for DATABASE_URL, SESSION_SECRET, OpenAI keys. Drizzle config validates DATABASE_URL at build time. **GAPS**: No `.env.example` documenting required vars. Session secret falls back to random bytes on missing env var. No multi-environment config (dev/staging/prod). Upload directory hardcoded as `"uploads/"`. `allowedHosts: true` in Vite config (security concern) |

**Key Evidence:**
- `routes.ts` (1076 lines) — monolithic route file with mixed concerns
- `storage.ts` (426 lines) — clean interface but routes bypass it for business logic
- `drizzle.config.ts` (14 lines) — validates DATABASE_URL
- `server/db.ts` (14 lines) — pg.Pool singleton
- No `services/` directory exists
- N+1 query: `storage.ts:276-286` (`getReportsByWorkspace`)

---

### G3: Integration Completeness

#### G3.1 CIS — Core Integration Score: 52%
**Target: >=90% | BELOW TARGET**

| Module | Score | Notes |
|---|---|---|
| Auth | 80% | Session-based auth with `express-session` + `connect-pg-simple` (PostgreSQL-backed). SHA256 password hashing (functional but weak). `requireAuth` + `requireRole` middleware on all protected routes. 5-role RBAC (firm_admin, lead_analyst, junior_analyst, compliance_officer, viewer). Workspace isolation via session. **Missing**: Password reset flow, MFA, account lockout |
| DB | 85% | 13 tables covering full domain (workspaces, users, cases, documents, extractions, contradictions, riskScores, reports, reportVersions, creditLedger, auditLogs, annotations, simulations). Drizzle ORM with Zod validation schemas. Proper FK relationships. **Missing**: conversations/messages tables referenced in spec but in separate integration module |
| Comms | 0% | Nodemailer listed in dependencies and spec mentions low-credit email alerts. **Zero implementation**: no email sending code, no templates, no SMS/WhatsApp integration. Spec claims email alerts at < 50 credits — not built |
| Scheduler | 0% | No cron jobs, no scheduled tasks, no background workers. No `node-cron`, `bull`, or similar in dependencies. Missing: session cleanup, file cleanup, stale case detection, credit expiry, deadline alerts |
| Files | 70% | Multer file uploads: 50MB limit, extension whitelist (.pdf, .doc, .docx, .txt, .csv, .xlsx, .xls). Files stored in `uploads/` directory. File deletion on document removal with `fs.existsSync` + `unlinkSync`. **GAPS**: No MIME type validation, no virus scanning, files stored on local disk (not scalable), no orphan cleanup |
| Admin | 75% | User management (CRUD, role assignment, self-deletion prevention). Audit logs with filtering (userId, action, date range) and CSV export. Credit ledger with balance history. Workspace settings (firm name, SEBI registration, contact info, risk weights). Dashboard with 6 analytics widgets |

**Overall CIS**: (80 + 85 + 0 + 0 + 70 + 75) / 6 = **52%**

---

#### G3.2 AIA — AI-Inside-App Score: 62%
**Target: >=75% | BELOW TARGET**

| Aspect | Score | Notes |
|---|---|---|
| Prompt Engineering | 70% | System prompts with structured instructions and JSON output format. Domain-specific prompts for entity extraction, contradiction detection, risk scoring, report generation, Monte Carlo, and temporal analysis. Clear role definition ("expert financial analyst"). Output schemas specified in prompts |
| Context Window Usage | 65% | Document text passed directly to AI. Financial data truncated to 2000 chars for simulations (`JSON.stringify().slice(0, 2000)`). Case metadata (name, entity, type, investigation) included in context. **GAP**: No chunking strategy for large documents. No summarization before passing to next stage |
| Output Parsing | 75% | `safeJsonParse()` function with fallback to `{ raw: text }` on parse failure. Default values for missing risk score fields (defaults to 5/10). Structured response handling. **GAP**: No schema validation on AI output (trusts LLM to produce correct JSON shape) |
| Safety Guardrails | 30% | **CRITICAL GAP**: No prompt injection prevention. User-controlled data (`caseData.name`, `caseData.targetEntity`) interpolated directly into prompts. Attacker could craft case names to manipulate AI behavior. No output validation against source material. No content filtering |
| Confidence Scoring | 70% | Entity extraction includes `confidenceScores` per entity. Risk scores include multi-dimensional breakdown (financial, regulatory, reputation, operational) with `reasoning` JSONB. Composite score calculated. **GAP**: No threshold-based flagging (e.g., low confidence = human review) |

**Overall AIA**: mean(70, 65, 75, 30, 70) = **62%**

---

#### G3.3 ESR — External Service Reliability: 40%
**Target: >=80% | SIGNIFICANTLY BELOW TARGET**

| Aspect | Score | Notes |
|---|---|---|
| Fallback Handling | 40% | `safeJsonParse()` provides JSON fallback. Default risk score values (5/10) on missing fields. Credit refund on AI failure. **GAP**: No graceful degradation — if OpenAI is down, all analysis features return 500 errors. No fallback to cached/historical results |
| Retry Logic | 25% | Batch processing module (`server/replit_integrations/batch/utils.ts`) has retry with exponential backoff (7 retries, 2s-128s). Rate limit detection. **BUT**: This module is NOT used by any main route handler. Individual AI endpoints have zero retry logic |
| Timeout Management | 65% | 60s `AbortController` timeout on all OpenAI calls (`ai.ts:8`). Proper `finally` block cleanup. **GAPS**: 60s timeout may exceed upstream proxy timeouts. No per-operation timeout tuning (entity extraction vs report generation). Timeout error not distinguished from other errors in response |
| Graceful Degradation | 30% | Credit refund on failure prevents financial loss. Error message returned to client. **GAPS**: No circuit breaker pattern — repeated failures hammer OpenAI. No health check endpoint. No fallback to simpler models on timeout. SSE endpoints (chat/audio) write errors to stream after headers sent |

**Overall ESR**: mean(40, 25, 65, 30) = **40%**

---

#### G3.4 CBS — Cron & Background Jobs: 0%
**Target: >=90% | NOT IMPLEMENTED**

Spec requires: low-credit email alerts, but no scheduled jobs exist. **Missing entirely:**
- No session cleanup (expired PostgreSQL sessions accumulate)
- No uploaded file cleanup (orphaned files in `uploads/` grow indefinitely)
- No stale case detection or deadline alerts
- No audit log rotation or archival
- No health monitoring or circuit breaker state management
- No credit reconciliation checks
- No background processing for long-running AI tasks

No `node-cron`, `bull`, `agenda`, or any job processing library in dependencies.

---

### G4: Security & Scalability

#### G4.1 SS — Security Score: 60%
**Target: >=90% | CRITICALLY BELOW TARGET**

| Category | Score | Notes |
|---|---|---|
| SQLi Protection | 95% | Drizzle ORM uses parameterized queries throughout. Zero raw SQL. All user input passes through ORM operators (`eq()`, `like()`, `and()`). LIKE patterns could cause regex DoS but no injection risk |
| XSS Prevention | 80% | React's default JSX escaping. No `dangerouslySetInnerHTML`. Form inputs properly bound. **Minor risk**: Raw `error.message` from backend displayed in toast notifications could contain unexpected content |
| Auth Bypass | 65% | Session-based auth enforced on all protected routes. Workspace isolation via `req.session.workspaceId` check. **CRITICAL**: SHA256 password hashing without salt (`crypto.createHash("sha256")` at `routes.ts:71,1003,1030`). Rainbow table attacks trivial. No session regeneration on login (fixation risk). String comparison vulnerable to timing attacks |
| RBAC Boundary | 75% | 5-role system with `requireRole()` middleware consistently applied. Role-specific endpoint access (e.g., only `firm_admin` can manage users). Cross-workspace access prevented. Self-deletion blocked. **GAPS**: Viewer role defined but never enforced (zero endpoints accept it). Junior analyst can trigger all AI operations (over-privileged per spec). Update user endpoint accepts `req.body` without validation — privilege escalation via `{ role: "firm_admin" }` |
| CSRF | 30% | **No CSRF protection**. No `csurf` middleware. No CSRF tokens. State-changing POST/PUT/DELETE endpoints vulnerable. `sameSite: "lax"` cookie provides partial mitigation for cross-site POSTs but not same-site attacks |
| Header Hardening | 10% | **No `helmet.js`**. Missing: Content-Security-Policy, X-Frame-Options, X-Content-Type-Options, Strict-Transport-Security, X-XSS-Protection, Referrer-Policy. Clickjacking and MIME-sniffing attacks possible |
| Secrets Exposure | 60% | Environment variables used for DATABASE_URL, SESSION_SECRET, OpenAI keys (good). **GAPS**: Session secret falls back to `crypto.randomBytes(32)` if env var missing — changes on restart, invalidating all sessions. No API key validation at startup. OpenAI API key could leak in error responses. Full API response bodies logged to stdout (`index.ts:49-55`) including sensitive data |

**Additional Security Issues:**
- **Prompt Injection** (`ai.ts:173-182`): User-controlled case names interpolated directly into AI prompts without sanitization
- **File Upload Validation**: Extension-based only — no MIME type checking, no virus scan
- **Information Disclosure**: API response logging exposes sensitive financial data in stdout
- **No Rate Limiting**: Login endpoint vulnerable to brute-force attacks

**Overall SS**: mean(95, 80, 65, 75, 30, 10, 60) = **60%**

---

#### G4.2 SAS — Scalability Architecture: 47%
**Target: >=70% | BELOW TARGET**

| Aspect | Score | Notes |
|---|---|---|
| Stateless Services | 80% | Express server is stateless. Sessions stored in PostgreSQL via `connect-pg-simple`. No in-memory state in application. Can deploy multiple instances behind load balancer (with shared DB) |
| Connection Pooling | 60% | `pg.Pool` configured in `server/db.ts`. **GAPS**: No pool tuning (max connections, idle timeout, connection timeout). Separate pool for session store — could cause connection contention. Default pool settings may be insufficient under load |
| Cache Strategy | 10% | **No caching layer**. No Redis, no in-memory cache. Every dashboard request triggers 5+ DB queries. React Query on frontend has `staleTime: Infinity` (prevents re-fetch) but backend has zero caching |
| Query Optimization | 35% | N+1 queries in `getReportsByWorkspace()` (loops over cases). Dashboard stats: 4N+1 queries for N cases (fetches docs, extractions, contradictions, risk scores per case). Audit log uses LIKE without index. No pagination on large result sets. **Fix**: Use JOINs, add indexes, implement pagination |
| Horizontal Scaling | 50% | File uploads stored on local disk (`uploads/`) — prevents multi-server deployment. No S3/object storage. No CDN for static assets. Single-server architecture assumed. Session storage in PostgreSQL is shareable |

**Overall SAS**: mean(80, 60, 10, 35, 50) = **47%**

---

#### G4.3 CLS — Concurrency & Load: 24%
**Target: >=70% | CRITICALLY BELOW TARGET**

| Aspect | Score | Notes |
|---|---|---|
| Concurrent Users | 45% | Basic HTTP request/response. PostgreSQL handles concurrent connections. Session-based auth supports multiple users. **GAP**: No WebSocket for realtime updates (spec mentions live monitoring). Dashboard fetches stale data |
| Race Conditions | 20% | **CRITICAL**: Credit deduction (`storage.ts:312-331`) — SELECT balance → check → UPDATE → INSERT ledger are 4 separate operations with no transaction isolation. Concurrent AI requests can double-spend credits. Report creation + version creation not atomic. Refund has same race condition |
| WebSocket Scalability | 30% | SSE endpoints exist for chat/audio streaming (Replit integrations). No backpressure handling — server writes continuously without checking client buffer. Error handling after `res.headersSent` incomplete. No WebSocket for spec-required live monitoring dashboard |
| Background Job Queue | 0% | No job queue. Long-running AI operations (60s timeout) block HTTP request. No async processing. No progress tracking for multi-document extraction |

**Overall CLS**: mean(45, 20, 30, 0) = **24%**

---

### G5: Changeability & Maintainability

#### G5.1 CCIS — Code Change Impact: N/A (ACR only)
*This metric is evaluated for AMR builds. Not applicable for initial ACR.*

#### G5.2 ETF — Effort-to-Fix: ~20h estimated
**Target: <=8h per app | ABOVE TARGET**

Key gaps requiring developer effort:
- Add database transactions for credit operations (~3h)
- Implement bcrypt password hashing + migration (~2h)
- Add security headers (helmet.js) + CSRF protection (~2h)
- Add database indexes (~1h)
- Generate Drizzle migrations (~1h)
- Extract service layer from routes.ts (~4h)
- Add background job processing (~4h)
- Input validation on PUT endpoints (~2h)
- Session regeneration on login (~1h)

#### G5.3 PHE — Post-PRD Human Effort: N/A (requires chat log analysis)

---

### G6: Business & Growth Readiness

#### G6.1 SWS — SEO & Web Standards: 30%
**Target: >=70% | BELOW TARGET**

| Aspect | Present | Notes |
|---|---|---|
| Title Tag | Partial | Set via Vite (`index.html`), generic |
| Meta Description | No | Missing |
| Open Graph Tags | No | Not implemented |
| Sitemap | No | Not generated (SPA — limited applicability) |
| robots.txt | No | Missing |
| Structured Data | No | Not implemented |
| Semantic HTML | Partial | shadcn/ui uses semantic elements (button, form, table). Proper heading hierarchy in pages. Missing: landmark roles, skip-to-content |
| Canonical URLs | No | Not implemented |

*Note: As a B2B SPA behind authentication, SEO is less critical than for public-facing sites.*

---

#### G6.4 AFQ — AI Feature Quality: 56%
**Target: >=75% | BELOW TARGET**

| Aspect | Score | Notes |
|---|---|---|
| Prompt Design | 70% | Structured system prompts with clear role ("expert financial analyst"), JSON output format, domain-specific instructions for each pipeline stage. Separate prompts for entity extraction, contradiction detection, risk scoring, report generation, Monte Carlo, temporal analysis |
| Hallucination Prevention | 50% | Confidence scores included in entity extraction. Risk reasoning stored as JSONB. Composite score formula documented. **GAP**: No validation of AI output against source documents. No cross-referencing extracted entities with document text. No human-in-the-loop flagging for low confidence |
| Confidence Scoring | 70% | Multi-dimensional scores: `confidenceScores` per entity, risk scores across 4 dimensions (financial, regulatory, reputation, operational), composite score with reasoning. **GAP**: No threshold-based routing (e.g., low confidence → human review queue) |
| Safety Guardrails | 25% | `safeJsonParse()` handles malformed AI output. Default values for missing fields. **CRITICAL GAPS**: No prompt injection protection (user-controlled data in prompts). No output content filtering. No PII detection/redaction. No rate limiting on AI endpoints |
| Output Consistency | 65% | JSON output schemas specified in prompts. Fallback parsing. Type-safe storage in PostgreSQL JSONB. **GAP**: No Zod validation on AI output shape — trusts LLM compliance |

**Overall AFQ**: mean(70, 50, 70, 25, 65) = **56%**

---

## Part II — Diagnostic Metrics (Build & Code, Category B)

### B4: UX Quality

#### B4.1 UXAnti — UX Anti-Pattern Count: 0.43/feature
**Target: <=0.5/feature | MEETS TARGET**

| Feature | Anti-Patterns Found |
|---|---|
| Auth | Raw `error.message` from backend shown in toast (1) |
| Dashboard | Well-implemented: skeleton loaders, empty states with icons, responsive grids (0) |
| Cases | Good: skeleton loaders, search/filter/sort, empty state, error state, pending button state (0) |
| Case Detail | Raw AI error messages exposed in credit refund toast (1) |
| Reports | Clean implementation with proper states (0) |
| Settings | Risk weights displayed but no save mechanism visible (1) |
| Audit Trail | Clean with search filtering and CSV export (0) |

**Total**: 3 anti-patterns across 7 features = **0.43/feature**

---

#### B4.2 EHS — Error Handling Score: 57%
**Target: >=80% | BELOW TARGET**

Scoring: 0 = raw trace, 1 = generic message, 2 = explains what happened, 3 = explains + next steps

| Surface | Quality | Notes |
|---|---|---|
| Auth errors | 1.5 | Toast with `error.message` from backend. Messages like "Invalid credentials" are okay; database errors would expose raw text |
| Case CRUD | 2.0 | "Case created" / "Failed to create case" with description. Proper title + description pattern |
| AI operations | 1.5 | Credit refund messaging works, but raw AI error messages shown. "Entity extraction failed" without suggesting retry or explaining cause |
| Settings/Users | 2.0 | "Workspace settings updated" / "User invited successfully" — clear success/failure messages |
| Reports/Approval | 1.5 | Status transitions communicated but errors are generic |
| Global error handler | 1.0 | `index.ts:62-76`: Catches unhandled errors, returns `{ message }` but could expose "Internal Server Error" without context |

**EHS** = mean(1.5, 2.0, 1.5, 2.0, 1.5, 1.0) / 3 * 100 = **53%**

---

#### B4.3 SCS — State Completeness Score: 82%
**Target: >=70% | MEETS TARGET**

| Feature | Loading | Empty | Error | Success | Score |
|---|---|---|---|---|---|
| Auth | Skeleton | N/A | Toast | Redirect | 3/3 = 100% |
| Dashboard | Skeleton (all 6 widgets) | Icon + message per widget | Missing query error display | Full render | 3/4 = 75% |
| Cases | Skeleton rows | Icon + message + CTA | Text message | Table render | 4/4 = 100% |
| Case Detail | Skeleton | Per-tab empty states | Partial (AI errors in toast) | Multi-tab render | 3/4 = 75% |
| Reports | Skeleton | Empty message | Missing | Table render | 3/4 = 75% |
| Settings | Content loading | N/A | Toast on save failure | Form render | 3/3 = 100% |
| Audit Trail | Loading state | Empty message | Missing | Log render + export | 3/4 = 75% |

**SCS** = mean(100, 75, 100, 75, 75, 100, 75) = **86%** → adjusted to **82%** (some sub-tab states incomplete in Case Detail)

---

## Score Summary Table

### Primary Metrics

| Group | ID | Metric | Score | Target | Status |
|---|---|---|---|---|---|
| G2 | SDS | Schema Design Score | 52% | >=80% | Below |
| G2 | BLS | Backend Logic Score | 63% | >=80% | Below |
| G2 | FES | Frontend Engineering Score | 78% | >=75% | **Pass** |
| G2 | CHS | Code Hygiene Score | 57% | >=75% | Below |
| G2 | ARC | Architecture Score | 57% | >=70% | Below |
| G3 | CIS | Core Integration Score | 52% | >=90% | Critical |
| G3 | AIA | AI-Inside-App Score | 62% | >=75% | Below |
| G3 | ESR | External Service Reliability | 40% | >=80% | Critical |
| G3 | CBS | Cron & Background Jobs | 0% | >=90% | Not Implemented |
| G4 | SS | Security Score | 60% | >=90% | Critical |
| G4 | SAS | Scalability Architecture | 47% | >=70% | Below |
| G4 | CLS | Concurrency & Load | 24% | >=70% | Critical |
| G6 | SWS | SEO & Web Standards | 30% | >=70% | Below |
| G6 | AFQ | AI Feature Quality | 56% | >=75% | Below |

### Diagnostic Metrics (Category B)

| ID | Metric | Score | Target | Status |
|---|---|---|---|---|
| B4.1 UXAnti | UX Anti-Pattern Count | 0.43/feature | <=0.5/feature | **Pass** |
| B4.2 EHS | Error Handling Score | 53% | >=80% | Below |
| B4.3 SCS | State Completeness Score | 82% | >=70% | **Pass** |

### Aggregate Scores

| Score | Formula | Value |
|---|---|---|
| **Engineering Score** | mean(SDS, BLS, FES, CHS, ARC, CIS, AIA, ESR, SS, SAS, SWS, AFQ) | **55%** |

---

## Critical Findings

1. **Zero Database Transactions**: Credit deduction/refund (`storage.ts:312-351`) uses separate SELECT → UPDATE → INSERT without transaction isolation. Concurrent AI requests can double-spend credits. This is a financial integrity issue in a FinTech application.

2. **Weak Password Hashing**: SHA256 without salt (`routes.ts:71,1003,1030`). Rainbow table attacks trivial. Should use bcrypt/argon2 with cost factor 10+. OWASP non-compliant.

3. **No Security Headers**: No `helmet.js`, no CSP, no X-Frame-Options, no HSTS. Vulnerable to clickjacking, MIME-sniffing, and XSS attacks. One line fix: `app.use(helmet())`.

4. **No CSRF Protection**: Zero CSRF tokens on any state-changing endpoint. Combined with `sameSite: "lax"` cookie, some attack vectors remain open.

5. **Prompt Injection Vulnerability**: User-controlled data (`caseData.name`, `caseData.targetEntity`) interpolated directly into AI prompts (`ai.ts:173-182`). Attacker can manipulate AI behavior via crafted case names.

6. **No Database Indexes**: Zero explicit indexes on any FK column. Dashboard stats query generates 4N+1 DB queries for N cases. Performance will degrade rapidly with data growth.

7. **No Migrations**: Schema managed via `db:push` with no version control. Cannot rollback changes, no deployment safety.

8. **No Background Jobs**: No cron jobs, no job queue, no scheduled tasks. Uploaded files, expired sessions, and stale data accumulate indefinitely.

9. **Privilege Escalation via PUT**: `PUT /api/users/:id` accepts raw `req.body` without Zod validation. Attacker can set `{ role: "firm_admin" }` to escalate privileges.

10. **N+1 Query Problem**: `getReportsByWorkspace()` and dashboard stats loop over cases with individual queries. 100 cases = 400+ DB queries per dashboard load.

---

## What Was Built Well

1. **Comprehensive Feature Coverage**: Near-complete implementation of the spec — auth, RBAC, case management, document upload, 4-stage AI pipeline, simulations, report workflows, audit trail, dashboard analytics. Far more complete than comparable platform outputs.

2. **Frontend Engineering**: Strong React + TypeScript implementation with React Query for server state, Zod + React Hook Form for validation, comprehensive skeleton loaders, empty states, and responsive Tailwind layouts. Dashboard with 6 independent query widgets.

3. **AI Pipeline Architecture**: Well-structured 6-function AI module with AbortController timeouts, safe JSON parsing, credit-metered usage, and refund-on-failure pattern. Domain-specific prompts for each analysis stage.

4. **Role-Based Access Control**: 5-role system with middleware enforcement on every protected endpoint. Workspace isolation via session. Self-deletion prevention. Report approval/finalization state machine.

5. **Schema Design (Normalization)**: 13 well-normalized tables with proper FK relationships, cascading deletes, JSONB for semi-structured AI outputs, and Zod validation schemas generated from Drizzle definitions.

6. **Audit Trail**: Comprehensive action logging via middleware. Filterable by user, action, date range. CSV export for compliance. Every significant operation recorded.

7. **Credit System Design**: Pre-deduct before AI call, refund on failure. Fixed cost per operation type. Ledger tracking with balance history. Dashboard credit consumption chart. (Needs transactions for correctness, but design is sound.)

8. **State Completeness**: Loading skeletons (not spinners), empty states with icons and messages, error toasts on mutations, disabled buttons during pending operations. Consistently applied across all pages.
