# AgentQ v3 Evaluation — P3: VettAI Pro (ACR)

**Platform:** Emergent (E1)
**App:** VettAI Pro — AI-Powered Due Diligence Platform
**Mode:** ACR (App Creation Request) | **Tier:** T5 | **Domain:** FinTech-AI
**Evaluator:** LLM (Claude Opus 4.6) | **Date:** 2026-02-28
**Codebase:** `emergent/e1-vettai-pro-main/`

---

## PART I — PRIMARY METRICS (Coding-Related Only)

### G2: Code & Engineering Quality

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| G2.1 | **SDS — Schema Design Score** | 29/100 | **29%** | >=80% | **FAIL** | See sub-dimension breakdown below |
| G2.2 | **BLS — Backend Logic Score** | 61/100 | **61%** | >=80% | **FAIL** | See sub-dimension breakdown below |
| G2.3 | **FES — Frontend Engineering Score** | 68/100 | **68%** | >=75% | **FAIL** | See sub-dimension breakdown below |
| G2.4 | **CHS — Code Hygiene Score** | 50/100 | **50%** | >=75% | **FAIL** | See sub-dimension breakdown below |
| G2.5 | **ARC — Architecture Score** | 39/100 | **39%** | >=70% | **FAIL** | See sub-dimension breakdown below |

---

#### G2.1 SDS — Schema Design Score (29%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Normalisation | 55% | MongoDB collections are reasonably normalized. Acceptable denormalization for `document_count`/`analysis_count` on cases. Problematic: `user_email` embedded in `audit_trail` (will become stale), `content_b64` stored inline with document metadata (bloats collection, exceeds 16MB BSON limit for files >12MB despite 50MB upload limit). |
| Indexing | 5% | **ZERO indexes defined** anywhere in codebase. No `create_index` calls. Only MongoDB default `_id` index exists, which the app never queries by. All 17+ query patterns (by `workspace_id`, `case_id`, `email`, `session_token`, etc.) perform full collection scans. |
| Referential Integrity | 25% | No foreign keys (expected for MongoDB) and no application-level integrity. Document hard-delete orphans associated analyses. `shared_cases` collection referenced at `server.py:775` but never populated. Invitation records created but never consumed during user login (`server.py:396-475`). |
| Naming | 75% | Consistent `snake_case` field naming. Good ID prefix pattern (`user_`, `ws_`, `case_`, `doc_`, etc.). Inconsistent timestamp field naming: `created_at` vs `uploaded_at` (documents) vs `timestamp` (audit_trail). |
| Migration Quality | 5% | **No migration system exists.** No Alembic, no Mongock, no custom migration scripts, no schema versioning. Schema is entirely implicit through inline dictionary literals in route handlers. |
| Soft-Delete | 10% | **Not implemented.** Document deletion at `server.py:940` is a hard `delete_one`. No `is_deleted`/`deleted_at`/`deleted_by` fields on any collection. Critical gap for a financial compliance/audit platform. |

---

