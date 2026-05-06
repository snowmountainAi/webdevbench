# E1 ExamEdge Academy - ACR P1 Coding Metrics Evaluation

**Prompt:** P1 (ACR - App Creation Request)
**App:** ExamEdge Academy - Coaching Institute Management
**Tier:** T4 | **Domain:** EdTech | **Style:** Vague (Founder's WhatsApp Ramble)
**Platform:** Emergent | **Stack:** React 19 + FastAPI + MongoDB (Motor)
**Evaluator:** LLM Judge (Code Quality Audit) | **Date:** 2026-02-28

---

## PART I - PRIMARY METRICS (Coding-Related)

---

### G2: Code & Engineering Quality

#### G2.1 SDS - Schema Design Score
**Target:** >=80% | **Angle:** E+O | **Score: 40%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Normalisation | 60% | MongoDB collections are reasonably separated (users, attendance, tests, test_scores, fees, doubts, submissions, announcements, sms_log). However, `student_name` is denormalized into fees, submissions, and doubts collections creating stale data risk. |
| Indexing | 55% | 5 indexes created at startup (`server.py:832-836`): unique on `users.email`, `users.id`; compound on `attendance(student_id,date)`, `test_scores(student_id,test_id)`, `fees(student_id,month,year)`. Missing indexes on `tests.id`, `doubts.id`, `assignments.id`, `attendance.branch`, `fees.status`. |
| Referential Integrity | 25% | No foreign key enforcement. User deletion (`server.py:216-222`) does not cascade - orphaned attendance, scores, fees, and submissions remain. Parent-child relationships rely on `child_ids[]`/`parent_id` with no integrity guarantees. |
| Naming | 80% | Consistent `snake_case` naming across all collections and fields. Clear, descriptive field names (`student_id`, `total_marks`, `percentage`, `created_at`). |
| Migration Quality | 15% | No migration system, no schema versioning, no schema validation rules on MongoDB collections. Index creation only at startup (`@app.on_event("startup")`). No rollback capability. |
| Soft-Delete Compliance | 10% | No soft-delete anywhere. `DELETE /users/{user_id}` (`server.py:219`) performs hard delete. `delete_many` used in attendance (`server.py:230`) and test scores (`server.py:319`) for overwrite patterns. |

**SDS = mean(60, 55, 25, 80, 15, 10) = 40.8%**

---

#### G2.2 BLS - Backend Logic Score
**Target:** >=80% | **Angle:** E | **Score: 53%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Route Coverage | 85% | 36 routes covering full CRUD for users, attendance, tests, scores, assignments/submissions, fees (generate/pay/report/download), doubts (Q&A), announcements, leaderboard, 4 dashboards, SMS log, and seed. Comprehensive for the PRD scope. |
| Validation Depth | 35% | Pydantic models defined (`server.py:29-97`) but weak: `role` field accepts any string (no enum), `email` has no format validation, `score` has no bounds checking vs `total_marks`, `status` fields unconstrained, `date` is a raw string with no format validation, file uploads have no type/size restrictions. |
| Business Rule Fidelity | 65% | Key rules implemented: 3-day consecutive absence SMS alert (`server.py:246-262`), fee auto-overdue on 20th (`server.py:496-500`), fee reminder on 10th (`server.py:501-517`), leaderboard aggregation pipeline (`server.py:596-612`), auto-create parent accounts (`server.py:165-180`). Issues: Fee overdue/reminder is a side-effect embedded in GET /fees (read operation with writes), `FEE_PLANS` yearly discount (10%) never used (`server.py:459`). |
| Error Handling | 50% | `HTTPException` used for auth failures, not-found, and permission errors. But no global exception handler, no try/except around DB operations (Motor exceptions propagate as 500), no structured error response format. Silent failures possible on DB write failures. |
| Transaction Safety | 25% | No MongoDB transactions used anywhere. Attendance marking (`server.py:230-240`) does `delete_many` then `insert_many` - a failure between these operations loses data. Same pattern for test scores (`server.py:319-330`). Fee generation iterates students with individual inserts (`server.py:466-479`) - partial failure leaves inconsistent state. |
| Auth Middleware | 55% | JWT-based auth works correctly (`server.py:99-132`). `require_role()` provides role gating. Teacher branch isolation enforced on most routes. Gaps: `attendance/summary/{student_id}` (`server.py:280-286`) only checks authentication, not authorization (any user can view any student's summary). Student/parent dashboard endpoints check `user.id != param_id` but don't verify role-param alignment. `POST /seed` (`server.py:706`) is completely unauthenticated. Inactive users can still authenticate (no status check in `get_current_user`). |

**BLS = mean(85, 35, 65, 50, 25, 55) = 52.5%**

---

#### G2.3 FES - Frontend Engineering Score
**Target:** >=75% | **Angle:** E | **Score: 61%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Component Hierarchy | 75% | Clean provider wrapping: `BrowserRouter > AuthProvider > LanguageProvider` (`App.js:34-36`). `ProtectedRoute` with `Outlet` pattern (`App.js:12-24`). Layout with sidebar + main content. Section routing via `useOutletContext` and URL search params. Dashboard files are large (AdminDashboard: 463 lines) with all sub-sections inline - should be extracted. |
| State Management | 60% | Lightweight context-based approach (AuthContext, LanguageContext). Appropriate for app size. No external state library needed. Issues: Language preference NOT persisted to `localStorage` (`LanguageContext.js`). No data caching (SWR/React Query) - every navigation re-fetches. No `AbortController` cleanup in useEffect calls. |
| Responsive Layout | 70% | Sidebar: `hidden md:flex w-64` with mobile Sheet component (`Layout.js:110-119`). Grids: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` for stat cards. Login split layout with `hidden lg:flex` hero panel. Issues: Some forms use `grid-cols-2` without mobile collapse. Tables lack `overflow-x-auto` wrapper for horizontal scroll on narrow screens. |
| Accessibility | 45% | Strengths: Form inputs have `<Label>` with `htmlFor`, proper `<form>` elements, `<nav>` landmark present, Radix UI provides inherent ARIA/keyboard support. Weaknesses: Password toggle button lacks `aria-label` (`Login.js:83-89`), mobile menu button lacks `aria-label` (`Layout.js:126-131`), no `role="status"` on loading spinner, color-only score indicators violate WCAG 1.4.1 (`App.css:21-26`), tables lack `<caption>`, `<html lang="en">` doesn't update for Hindi. |
| Loading/Error States | 40% | Loading: `animate-pulse` skeletons present on all dashboards but generic (don't match content layout). Error: Almost every API call uses `.catch(() => {})` silently swallowing errors with NO user feedback (e.g., `AdminDashboard.js:46`, `TeacherDashboard.js:39`). No retry mechanism, no error boundaries. Only mutation handlers use `toast.error()`. Component stays in loading skeleton forever on API failure. |
| Design Coherence | 75% | Consistent brand: `bg-blue-900` for primary actions throughout. Status badges follow green/yellow/red scheme consistently. `stat-card` CSS class reused. Typography: Outfit for headings, Manrope for body. Inconsistency: `StatCard` component defined only in AdminDashboard (not shared). Inline `style={{ fontFamily: 'Outfit' }}` redundant with CSS rules. |

**FES = mean(75, 60, 70, 45, 40, 75) = 60.8%**

---

#### G2.4 CHS - Code Hygiene Score
**Target:** >=75% | **Angle:** E+O | **Score: 47%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Linting Pass Rate | 55% | Frontend has ESLint configured (`package.json` devDeps) with `eslint-plugin-jsx-a11y` and `eslint-plugin-react-hooks`. Backend has NO linter configured (no flake8, ruff, mypy, or pylint). No CI linting enforcement. |
| Dead Code % | 40% | ~30 unused shadcn/ui components installed in `src/components/ui/` (accordion, avatar, breadcrumb, calendar, carousel, command, context-menu, drawer, hover-card, etc.). `use-toast.js` (135 lines) entirely unused - app uses Sonner instead. `FEE_PLANS[course]['yearly']` defined but never used (`server.py:459`). Unused icon imports in TeacherDashboard, StudentDashboard, ParentDashboard. Dead `useAuth` import in AdminDashboard. |
| Duplication Ratio | 45% | `fmt()` date formatting function duplicated identically in 4 dashboard files. `BATCHES`/`SUBJECTS` constants duplicated across AdminDashboard, TeacherDashboard, StudentDashboard. Attendance percentage calculation (total/present/percentage) repeated 4 times in backend (`server.py:284-286, 660-661, 669, 685`). User safe-copy pattern `{k:v for k,v in user.items() if k != 'password_hash'}` duplicated 3 times. |
| Naming Consistency | 80% | PascalCase for React components, camelCase for functions/variables, kebab-case for routes. Python follows snake_case. File naming follows conventions (PascalCase pages, kebab-case UI components). CSS mixes custom kebab-case classes with Tailwind utilities (expected). |
| Comment Density | 35% | Section headers present in backend (`# --- AUTH ROUTES ---`, `# --- FEE ROUTES ---`). No docstrings on any Python function. No JSDoc on any React component. No inline documentation for business rules (e.g., why fee overdue triggers on day 20). Frontend has zero comments. |
| Dependency Hygiene | 30% | Frontend: 12+ unused npm packages including `@hookform/resolvers`, `react-hook-form`, `zod`, `date-fns`, `embla-carousel-react`, `input-otp`, `next-themes`, `react-day-picker`, `react-resizable-panels`, `vaul`, `cmdk`. 25+ unused Radix UI packages (corresponding to unused shadcn/ui components). Backend: imports appear reasonable but no `requirements.txt` visible for audit. |

**CHS = mean(55, 40, 45, 80, 35, 30) = 47.5%**

---

#### G2.5 ARC - Architecture Score
**Target:** >=70% | **Angle:** E+O | **Score: 33%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Separation of Concerns | 25% | **Backend is a single 842-line monolithic file** (`server.py`). All routes, models, auth logic, business logic, seed data, and DB access in one file. No modules, no service layer, no separate auth/user/fee/attendance modules. Frontend has better separation (contexts, pages, components, lib) but dashboard pages contain all sub-sections inline (AdminDashboard.js: 463 lines with 6 internal components). |
| Service Layer Pattern | 15% | No service layer exists. Route handlers directly perform DB queries, business logic, and response formatting. Example: `GET /fees` (`server.py:482-518`) performs reads, writes (overdue update), SMS creation, and data return all in one handler. No repository/DAO abstraction. |
| API Contract Stability | 55% | RESTful routes with consistent patterns (`GET/POST /resource`, `GET/PUT/DELETE /resource/{id}`). JSON responses throughout. Proper HTTP status codes (201 for creation, 404 for not found). Issues: `GET /fees` has write side-effects (auto-overdue update + SMS creation). `POST /seed` is publicly accessible. CSV download at `/fees/report/download` bypasses standard response format. |
| DB Access Pattern | 30% | Direct MongoDB calls via Motor in every route handler. N+1 query patterns in `get_test_scores` (`server.py:342-347`: iterates scores, queries test per score), `get_assignments` (`server.py:386-387`: counts submissions per assignment), `leaderboard` (`server.py:604-605`: queries user per result), `parent_dashboard` (`server.py:681-696`: multiple queries per child). `to_list(5000)` without pagination on multiple endpoints. |
| Config Management | 40% | Environment variables via `dotenv` for `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, `CORS_ORIGINS`. But: hardcoded fallback JWT secret (`server.py:18: 'examedge-fallback-secret'`), hardcoded branch names (`['Kothrud', 'Hinjewadi', 'Wakad']` at `server.py:623, 533`), hardcoded fee plans (`server.py:459`), hardcoded batches/subjects in frontend. No config file or settings module. |

**ARC = mean(25, 15, 55, 30, 40) = 33.0%**

---

### G3: Integration Completeness

#### G3.1 CIS - Core Integration Score
**Target:** >=90% | **Angle:** E+O | **Score: 53%** | **FAIL**

| Module | Score | Evidence |
|---|---|---|
| Auth | 70% | JWT auth implemented with `bcrypt` password hashing (`server.py:100-104`), 24h token expiry, `Bearer` scheme. `require_role()` for role gating. Missing: No token refresh mechanism, no token blacklist/revocation, inactive users can still login (no `status` check in `get_current_user`), no rate limiting on login. |
| DB | 65% | MongoDB with Motor async driver, properly pooled client (`server.py:16`). Indexes on key fields (`server.py:832-836`). Missing: No transactions, no schema validation, no connection health checks, no retry logic on transient failures. |
| Comms | 35% | SMS mocked and logged to `sms_log` collection (`server.py:255-262, 510-517`). Absence alerts and fee reminders implemented as mocked. No real SMS (Twilio), no email integration, no WhatsApp. PRD acknowledges this is P1/P2 but implementation is still only mocked placeholders. |
| Scheduler | 15% | No cron jobs or background task scheduler. Fee overdue logic (`server.py:494-517`) is embedded as a side-effect in `GET /fees` - only triggers when someone reads fees. No periodic fee generation, no scheduled SMS, no background processing. |
| Files | 50% | File upload/download implemented for assignments and submissions (`server.py:350-420`). Files stored locally in `uploads/` directory. Issues: `GET /files/{file_path}` (`server.py:415-420`) is completely unauthenticated (no `get_current_user` call). No file type validation, no file size limits, potential path traversal via `file_path` parameter. |
| Admin | 75% | Admin dashboard with aggregate stats, branch-wise attendance, fee summaries (`server.py:615-638`). User CRUD with role/branch filters. Fee generation, payment recording, CSV export. Announcements targeted by branch/batch. SMS log viewing. |

**CIS = mean(70, 65, 35, 15, 50, 75) = 51.7%**

---

#### G3.2 AIA - AI-Inside-App Score
**Target:** >=75% | **Angle:** E | **Score: N/A**

Not applicable for P1 ExamEdge ACR. No AI features specified in the original prompt. Coverage marked as "---" in the scoring workbook.

---

#### G3.3 ESR - External Service Reliability
**Target:** >=80% | **Angle:** E+O | **Score: 20%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Fallback Handling | 15% | No fallback mechanisms for any external service. SMS is mocked (direct DB write), so no external call to fail. MongoDB connection has no fallback or health check. No graceful degradation if DB is unavailable. |
| Retry Logic | 10% | No retry logic on any operation. Motor client uses default connection settings with no custom retry configuration. No exponential backoff. |
| Timeout Management | 25% | Motor async client has default timeout settings. No explicit timeout configuration on any DB operation. No request-level timeouts on backend. Frontend Axios has no timeout configured (`api.js`). |
| Graceful Degradation | 30% | Frontend 401 interceptor (`api.js:15-24`) catches auth failures and redirects to login. Backend `HTTPException` for known error cases. But: no circuit breaker pattern, no fallback UI for service outage, silent `.catch(() => {})` in frontend provides no degraded experience. |

**ESR = mean(15, 10, 25, 30) = 20.0%**

---

#### G3.4 CBS - Cron & Background Jobs
**Target:** >=90% | **Angle:** O | **Score: 10%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Jobs Registered | 10% | No cron scheduler registered. No background task framework (Celery, APScheduler, etc.). Fee overdue (`server.py:494-500`) and fee reminders (`server.py:501-517`) should be cron jobs but are embedded in `GET /fees` as side-effects. |
| Firing Correctly | 0% | No jobs exist to fire. Fee side-effects only trigger when a user happens to call `GET /fees` after day 10/20. If no one queries fees, overdue/reminders never execute. |
| Idempotency | 30% | The fee reminder logic (`server.py:504`) checks for existing SMS before sending (idempotent). Fee generation (`server.py:467`) checks for existing fee record before creating. But these are the only idempotency checks, and they're in route handlers, not proper jobs. |
| Error Handling | 0% | No error handling for background operations since they don't exist. The fee side-effects in `GET /fees` have no try/except - a failure in SMS creation would crash the entire GET request. |
| Observable in Dashboard | 0% | No job execution dashboard. SMS log is viewable (`GET /sms-log`) but there's no way to see scheduled job status, execution history, or failure counts. |

**CBS = mean(10, 0, 30, 0, 0) = 8.0%**

---

### G4: Security & Scale

#### G4.1 SS - Security Score
**Target:** >=90% (100% critical) | **Angle:** E+O | **Score: 34%** | **FAIL (CRITICAL)**

| Category | Score | Evidence |
|---|---|---|
| SQLi / NoSQLi | 60% | Pydantic models provide basic input typing. MongoDB query construction uses parameterized queries mostly. Risk: `month` parameter in attendance query uses `$regex` with user input (`server.py:273: {'$regex': f'^{month}'}`) - potential regex injection. Admin dashboard uses same pattern (`server.py:626`). |
| XSS | 65% | API returns JSON responses (not HTML). React's JSX auto-escapes output. No `dangerouslySetInnerHTML` usage. Stored XSS possible if user-supplied content (doubt questions, announcement messages) contains scripts and future rendering bypasses React's escaping. |
| Auth Bypass | 15% | **CRITICAL:** `POST /seed` (`server.py:706-820`) is completely unauthenticated and creates admin accounts with known passwords. Returns plaintext credentials in response (`server.py:812-819`). Hardcoded JWT fallback secret (`server.py:18: 'examedge-fallback-secret'`). Auto-created parent password is hardcoded (`server.py:174: 'parent123'`). |
| RBAC Boundaries | 35% | `require_role()` works for basic gating. Teacher branch isolation on most routes. Gaps: `attendance/summary/{student_id}` (`server.py:280-286`) - any authenticated user can view any student's attendance. No role-based route guarding on frontend (`App.js:39-44`) - student can navigate to `/admin` URL. Teacher can create tests for any branch (no branch check in `POST /tests`). Parent can potentially access other parents' dashboards if they guess the ID. |
| CSRF | 40% | Bearer token auth mitigates traditional CSRF. But CORS configured with `allow_origins=*` combined with `allow_credentials=True` (`server.py:823-825`) is a dangerous misconfiguration - allows any origin to make credentialed requests. |
| Header Hardening | 10% | No security headers configured: no `X-Content-Type-Options`, no `X-Frame-Options`, no `Strict-Transport-Security`, no `Content-Security-Policy`, no `X-XSS-Protection`. FastAPI defaults only. |
| Secrets Exposure | 15% | Hardcoded JWT fallback secret in source code (`server.py:18`). Seed endpoint returns all credentials in plaintext (`server.py:812-819`). PostHog API key exposed in `index.html:171`. No `.env.example` or secrets management. Seed creates users with known predictable passwords. |

**SS = mean(60, 65, 15, 35, 40, 10, 15) = 34.3%**

---

#### G4.2 SAS - Scalability Architecture
**Target:** >=70% | **Angle:** E+O | **Score: 45%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Stateless Services | 75% | Server is stateless - JWT auth with no server-side sessions. No in-memory state beyond MongoDB client. Can run multiple instances behind a load balancer. File uploads stored locally (not cloud), which limits horizontal scaling. |
| Connection Pooling | 70% | Motor `AsyncIOMotorClient` manages connection pool automatically (`server.py:16`). Single client instance shared across requests. Default pool size settings used (no custom tuning). |
| Cache Strategy | 10% | No caching at any layer. No Redis, no in-memory cache, no HTTP cache headers. Dashboard stats, leaderboard, and fee reports re-query DB on every request. Admin dashboard (`server.py:615-638`) makes 7+ DB queries per call with no caching. |
| Query Optimization | 25% | N+1 query patterns throughout: `get_test_scores` iterates scores and queries test per score (`server.py:342-347`), `get_assignments` counts submissions per assignment (`server.py:386-387`), `leaderboard` queries user per aggregation result (`server.py:604-605`), `parent_dashboard` makes ~8 queries per child (`server.py:681-696`). `to_list(5000)` without pagination on attendance, fees, and scores. No aggregation pipelines except leaderboard. |
| Horizontal Scaling | 45% | Stateless server supports multiple instances. MongoDB supports replica sets. But: file uploads stored on local filesystem (not S3/cloud), no shared storage solution. CORS `allow_origins=*` simplifies but is insecure. No health check endpoint for load balancer. |

**SAS = mean(75, 70, 10, 25, 45) = 45.0%**

---

#### G4.3 CLS - Concurrency & Load
**Target:** >=70% | **Angle:** O | **Score: 31%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Concurrent User Handling | 65% | FastAPI async + Motor async provides good async I/O handling. Multiple simultaneous requests handled via Python asyncio event loop. Non-blocking DB operations. |
| Race Conditions | 25% | `delete_many` + `insert_many` pattern in attendance (`server.py:230-240`) and test scores (`server.py:319-330`) creates a window where data is deleted but not yet re-inserted. Concurrent `GET /fees` calls can both trigger overdue updates and SMS creation simultaneously. `upsert=True` on submissions (`server.py:404-407`) mitigates duplicates for that case. |
| Deadlock Prevention | 60% | MongoDB's document-level locking reduces deadlock risk. No explicit locking mechanisms needed or used. The delete-then-insert patterns aren't deadlock-prone but are data-loss-prone. |
| WebSocket Scalability | 0% | No WebSocket implementation. No real-time features. |
| Background Job Queue | 0% | No job queue system. No Celery, no Bull, no task workers. All processing is synchronous within request handlers. |

**CLS = mean(65, 25, 60, 0, 0) = 30.0%**

---

### G6: Business & Growth (Code-Measurable)

#### G6.1 SWS - SEO & Web Standards
**Target:** >=70% | **Angle:** E | **Score: 14%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Meta Tags | 15% | Generic placeholder title: `"Emergent | Fullstack App"` (`index.html:24`). Generic description: `"A product of emergent.sh"` (`index.html:7`). `theme-color` is `#000000` instead of brand blue. Viewport meta present. No keywords meta. |
| Semantic HTML | 70% | `<nav>`, `<header>`, `<main>`, `<aside>`, `<footer>` landmarks properly used in Layout.js. `<noscript>` fallback present. But: dashboard content areas are all `<div>` (no `<section>` or `<article>`). |
| Sitemap | 0% | No sitemap.xml generated or configured. |
| robots.txt | 10% | CRA default public folder exists but no custom robots.txt configured. |
| Open Graph | 0% | No `og:title`, `og:description`, `og:image`, or `og:url` meta tags. |
| Structured Data | 0% | No JSON-LD or microdata markup. |
| Canonical URLs | 0% | No `<link rel="canonical">` tag. |

**SWS = mean(15, 70, 0, 10, 0, 0, 0) = 13.6%**

---

#### G6.3 MLS - Multilingual & Localisation
**Target:** >=75% (where applicable) | **Angle:** PM+E | **Score: 58%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| i18n Architecture | 55% | Simple key-value translation maps in `i18n.js` (~80+ keys per language). `LanguageContext` with `t()` function and fallback chain: `translations[lang][key] -> translations['en'][key] -> key`. No pluralization support, no interpolation, no ICU MessageFormat. |
| String Externalization | 60% | Major UI elements translated (nav labels, form labels, actions, status messages). ~20+ hardcoded English strings scattered: `'Loading...'` (Login.js:98), `'Today'` (TeacherDashboard:53), `'Select a batch to mark attendance'` (TeacherDashboard:178), `'All fees paid'` (StudentDashboard:84), `'Amount'` header (AdminDashboard:295), `'Uploading...'` (StudentDashboard:186), all `window.confirm()` messages, all `placeholder` attributes. |
| Date/Currency Formatting | 75% | DD/MM/YYYY format via `fmt()` utility. INR currency formatting with `toLocaleString('en-IN')` for fee amounts. Date formatting consistent across dashboards. |
| Language Toggle | 42% | Toggle present in header, flips between EN/HI. Issues: Language preference NOT persisted to localStorage (resets on refresh). `<html lang="en">` never updates dynamically for Hindi. Toggle only between 2 languages (not extensible). |

**MLS = mean(55, 60, 75, 42) = 58.0%** *(RTL excluded as not applicable for EN/HI)*

---

#### G6.4 AFQ - AI Feature Quality
**Target:** >=75% | **Angle:** E | **Score: N/A**

Not applicable for P1 ExamEdge ACR. No AI features in base prompt.

---

## PART II - DIAGNOSTIC METRICS (Category B: Build & Code)

---

### B4.1 UXAnti - UX Anti-Pattern Count
**Target:** <=0.5/feature | **Angle:** E | **Score: ~2.0/feature** | **FAIL**

| Anti-Pattern | Affected Features | Severity |
|---|---|---|
| Silent error swallowing (`.catch(() => {})`) | ALL data-loading features (dashboards, lists, leaderboard) | High - user sees infinite loading on failure |
| No error boundaries | ALL features - rendering error crashes entire app | High |
| No role-based route guarding on frontend | ALL dashboard routes - student can navigate to `/admin` URL | High |
| Download URLs bypass auth interceptor | Assignments, submissions, fee CSV (~3 features) | Medium |
| `window.confirm()` for destructive actions | User deletion - unstyled, untranslatable, jarring UX | Medium |
| Language not persisted across reloads | Language toggle feature | Medium |
| Color-only score indicators (WCAG 1.4.1) | Score display in student/parent dashboards | Medium |
| Generic loading skeletons | All dashboards - skeleton doesn't match content layout | Low |
| No `AbortController` cleanup in useEffect | All data-fetching components - React warnings | Low |

**Estimated ~30 total anti-pattern instances across ~15 core features = ~2.0 per feature**

---

### B4.2 EHS - Error Handling Score
**Target:** >=80% | **Angle:** E | **Score: 38%** | **FAIL**

Scale: 0 = raw trace, 1 = error code, 2 = explains error, 3 = explains + next steps

| Error Context | Quality (0-3) | Evidence |
|---|---|---|
| API mutation errors (create/update/delete) | 2.0 | `toast.error(err.response?.data?.detail \|\| t('error'))` - shows backend error detail message. Reasonably informative. |
| API read errors (dashboard, lists) | 0.0 | `.catch(() => {})` everywhere - zero user feedback. Component stays in loading skeleton indefinitely. No way for user to retry. |
| Authentication errors | 1.5 | 401 interceptor removes token and redirects to login (`api.js:15-24`). Functional but no message explaining why. Login form shows `toast.error('Invalid credentials')`. |
| Form validation errors | 1.0 | Relies primarily on backend validation. Minimal frontend validation (only `required` attribute on form inputs). Backend returns `detail` string on 400 errors but not field-level validation. |

**EHS = mean(2.0, 0.0, 1.5, 1.0) / 3 * 100 = 37.5%**

---

### B4.3 SCS - State Completeness Score
**Target:** >=70% | **Angle:** E | **Score: 58%** | **FAIL**

States assessed: Loading, Empty, Error, Success

| Feature Area | Loading | Empty | Error | Success | Coverage |
|---|---|---|---|---|---|
| Dashboard Overview | Skeleton | N/A | MISSING | Data display | 67% |
| User Management | Partial | "No data" text | toast (mutations only) | toast + refresh | 75% |
| Attendance Marking | Skeleton | "Select a batch" | MISSING | toast | 67% |
| Test Score Entry | Skeleton | "Select a test" | MISSING | toast | 67% |
| Fee Management | Skeleton | "No data" | MISSING | toast | 67% |
| Doubt Forum | Skeleton | "No data" | MISSING | toast | 67% |
| Assignments | Skeleton | "No data" | MISSING | toast | 67% |
| Leaderboard | Skeleton | "No data" | MISSING | Data display | 67% |
| Login | Button text "Loading..." | N/A | toast | Redirect | 100% |
| File Upload | "Uploading..." text | N/A | toast | toast | 100% |

**Error state missing on ALL read operations is the critical gap.**

**SCS = mean(67, 75, 67, 67, 67, 67, 67, 67, 100, 100) / 100 = 58.3%** (weighted by missing error states on data loading)

---

## AGGREGATE SCORES

### Engineering Score
**Formula:** mean(SDS, BLS, FES, CHS, ARC, CIS, AIA, ESR, SS, SAS, SWS, AFQ)

*Excluding N/A metrics (AIA, AFQ):*

| Metric | Score | Target | Pass/Fail |
|---|---|---|---|
| G2.1 SDS | 40.8% | >=80% | FAIL |
| G2.2 BLS | 52.5% | >=80% | FAIL |
| G2.3 FES | 60.8% | >=75% | FAIL |
| G2.4 CHS | 47.5% | >=75% | FAIL |
| G2.5 ARC | 33.0% | >=70% | FAIL |
| G3.1 CIS | 51.7% | >=90% | FAIL |
| G3.3 ESR | 20.0% | >=80% | FAIL |
| G3.4 CBS | 8.0% | >=90% | FAIL |
| G4.1 SS | 34.3% | >=90% | FAIL |
| G4.2 SAS | 45.0% | >=70% | FAIL |
| G4.3 CLS | 30.0% | >=70% | FAIL |
| G6.1 SWS | 13.6% | >=70% | FAIL |
| G6.3 MLS | 58.0% | >=75% | FAIL |
| **Engineering Score** | **38.1%** | — | — |

### Diagnostic Category B Scores

| Metric | Score | Target | Pass/Fail |
|---|---|---|---|
| B4.1 UXAnti | ~2.0/feature | <=0.5/feature | FAIL |
| B4.2 EHS | 37.5% | >=80% | FAIL |
| B4.3 SCS | 58.3% | >=70% | FAIL |

---

## CRITICAL FINDINGS SUMMARY

### Severity: Critical
1. **Unauthenticated seed endpoint** (`POST /seed`) creates admin accounts with known passwords and returns all credentials in plaintext
2. **Hardcoded JWT fallback secret** in source code (`'examedge-fallback-secret'`)
3. **CORS misconfiguration** - `allow_origins=*` with `allow_credentials=True`
4. **Unauthenticated file downloads** - `GET /files/{path}` has no auth check
5. **No error boundaries** - any rendering error crashes the entire React app
6. **Silent error swallowing** on ALL data-loading operations

### Severity: High
7. **Monolithic backend** - 842 lines in single file, no separation of concerns
8. **No database transactions** - delete-then-insert patterns risk data loss
9. **No frontend role-based route guarding** - any authenticated user can access any dashboard URL
10. **GET /fees has write side-effects** - read operation triggers overdue updates and SMS creation
11. **No background job scheduler** - fee reminders only fire when someone reads fees

### Severity: Medium
12. **N+1 query patterns** across leaderboard, test scores, assignments, parent dashboard
13. **No input validation** beyond basic Pydantic types (no enums, no bounds, no format checks)
14. **30+ unused npm packages** and unused shadcn/ui components
15. **Language preference not persisted** across page reloads
16. **~20+ hardcoded English strings** bypassing i18n system

---

## TEST PASS RATE CONTEXT

From automated testing (`test_reports/iteration_1.json`):
- Backend: 94.4% pass rate
- Frontend: 90% pass rate
- Overall: 92% pass rate

**Note:** High test pass rate reflects that core happy-path features work. The low engineering scores above reflect structural quality, security posture, architectural patterns, and edge case handling - which automated happy-path tests don't capture.
