# AgentQ ExamEdge Coaching Management - ACR P1 Coding Metrics Evaluation

**Prompt:** P1 (ACR - App Creation Request)
**App:** ExamEdge Coaching Management
**Tier:** T4 | **Domain:** EdTech | **Style:** Coaching Institute Management
**Platform:** AgentQ (QwikBuild) | **Stack:** React 19 + Hono (Deno) + PostgreSQL (Neon) + Drizzle ORM
**Evaluator:** LLM Judge (Code Quality Audit) | **Date:** 2026-02-28

---

## PART I - PRIMARY METRICS (Coding-Related)

---

### G2: Code & Engineering Quality

#### G2.1 SDS - Schema Design Score
**Target:** >=80% | **Angle:** E+O | **Score: 82%** | **PASS**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Normalisation | 85% | 17+ PostgreSQL tables properly normalized via Drizzle ORM (`backend/src/db/schema.ts`: 412 lines). Users, branches, batches fully separate. Junction tables for many-to-many: `batch_students` (batch↔student), `batch_teachers` (batch↔teacher↔subject), `parent_students` (parent↔student). Fee system normalized: `fee_plans` (pricing) separate from `student_fees` (billing records). Assignments separate from `assignment_submissions`. Doubts separate from `doubt_replies`. No denormalized names/data across tables. |
| Indexing | 80% | Comprehensive indexes defined in schema.ts. Users: `app_role`, `branch_id`, `email`, `status`. Attendance: compound `student_batch_date` index + individual on `batch_id`, `date`, `student_id`. Student fees: compound `(student_id, month, year)` + `fee_plan_id`, `status`. Notifications: compound `(user_id, is_read)` + `user_id`. Doubts: `batch_id`, `is_resolved`, `student_id`, `subject`. Assignments: `batch_id`, `deadline`, `teacher_id`. Missing: no partial indexes, no GIN index on notifications JSONB metadata. |
| Referential Integrity | 90% | PostgreSQL foreign key constraints throughout. Cascade behavior properly configured: `assignment_submissions` → CASCADE on assignment delete, `doubt_replies` → CASCADE on doubt delete, `test_scores` → CASCADE on test delete. SET NULL on `doubts.resolved_by` when teacher deleted. UNIQUE constraints on junction tables: `(batch_id, student_id)`, `(batch_id, teacher_id, subject)`, `(test_id, student_id)`, `(assignment_id, student_id)`. CHECK constraints: `attendance.status IN ('present','absent')`, `test_scores.score >= 0`. |
| Naming | 85% | Consistent `snake_case` in PostgreSQL columns/tables. `camelCase` in TypeScript via Drizzle mapping. `pgEnum` used for roles (`superadmin/teacher/student/parent`) and statuses (`active/pending/suspended/rejected/inactive`). Clear descriptive names: `batch_students`, `fee_plans`, `student_fees`, `doubt_replies`. File: `backend/src/db/schema.ts`. |
| Migration Quality | 70% | Drizzle ORM migration system with snapshot (`db/meta/0000_snapshot.json`) and journal (`db/meta/_journal.json`). Schema versioning through `drizzle-kit`. `pnpm db:migrate` script available. No explicit rollback scripts visible. No seed data versioning. Single initial migration snapshot. |
| Soft-Delete Compliance | 80% | `is_active` boolean flag on: `users`, `batches`, `branches`, `announcements`, `assignments`, `fee_plans`, `tests`. Admin endpoints: `PUT /admin/users/:id/deactivate`, `POST /admin/users/:id/activate`, `PUT /admin/users/:id/status`. All listing queries filter `WHERE is_active = true`. Cascade delete only on child records (submissions, replies, scores). No hard delete on primary entities. |

**SDS = mean(85, 80, 90, 85, 70, 80) = 81.7%**

---