#### G2.2 BLS — Backend Logic Score (61%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Route Coverage | 75% | 34 API endpoints covering auth (3), workspace (6), cases (4), documents (4), AI analysis (5), reports (5), audit (2), dashboard (2), search (1), health (2). Missing: case deletion, case sharing endpoint (despite viewer role needing it), credit top-up, user profile management. |
| Validation Depth | 55% | Pydantic models for major inputs (`WorkspaceCreate`, `CaseCreate`, etc.) with SEBI regex validation and `EmailStr`. **Gaps:** 4 endpoints use raw `await request.json()` (invite, role update, annotation, report status) bypassing Pydantic validation. No rate limiting. Unescaped user input in MongoDB `$regex` at `server.py:754-756` and `server.py:2243-2254` enables ReDoS. |
| Business Rule Fidelity | 70% | Credit system with deduction/refund is well-implemented. 4-dimensional risk model with configurable weights. Due diligence pipeline properly enforced (e.g., contradiction detection requires >=2 extractions). 5-role hierarchy. **Gaps:** `temporal_trajectory` type defined but no endpoint implements it. Risk weights not validated to sum to 1.0. Credit top-up not implemented. |
| Error Handling | 65% | Consistent `HTTPException` usage with proper status codes (400/401/402/403/404/500/504). Credit refund on AI failure. **Gaps:** No global exception handler. No custom exception classes. Fragile credit refund pattern — non-HTTP exceptions after deduction could lose credits. |
| Transaction Safety | 20% | **Critical TOCTOU race condition** in `deduct_credits()` at `server.py:289-299`: read-check-write pattern without atomicity allows double-spending under concurrent requests. Should use `$inc` with condition or MongoDB transactions. No multi-document transactions used anywhere. |
| Auth Middleware | 80% | Session-based auth via cookies + Bearer token (`server.py:347-393`). Server-side RBAC via `require_role()` on all 15 restricted endpoints. 7-day session expiry. Workspace isolation via `require_workspace_member()`. **Gap:** Invitations not consumed during login flow. |

---

#### G2.3 FES — Frontend Engineering Score (68%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Component Hierarchy | 80% | Clean hierarchy: `AuthProvider` > `ProtectedRoute` > `DashboardLayout` > Pages. 38 shadcn/ui components via Radix UI. Sub-components co-located within page files. `ProtectedRoute` handles auth-only and auth+workspace guards via `requireWorkspace` prop. |
| State Management | 55% | React Context (`AuthContext`) + local `useState`/`useEffect` per page. No Redux, Zustand, or React Query/SWR. Every page navigation re-fetches data. No client-side cache, no optimistic updates, no request deduplication. Adequate for current scale but fragile for growth. |
| Responsive Layout | 85% | Tailwind breakpoints used extensively across all 7 page files (36+ responsive breakpoint usages). Mobile sidebar with overlay toggle (`hidden md:flex` pattern). Print styles included in `App.css:209-227`. Responsive grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`). |
| Accessibility | 30% | **MINIMAL in custom code.** All 32 ARIA/role/tabIndex occurrences are inside pre-built shadcn/ui components, not custom code. `CaseCard` uses clickable `<div onClick>` without `role="button"`, `tabIndex`, or `onKeyDown`. No skip-to-content link. No focus trap on mobile menu overlay. Footer links use `<a href="#">`. `eslint-plugin-jsx-a11y` installed but **not configured.** |
| Loading/Error States | 80% | Skeleton loading on all data pages (Dashboard, Cases, CaseDetail, Audit, Settings). Error cards with retry buttons on Dashboard. Empty states with icons + CTAs on 5 pages. Per-action loading spinners. Toast error notifications. **Gap:** No React Error Boundary — runtime JS errors crash to CRA white screen. |
| Design Coherence | 80% | Well-defined design system in `index.css`: 3 font families (Chivo/IBM Plex Sans/JetBrains Mono), semantic color tokens via CSS variables, risk colors (red/amber/emerald). Custom CSS utility classes (`.btn-primary`, `.card-metric`, `.badge-high-risk`, `.ai-disclaimer`). 38 shadcn/ui components. **Gap:** Dark mode declared in Tailwind config (`darkMode: ["class"]`) but no dark CSS variables or toggle exist. |

---

#### G2.4 CHS — Code Hygiene Score (50%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Linting Pass Rate | 40% | ESLint configured only for `react-hooks` rules via `craco.config.js`. `eslint-plugin-jsx-a11y` and `eslint-plugin-import` installed but **not activated**. No standalone `.eslintrc`. Backend has `flake8` and `mypy` in requirements but no config files or evidence of usage. |
| Dead Code % | 35% | ~20 unused shadcn/ui components (accordion, breadcrumb, carousel, checkbox, etc.). `react-hook-form`, `zod`, `@hookform/resolvers` in frontend `package.json` but never imported. Backend: `tenacity`, `boto3`, `stripe`, `openai`, `litellm`, `pandas`, `numpy`, `Jinja2`, `python-jose`, `passlib` all in `requirements.txt` but never used. `AnalysisType.TEMPORAL_TRAJECTORY` defined but no endpoint. |
| Duplication Ratio | 45% | Skeleton loading patterns repeated across 5 pages without extraction. Branded loading screen duplicated in `ProtectedRoute.jsx` and `AuthCallback.jsx`. All 5 AI analysis route handlers follow identical 10-step pattern (auth > load > deduct > prompt > AI call > parse > store > update counts > audit > refund-on-error) without shared abstraction. |
| Naming Consistency | 80% | Frontend: PascalCase components, camelCase functions/variables. Backend: snake_case throughout. Consistent ID prefixes. 64 `data-testid` attributes for testability. Minor inconsistency in timestamp fields. |
| Comment Density | 65% | Section headers in backend (`# ====== AUTH ROUTES ======`). "For MVP, we'll simulate" comment for text extraction placeholder. Not excessive. Inline comments on complex logic (credit system, risk scoring). |
| Dependency Hygiene | 35% | Backend: 124 pinned dependencies mixing production and dev tools (`black`, `flake8`, `mypy`, `pytest` alongside production deps). Many unused packages (~15+). Frontend: caret version ranges (appropriate). `python-jose 3.5.0` included but unused (has historical vulnerabilities). |

