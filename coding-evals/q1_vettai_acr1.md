# AgentQ v3 Evaluation — P3: VettAI Pro (ACR)

**Platform:** AgentQ (QwikBuild)
**App:** VettAI Pro — AI-Powered Due Diligence Risk Platform
**Mode:** ACR (App Creation Request) | **Tier:** T5 | **Domain:** FinTech-AI
**Evaluator:** LLM (Claude Opus 4.6) | **Date:** 2026-02-28
**Codebase:** `agentQ/due-diligence-risk-platform-1772276491571/`

---

## PART I — PRIMARY METRICS (Coding-Related Only)

### G2: Code & Engineering Quality

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| G2.1 | **SDS — Schema Design Score** | 59/100 | **59%** | >=80% | **FAIL** | See sub-dimension breakdown below |
| G2.2 | **BLS — Backend Logic Score** | 63/100 | **63%** | >=80% | **FAIL** | See sub-dimension breakdown below |
| G2.3 | **FES — Frontend Engineering Score** | 58/100 | **58%** | >=75% | **FAIL** | See sub-dimension breakdown below |
| G2.4 | **CHS — Code Hygiene Score** | 45/100 | **45%** | >=75% | **FAIL** | See sub-dimension breakdown below |
| G2.5 | **ARC — Architecture Score** | 50/100 | **50%** | >=70% | **FAIL** | See sub-dimension breakdown below |

---

#### G2.1 SDS — Schema Design Score (59%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Normalisation | 65% | 24 PostgreSQL tables via Drizzle ORM — well-normalized. Separate tables for entities, relationships, financials, contradictions, risk assessments, risk dimensions, simulations, reports, versions, annotations, share links, notifications, audit trail. JSON columns for semi-structured data (riskWeights, settings, metadata) — appropriate. Intentional denormalization: `workspaceId` duplicated across tables that have FK chains (e.g., `extractedEntities` has both `documentId` and `workspaceId`) for query performance, adds consistency risk. `userEmail` embedded in `auditTrail` (will become stale on email change). |
| Indexing | 70% | Indexes defined on most frequently queried columns: `cases` (workspaceId, status, pipelineStage, entityName), `documents` (caseId), `extractedEntities` (documentId, caseId, entityType), `contradictions` (caseId), `riskAssessments` (caseId), `riskDimensions` (assessmentId, dimension), `monteCarloSimulations` (caseId), `temporalSimulations` (caseId), `creditLedger` (workspaceId, actionType), `notifications` (userId, workspaceId), `auditTrail` (workspaceId, entityType, action), `searchIndex` (workspaceId, entityType), `analysisResults` (documentId). **Gap:** No composite indexes for common multi-column filter patterns (e.g., workspaceId+status on cases). No GIN index for ILIKE search on `searchIndex.content`. |
| Referential Integrity | 65% | All FK constraints defined with proper CASCADE (parent deletions cascade) and SET NULL (user deletions preserve records). `contradictionAnalyses` has UNIQUE on caseId (1:1 with case). `riskAssessments` has UNIQUE on caseId. `visionAnalysisResults` has UNIQUE on documentId. `workspaceMemberships` has UNIQUE on (workspaceId, userId). CHECK constraints on confidence (0-1) and scores (0-100). **Gaps:** No application-level integrity checks that entities reference documents within the same case. `reportShareLinks.token` is unique but no index on frequently-queried `isRevoked` + `expiresAt` for share link validation. |
| Naming | 75% | Consistent camelCase throughout (Drizzle convention): `workspaceId`, `createdAt`, `entityType`. UUID PKs with `gen_random_uuid()`. Enum types clearly defined with string literals. FK columns named descriptively. Minor inconsistency: `joinedAt` in workspaceMemberships vs `createdAt` everywhere else. |
| Migration Quality | 50% | Drizzle ORM with `drizzle-kit` configured (`drizzle.config.ts`). A `_migrations` table exists for tracking with hash and timestamp. Migration tooling is present. **Gap:** Migration files directory (`migrations/`) is gitignored — migrations are not version-controlled. No explicit up/down migration scripts visible in the codebase. Schema versioning relies entirely on Drizzle's auto-generation. |
| Soft-Delete | 30% | Cases have `isDeleted` boolean flag (default false) with soft-delete implemented in `routes/cases.ts`. **Critical gap:** Document deletion at `routes/documents.ts` is a hard `DELETE` with CASCADE — permanently destroys extracted entities, relationships, financials, analysis results, and search index entries. For a financial due diligence compliance platform, hard-deleting documentary evidence is a severe audit/regulatory concern. No `deletedBy`/`deletedAt` tracking on cases either. |

---