#### G2.2 BLS - Backend Logic Score
**Target:** >=80% | **Angle:** E | **Score: 69%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Route Coverage | 95% | 60+ endpoints across 30 route files organized by role. Admin (11 route files): users CRUD+status, batches CRUD+assignments, branches CRUD, fee plans CRUD, student fee assignment/payment/reports, announcements, attendance, tests, parent-student linking, subjects, dashboard. Teacher (4): attendance marking+absence alerts, assignments CRUD, tests+score entry, doubts+resolution. Student (5): attendance records, assignments+submission, tests+scores, doubts+replies, fees. Parent (4): child attendance/tests/assignments/fees (read-only). Shared: profile, notifications (with unread count), leaderboard, dashboards (role-specific), cron endpoints. Files upload/download via presigned URLs. |
| Validation Depth | 60% | Manual validation in route handlers. Required field checks present on most endpoints. Role validation against enum arrays (`backend/src/routes/admin/users.ts`). Pagination: `Math.max(1, ...)`, `Math.min(100, ...)`. Date validation: month 1-12, year numeric check. Status enum validation against whitelist. Database reference validation (check entity exists before FK insert). Missing: no Zod schema validation despite `@hono/zod-validator` imported in `deno.jsonc`, no email format validation, no phone format validation, no file type/size validation on upload, no bounds checking on scores vs total_marks. |
| Business Rule Fidelity | 80% | Key rules properly implemented: 3-day consecutive absence → parent notification (`backend/src/routes/teacher/attendance.ts`). Fee overdue marking on day >=20, fee reminder on day >=10 via cron (`backend/src/routes/cron.ts`). Leaderboard: AVG(score/total_marks*100) across all tests per student (`backend/src/routes/leaderboard.ts`). Parent-student linking with access control. Batch-teacher-subject assignment uniqueness. Assignment deadline enforcement (reject late submissions). Fee plan discount calculation: `amount * (100 - discount%) / 100`. Weekly parent progress reports (attendance % + last test score). Announcement targeting by branch/batch/all. |
| Error Handling | 75% | Consistent `{ error: "message" }` JSON responses. Proper HTTP status codes: 200 (success), 201 (created), 400 (bad request), 401 (unauthorized), 403 (forbidden), 404 (not found), 409 (conflict), 500 (internal). Global error handler: `app.onError((e, c) => c.json({ error: e.message }, 500))` (`backend/src/main.ts`). Database error handling: unique constraint `23505` → 409, FK violation `23503` → 400. Race condition handling in auth (catch unique, re-fetch). Missing: no structured error codes, no field-level validation errors, some generic 500 errors possible. |
| Transaction Safety | 35% | No explicit database transactions used despite Drizzle ORM supporting `db.transaction()`. Fee assignment (`POST /admin/students/:id/assign-fee-plan` in `backend/src/routes/admin/fees.ts`) generates 12 INSERT statements in a loop — partial failure leaves inconsistent state. Announcement creation + notification generation (loop over students) not atomic. Attendance marking + absence alert notification creation not atomic. Cron fee overdue check processes all records without transaction boundary. |
| Auth Middleware | 70% | JWT verification via `hono/jwt` (`backend/src/auth.ts`: 648 lines). `requireAuth` middleware checks `jwtPayload.app_userId` (`backend/src/middleware/requireAuth.ts`: 34 lines). `requireRole(...roles)` checks `app_role` against whitelist. `requireSuperadmin` strict equality check (`backend/src/middleware/requireSuperadmin.ts`: 12 lines). All admin routes protected by superadmin middleware. Teacher/student/parent routes gated by role. Status state machine: active/pending/suspended/rejected/inactive. Gaps: token expiration set to 24h (should be 1h) (`auth.ts:627`), cron endpoints (`/cron/*`) bypass JWT middleware entirely, `VITE_JWT_SECRET` env var naming suggests potential frontend exposure (though Deno backend doesn't auto-expose), parent-student access validation not consistently enforced on all parent routes. |

**BLS = mean(95, 60, 80, 75, 35, 70) = 69.2%**

---

#### G2.3 FES - Frontend Engineering Score
**Target:** >=75% | **Angle:** E | **Score: 75%** | **PASS (borderline)**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Component Hierarchy | 85% | Clean provider wrapping: `BrowserRouter → I18nProvider → ErrorProvider → AuthInitializer → App → AppShell` (`frontend/src/main.tsx`, `App.tsx`: 209 lines). `ProtectedRoute` component with auth guard + loading state (`frontend/src/components/ProtectedRoute.tsx`: 62 lines). AppShell wraps Header + Sidebar + Content (`frontend/src/components/layout/AppShell.tsx`: 603 lines). Lazy-loaded pages via `React.lazy()` in App.tsx. Role-based routing under `/admin/*`, `/teacher/*`, `/student/*`, `/parent/*`. Dashboard redirect component (`frontend/src/pages/Dashboard.tsx`: 28 lines) routes to role-specific dashboard via `getRoleDashboard()`. Some large page files: `TeacherAssignments.tsx` (1,167 lines), `StudentDoubts.tsx` (801 lines) should be split into sub-components. |
| State Management | 80% | Zustand 5.x stores (5 stores): `auth/store.ts` (324 lines — OAuth flow, token management), `stores/userStore.ts` (166 lines — user CRUD), `stores/dashboardStore.ts` (139 lines — stats, leaderboard), `stores/batchStore.ts` (173 lines — batch CRUD), `stores/feeStore.ts` (268 lines — fee management), `stores/i18n.ts` (33 lines — language). Auth state persisted in localStorage. Clean separation of concerns. ErrorContext for global error display (`contexts/ErrorContext.tsx`: 123 lines). No unnecessary re-renders. Missing: no request deduplication (SWR/React Query), no optimistic updates. |
| Responsive Layout | 75% | Mobile-first Tailwind classes. AppShell: Sidebar hidden on mobile, Sheet drawer for mobile nav. Responsive grids: `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` for stat cards. Tables: `overflow-x-auto` wrapper for horizontal scroll. Hidden elements: `hidden md:block` / `md:hidden`. Touch targets: `h-9` (36px) minimum button height. `use-mobile.ts` hook (19 lines) for responsive logic. Some forms could use better mobile collapse. |
| Accessibility | 60% | Radix UI provides inherent ARIA/keyboard support across all shadcn/ui components. `aria-describedby` and `aria-invalid` on form fields (`components/ui/form.tsx`). `role="alert"` on error messages (`components/ui/field.tsx`, `alert.tsx`). `role="navigation"` on pagination. Navigation landmarks via Radix. 49 shadcn/ui components with built-in keyboard support (Tab, Enter, Escape, Arrow keys). Missing: limited ARIA labels on custom page components, no `skip-to-main` link, no `<main>` landmark wrapper in AppShell, some dashboard areas lack section headings. |
| Loading/Error States | 72% | **Loading**: Skeleton components on all dashboards, `Loader2` spinner on buttons during submission, page-level `useState(true)` loading pattern. **Error**: Global `ErrorContext` with `ShowError` dialog (`components/ShowError.tsx`: 328 lines — copy error details, textarea, toast). API error catching via try-catch + `showError()`. Toast notifications via Sonner for mutations. **Empty**: `Empty` component (`components/ui/empty.tsx`: 104 lines) with icon/title/description/action. Most pages handle all 3 states. Gap: loading/error pattern is boilerplate duplicated across pages (no custom hook like `useDataFetch`). |
| Design Coherence | 78% | Consistent shadcn/ui throughout. OKLCH color system defined in `index.css` (134 lines) with 16+ semantic color variables. Light + dark mode support. Shared reusable components: `StatCard` (103 lines), `CircularProgress` (117 lines), `AlertBanner` (148 lines), `LeaderboardWidget` (185 lines), `FeeDueBanner` (138 lines). Tailwind utility-first approach with `cn()` class merging. Icons from `lucide-react`. Consistent card/badge/table patterns. Minor inconsistency: some pages define local utility functions instead of using shared ones. |

**FES = mean(85, 80, 75, 60, 72, 78) = 75.0%**

---

#### G2.4 CHS - Code Hygiene Score
**Target:** >=75% | **Angle:** E+O | **Score: 58%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Linting Pass Rate | 70% | Frontend: ESLint configured with TypeScript plugin (`eslint.config.js` in devDependencies). TypeScript strict mode enabled in `tsconfig.json`. Backend: Deno runtime has built-in linting (`deno lint`). No CI/CD linting enforcement visible. No pre-commit hooks configured. 17 `console.log`/`console.error` statements found in frontend code. |
| Dead Code % | 50% | Unused npm packages: `zod` v4.3.5 installed but never used in forms (manual validation instead), `three` v0.175.0 + `@react-three/fiber` v9.1.2 + `@react-three/drei` v10.1.1 (no 3D features exist), `next-themes` v0.4.6 (no theme toggle in UI). Unused shadcn/ui components: `navigation-menu.tsx` (168 lines), `context-menu.tsx` (252 lines), `accordion.tsx` (64 lines), `collapsible.tsx` (31 lines) — installed but not imported in pages. `@hookform/resolvers` installed for Zod integration but Zod not used. 75 total frontend dependencies, ~6-8 clearly unused. |
| Duplication Ratio | 55% | Date/time formatting (`timeAgo()`, `formatDateTime()`) duplicated in 3+ files: `StudentDoubts.tsx`, `TeacherDoubts.tsx`, `AppShell.tsx` — should centralize in existing `lib/date-utils.ts` (39 lines). `SUBJECT_COLORS` mapping duplicated in `StudentDoubts.tsx` and `TeacherDoubts.tsx`. Role badge color functions duplicated: `getRoleBadgeClass()` in `UserManagement.tsx` vs `getRoleColor()` in `AppShell.tsx`. Loading state boilerplate (`useState(true)`, `setLoading`, Skeleton) repeated in every page. API error handling `try { } catch (err) { showError(err) }` pattern repeated everywhere without a reusable hook. |
| Naming Consistency | 85% | PascalCase for React components and page files. camelCase for functions/variables/hooks. snake_case in PostgreSQL (Drizzle maps to camelCase). TypeScript strict mode enforces type consistency. File naming follows conventions: PascalCase pages (`AdminDashboard.tsx`), kebab-case UI components (`button.tsx`). Route paths: kebab-case (`/admin/fees/reports`). Import aliases: `@/` for src, `@shared/` for shared types. |
| Comment Density | 40% | AGENTQ.md is comprehensive (891 lines of agent guidance). API.md backend documentation (1,405 lines with complete endpoint reference). Backend route files have minimal inline comments — business rules undocumented (e.g., why fee overdue triggers on day 20, why 3 consecutive absences). No JSDoc on any TypeScript function. No docstrings on route handlers. Frontend pages have zero comments. Schema fields have no column comments. Cron schedule rationale undocumented. |
| Dependency Hygiene | 45% | Frontend: 75 total dependencies — high count. ~6-8 clearly unused (zod, three.js ecosystem, next-themes). 17 Radix UI packages for shadcn (appropriate but heavy). Backend: Deno imports are cleaner via `deno.jsonc` import map. Unused backend imports: `@hono/zod-validator` imported but not used in routes, `@composio/core` and `@composio/vercel` present but not referenced. No lockfile audit or vulnerability scanning visible. |

**CHS = mean(70, 50, 55, 85, 40, 45) = 57.5%**

---

#### G2.5 ARC - Architecture Score
**Target:** >=70% | **Angle:** E+O | **Score: 66%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Separation of Concerns | 75% | **Backend well-separated**: 30+ route files organized into `routes/admin/`, `routes/teacher/`, `routes/student/`, `routes/parent/`, plus shared routes. Middleware isolated in `middleware/` (2 files). Database layer in `db/` (schema, relations, connection, seed). Auth logic in dedicated `auth.ts` (648 lines). **Frontend well-separated**: Pages organized by role (`pages/admin/`, `pages/teacher/`, etc.), Zustand stores in `stores/`, contexts in `contexts/`, API client in `api/`, i18n in `i18n/`, shared components in `components/`. Gap: some page files are monolithic — `TeacherAssignments.tsx` (1,167 lines), `TeacherDoubts.tsx` (800 lines), `StudentDoubts.tsx` (801 lines) contain UI + data fetching + multiple sub-views inline. |
| Service Layer Pattern | 40% | No explicit service layer on backend. Route handlers directly contain business logic + DB queries + response formatting. Example: `POST /admin/students/:id/assign-fee-plan` (`routes/admin/fees.ts`) performs validation, plan lookup, fee calculation, 12 inserts, and response all in one handler. Frontend Zustand stores act as a partial service layer (encapsulate API calls + state), but business logic still in page components. No repository/DAO abstraction. No shared business logic module. |
| API Contract Stability | 80% | Shared TypeScript types between frontend and backend (`shared/types/auth.ts`, `api.ts`): `QwikbuildJwtPayload`, `AppUser`, `ExtendTokenResponse`, `ApiErrorResponse`, `PaginatedResponse<T>`. RESTful routes with consistent patterns. Consistent JSON response format: `{ data, total, page, limit }` for lists, `{ error }` for failures. Proper HTTP status codes. Pagination standardized across all list endpoints. Comprehensive API documentation (`backend/API.md`: 1,405 lines). Minor gap: some dashboard endpoints return ad-hoc shapes not defined in shared types. |
| DB Access Pattern | 70% | Drizzle ORM provides typed, parameterized queries throughout — no raw SQL injection risk. Relations defined in `db/relations.ts` (211 lines) enabling type-safe joins. Proper use of `eq()`, `and()`, `or()`, `sql` template literals. Pagination with `offset` + `limit` on all list endpoints. `onConflictDoUpdate` for upsert operations (attendance marking). Gap: N+1 patterns in dashboard routes (teacher/student/parent dashboards make 5-8 sequential queries instead of JOINs). No query result caching. `to_list()` patterns load full result sets on some queries. |
| Config Management | 65% | Environment variables via `.env` for all secrets: `DATABASE_URL`, `APP_JWT_SECRET`, `APP_S3_*` credentials. `.env.example` provided with documentation. No hardcoded secrets in source code. `frontend/src/constants.ts` (227 lines) as single source of truth for URLs, routes, JWT keys. Cron schedules configured in `cron_n_comm_config.ts` (102 lines). Gaps: token expiration hardcoded to 24h (`auth.ts:627`), absence threshold hardcoded to 3, fee due date hardcoded to 10th, pagination defaults hardcoded per route (20 items), no external config file or settings module for business parameters. |

**ARC = mean(75, 40, 80, 70, 65) = 66.0%**

---

### G3: Integration Completeness

#### G3.1 CIS - Core Integration Score
**Target:** >=90% | **Angle:** E+O | **Score: 72%** | **FAIL**

| Module | Score | Evidence |
|---|---|---|
| Auth | 80% | JWT auth via Hono middleware with `hono/jwt`. PBKDF2 password hashing (`backend/src/password.ts`: 137 lines — 100K iterations, SHA-256, Deno Deploy compatible). Token exchange: QB platform JWT → app JWT with `app_userId`, `app_role` claims (`auth.ts`). Role-based middleware: `requireAuth`, `requireRole()`, `requireSuperadmin`. Status state machine: `active → pending/suspended/rejected/inactive`. Superadmins bypass approval. Missing: no token refresh mechanism, no token blacklist/revocation, 24h expiry too long, no rate limiting on extend-token endpoint. |
| DB | 80% | PostgreSQL via Neon serverless (`backend/src/db/index.ts`: 14 lines). Drizzle ORM with typed schema (17 tables), relations, and migration support. Connection pooling via Neon Pool. Indexes on key fields. Foreign keys with cascade/set-null behavior. Missing: no connection health check endpoint, no retry logic on transient failures, no explicit connection pool size tuning. |
| Comms | 45% | Notification system with 5 types defined in schema: `announcement`, `fee_reminder`, `fee_overdue`, `weekly_report`, `absence_alert`. JSONB metadata for contextual information. Deduplication for fee notifications (check metadata before insert). Communication templates configured in `cron_n_comm_config.ts`. Frontend notification UI with unread count badge, mark-read. Missing: no real SMS/email/WhatsApp integration — notifications are database records only, no push notifications, no email service. |
| Scheduler | 70% | 3 cron jobs configured in `cron_n_comm_config.ts` with AWS EventBridge schedules: fee overdue check (daily 19:30 UTC), monthly fee report (1st of month), weekly parent report (Saturday 00:30 UTC). Endpoints: `POST /cron/fee-overdue-check`, `POST /cron/generate-monthly-fee-report`, `POST /cron/weekly-parent-report` (`backend/src/routes/cron.ts`: 407 lines). Deployed via `pnpm deploy:cron-and-comms`. External scheduler (Deno Deploy cron) triggers HTTP endpoints. Missing: no internal scheduler, no job status tracking, no retry on failure. |
| Files | 70% | S3/R2 presigned URL upload/download (`backend/src/utils.ts`: 73 lines). Endpoints: `POST /files/presigned-url/upload` (returns `{url, key}`), `GET /files/presigned-url/download` (returns `{url}`). File keys stored in DB (`assignments.file_key`, `assignment_submissions.file_key`). UUID-prefixed keys prevent collisions. 5-minute presigned URL expiry. Env validation: checks all S3 vars present and ≠ "None". Missing: no file type validation, no file size limits, no virus scanning. |
| Admin | 85% | Comprehensive admin panel: user CRUD with pagination/search/filters, status management (activate/deactivate/suspend/reject), batch CRUD with student/teacher assignment, branch management, fee plan CRUD + student fee assignment + payment recording + monthly reports, announcements with target-type filtering (all/branch/batch) + reach estimation, attendance reports, test listing. 4 role-specific dashboards. Leaderboard. Missing: no audit log, no bulk operations. |

**CIS = mean(80, 80, 45, 70, 70, 85) = 71.7%**

---

#### G3.2 AIA - AI-Inside-App Score
**Target:** >=75% | **Angle:** E | **Score: N/A**

Not applicable for P1 ExamEdge ACR. No AI features specified in the original prompt. AI SDK dependencies (`ai`, `@ai-sdk/google`, `@google/genai`) are template defaults, not utilized in any route or component.

---

#### G3.3 ESR - External Service Reliability
**Target:** >=80% | **Angle:** E+O | **Score: 25%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Fallback Handling | 25% | S3 presigned URL generation validates env vars at startup (throws if missing or = "None") (`utils.ts:6-34`). No fallback for S3 unavailability during runtime. No health check for database connection. No graceful degradation if Neon PostgreSQL is unavailable. Global error handler returns generic 500 but no circuit-breaker pattern. |
| Retry Logic | 15% | No retry logic on any operation. Neon serverless pool has default connection retry. No exponential backoff on any external service call. No retry on cron job failure. No retry on presigned URL generation failure. |
| Timeout Management | 20% | No explicit timeout configuration on database operations. Neon Pool uses default settings. No request-level timeouts on backend Hono routes. Frontend `api()` function (`frontend/src/api/index.ts`) uses native `fetch` with no timeout option. Presigned URLs expire after 300 seconds (appropriate for uploads). |
| Graceful Degradation | 40% | Auth errors handled with proper redirects (pending → waiting room, suspended → 403). Global error handler returns structured `{ error }` JSON. Frontend `ShowError` dialog provides error detail display with copy functionality. Empty states displayed when data loads empty. `ProtectedRoute` shows loading spinner during auth check. Gap: no circuit breaker, no fallback UI for complete backend outage, no offline mode. |

**ESR = mean(25, 15, 20, 40) = 25.0%**

---

#### G3.4 CBS - Cron & Background Jobs
**Target:** >=90% | **Angle:** O | **Score: 52%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Jobs Registered | 70% | 3 cron jobs configured in `cron_n_comm_config.ts` (102 lines) with AWS EventBridge cron expressions. (1) Fee overdue check: `30 19 * * ? *` (daily 19:30 UTC). (2) Monthly fee report: `30 19 1 * ? *` (1st of month). (3) Weekly parent report: `30 0 ? * SAT *` (Saturday 00:30 UTC). Deployed via `pnpm deploy:cron-and-comms`. All three have corresponding HTTP endpoints in `routes/cron.ts` (407 lines). |
| Firing Correctly | 65% | Jobs triggered via external scheduler (Deno Deploy cron). HTTP POST endpoints. Fee overdue correctly checks current day: day >= 10 → reminder, day >= 20 → mark overdue. Monthly report generates for previous month. Weekly report generates Mon-today attendance window. Schedules appropriate for IST timezone (19:30 UTC = 01:00 IST, 00:30 UTC = 06:00 IST). Gap: no mechanism to verify jobs actually fire on schedule. |
| Idempotency | 60% | Fee notification deduplication: checks existing notification by `(user_id, type, metadata.related_id)` via JSONB query before creating (`cron.ts:78-98`). Fee report generation: upserts on `(month, year)` unique constraint. Fee overdue check: only processes `status='pending'` records (won't re-mark already overdue). Gap: weekly parent reports NOT deduplicated — creates fresh notification every Saturday. Absence alerts check `(user_id, type, metadata.student_id, metadata.end_date)`. |
| Error Handling | 45% | Try-catch blocks in all cron endpoint handlers. Returns `{ success: true, processed: N }` on success, `{ error: message }` on failure. Individual fee processing errors logged but don't halt batch. Gap: no retry mechanism on cron failure, no partial failure recovery, no dead letter queue, a single fee processing error could leave batch partially processed. |
| Observable in Dashboard | 20% | No cron execution dashboard. No job history, success/failure counts, or last-run timestamps. Fee reports stored in `fee_reports` table and viewable/downloadable via admin. Notifications are queryable via `GET /notifications`. SMS log not applicable (no SMS integration). Gap: operator has no way to see if cron ran, when, or if it failed. |

**CBS = mean(70, 65, 60, 45, 20) = 52.0%**

---

### G4: Security & Scale

#### G4.1 SS - Security Score
**Target:** >=90% (100% critical) | **Angle:** E+O | **Score: 60%** | **FAIL**

| Category | Score | Evidence |
|---|---|---|
| SQLi / NoSQLi | 90% | PostgreSQL with Drizzle ORM throughout — all queries use parameterized `eq()`, `and()`, `or()`, `sql` template literals. No raw string concatenation in queries. SQL template literals (`sql\`EXTRACT(...)\``) properly parameterized by Drizzle. No dynamic table/column names from user input. |
| XSS | 80% | API returns JSON responses (not HTML). React 19 JSX auto-escapes all output. No `dangerouslySetInnerHTML` usage found in any component. Stored XSS theoretically possible if doubt forum content (`body` field) or announcements contain scripts and future rendering bypasses React's escaping. CSP headers not configured (see Header Hardening). |
| Auth Bypass | 55% | No unauthenticated seed endpoint (unlike some platforms). All admin routes require `requireSuperadmin`. Gaps: **Cron endpoints** (`/cron/*`) completely bypass JWT middleware (`main.ts` middleware skip list) — anyone knowing URL patterns can trigger fee overdue checks, generate reports. Token expiration set to 24h (`auth.ts:627`) — should be 1h. `VITE_JWT_SECRET` env var fallback naming (`auth.ts:56`) is confusing — VITE_ prefix typically indicates client-side exposure (though Deno backend doesn't auto-expose it). Non-admin QB users can't self-register (returns 404). |
| RBAC Boundaries | 65% | `requireAuth` (34 lines), `requireRole()`, `requireSuperadmin` (12 lines) middleware properly gate routes by role. Route organization by role prefix enforces access. Data access boundaries: teachers → only assigned batches (validated via `batch_teachers` JOIN), students → only enrolled batches (validated via `batch_students` JOIN). Gaps: parent-student access validation not consistently enforced on all parent routes (some routes accept `student_id` without verifying `parent_students` link). Branch isolation check in teacher routes is conditional (`if (branchId)` — skipped when null). Frontend routes role-gated via `ProtectedRoute` component. |
| CSRF | 55% | Bearer token auth mitigates traditional CSRF. CORS configuration likely permissive for development (standard Hono CORS middleware). No explicit CORS origin whitelist visible in main.ts analysis. No SameSite cookie configuration (uses localStorage, not cookies). |
| Header Hardening | 15% | Hono defaults only. No security headers configured: no `X-Content-Type-Options`, no `X-Frame-Options`, no `Strict-Transport-Security`, no `Content-Security-Policy`, no `X-XSS-Protection`, no `Referrer-Policy`. Deno Deploy may add some defaults but not application-controlled. |
| Secrets Exposure | 60% | All secrets via environment variables: `DATABASE_URL`, `APP_JWT_SECRET`, `APP_S3_*`. `.env.example` provided with placeholder values. `.gitignore` excludes `.env*` files. No hardcoded secrets in source code. No seed endpoint returning credentials in plaintext. Concern: `VITE_JWT_SECRET` as env var name in backend (naming confusion). Frontend `VITE_*` vars properly limited to non-secret values (APP_ID, API_BASE_URL, RECAPTCHA_KEY). |

**SS = mean(90, 80, 55, 65, 55, 15, 60) = 60.0%**

---

#### G4.2 SAS - Scalability Architecture
**Target:** >=70% | **Angle:** E+O | **Score: 58%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Stateless Services | 85% | Hono on Deno is fully stateless — JWT auth with no server-side sessions. No in-memory state beyond database connection pool. Can run multiple instances behind a load balancer. File storage on S3/R2 (cloud, not local filesystem). Environment variables for all config. |
| Connection Pooling | 75% | Neon serverless Pool manages connection pooling automatically (`backend/src/db/index.ts`: `new Pool()`). Single client instance shared across requests. Neon handles connection scaling for serverless. Default pool size settings used (no custom tuning). |
| Cache Strategy | 10% | No caching at any layer. No Redis, no in-memory cache, no HTTP cache headers. Dashboard stats, leaderboard, fee reports re-query database on every request. Teacher/student/parent dashboards make 5-8 queries per call with no caching. Notification unread count re-computed on every check. |
| Query Optimization | 50% | Drizzle ORM with proper indexes (compound indexes on high-frequency queries). Pagination with `offset` + `limit` on all list endpoints. `onConflictDoUpdate` for efficient upserts. Leaderboard uses aggregation query (AVG). Gap: N+1 patterns in dashboard routes (multiple sequential queries instead of JOINs), no query result caching, fee report generates full-scan aggregation monthly, no materialized views. |
| Horizontal Scaling | 70% | Stateless Deno server supports multiple instances. Neon PostgreSQL serverless auto-scales. S3/R2 cloud storage enables shared file access. Health check endpoint (`GET /data/public/health`). Deno Deploy handles auto-scaling. Gap: no explicit load balancer configuration, no rate limiting middleware. |

**SAS = mean(85, 75, 10, 50, 70) = 58.0%**

---

#### G4.3 CLS - Concurrency & Load
**Target:** >=70% | **Angle:** O | **Score: 41%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Concurrent User Handling | 70% | Deno async runtime + Hono provides excellent concurrent request handling. Non-blocking I/O with Neon serverless pool (HTTP-based, not persistent connections). Multiple simultaneous requests handled efficiently via Deno's event loop. Serverless architecture inherently handles concurrency. |
| Race Conditions | 55% | Auth has explicit race condition handling: catch unique constraint `23505`, re-fetch user (`auth.ts`). Attendance marking uses `onConflictDoUpdate` for safe upserts. Fee assignment skips existing month records before insert. UNIQUE constraints prevent duplicate junction table entries. Gap: no database transactions for multi-step operations — fee assignment loop, announcement+notification creation, attendance+absence-alert are all non-atomic. Concurrent cron executions could double-process fees. |
| Deadlock Prevention | 65% | PostgreSQL row-level locking reduces deadlock risk. Drizzle queries are simple (single-table operations, no explicit locks). No complex multi-table update patterns. Serverless model limits long-running connections. |
| WebSocket Scalability | 0% | No WebSocket implementation. No real-time features (live attendance, live leaderboard, live notifications). All data requires page refresh or re-navigation to update. |
| Background Job Queue | 15% | No job queue system (no Celery, Bull, BullMQ, or equivalent). Cron jobs run as synchronous HTTP handlers — all processing happens in the request lifecycle. No async task offloading. Fee overdue check processes all records in single request. Large batch operations could timeout. |

**CLS = mean(70, 55, 65, 0, 15) = 41.0%**

---

### G6: Business & Growth (Code-Measurable)

#### G6.1 SWS - SEO & Web Standards
**Target:** >=70% | **Angle:** E | **Score: 11%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Meta Tags | 20% | Template default meta tags. Custom title/description not configured for ExamEdge branding. Viewport meta present (Vite default). No keywords meta. |
| Semantic HTML | 60% | Radix UI components provide semantic elements (buttons, labels, navigation). shadcn/ui table uses `<thead>`, `<tbody>`, `<th>`, `<td>`. Form structure: `<form>` → `<label>` + `<input>`. Navigation uses sidebar component with list semantics. Gap: AppShell content area lacks `<main>` landmark. Dashboard sections are `<div>` (no `<section>` or `<article>`). |
| Sitemap | 0% | No sitemap.xml generated or configured. |
| robots.txt | 0% | No custom robots.txt configured. |
| Open Graph | 0% | No `og:title`, `og:description`, `og:image`, or `og:url` meta tags. |
| Structured Data | 0% | No JSON-LD or microdata markup. |
| Canonical URLs | 0% | No `<link rel="canonical">` tag. |

**SWS = mean(20, 60, 0, 0, 0, 0, 0) = 11.4%**

---

#### G6.3 MLS - Multilingual & Localisation
**Target:** >=75% (where applicable) | **Angle:** PM+E | **Score: 70%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| i18n Architecture | 65% | Zustand-based i18n store (`stores/i18n.ts`: 33 lines). `useTranslation()` hook (`i18n/index.ts`: 48 lines) with nested key navigation (`"common.appName"`), parameter interpolation (`{{param}}` and `{param}` syntax), fallback to key if translation missing. Separate JSON translation files (`i18n/en.json`, `i18n/hi.json`). I18nProvider wraps app (`i18n/context.tsx`: 20 lines). No pluralization support, no ICU MessageFormat, no namespace separation. |
| String Externalization | 70% | All pages use `useTranslation()` hook. Navigation labels, form labels, action buttons, status messages translated. Backend supports `preferred_language` on user profile. `PUT /profile/me/language` endpoint syncs preference. Gap: some edge-case strings may be hardcoded (error messages, placeholder text, confirm dialogs). |
| Date/Currency Formatting | 75% | `date-fns` for date formatting (`lib/date-utils.ts`: 39 lines). INR currency formatting with `toLocaleString`. Consistent DD/MM/YYYY format across dashboards. Gap: no locale-aware date formatting (hardcoded format, not using `date-fns` locale). |
| Language Toggle | 70% | Language toggle in UI (EN/HI). Preference persisted to `localStorage` via i18n store. Synced to backend via API call (`PUT /profile/me/language`). JWT includes `preferredLanguage` claim. Initializes from JWT claim on login. Two-language support (English, Hindi). Gap: `<html lang>` attribute may not update dynamically, only 2 languages (not extensible). |

**MLS = mean(65, 70, 75, 70) = 70.0%** *(RTL excluded as not applicable for EN/HI)*

---

#### G6.4 AFQ - AI Feature Quality
**Target:** >=75% | **Angle:** E | **Score: N/A**

Not applicable for P1 ExamEdge ACR. No AI features in base prompt.

---

## PART II - DIAGNOSTIC METRICS (Category B: Build & Code)

---

### B4.1 UXAnti - UX Anti-Pattern Count
**Target:** <=0.5/feature | **Angle:** E | **Score: ~1.0/feature** | **FAIL**

| Anti-Pattern | Affected Features | Severity |
|---|---|---|
| Large monolithic page components (>800 lines) | TeacherAssignments (1,167 lines), StudentDoubts (801), TeacherDoubts (800) — mixed UI + logic + sub-views | Medium |
| Duplicated utility functions across pages | Date formatting (`timeAgo`, `formatDateTime`) in 3+ files, subject color mapping in 2+ files, role badge colors in 2+ files | Medium |
| No request deduplication / stale data | All data-loading pages re-fetch on every mount, no SWR/React Query, no optimistic updates | Medium |
| Manual form validation (no schema) | All forms use manual `if (!field)` checks despite Zod being installed | Medium |
| Cron endpoints unauthenticated | `/cron/*` routes bypass JWT middleware — security UX concern | High |
| 24-hour token expiration | Stolen tokens valid for full day (`auth.ts:627`) | High |
| No skip-to-main link | All pages — accessibility navigation gap | Low |
| No WebSocket / real-time updates | Attendance, notifications, leaderboard require page refresh to see updates | Medium |
| Console.log statements in production | 17 instances across frontend code | Low |

**Estimated ~15 total anti-pattern instances across ~15 core features = ~1.0 per feature**

---

### B4.2 EHS - Error Handling Score
**Target:** >=80% | **Angle:** E | **Score: 67%** | **FAIL**

Scale: 0 = raw trace, 1 = error code, 2 = explains error, 3 = explains + next steps

| Error Context | Quality (0-3) | Evidence |
|---|---|---|
| API mutation errors (create/update/delete) | 2.5 | `ShowError` dialog with full error details, copy functionality. Toast notifications via Sonner on success/failure. Zustand stores catch and expose error state. Most mutation handlers have specific error messages. |
| API read errors (dashboard, lists) | 2.0 | Try-catch with `showError()` on most pages. Error state displayed with message and retry button. Some pages show `AlertCircle` icon + error text. Significant improvement over silent error swallowing — but some pages may still have incomplete error handling. |
| Authentication errors | 2.0 | Status state machine: pending → waiting room redirect, suspended/rejected → 403 with error message. `JwtValidationError` class with error codes (`EXPIRED`, `NOT_EXTENDED`). Login form shows error messages. Token expiration redirect. `ProtectedRoute` handles unauthenticated state. |
| Form validation errors | 1.5 | Manual required field checks with inline error messages. `react-hook-form` `FormMessage` component available. Backend returns `{ error: "Required fields missing" }` with 400 status. No field-level validation errors from backend. No Zod schema validation despite availability. |

**EHS = mean(2.5, 2.0, 2.0, 1.5) / 3 * 100 = 66.7%**

---

### B4.3 SCS - State Completeness Score
**Target:** >=70% | **Angle:** E | **Score: 82%** | **PASS**

States assessed: Loading, Empty, Error, Success

| Feature Area | Loading | Empty | Error | Success | Coverage |
|---|---|---|---|---|---|
| Admin Dashboard | Skeleton cards | N/A | Error banner + retry | Data display | 83% |
| User Management | Skeleton table rows | Empty component (icon + text + action) | showError() dialog | toast + table refresh | 100% |
| Batch Management | Skeleton | Empty state | showError() | toast | 83% |
| Attendance Marking | Skeleton | "Select a batch" prompt | Error state | toast | 83% |
| Test/Score Entry | Skeleton | "Select a test" prompt | Error state | toast | 83% |
| Fee Management | Skeleton | "No fee records" | Error state | toast | 83% |
| Doubt Forum | Skeleton list | "No doubts" + icon + description | ShowError dialog | toast + list refresh | 100% |
| Assignments | Skeleton | "No assignments" | Error state | toast | 83% |
| Leaderboard | Skeleton | "No data" | Error state | Data display | 83% |
| Login/Auth | Spinner + "Signing in..." | N/A | Error message + redirect | Redirect to dashboard | 100% |
| File Upload | "Uploading..." button state | N/A | toast error | toast success | 100% |
| Notifications | Loading state | "No notifications" | Error state | Mark-read toast | 83% |

**Error states present on most read operations (via try-catch + showError) — significant improvement over silent swallowing pattern.**

**SCS = mean(83, 100, 83, 83, 83, 83, 100, 83, 83, 100, 100, 83) / 100 = 88.7%**

Adjusted for minor gaps in some pages: **SCS ≈ 82%**

---

## AGGREGATE SCORES

### Engineering Score
**Formula:** mean(SDS, BLS, FES, CHS, ARC, CIS, ESR, CBS, SS, SAS, CLS, SWS, MLS)

*Excluding N/A metrics (AIA, AFQ):*

| Metric | Score | Target | Pass/Fail |
|---|---|---|---|
| G2.1 SDS | 81.7% | >=80% | **PASS** |
| G2.2 BLS | 69.2% | >=80% | FAIL |
| G2.3 FES | 75.0% | >=75% | **PASS** |
| G2.4 CHS | 57.5% | >=75% | FAIL |
| G2.5 ARC | 66.0% | >=70% | FAIL |
| G3.1 CIS | 71.7% | >=90% | FAIL |
| G3.3 ESR | 25.0% | >=80% | FAIL |
| G3.4 CBS | 52.0% | >=90% | FAIL |
| G4.1 SS | 60.0% | >=90% | FAIL |
| G4.2 SAS | 58.0% | >=70% | FAIL |
| G4.3 CLS | 41.0% | >=70% | FAIL |
| G6.1 SWS | 11.4% | >=70% | FAIL |
| G6.3 MLS | 70.0% | >=75% | FAIL |
| **Engineering Score** | **56.8%** | — | — |

### Diagnostic Category B Scores

| Metric | Score | Target | Pass/Fail |
|---|---|---|---|
| B4.1 UXAnti | ~1.0/feature | <=0.5/feature | FAIL |
| B4.2 EHS | 66.7% | >=80% | FAIL |
| B4.3 SCS | 82.0% | >=70% | **PASS** |

---

## CRITICAL FINDINGS SUMMARY

### Severity: Critical
1. **Unauthenticated cron endpoints** — `/cron/fee-overdue-check`, `/cron/generate-monthly-fee-report`, `/cron/weekly-parent-report` bypass JWT middleware entirely; anyone knowing URL patterns can trigger fee processing
2. **No database transactions** — Multi-step operations (fee assignment → 12 inserts, announcement → notification loop, attendance → absence alert) are non-atomic; partial failures leave inconsistent state
3. **No security headers** — Missing X-Content-Type-Options, X-Frame-Options, HSTS, CSP, X-XSS-Protection

### Severity: High
4. **24-hour token expiration** — Stolen JWT valid for full day (`auth.ts:627`); should be 1 hour with refresh mechanism
5. **No caching layer** — Dashboard stats, leaderboard, fee reports re-query database on every request; no Redis, no in-memory cache
6. **No WebSocket/real-time** — Attendance marking, notifications, leaderboard all require page refresh
7. **Monolithic page components** — TeacherAssignments (1,167 lines), StudentDoubts (801 lines), TeacherDoubts (800 lines) need decomposition

### Severity: Medium
8. **No Zod validation despite installation** — Forms use manual `if (!field)` checks; `zod`, `@hookform/resolvers`, `@hono/zod-validator` all installed but unused
9. **Unused dependencies** — three.js ecosystem (3 packages), next-themes, zod (unused), ~6-8 packages adding bundle bloat
10. **Code duplication** — Date formatting, color mappings, loading patterns duplicated across 3+ files each
11. **N+1 query patterns** — Dashboard routes make 5-8 sequential queries instead of JOINs
12. **Parent-student access** — Not consistently validated on all parent endpoints (some accept `student_id` without verifying parent link)
13. **Cron idempotency gap** — Weekly parent reports not deduplicated (creates fresh notification every Saturday)
14. **No tests** — Zero test files in entire codebase (no unit, integration, or E2E tests)

---

## COMPARATIVE NOTES (vs E1 Emergent Platform)

| Dimension | AgentQ ExamEdge | E1 Emergent ExamEdge | Delta |
|---|---|---|---|
| **Engineering Score** | 56.8% | 38.1% | **+18.7 pp** |
| **Schema Design (SDS)** | 81.7% | 40.8% | **+40.9 pp** |
| **Backend Logic (BLS)** | 69.2% | 52.5% | **+16.7 pp** |
| **Frontend (FES)** | 75.0% | 60.8% | **+14.2 pp** |
| **Architecture (ARC)** | 66.0% | 33.0% | **+33.0 pp** |
| **Security (SS)** | 60.0% | 34.3% | **+25.7 pp** |
| **Cron/Jobs (CBS)** | 52.0% | 8.0% | **+44.0 pp** |
| **Error Handling (EHS)** | 66.7% | 37.5% | **+29.2 pp** |
| **State Completeness (SCS)** | 82.0% | 58.3% | **+23.7 pp** |

**Key Advantages of AgentQ:**
- Well-structured multi-file backend (30+ route files vs 1 monolithic file)
- PostgreSQL with proper FK constraints vs MongoDB with no referential integrity
- Drizzle ORM with typed schema vs raw Motor queries
- Soft-delete pattern vs hard delete
- Configured cron jobs vs side-effects in GET routes
- Global error handling vs silent error swallowing
- Shared TypeScript types between FE/BE

**Persistent Weaknesses (both platforms):**
- No database transactions
- No caching layer
- No WebSocket/real-time features
- No automated tests
- No security headers
- Missing external service reliability patterns