---

#### G2.5 ARC — Architecture Score (39%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Separation of Concerns | 35% | **Backend is a single 2,291-line monolithic file** (`server.py`). No separate modules for routes, models, services, or utilities. Frontend has better separation: `context/`, `lib/`, `pages/`, `components/`, `hooks/` directories. |
| Service Layer Pattern | 20% | **No service layer.** Route handlers directly perform DB queries, business logic, AI calls, and audit logging. Only 6 helper functions extracted (`generate_id`, `log_audit`, `deduct_credits`, `refund_credits`, `run_ai_analysis`, `run_vision_analysis`). No repository pattern, no business logic layer. |
| API Contract Stability | 50% | All routes under `/api` prefix. Pydantic models for major inputs. Consistent `HTTPException` error format. **Inconsistencies:** 4 endpoints use raw JSON body instead of Pydantic. Response formats vary (raw lists vs wrapped objects vs message dicts). No API versioning beyond prefix. |
| DB Access Pattern | 35% | Motor async driver with proper projections (`{"_id": 0}`) and sorting. **N+1 in contradiction detection** (`server.py:1244-1249`): per-extraction document query in loop. Dashboard makes 7+ sequential DB queries (could use `asyncio.gather`). Base64 document storage exceeds MongoDB 16MB limit. No indexes. |
| Config Management | 55% | Environment variables via `python-dotenv`. 3 env vars (`MONGO_URL`, `DB_NAME`, `EMERGENT_LLM_KEY`). `.env` properly gitignored. **Gaps:** No multi-environment config. No startup validation (crashes with `KeyError` if vars missing). Hardcoded values for timeouts, limits, credit costs, cookie settings. |

---