#### G2.2 BLS — Backend Logic Score (63%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Route Coverage | 85% | 65+ API endpoints across 14 route files: auth (3), onboarding (3), workspace management (11), dashboard (3), cases (6 including archive/unarchive/soft-delete), documents (5 with presigned upload/download), search (1), credits (7 with purchase request workflow), analysis (13 covering full AI pipeline), reports (16 with versioning/annotations/sharing/export), simulations (5 for Monte Carlo + temporal), audit trail (3 with CSV export), notifications (4), cron (4), file handling (2). **Gaps:** No bulk operations, no user profile management endpoint, no explicit password-based auth endpoint despite `password.ts` module existing. |
| Validation Depth | 45% | `@hono/zod-validator` is listed as a dependency but is **never imported or used in any route handler**. All request validation is manual if-else chains. Risk weights validated to sum to 100. File upload validation: 50MB max, extension whitelist, 20 docs/case limit. Entity type, investigation type, priority, and status validated against hardcoded enum arrays. **Critical gaps:** No rate limiting on any endpoint. Several endpoints accept raw `c.req.json()` without validating shape. No input length limits on text fields (entity names, descriptions, comments). |
| Business Rule Fidelity | 80% | Credit system is well-architected: append-only ledger, defined costs per operation (3/5/8/10/15/20), automatic refunds on AI failure, purchase request workflow with admin approval. 4-dimensional configurable risk model with weights summing to 100. Due diligence pipeline properly enforced: contradiction detection requires >=2 documents, risk scoring requires prior contradiction analysis, report generation requires lead_analyst role. Report approval workflow: draft → ready_for_review → approved/changes_requested, with compliance flagging. 5-role RBAC hierarchy. Stale case auto-archiving (14d reminder, 30d archive). SEBI registration support. **Gaps:** Risk weight validation allows 0 for individual dimensions (could make analysis meaningless). Credit top-up initial balance inconsistent: 1000 default in credit services vs 100 in onboarding. |
| Error Handling | 60% | Global error handler in `main.ts` returns `{ error: err.message }` with status 500. AI pipeline functions catch errors and issue credit refunds — good pattern. Audit and notification utilities silently catch errors (preventing cascade). Consistent `HTTPException` usage in route handlers. **Gaps:** Raw error messages leaked to clients (exposes internal DB/service details). No structured error codes. No custom exception classes. Inconsistent HTTP status codes across similar error conditions. Report annotation creation and version management don't share a transaction — partial failure could create orphaned data. |
| Transaction Safety | 40% | **CRITICAL: Dual credit implementation with inconsistent safety.** `src/services/credits.ts` correctly uses `db.transaction()` for credit deductions (used by AI pipeline and analysis routes). However, `src/lib/credits.ts` performs non-transactional read-check-write: reads balance, checks sufficiency, then inserts ledger entry as separate operations — **TOCTOU race condition** allowing credit overdraft under concurrent requests. This buggy version is used by `routes/documents.ts` (confirm-upload) and `routes/credits.ts` (purchase approval). Report annotation + version creation uses separate inserts without a transaction. |
| Auth Middleware | 70% | JWT-based auth via Hono middleware (`src/middleware/auth.ts`). `verifyToken()` extracts claims into context. `requireRole()` enforces RBAC on 15+ restricted endpoints. `requireWorkspace()` ensures workspace scoping. Password hashing implemented with PBKDF2+SHA256 and constant-time comparison. **Gaps:** JWT expiry inconsistent: 30 days (extend-token, create-workspace) vs 24 hours (switch-workspace). Duplicate `PUT /workspaces/:id/risk-weights` route in `routes/analysis.ts` **bypasses the firm_admin role check** that exists on the equivalent workspace route. No audit logging on auth events (failed logins, token exchanges). |

---