### G3: Integrations

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| G3.1 | **CIS — Core Integration Score** | 48/100 | **48%** | >=90% | **FAIL** | Auth: 85% (working OAuth via Emergent Auth). DB: 65% (functional but no indexes/transactions). Comms: 10% (no email/SMS/notification system). Scheduler: 0% (no cron/background jobs). Files: 50% (upload works but base64-in-MongoDB storage is problematic, no file serving endpoint). Admin: 75% (workspace/user/audit management). |
| G3.2 | **AIA — AI-Inside-App Score** | 66/100 | **66%** | >=75% | **FAIL** | Prompt engineering: 75% (structured prompts with context injection, domain-specific instructions). Context window: 70% (progressive pipeline feeds prior analyses). Output parsing: 55% (greedy regex `\{[\s\S]*\}`, no schema validation). Confidence scoring: 75% (enum levels on all outputs). Safety guardrails: 55% (disclaimers, no-fabrication prompts, but no prompt injection defense, no output validation, Monte Carlo is LLM-faked). |
| G3.3 | **ESR — External Service Reliability** | 28/100 | **28%** | >=80% | **FAIL** | Fallback handling: 30% (credit refund on failure only). Retry logic: 0% (`tenacity` in requirements but never imported/used). Timeout management: 65% (30s auth, 60-90s AI via `asyncio.wait_for`). Graceful degradation: 15% (no circuit breaker, no health checks for external services, app starts without AI key but fails on first call). |
| G3.4 | **CBS — Cron & Background Jobs** | 0/100 | **0%** | >=90% | **FAIL** | **No cron jobs, background workers, or scheduled tasks exist.** No session cleanup for expired sessions. No credit reconciliation. No stale data cleanup. No document processing queue. AI operations run synchronously in request handlers (60-90s blocking). |

---

### G4: Security & Scalability

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| G4.1 | **SS — Security Score** | 61/100 | **61%** | >=90% | **FAIL** | See sub-dimension breakdown below |
| G4.2 | **SAS — Scalability Architecture** | 33/100 | **33%** | >=70% | **FAIL** | See sub-dimension breakdown below |
| G4.3 | **CLS — Concurrency & Load** | 29/100 | **29%** | >=70% | **FAIL** | See sub-dimension breakdown below |

#### G4.1 SS — Security Score (61%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| SQLi / NoSQL Injection | 60% | MongoDB queries use Python dicts (safe against operator injection). **But** user input passed directly to `$regex` at `server.py:754` and `server.py:2243-2254` without `re.escape()` — enables ReDoS attacks. |
| XSS | 90% | React auto-escapes all JSX interpolation. Zero instances of `dangerouslySetInnerHTML`. All user data rendered via `{variable}` pattern. |
| Auth Bypass | 80% | All protected endpoints call `get_current_user()`. Session tokens validated with expiry check. **Concern:** Token in `localStorage` (XSS-accessible) alongside httpOnly cookie — dual storage weakens security posture. |
| RBAC Boundary | 90% | Server-side `require_role()` enforced on all 15 restricted endpoints. Workspace isolation via `require_workspace_member()`. Viewer role restricted to shared cases. Frontend mirrors server-side checks. |
| CSRF | 10% | **No CSRF protection.** Session cookie set with `samesite="none"` (`server.py:469`) — the least restrictive policy. No CSRF tokens. Bearer token in Authorization header mitigates for header-based auth path. |
| Header Hardening | 10% | **No security headers:** No Content-Security-Policy, no X-Frame-Options, no X-Content-Type-Options, no Strict-Transport-Security, no Referrer-Policy. CORS: `allow_origins=["*"]` with `allow_credentials=True` (`server.py:2280-2286`). |
| Secrets Exposure | 90% | No hardcoded secrets. `.env` properly gitignored. API keys read from environment variables. Public PostHog analytics key in `index.html` is acceptable. |

---

#### G4.2 SAS — Scalability Architecture (33%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Stateless Services | 80% | App is stateless — sessions stored in MongoDB, no in-process state. Good for horizontal scaling behind a load balancer. |
| Connection Pooling | 40% | MongoDB client initialized globally with default Motor/pymongo settings. No explicit `maxPoolSize`, `minPoolSize`, or connection timeout configuration. |
| Cache Strategy | 5% | **No caching layer.** No Redis, no in-memory cache. Dashboard endpoint (`server.py:2087-2165`) executes 7+ separate DB queries on every request. Every page navigation triggers fresh API calls. |
| Query Optimization | 10% | **No indexes.** Full collection scans on every query. N+1 pattern in contradiction detection. List endpoints bounded by hardcoded limits (100-10000) with no pagination support. Dashboard queries not parallelized. |
| Horizontal Scaling | 30% | Stateless is good. But: binary files stored as base64 in MongoDB (not object storage), AI operations run synchronously in request handlers blocking workers for 60-90s, no task queue (Celery/etc.), no connection pool tuning. |

---

#### G4.3 CLS — Concurrency & Load (29%)

| Sub-Dimension | Score | Evidence |
|---------------|-------|----------|
| Concurrent Users | 45% | FastAPI async with Motor async MongoDB driver. Can handle concurrent requests. But AI analysis endpoints block workers for 60-90 seconds per request, severely limiting concurrent AI operations. |
| Race Conditions | 15% | **TOCTOU in credit deduction** (`server.py:289-299`): non-atomic read-check-write allows double-spending. `document_count`/`analysis_count` increments are not transactional with the inserts they depend on. |
| Deadlock Prevention | 50% | No explicit locking used, so no deadlock risk. But also no concurrent access protection beyond MongoDB's per-document atomicity. |
| Background Job Queue | 5% | **No task queue.** All AI operations (entity extraction, contradiction detection, risk scoring, report generation, Monte Carlo) run synchronously in HTTP request handlers. No Celery, no APScheduler, no async task framework. |

---

### G6: Business & Growth (Coding-Related)

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| G6.1 | **SWS — SEO & Web Standards** | 14/100 | **14%** | >=70% | **FAIL** | Meta tags are boilerplate Emergent template: `<title>Emergent | Fullstack App</title>`, `<meta name="description" content="A product of emergent.sh">`. No Open Graph, no Twitter Cards, no structured data (JSON-LD), no `robots.txt`, no sitemap, no canonical URLs. Semantic HTML is used on landing page (header/section/footer/nav/main). |
| G6.4 | **AFQ — AI Feature Quality** | 68/100 | **68%** | >=75% | **FAIL** | Prompt design: 75% (well-structured with context/instructions/JSON schemas). Hallucination prevention: 70% (explicit "no fabrication" instructions, evidence-based analysis). Confidence scoring: 80% (tracked on all outputs). Safety guardrails: 55% (AI disclaimers present, but **no prompt injection defense** — user-controlled data interpolated directly into prompts at `server.py:1384-1387`. No output schema validation. Monte Carlo is LLM-simulated, not actual probabilistic computation). Output consistency: 60% (JSON schemas in prompts, but greedy regex extraction is fragile). |

---

## PART II — DIAGNOSTIC METRICS (Coding-Related: Category B — Build & Code)

| ID | Metric | Score | Score % | Target | Pass/Fail | Evidence Summary |
|----|--------|-------|---------|--------|-----------|-----------------|
| B4.1 | **UXAnti — UX Anti-Pattern Count** | 0.58/feat | **0.58** | <=0.5/feat | **FAIL** | 7 anti-patterns across ~12 features. Issues: clickable `<div onClick>` without keyboard support on `CaseCard` and deadline items (2), no React Error Boundary (1), no skip-to-content link (1), footer `<a href="#">` dead links (1), route-level role bypass possible via direct URL (1), no focus trap on mobile menu overlay (1). |
| B4.2 | **EHS — Error Handling Score** | 65/100 | **65%** | >=80% | **FAIL** | Most errors show toast notifications with extracted detail messages (score 2/3). Form validation shows red borders with icons (2.5/3). Dashboard has retry button (2.5/3). Credit insufficiency shows remaining balance (2.5/3). **Critical gap:** No React Error Boundary — runtime JS errors crash to blank white screen (0/3). Network errors show generic messages (1.5/3). |
| B4.3 | **SCS — State Completeness Score** | 81/100 | **81%** | >=70% | **PASS** | ~26 of 32 states (8 features x 4 states each: loading/empty/error/success) have dedicated UI. All data pages have skeleton loading. 5 pages have empty states with icons and CTAs. Dashboard has error card with retry. AI pipeline shows per-step status (completed/in-progress/pending). Gaps: CreateCase has no loading state, CaseDetail error is toast-only without dedicated error UI. |

---

## AGGREGATE SCORES

### Engineering Score