#### G2.3 FES — Frontend Engineering Score (58%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Component Hierarchy | 70% | Clean hierarchy: `StrictMode` > `BrowserRouter` > `LanguageProvider` > `ErrorProvider` > `AuthInitializer` > `App` > `ProtectedRoute` > `AppShell` > Pages. 13 pages with domain-specific sub-components: `/pipeline/` (5 components), `/reports/` (2), `/simulations/` (3), `/cases/` (2), `/search/` (1), `/notifications/` (1). All pages lazy-loaded via `React.lazy()` with shared `<Suspense>`. 52 shadcn/ui components installed. **Issues:** Duplicate `AppShell` — `components/AppShell.tsx` (539 lines, used) vs `components/layout/AppShell.tsx` (455 lines, unused). Duplicate `ProtectedRoute` — inline in `App.tsx` (no role checking, active) vs `components/auth/ProtectedRoute.tsx` (role-aware, unused). |
| State Management | 45% | Zustand for auth state (JWT, user, workspace, loading/error) — well-structured store with actions. React Context for global errors (`ErrorContext`) and i18n (`LanguageProvider` with en/hi). **Critical gap:** ALL data fetching uses manual `useState` + `useEffect` + `useCallback` patterns — no React Query, no SWR, no data-fetching library. Every page re-implements the same fetch/loading/error triple. No client-side cache, no optimistic updates, no request deduplication. CasesPage has a 30-second `setInterval` for auto-refresh (primitive polling). Every navigation triggers fresh API calls. |
| Responsive Layout | 65% | Tailwind breakpoints used across all page files: `sm:` (64 occurrences), `md:` (64), `lg:` (37). Common pattern: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`. Mobile sidebar with `Sheet` overlay in AppShell. Responsive tables with horizontal scroll. **Gaps:** Zero `xl:` or `2xl:` breakpoints — no adaptation for large monitors or ultra-wide displays. No container max-width for comfortable reading on wide screens. |
| Accessibility | 15% | **MINIMAL in custom code.** All 56 ARIA attributes (`aria-invalid` 32, `aria-disabled` 7, `aria-label` 6, `aria-hidden` 5, etc.) reside exclusively in shadcn/ui library components. Zero `aria-*` attributes in any custom page or component. Only 1 custom `onKeyDown` handler (Escape key in `ShowError.tsx`). Clickable stat cards in Dashboard, table rows in CasesPage, deadline items — all use `<div onClick>` without `role="button"`, `tabIndex`, or keyboard event handlers. No skip-to-content link. No focus trap on mobile sidebar overlay. No live regions for dynamic content updates. `eslint-plugin-jsx-a11y` is NOT installed. |
| Loading/Error States | 80% | Comprehensive skeleton UIs: `DashboardSkeleton` (full grid), skeleton rows in CasesPage, skeleton layouts in CaseDetail/ReportViewer/CreditsPage/TeamManagement/AuditTrail/WorkspaceSettings. Error banners with retry buttons on Dashboard, CasesPage, CaseDetail. Global `ErrorContext` dialog for CreditsPage. Empty states with icons and CTAs on CasesPage, TeamManagement, AuditTrail, per-tab in CaseDetail. Toast notifications via Sonner for form actions and AI operations. Per-action loading spinners on buttons. **Gap:** No React Error Boundary — runtime JS errors crash to CRA white screen. |
| Design Coherence | 70% | Modern oklch color space for all CSS variables via `@theme inline`. Full semantic token set: `--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--chart-1..5`, `--sidebar-*`. Both light and dark CSS variable sets defined. 350 lines of custom CSS with animations (fadeInUp, shimmer, pipeline-pulse, gradient-border), glass morphism utilities, stagger delays. 52 shadcn/ui components as design foundation. i18n with English/Hindi. **Gaps:** Dark mode CSS variables exist and `.dark` variant configured, but **no ThemeProvider wraps the app** and **no toggle UI exists**. App hardcodes dark-themed classes (`bg-slate-950`, `bg-slate-900`, `text-slate-100`) throughout — effectively dark-only. `next-themes` installed but only used inside `sonner.tsx`. |

---

#### G2.4 CHS — Code Hygiene Score (45%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Linting Pass Rate | 40% | Frontend ESLint configured with TypeScript type-checked rules (`tseslint.configs.recommendedTypeChecked`), React hooks rules, React Refresh. BUT `@typescript-eslint/no-unused-vars` is explicitly **DISABLED** (`"off"`). No Prettier configured. No `.editorconfig`. TypeScript `strict: true` with `noUnusedLocals`/`noUnusedParameters` (conflicts with ESLint disabling unused-vars). Backend (Deno): no explicit linting configuration file — relies on Deno's built-in checker but no evidence it's enforced. No pre-commit hooks. |
| Dead Code % | 25% | **Frontend (~1,700+ lines of dead code):** 10 completely unused npm packages (`@ai-sdk/google`, `@google/genai`, `@hookform/resolvers`, `ai`, `dotenv`, `jwt-decode`, `@tailwindcss/forms`, `@tailwindcss/typography`, `zod`, `@react-three/drei`). 27 of 52 shadcn/ui components never used outside `ui/` directory. Dead `layout/AppShell.tsx` (455 lines). Dead `MockLandingPage.tsx` (449 lines with Three.js). Dead `Login.tsx` (273 lines). Dead `auth/ProtectedRoute.tsx` (54 lines). 8 deps only used by shadcn library, never custom code. **Backend (~500+ lines):** Unused `password.ts` (136 lines) — fully implemented PBKDF2 module with no consumers. Unused `@google/genai` dependency. Unused `@hono/zod-validator`. Twilio SMS templates (287 lines in `cron_n_comm_config.ts`) defined but never sent. Duplicate audit utilities (`utils/auditLog.ts` + `lib/audit.ts`). Duplicate credit implementations (`lib/credits.ts` + `services/credits.ts`). |
| Duplication Ratio | 40% | **Backend:** 2 separate audit log implementations (`utils/auditLog.ts` at 62 lines, `lib/audit.ts` at 36 lines) with different signatures, both actively used in different routes. 2 credit service implementations (`lib/credits.ts` non-transactional, `services/credits.ts` transactional). Credit cost constants hardcoded independently in `services/ai-pipeline.ts` AND route handlers. **Frontend:** 2 AppShell components (539 + 455 lines). 2 ProtectedRoute implementations. All 13 data-fetching pages repeat identical `useState(null)/useState(true)/useState(null)` + `useEffect(fetch)` + `useCallback(refresh)` pattern without shared hook abstraction. Similar skeleton loading patterns across 8+ pages. Similar manual form validation patterns across CreateCaseDialog, EditCaseDialog, Onboarding, WorkspaceSettings. |
| Naming Consistency | 80% | Frontend: PascalCase components (`CaseDetailPage`, `EntitiesTab`), camelCase functions/variables. Backend: camelCase throughout (Drizzle convention). Consistent FK naming (`workspaceId`, `userId`, `caseId`). Enum types defined as string literal unions. UUID PKs consistently. Minor inconsistencies: `joinedAt` vs `createdAt` timestamps. API service files inconsistent naming: `cases-api.ts` vs `reports-api.ts` vs `simulationApi.ts` (hyphen vs camelCase). |
| Comment Density | 60% | Backend: Section comments for route grouping. Helpful inline comments on complex logic (credit system, risk scoring pipeline). AI prompts well-documented with structured instructions. "MOCK" comment marking placeholder text extraction. Not excessive. Frontend: Sparse comments, mostly self-documenting JSX. Some TODO-style comments. |
| Dependency Hygiene | 25% | **Backend (Deno):** 11 dependencies in `deno.jsonc`, 2-3 unused (`@google/genai`, `@hono/zod-validator`). `drizzle-kit` (dev tool) in runtime deps. **Frontend:** ~50+ packages in `package.json`. 10 completely unused. 8 only used by shadcn library code. `three` + `@react-three/fiber` + `@react-three/drei` pulled in for dead `MockLandingPage` (significant bundle impact). No dependency audit. Caret version ranges (appropriate for frontend). |

---

#### G2.5 ARC — Architecture Score (50%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Separation of Concerns | 60% | **Backend:** Good modular structure with 14 separate route files by domain (cases, documents, reports, analysis, etc.), dedicated middleware (`auth.ts`), service layer (`ai-pipeline.ts`, `credits.ts`), database layer (`db/schema.ts`, `db/relations.ts`), utility modules. BUT business logic is embedded in route handlers — route files are thick (reports.ts at 1,079 lines, analysis.ts at 906 lines). **Frontend:** Pages/components/api/hooks separation. Dedicated API service modules (`cases-api.ts`, `reports-api.ts`, `simulationApi.ts`). Auth isolated in `auth/` directory. BUT data fetching logic scattered across every page instead of centralized hooks. No shared `useFetch` or `useQuery` abstraction. |
| Service Layer Pattern | 40% | **Backend:** `services/ai-pipeline.ts` (1,047 lines) encapsulates all 7 AI operations with credit management — good single-responsibility. `services/credits.ts` (147 lines) provides transactional credit operations. BUT: most route handlers directly perform DB queries, business logic, and response formatting. No repository pattern. No dedicated service for cases, documents, reports, workspace management. Route handlers in `reports.ts` (1,079 lines) handle CRUD, status workflows, versioning, annotations, sharing, and export all inline. **Frontend:** `lib/cases-api.ts`, `lib/reports-api.ts`, `lib/simulationApi.ts` provide typed API abstractions — good pattern but incomplete (no dedicated API modules for credits, workspace, team management). |
| API Contract Stability | 50% | All routes under consistent prefixes (`/data/`, `/auth/`). Shared TypeScript types in `shared/types/` (ApiErrorResponse, ApiSuccessResponse, PaginatedResponse, auth types). Zod schemas for AI output parsing. Backend `API.md` documents ~40% of endpoints. **Gaps:** No OpenAPI/Swagger spec. No API versioning beyond URL prefix. Manual request validation (no zod-validator despite dependency). Response formats vary: some return `{ data: ... }`, some return raw arrays, some return `{ error: ... }`. Inconsistent pagination: some endpoints use `page`/`limit`, others use `offset`/`limit`. No consistent error code system. |
| DB Access Pattern | 55% | Drizzle ORM with proper parameterized queries (SQL injection safe). Relation definitions for JOINs. Indexes on most frequently-queried columns. Pagination implemented on list endpoints. Projections used to select specific columns. **Gaps:** N+1 pattern in dashboard (multiple sequential queries that could be parallelized or combined). No cursor-based pagination (offset-based only, poor at scale). ILIKE search without GIN index. `getWorkspaceCredits()` scans full ledger (no materialized balance). Some queries fetch all columns when only a subset is needed. |
| Config Management | 45% | Environment variables via `Deno.env.get()`. `.env.example` documents 9 required variables. `.env` properly gitignored. QwikBuild deployment scripts handle env injection. **Gaps:** No startup validation — missing env vars cause runtime `TypeError` or silent `undefined`. JWT expiry hardcoded inconsistently: 30 days in 2 places, 24 hours in 1 place. Credit costs hardcoded in both `services/ai-pipeline.ts` AND route handlers independently. Thresholds scattered: max file size (documents.ts), max docs per case (documents.ts), stale case days (cron.ts), share link expiry (reports.ts), low credit warning (credits.ts). No centralized config module. No multi-environment config. |

---

### G3: Integrations

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| G3.1 | **CIS — Core Integration Score** | 60/100 | **60%** | >=90% | **FAIL** | Auth: 80% (working JWT via QwikBuild exchange, 5-role RBAC, workspace isolation). DB: 75% (PostgreSQL+Drizzle ORM with 24 tables, indexes, FK constraints, migrations tooling). Comms: 15% (in-app notifications only; Twilio SMS templates defined in `cron_n_comm_config.ts` but never actually sent — no Twilio SDK integration). Scheduler: 60% (4 cron jobs implemented: deadline alerts, daily summary, monthly credit report, stale case detection — but auth is optional if `CRON_SECRET` unset). Files: 55% (S3 presigned upload/download works, file validation present — but `confirm-upload` returns MOCK extracted text instead of calling AI extraction). Admin: 75% (workspace management, member approval/suspension, role management, settings, audit trail with CSV export, credit management). |
| G3.2 | **AIA — AI-Inside-App Score** | 68/100 | **68%** | >=75% | **FAIL** | Prompt engineering: 75% (well-structured prompts with context injection, domain-specific instructions; `generateObject` + Zod schemas for 6/7 AI functions; report generation inconsistently uses `generateText` without schema). Context window: 75% (progressive pipeline feeds prior analyses: entities → contradictions → risk scoring → simulations → reports). Output parsing: 70% (`generateObject` + Zod ensures structured output for most calls; report generation uses raw `JSON.parse` — fragile). Confidence scoring: 80% (0-1 confidence on all extractions with DB CHECK constraints; risk dimensions with weighted scores). Safety guardrails: 40% (no prompt injection defense — user-controlled data interpolated directly into prompts; no output content filtering; Monte Carlo and temporal simulations are LLM-generated, not actual statistical computation; document text is MOCKED). |
| G3.3 | **ESR — External Service Reliability** | 25/100 | **25%** | >=80% | **FAIL** | Fallback handling: 30% (credit refund on AI failure only; no fallback for S3 failures, no fallback for DB connection issues). Retry logic: 0% (`maxRetries: 0` explicitly set on ALL AI calls; no retry for any external service — S3, Neon DB, or Gemini AI). Timeout management: 55% (AI calls: 60s standard, 90s simulations via Vercel AI SDK timeout; presigned URLs: 5-minute expiry; JWT: 30-day expiry. No DB query timeouts). Graceful degradation: 15% (no circuit breaker pattern; S3 client creation crashes at startup if env vars missing or set to "None"; no health check endpoints for external services; AI failure propagates 500 to user after refund). |
| G3.4 | **CBS — Cron & Background Jobs** | 40/100 | **40%** | >=90% | **FAIL** | 4 cron jobs defined with AWS EventBridge schedule expressions in `cron_n_comm_config.ts` and implemented in `routes/cron.ts` (508 lines): deadline alerts (daily 00:30 UTC), daily summary (03:30 UTC), monthly credit report (1st of month 02:30 UTC), stale case detection (daily 01:30 UTC). All create in-app notifications correctly. **Critical gaps:** Authentication is **optional** — `CRON_SECRET` only checked if env var exists, otherwise endpoints are completely open. SMS notifications never sent despite 13 Twilio templates. No idempotency keys (re-running creates duplicate notifications). AI operations still run synchronously in HTTP request handlers (60-90s blocking), no background task queue (Celery/BullMQ equivalent). No health monitoring of cron execution. No error reporting beyond console.error. |

---

### G4: Security & Scalability

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| G4.1 | **SS — Security Score** | 64/100 | **64%** | >=90% | **FAIL** | See sub-dimension breakdown below |
| G4.2 | **SAS — Scalability Architecture** | 44/100 | **44%** | >=70% | **FAIL** | See sub-dimension breakdown below |
| G4.3 | **CLS — Concurrency & Load** | 38/100 | **38%** | >=70% | **FAIL** | See sub-dimension breakdown below |

#### G4.1 SS — Security Score (64%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| SQLi / NoSQL Injection | 85% | Drizzle ORM parameterizes all queries — safe against SQL injection. No raw SQL anywhere. ILIKE search uses `%${query}%` pattern but Drizzle parameterizes the value. PostgreSQL is inherently safer than document DBs for injection. **Minor concern:** No input sanitization for stored XSS in text fields (entity names, descriptions, report content, comments) — though React auto-escapes on render. |
| XSS | 85% | React auto-escapes all JSX interpolation. Zero instances of `dangerouslySetInnerHTML` in custom code. Report HTML export (`routes/reports.ts` PDF endpoint) generates HTML server-side but outputs it as a download/response — user data is interpolated into HTML template without escaping, potential reflected XSS if viewed in browser. |
| Auth Bypass | 65% | JWT middleware applied to all protected routes. BUT: `GET /data/onboarding/workspaces` is fully public and lists ALL workspace names — information disclosure. Duplicate `PUT /workspaces/:id/risk-weights` route in `routes/analysis.ts` has **no role check** (bypasses the firm_admin requirement on the equivalent workspace route). Cron endpoints have optional auth (completely open if `CRON_SECRET` env var is unset). Frontend inline `ProtectedRoute` has no role checking — any authenticated user can access any page. |
| RBAC Boundary | 70% | Server-side `requireRole()` enforced on firm_admin operations (member management, settings, credit admin), lead_analyst (report approval/changes/generation), compliance_officer (flagging). Workspace isolation via JWT `workspaceId` claim checked on queries. **Gaps:** Some analysis route queries fetch by entity ID without verifying workspace membership (cross-workspace access possible if IDs guessed). Frontend role-based route protection exists (`auth/ProtectedRoute.tsx` with `requiredRoles` prop) but is **never used** — replaced by simpler inline version without role checking. |
| CSRF | 50% | JWT stored in localStorage (not cookies), so browser doesn't auto-send credentials — mitigates traditional CSRF. BUT: localStorage is accessible to any XSS attack. No CSRF tokens. No SameSite cookie policy (no cookies used). The QwikBuild platform may set cookies that could be vulnerable. |
| Header Hardening | 10% | **No security headers.** CORS uses default `cors()` from Hono with no configuration — allows requests from ANY origin (`Access-Control-Allow-Origin: *`). No Content-Security-Policy. No X-Frame-Options. No X-Content-Type-Options. No Strict-Transport-Security. No Referrer-Policy. No Permissions-Policy. |
| Secrets Exposure | 85% | No hardcoded secrets in source code. `.env` properly gitignored. `.env.example` contains only placeholder values. API keys loaded from environment variables. JWT secret from `APP_JWT_SECRET` env var. S3 credentials from env. **Minor:** No secret rotation mechanism. `VITE_RECAPTCHA_SITE_KEY` in `.env.example` (public keys are acceptable). |

---

#### G4.2 SAS — Scalability Architecture (44%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Stateless Services | 85% | Application is stateless — JWT-based authentication with no server-side sessions. No in-process state. Database and S3 are external services. Deno Deploy natively supports horizontal scaling. Suitable for multi-instance deployment behind a load balancer. |
| Connection Pooling | 50% | Neon Serverless connector with WebSocket mode (`neonConfig.webSocketConstructor = ws`) for transaction support. Default connection pool settings. No explicit `maxPoolSize`, `minPoolSize`, `connectionTimeout`, or idle timeout configuration. Single global `db` instance used across all routes. |
| Cache Strategy | 5% | **No caching layer.** No Redis, no in-memory cache, no CDN cache headers. Dashboard `GET /stats` executes 4+ separate DB queries on every request. `GET /dashboard/workspace` executes 7+ queries. `getWorkspaceCredits()` scans the full credit ledger to compute balance (no materialized/cached balance). Frontend re-fetches all data on every page navigation. No HTTP cache headers (ETag, Last-Modified, Cache-Control) on any API response. |
| Query Optimization | 45% | Indexes on most primary query patterns (good). Drizzle ORM generates efficient queries with proper projections and filters. Pagination on list endpoints (offset-based). `searchIndex` table for full-text search. **Gaps:** No composite indexes for common multi-filter patterns. N+1 in dashboard (sequential queries). ILIKE search without GIN index. `getWorkspaceCredits()` scans full ledger — O(n) with ledger growth. No query result caching. Offset-based pagination degrades at scale (should be cursor-based). List endpoints have hardcoded max limits. |
| Horizontal Scaling | 35% | Stateless: good. Files in S3: good. External DB (Neon): good. BUT: AI operations run synchronously in HTTP request handlers, blocking Deno workers for 60-90 seconds per request — severely limits concurrent AI operations. No task queue (BullMQ, Celery equivalent). Hardcoded configuration instead of service discovery. No connection pool tuning. Credit balance computation scans full ledger (performance degrades with usage). |

---

#### G4.3 CLS — Concurrency & Load (38%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Concurrent Users | 45% | Deno's async runtime handles concurrent I/O well. Drizzle ORM with async queries. Presigned URL pattern offloads file transfers to S3. BUT: AI analysis endpoints block Deno workers for 60-90 seconds each. With default worker pool, a handful of concurrent AI operations could exhaust all workers, blocking non-AI requests. No request queuing or priority system. |
| Race Conditions | 35% | **TOCTOU race condition** in `src/lib/credits.ts`: non-transactional read-check-write pattern allows concurrent requests to both pass the balance check and overdraft the account. Used by document upload confirmation and credit purchase approval. `src/services/credits.ts` correctly uses `db.transaction()` — but the buggy version coexists. Report annotation + version creation uses separate inserts without a transaction. `document_count` increments (no explicit counter — computed via query, safe). |
| Deadlock Prevention | 55% | No explicit locking used, so no deadlock risk from application code. PostgreSQL handles row-level locking internally. Transaction scope in `services/credits.ts` is narrow (single table). No multi-table transactions that could create lock ordering issues. |
| Background Job Queue | 15% | **No task queue.** All 7 AI operations (entity extraction, vision analysis, contradiction detection, risk scoring, Monte Carlo, temporal trajectory, report generation) run **synchronously in HTTP request handlers** for 60-90 seconds each. No Celery, no BullMQ, no Deno.cron, no async task framework. 4 cron jobs exist but are HTTP-triggered endpoints (not persistent workers). No request prioritization. |

---

### G6: Business & Growth (Coding-Related)

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| G6.1 | **SWS — SEO & Web Standards** | 8/100 | **8%** | >=70% | **FAIL** | `<title>App</title>` — generic, not "VettAI" or descriptive. No `<meta name="description">`. No Open Graph (`og:`) tags. No Twitter Card tags. No favicon or icon links in `index.html`. No `robots.txt`. No sitemap. No canonical URLs. No structured data (JSON-LD). No `react-helmet` or equivalent for dynamic page titles. `index.html` references `/src/main.jsx` (incorrect extension, `.tsx` actual — works via Vite resolution). Landing page uses semantic HTML (header/section/footer/nav). SPA routing via React Router. |
| G6.4 | **AFQ — AI Feature Quality** | 60/100 | **60%** | >=75% | **FAIL** | Prompt design: 75% (well-structured prompts with case context, extraction instructions, JSON schema specifications; `generateObject` + Zod for type-safe structured output on 6/7 AI functions; report generation inconsistently uses `generateText` without Zod schema). Hallucination prevention: 35% (prompts include evidence-based analysis instructions and confidence scoring — but **document text extraction is MOCKED** in `routes/documents.ts` `confirm-upload`: all downstream AI uses placeholder text like "Extracted content from filename.pdf. This document contains..." — fundamentally undermines all AI feature quality). Confidence scoring: 80% (0-1 confidence on entities, relationships, financials, contradictions; DB CHECK constraints enforce valid range; risk dimensions with weighted scores 0-100). Safety guardrails: 40% (no prompt injection defense — user-controlled data from case names, entity values, document filenames interpolated directly into AI prompts without sanitization; no output content filtering; Monte Carlo and temporal trajectory simulations are LLM-generated narratives, not actual statistical/probabilistic computations; no AI disclaimers visible in frontend UI). Output consistency: 70% (Zod schemas with `generateObject` ensure consistent structured output for entity extraction, vision, contradictions, risk scoring, Monte Carlo, temporal; report generation is the exception — `generateText` + `JSON.parse` without schema validation). |

---

## PART II — DIAGNOSTIC METRICS (Coding-Related: Category B — Build & Code)

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| B4.1 | **UXAnti — UX Anti-Pattern Count** | 0.83/feat | **0.83** | <=0.5/feat | **FAIL** | 10 anti-patterns across ~12 features. Issues: Clickable `<div onClick>` without keyboard support on Dashboard stat cards and CasesPage table rows (2). No React Error Boundary — runtime JS errors crash to white screen (1). No skip-to-content link (1). Role-aware `ProtectedRoute` component exists but unused — any authenticated user can access all routes directly (1). No focus trap on mobile sidebar overlay (1). Mock document text extraction undermines entire AI pipeline (1). Duplicate risk-weights endpoint bypasses admin role check (1). Optional cron authentication (1). Report "PDF export" generates HTML, not actual PDF (1). |
| B4.2 | **EHS — Error Handling Score** | 65/100 | **65%** | >=80% | **FAIL** | Most errors show toast notifications or inline error banners (2/3). Dashboard: error banner with retry button (2.5/3). CasesPage: error banner with retry (2.5/3). CaseDetail: error banner with retry + back navigation (2.5/3). Forms: inline validation messages with red styling (2/3). AI operations: toast error with credit refund messaging (2/3). Credits page: global ErrorContext dialog (2.5/3). **Critical gaps:** No React Error Boundary — runtime JS errors crash entire app to blank white screen (0/3). Network errors show generic messages (1.5/3). Backend global error handler returns raw `err.message` — could leak internal details. |
| B4.3 | **SCS — State Completeness Score** | 85/100 | **85%** | >=70% | **PASS** | ~41 of 48 states (12 features × 4 states: loading/empty/error/success) have dedicated UI. All data pages have skeleton loading (Dashboard, Cases, CaseDetail, ReportViewer, Credits, TeamManagement, AuditTrail, WorkspaceSettings, SharedReport). 6 pages have illustrated empty states with CTAs (Cases, CaseDetail tabs, TeamManagement, AuditTrail, Credits sections, Simulations per type). Error banners with retry on 5+ pages. Toast notifications for action feedback. AI pipeline shows per-step status (PipelineStepper). Gaps: Onboarding has only button loading (no skeleton), CreateCase has minimal loading state, some error paths show only toasts without dedicated error UI. |

---

## AGGREGATE SCORES

### Engineering Score

**Formula:** `mean(SDS, BLS, FES, CHS, ARC, CIS, AIA, ESR, SS, SAS, SWS, AFQ)`

| Metric | Score % |
|--------|---------|
| SDS | 59% |
| BLS | 63% |
| FES | 58% |
| CHS | 45% |
| ARC | 50% |
| CIS | 60% |
| AIA | 68% |
| ESR | 25% |
| SS | 64% |
| SAS | 44% |
| SWS | 8% |
| AFQ | 60% |
| **Engineering Score** | **50.3%** |

---

## CRITICAL FINDINGS SUMMARY

### Severity: CRITICAL

| # | Finding | Location | Impact |
|---|---------|----------|--------|
| 1 | **Race condition in credit deduction** | `src/lib/credits.ts` | Non-transactional read-check-write pattern allows double-spending credits under concurrent requests. Two separate credit implementations coexist — `lib/credits.ts` (buggy, used by document upload and purchase approval) vs `services/credits.ts` (correct, uses `db.transaction()`). |
| 2 | **Mock document text extraction** | `routes/documents.ts` confirm-upload | `confirm-upload` generates **fake placeholder text** ("Extracted content from filename.pdf...") instead of calling actual AI extraction. All downstream AI features (entity extraction, contradiction detection, risk scoring, simulations, reports) operate on meaningless placeholder text — fundamentally undermining the entire AI pipeline. |
| 3 | **Wide-open CORS** | `src/main.ts` | `app.use("*", cors())` with no configuration allows requests from ANY origin. Combined with no CSRF protection and no security headers (no CSP, X-Frame-Options, HSTS, X-Content-Type-Options), the attack surface is significant. |
| 4 | **Optional cron authentication** | `routes/cron.ts` | Cron endpoints check `CRON_SECRET` only if the env var is set. If unset, all 4 cron endpoints (deadline alerts, daily summary, monthly credit report, stale case detection) are completely unauthenticated — any external caller can trigger them. |
| 5 | **No security headers** | Backend CORS/middleware config | Zero security headers configured: no Content-Security-Policy, no X-Frame-Options, no HSTS, no X-Content-Type-Options, no Referrer-Policy, no Permissions-Policy. CORS allows all origins. |

### Severity: HIGH

| # | Finding | Location | Impact |
|---|---------|----------|--------|
| 6 | **No retry logic for any external service** | `services/ai-pipeline.ts`, all external calls | `maxRetries: 0` explicitly set on ALL AI calls. No retry for S3, Neon DB, or Gemini API. Single transient failure causes user-visible error. `tenacity`-style retry not available. |
| 7 | **AI operations block request handlers 60-90s** | All AI route handlers | No background task queue. 7 AI operations run synchronously, blocking Deno workers. A few concurrent AI requests could exhaust all workers and block the entire application. |
| 8 | **No React Error Boundary** | Frontend | Runtime JS errors crash entire app to blank white screen. No graceful error recovery for component-level failures. |
| 9 | **Prompt injection vulnerability** | `services/ai-pipeline.ts` | User-controlled data (case names, entity names, document filenames, extracted text) interpolated directly into AI prompts without sanitization. Malicious input could manipulate AI behavior. |
| 10 | **Duplicate risk-weights endpoint bypasses admin** | `routes/analysis.ts` | `PUT /workspaces/:id/risk-weights` duplicated in analysis routes without `requireRole("firm_admin")` — any authenticated user can modify workspace risk weights, bypassing the admin check on the workspace route. |

### Severity: MEDIUM

| # | Finding | Location | Impact |
|---|---------|----------|--------|
| 11 | **Hard document deletion in compliance app** | `routes/documents.ts` | Documents are hard-deleted with CASCADE, permanently destroying extracted entities, relationships, financials, analysis results, and search index. For a financial compliance platform, destroyed evidence is unrecoverable. Cases use soft-delete but documents do not. |
| 12 | **Public workspace enumeration** | `routes/onboarding.ts` | `GET /data/onboarding/workspaces` lists ALL workspace names without authentication. Allows any unauthenticated user to enumerate all organizations/firms using the platform. |
| 13 | **Massive dead code and unused dependencies** | Frontend + Backend | ~2,200+ lines of dead code: unused AppShell (455), MockLandingPage (449), Login.tsx (273), password.ts (136), ProtectedRoute (54), SMS templates (287). 10+ unused npm packages. 27 unused shadcn/ui components. Three.js pulled in for dead page. |
| 14 | **JWT expiry inconsistency** | `auth.ts`, `routes/auth.ts`, `routes/onboarding.ts` | JWT expiry is 30 days for initial auth and workspace creation, but 24 hours for workspace switching. Users switching workspaces get unexpectedly short sessions. |
| 15 | **No input validation framework** | All route handlers | `@hono/zod-validator` is a dependency but is never imported or used. All request validation is manual if-else chains. No rate limiting. No input length limits on text fields. |

---

## SCORING MATRIX

| Group | Metric Count | Avg Score | Pass Count | Fail Count |
|-------|-------------|-----------|------------|------------|
| G2: Code Quality | 5 | 55.0% | 0 | 5 |
| G3: Integrations | 4 | 48.3% | 0 | 4 |
| G4: Security & Scale | 3 | 48.7% | 0 | 3 |
| G6: Business (code) | 2 | 34.0% | 0 | 2 |
| B4: UX Quality (diag) | 3 | — | 1 | 2 |
| **Overall Coding** | **17** | **50.3%** | **1** | **16** |

---

*Evaluated against AgentQ v3 Evaluation Metric Guide & Scoring Protocol (Version 3.0, February 2026)*
*Engineering Score computed per Section 6.1: mean(SDS, BLS, FES, CHS, ARC, CIS, AIA, ESR, SS, SAS, SWS, AFQ)*