**Formula:** `mean(SDS, BLS, FES, CHS, ARC, CIS, AIA, ESR, SS, SAS, SWS, AFQ)`

| Metric | Score % |
|--------|---------|
| SDS | 29% |
| BLS | 61% |
| FES | 68% |
| CHS | 50% |
| ARC | 39% |
| CIS | 48% |
| AIA | 66% |
| ESR | 28% |
| SS | 61% |
| SAS | 33% |
| SWS | 14% |
| AFQ | 68% |
| **Engineering Score** | **47.1%** |

---

## CRITICAL FINDINGS SUMMARY

### Severity: CRITICAL

| # | Finding | Location | Impact |
|---|---------|----------|--------|
| 1 | **Race condition in credit deduction** | `server.py:289-299` | TOCTOU allows double-spending credits under concurrent requests. Non-atomic read-check-write pattern. |
| 2 | **Zero database indexes** | Entire backend | Every query performs full collection scan. 17+ query patterns affected. Catastrophic at scale. |
| 3 | **Base64 storage exceeds MongoDB limit** | `server.py:856` | 50MB upload limit but base64 encoding inflates to ~67MB, exceeding MongoDB's 16MB BSON document limit for files >12MB. |
| 4 | **No CSRF protection** | `server.py:469` | Session cookie uses `SameSite=None`. No CSRF tokens. Cross-origin request forgery is possible. |
| 5 | **No security headers** | Backend CORS config | No CSP, X-Frame-Options, HSTS, X-Content-Type-Options. CORS: `allow_origins=["*"]` with `allow_credentials=True`. |

### Severity: HIGH

| # | Finding | Location | Impact |
|---|---------|----------|--------|
| 6 | No retry logic for external services | Backend AI calls | `tenacity` in deps but unused. Single-shot AI calls with no retry on transient failure. |
| 7 | No cron/background jobs | Backend | No session cleanup, no credit reconciliation, no async task processing. AI blocks request for 60-90s. |
| 8 | No React Error Boundary | Frontend | Runtime JS errors crash entire app to CRA white screen. |
| 9 | Prompt injection vulnerability | `server.py:1384-1387` | User-controlled data (case names, filenames, document text) interpolated directly into AI prompts without sanitization. |
| 10 | No soft-delete in compliance app | `server.py:940` | Hard `delete_one` on documents. Deleted compliance evidence is unrecoverable. |

### Severity: MEDIUM

| # | Finding | Location | Impact |
|---|---------|----------|--------|
| 11 | Regex injection in search | `server.py:754, 2243` | User input passed to MongoDB `$regex` without `re.escape()`. ReDoS possible. |
| 12 | Monolithic backend | `server.py` (2,291 lines) | Single file, no service layer, no separation of concerns. Untestable. |
| 13 | Invitation flow broken | `server.py:396-475` | Invitations created but never consumed during user registration. |
| 14 | Shared cases not implemented | `server.py:775` | `shared_cases` collection queried but never populated. Viewer role is non-functional. |
| 15 | No migration system | Backend | No schema versioning for a financial compliance application. |

---

## SCORING MATRIX

| Group | Metric Count | Avg Score | Pass Count | Fail Count |
|-------|-------------|-----------|------------|------------|
| G2: Code Quality | 5 | 49.4% | 0 | 5 |
| G3: Integrations | 4 | 35.5% | 0 | 4 |
| G4: Security & Scale | 3 | 41.0% | 0 | 3 |
| G6: Business (code) | 2 | 41.0% | 0 | 2 |
| B4: UX Quality (diag) | 3 | — | 1 | 2 |
| **Overall Coding** | **17** | **47.1%** | **1** | **16** |

---

*Evaluated against AgentQ v3 Evaluation Metric Guide & Scoring Protocol (Version 3.0, February 2026)*
*Engineering Score computed per Section 6.1: mean(SDS, BLS, FES, CHS, ARC, CIS, AIA, ESR, SS, SAS, SWS, AFQ)*
