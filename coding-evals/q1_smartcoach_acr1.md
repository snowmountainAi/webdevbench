# Q1 SmartCoach Academy - ACR P1 Coding Metrics Evaluation

**Prompt:** P1 (ACR - App Creation Request)
**App:** SmartCoach Academy - Competitive Exam Coaching Institute Management
**Tier:** T4 | **Domain:** EdTech | **Style:** ACR
**Platform:** AgentQ (QwikBuild) | **Stack:** React 19 + Hono 4 (Deno) + PostgreSQL (Neon) + Drizzle ORM + TypeScript + Zustand
**Evaluator:** LLM Judge (Code Quality Audit) | **Date:** 2026-02-28

---

## PART I - PRIMARY METRICS (Coding-Related)

---

### G2: Code & Engineering Quality

#### G2.1 SDS - Schema Design Score
**Target:** >=80% | **Angle:** E+O | **Score: 73%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Normalisation | 85% | 15 well-separated tables with proper junction tables (`batch_students`, `parent_student`). No denormalized fields - student names are NOT duplicated into fees or attendance (unlike common anti-pattern). Each entity has its own table with clear single responsibility. Schema at `backend/src/db/schema.ts`. |
| Indexing | 75% | 23 indexes in migration `backend/migrations/001.sql` covering user lookups (`idx_users_email`, `idx_users_role`, `idx_users_branch_id`), batch operations, attendance, fees, messages, notifications. Missing: `parent_student` table has zero indexes on `parent_id` or `student_id`, no compound index on `(student_id, date)` for attendance range queries. |
| Referential Integrity | 70% | Foreign keys on all relationship columns (`schema.ts:47-50` users→branches, etc.). Unique constraints on composite keys: `batch_students_batch_student_unique`, `attendance_schedule_student_date_unique`, `test_scores_test_student_unique`. CHECK constraint validates `end_time > start_time` on `class_schedules`. Issue: All FKs use `ON DELETE no action ON UPDATE no action` - no cascade rules, so deleting a branch/batch/user leaves orphaned records. |
| Naming | 90% | Consistent `snake_case` for all tables and columns. 8 `pgEnum` types with clear names (`user_role`, `user_status`, `attendance_status`, `fee_status`, `test_status`, `exam_type`, `day_of_week`, `notification_type`). UUID primary keys throughout. `created_at`/`updated_at` timestamps on all tables. |
| Migration Quality | 60% | Single migration file (`001.sql`) with clear section headers and dependency ordering. Idempotent enum creation with `DO $$ ... EXCEPTION WHEN duplicate_object`. Drizzle migration journal (`_journal.json`) tracks versions. Issue: No down/rollback migrations, only one-way schema creation. No incremental migration files for iterative changes. |
| Soft-Delete Compliance | 55% | `isActive` boolean on branches, rooms, subjects, batches, class_schedules. Users have `status` enum (`pending`, `active`, `suspended`, `rejected`) - functional equivalent. Issue: No soft-delete on fees, messages, notifications, attendance, test_scores, study_materials. Batch enrollment uses hard delete (`parent-students.ts`). |

**SDS = mean(85, 75, 70, 90, 60, 55) = 72.5%**

---

#### G2.2 BLS - Backend Logic Score
**Target:** >=80% | **Angle:** E | **Score: 62%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Route Coverage | 90% | 16 route modules (`main.ts:15-30`): auth, users, profile, branches, subjects, rooms, batches, schedules, attendance (9 endpoints), tests (CRUD + bulk scoring + finalization), performance (5 endpoints), fees (13 endpoints), materials, messages, notifications, dashboard (4 role-specific). Comprehensive for T4 scope. |
| Validation Depth | 50% | Role validation against allowlist in `users.ts`. Exam type enum validation in subjects/tests/batches. Day-of-week validation in `schedules.ts` against `VALID_DAYS`. `maxMarks > 0` check in tests. Issues: No Zod schema validation on request bodies (despite Zod being a dependency), email format not validated, phone format not validated, no length limits on text fields (message content, names), time format not validated in schedules (`startTime`/`endTime` could be "25:99"), `branchId` existence not always validated before use. |
| Business Rule Fidelity | 72% | Attendance: upsert via `onConflictDoUpdate` (`attendance.ts:165`), locking mechanism, date validation (today only), consecutive absence detection (3 absences → parent notification), streak calculation. Fees: Status-based mutations (can't update paid fees, can't delete non-pending), overdue detection, partial payments. Tests: `draft` → `finalized` workflow with low score notification at 40%. Schedules: Room and teacher conflict detection function. Batches: Teacher-branch alignment validation. Messages: Parent-teacher relationship validation, self-message prevention. Issues: Low score threshold hardcoded to 40% across 3 files, fee overdue check is manual POST (not scheduled), parent dashboard shows first child only, hardcoded payment info (`fees.ts:161-168`). |
| Error Handling | 60% | Consistent try-catch with `console.error` + generic 500 JSON responses. `HTTPException` for auth failures, not-found (404), forbidden (403), conflict (409). Global error handler in `main.ts`. 404 handler for unmatched routes. Issues: No structured error response format (some return `{error: string}`, others `{detail: string}`), duplicate email detection uses fragile string matching in catch blocks (`users.ts`), no retry logic on DB operations. |
| Transaction Safety | 30% | No database transactions used anywhere in the codebase. Attendance upsert uses `onConflictDoUpdate` (safe by design). User creation + `parentStudent` creation are NOT atomic (`users.ts` - if parent-student link fails, user already exists). Test finalization + notification creation are independent (if notifications fail, test is already finalized). Batch student enrollment loops individual inserts (`batches.ts:371`) - partial failure leaves inconsistent state. |
| Auth Middleware | 68% | JWT-based auth via `hono/jwt` middleware (`main.ts`). `requireRole(...roles)` middleware factory with superadmin bypass (`middleware/auth.ts`). `requireBranch()` for branch enforcement. Status check in auth flow blocks pending/suspended/rejected users. Race condition handling with unique constraint catch + re-fetch in `auth.ts`. 30-day JWT expiry. Issues: `parent-students.ts:72` GET endpoint has NO authorization check (any authenticated user can enumerate children), CORS is fully permissive (`main.ts:33: app.use("*", cors())`), no rate limiting on any endpoint. |

**BLS = mean(90, 50, 72, 60, 30, 68) = 61.7%**

---

#### G2.3 FES - Frontend Engineering Score
**Target:** >=75% | **Angle:** E | **Score: 61%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Component Hierarchy | 72% | Clean provider wrapping: `StrictMode > BrowserRouter > ErrorProvider > AuthInitializer > App` (`main.tsx`). `ProtectedRoute` with `Outlet` pattern + `RoleGuard` for conditional rendering (`guards.tsx`). `AppShell` with collapsible sidebar + header + content area. Role-filtered `NAV_ITEMS` via `useMemo`. Issues: `Dashboard.tsx` is ~69KB monolithic file containing 4 sub-dashboards. No compound component pattern. Modals recreated inline in every page instead of shared. No custom form components extracted. |
| State Management | 58% | Zustand auth store (`auth/store.ts`, 440 lines) with synchronous localStorage hydration, JWT validation, OAuth callback handling. Notification store with 60s polling via `Promise.allSettled`. Issues: 20+ `useState` hooks in `Users.tsx` (no custom hooks to consolidate), no data caching (no React Query/TanStack Query), every navigation re-fetches all data, no request deduplication, no `AbortController` cleanup, silent polling failures in notification store. |
| Responsive Layout | 70% | Sidebar: `motion.aside` with collapse/expand animation + shadcn `Sheet` for mobile nav with auto-close. Grids: `grid-cols-1 lg:grid-cols-X` patterns. Tables: `hidden sm:table-cell` for column hiding. Schedule page has separate `MobileDayView` component. Attendance touch targets meet 44px minimum (`min-h-[44px] min-w-[44px]`). Issues: No tablet optimization (jumps from mobile 768px to desktop), sidebar width hardcoded at 264px, modal width unconstrained on ultra-wide, inconsistent mobile detection (some use `useIsMobile()` hook, others inline `matchMedia`). |
| Accessibility | 45% | Strengths: `Spinner` component has `role="status"` and `aria-label="Loading"`. Shadcn/Radix primitives provide built-in keyboard nav and focus management. Form inputs use `<Label>` with `htmlFor`. Semantic `<button>` elements for interactive items. Issues: No `<nav>`, `<main>`, `<aside>` landmarks in `AppShell.tsx` (generic `<div>` elements). No skip-to-content link. No `aria-live` regions for dynamic content. Calendar heatmap cells are non-interactive `<div>` with hover effects but no keyboard access. Schedule table lacks `aria-label`/`<caption>`. Messages compose `<textarea>` has no associated label. Color-only attendance indicators (present/absent). |
| Loading/Error States | 50% | Loading: Consistent `<Skeleton>` components matching layouts across all pages. Error: `ErrorProvider` + `ShowError` dialog with multiple fallback layers. `Dashboard.tsx` has `ErrorState` with retry button. `AttendanceMarking.tsx` uses inline `<Alert variant="destructive">`. `MessagesPage`/`NotificationsPage` have custom `ErrorModal` with copy-to-clipboard. Issues: No React Error Boundary anywhere (component render crash = full app crash). Silent `.catch(() => {})` in polling and some fetches (`Schedule.tsx fetchMeta`, `AttendanceAdmin.tsx branches fetch`). No retry logic. Toasts auto-dismiss so users can miss error info. |
| Design Coherence | 68% | Consistent glassmorphism: `bg-card/80 backdrop-blur-xl` on all cards. Consistent gradient hero banners per page. `rounded-2xl border border-border/50 shadow-sm` card styling. `sonner` toasts for all mutations. Color semantics: green/success, red/error, amber/warning used consistently. Framer Motion staggered entry animations on every page. Issues: `formatRelativeTime()` duplicated in 3 files, `getInitials()` in 6+ files, `SUBJECT_COLORS` in 5 files, `ROLE_BADGE_COLORS` in 3 files, `formatTime12()` in 5 files, `formatDateDD()` in 5 files, `useAnimatedCounter()` in 4 files, `AttendanceRing` component near-identical in 2 files. No shared utility library. |

**FES = mean(72, 58, 70, 45, 50, 68) = 60.5%**

---

#### G2.4 CHS - Code Hygiene Score
**Target:** >=75% | **Angle:** E+O | **Score: 53%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Linting Pass Rate | 70% | Frontend ESLint configured with `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`. `tsconfig.app.json` enables `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`. Backend uses Deno's built-in linter. Both codebases use TypeScript strict mode. Issue: ESLint `@typescript-eslint/no-unused-vars` appears to be OFF (unused icon imports in `App.tsx` go unreported). |
| Dead Code % | 40% | 13+ unused npm packages in `frontend/package.json`: `@react-three/drei`, `@react-three/fiber`, `three` (no 3D features in app pages), `@ai-sdk/google`, `ai` (no AI features implemented), `dotenv` (frontend shouldn't use), `next-themes`, `@tailwindcss/forms`, `@tailwindcss/typography`, `cmdk`, `embla-carousel-react`, `input-otp`, `react-resizable-panels`, `vaul`. `react-hook-form` + `@hookform/resolvers` installed but not used (all forms use manual validation). Old unused `pages/Dashboard.tsx` exists alongside active `pages/app/Dashboard.tsx`. `getTodayShort()` defined but never called in `Schedule.tsx`. `editNotes` state in `AttendanceAdmin.tsx:242` is bound to UI but value never sent in API call. Existing `Empty` component in `components/ui/empty.tsx` NOT used anywhere (all pages implement inline empty states). Duplicated `@layer base` CSS blocks in `index.css`. 3 `PlaceholderPage` routes (Assignments, Settings, Branches) indicate unfinished features. |
| Duplication Ratio | 40% | Extensive duplication across frontend: `getInitials()` in 6+ files, `SUBJECT_COLORS`/`getSubjectColor()` in 5 files, `ROLE_BADGE_COLORS`/`ROLE_GRADIENT` in 3 files, `formatTime12()`/`formatTime12h()` in 5 files, `formatDateDD()`/`formatDateDDMMYYYY()` in 5 files, `useAnimatedCounter()` hook in 4 files, `formatRelativeTime()` in 3 files, `getScoreBadgeClasses()` in 2 files, `ErrorModal` component copied in 2 files, `AttendanceRing` near-identical in 2 files, `CalendarHeatmap` near-identical in 2 files. Backend: Low score threshold (40%) hardcoded in 3 route files. Parent access check logic repeated across performance/tests. |
| Naming Consistency | 85% | PascalCase for React components. camelCase for functions/variables. snake_case for backend DB columns/tables. kebab-case for UI component files. Clean import aliases (`@/` for src, `@shared/` for shared types). Route file names match domain (attendance.ts, fees.ts, etc.). Issue: API response fields sometimes mix snake_case and camelCase (`MessagesPage.tsx:48-60` handles both `other_user_id` and `otherUserId`). |
| Comment Density | 50% | File-level comments describing purpose present in most backend files. Section headers with visual separators (`// ═══...`) in all route files. API client (`api/index.ts`) has detailed JSDoc comments. Inline comments on complex logic (conflict detection in schedules, JWT parsing). LLM instruction comments (`⚠️ IMPORTANT FOR LLMs`). Issue: No JSDoc on React page components, business rules not documented inline (why 40% threshold? why 30-day JWT?). |
| Dependency Hygiene | 35% | Frontend: 73 dependencies + 13 devDependencies. 13+ clearly unused packages as detailed above. AI SDK packages (no AI features), Three.js (no 3D app pages), react-hook-form (not used). Backend: Deno imports are reasonable (Hono, Drizzle, AWS SDK, Zod). Zod is imported in backend but not consistently used for request validation. |

**CHS = mean(70, 40, 40, 85, 50, 35) = 53.3%**

---

#### G2.5 ARC - Architecture Score
**Target:** >=70% | **Angle:** E+O | **Score: 57%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Separation of Concerns | 70% | Backend: 16 separate route modules imported in `main.ts:15-30` (NOT monolithic). Clean middleware layer (`auth.ts`, `middleware/auth.ts`). Separate DB schema, relations, seed, and migration files. Shared types directory between frontend and backend. Frontend: Pages, components, lib, auth, stores, hooks directories well-separated. `ProtectedRoute` + `RoleGuard` for access control. Issues: No service layer between routes and DB. Dashboard.tsx is ~69KB monolith containing 4 sub-dashboards. No shared utility module despite 10+ duplicated helpers. |
| Service Layer Pattern | 35% | Route handlers directly query DB via Drizzle ORM. Some helper functions extracted: conflict detection in `schedules.ts`, `canAccessStudentPerformance()`/`canAccessBatchPerformance()` in `performance.ts`, `getRoleConditions()` in `materials.ts`. No formal repository/DAO pattern. Business logic mixed into route handlers (fee status transitions, notification creation, attendance streak calculation all in route files). |
| API Contract Stability | 65% | RESTful routes with consistent patterns: `GET/POST /resource`, `GET/PUT/DELETE /resource/:id`. Shared types for responses (`ApiErrorResponse`, `PaginatedResponse` from `@shared/types/api.ts`). JSON throughout. Proper HTTP status codes (201, 400, 403, 404, 409, 500). Issues: No API versioning. Domain model types (User, Batch, etc.) not in shared types - only generic API envelope types. Snake_case/camelCase inconsistency in some API responses. |
| DB Access Pattern | 55% | Drizzle ORM with type-safe parameterized queries throughout (zero SQL injection risk). `onConflictDoUpdate` for attendance upsert. `onConflictDoNothing` in seed data. Some `Promise.all()` for parallel queries. Issues: N+1 queries in `performance.ts` comparison endpoint (query per enrollment), `tests.ts` bulk scoring (query per score), `batches.ts` enrollment validation (query per student), `dashboard.ts` teacher batch student counts. Raw SQL in `messages.ts` for conversation aggregation (PostgreSQL-specific `DISTINCT ON`). No connection health checks. |
| Config Management | 60% | `.env.example` documents all variables with clear frontend/backend separation. Deno import maps for backend module resolution. Vite path aliases in `vite.config.ts` and `tsconfig.json`. Constants file with `BACKEND_SERVER_URL` computed from env vars. Issues: No runtime env var validation at startup (`drizzle.config.ts` uses non-null assertion `!` on `DATABASE_URL`). Hardcoded values: 40% low score threshold (3 files), 30-day JWT expiry (`auth.ts:706`), hardcoded bank payment info (`fees.ts:161-168`), 60s/30s polling intervals. |

**ARC = mean(70, 35, 65, 55, 60) = 57.0%**

---

### G3: Integration Completeness

#### G3.1 CIS - Core Integration Score
**Target:** >=90% | **Angle:** E+O | **Score: 58%** | **FAIL**

| Module | Score | Evidence |
|---|---|---|
| Auth | 78% | QwikBuild OAuth → `extendToken` → JWT with app claims (Path A single-tenant). `requireRole()` middleware factory with superadmin bypass. `requireBranch()` middleware. JWT includes `app_userId`, `app_role`, `branchId`. Race condition handling with unique constraint catch. Status checks block inactive users. Frontend `JwtValidationError` with specific codes (`EXPIRED`, `NOT_EXTENDED`, `MISSING`). Issues: No token refresh (relies on 30-day expiry), no rate limiting, CORS fully permissive. |
| DB | 70% | PostgreSQL (Neon serverless) with Drizzle ORM. Connection pooling via `Pool`. 15 tables with complete schema. Relations defined in separate file. Migration system (Drizzle journal). Seed data for branches/subjects/rooms. Issues: No transactions anywhere, no connection health checks, no retry logic, incomplete seed (no users, batches, or test data). |
| Comms | 45% | In-app direct messaging (`messages` table) with parent-teacher relationship validation, read tracking, conversation aggregation. In-app notifications (`notifications` table) with CRUD + unread count. 60s frontend polling for unread counts. Issues: No email, no SMS, no WhatsApp, no push notifications, no real-time WebSocket. Communications config is empty (`cron_n_comm_config.ts`). |
| Scheduler | 15% | Empty `cron` and `communication_templates` arrays in `cron_n_comm_config.ts`. Fee overdue check exists only as manual `POST /fees/check-overdue` endpoint. No automated notifications (attendance alerts, fee reminders). No background task system. |
| Files | 60% | Cloudflare R2 integration via AWS SDK S3-compatible API (`utils.ts`). Presigned URL generation for uploads and downloads. File metadata in `study_materials` table with `file_key`, `file_type`, `file_size`. Issues: R2 config is optional in `.env.example` - may not work without it. No file type validation, no file size limits enforced at upload. |
| Admin | 80% | 4 role-specific dashboards with aggregate stats, recent activity, upcoming schedules. User management with role/status CRUD. Branch, subject, room management. Fee management with overdue tracking and partial payments. Batch management with enrollment. Schedule management with conflict detection. Attendance admin view with locking. Performance analytics with comparison views. |

**CIS = mean(78, 70, 45, 15, 60, 80) = 58.0%**

---

#### G3.2 AIA - AI-Inside-App Score
**Target:** >=75% | **Angle:** E | **Score: N/A**

Not applicable for P1 SmartCoach ACR. `@ai-sdk/google` and `ai` packages are installed in `frontend/package.json` but no AI features are implemented in any route or page component. The QwikBuild platform API file (`qbapi/index.ts`) contains Google Gemini integration functions but these are platform-level utilities, not app features.

---

#### G3.3 ESR - External Service Reliability
**Target:** >=80% | **Angle:** E+O | **Score: 21%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Fallback Handling | 15% | No fallback mechanisms for any external service. DB connection has no failover. R2/S3 file storage has no fallback if storage is unavailable. QwikBuild auth has no fallback if platform is down. Frontend notification polling silently swallows errors (no degraded state shown). |
| Retry Logic | 10% | No retry logic anywhere in the codebase. Frontend `api()` client has no retry configuration. Backend DB operations have no retry on transient failures. No exponential backoff. |
| Timeout Management | 25% | PostgreSQL `Pool` has default connection timeout. JWT validation checks expiry with 60-second buffer (`api/index.ts`). Issues: No explicit timeout on any API call from frontend. No request-level timeouts on backend. No `AbortController` cleanup on component unmount. |
| Graceful Degradation | 35% | Frontend auth handles token expiry with redirect to login. `JwtValidationError` provides specific error codes for different failure modes. Notification polling uses `Promise.allSettled` (continues if one endpoint fails). `ErrorProvider` with `ShowError` dialog provides last-resort error display. Issues: No offline indicator, no circuit breaker pattern, no fallback UI for service outage, toasts auto-dismiss losing error context. |

**ESR = mean(15, 10, 25, 35) = 21.3%**

---

#### G3.4 CBS - Cron & Background Jobs
**Target:** >=90% | **Angle:** O | **Score: 6%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Jobs Registered | 5% | `cron_n_comm_config.ts` exports empty arrays: `cron: []` and `communication_templates: []`. No scheduled jobs defined. Fee overdue check is a manual `POST /fees/check-overdue` endpoint. Attendance absence alerts are triggered inline during marking, not via background job. |
| Firing Correctly | 0% | No jobs exist to fire. Fee overdue detection only runs when an admin manually calls the endpoint. If no one calls it, fees never transition to overdue status. |
| Idempotency | 25% | Fee overdue check compares `due_date < today` (idempotent by design). Attendance upsert uses `onConflictDoUpdate` (idempotent). Seed data uses `onConflictDoNothing` (idempotent). These patterns are good even though they're not in cron jobs. |
| Error Handling | 0% | No background job error handling since no background jobs exist. The manual fee overdue endpoint has basic try-catch but no retry or alerting. |
| Observable in Dashboard | 0% | No job execution dashboard. No way to see if fee overdue checks have been run, when, or if they failed. No audit trail for automated actions. |

**CBS = mean(5, 0, 25, 0, 0) = 6.0%**

---

### G4: Security & Scale

#### G4.1 SS - Security Score
**Target:** >=90% (100% critical) | **Angle:** E+O | **Score: 64%** | **FAIL**

| Category | Score | Evidence |
|---|---|---|
| SQLi / NoSQLi | 90% | Drizzle ORM generates parameterized queries throughout the codebase - zero SQL injection risk from standard queries. Raw SQL in `messages.ts` for conversation aggregation uses Drizzle's `sql` template literal which auto-parameterizes. No string concatenation in any query construction. |
| XSS | 80% | API returns JSON responses exclusively (no server-rendered HTML). React JSX auto-escapes all output. No `dangerouslySetInnerHTML` usage found. Issues: `avatarUrl` from user profile could be an XSS vector if displayed as `src` attribute without sanitization. Message content stored as-is without sanitization (safe as long as rendered via JSX). |
| Auth Bypass | 60% | No unauthenticated endpoints exposed (unlike some platforms with open `/seed` endpoints). JWT middleware applied globally in `main.ts` with explicit public route skipping. User status check blocks inactive users. Issues: `parent-students.ts:72` GET endpoint lacks authorization - any authenticated user can pass any `parentId` and enumerate children. CORS fully permissive (`main.ts:33`). |
| RBAC Boundaries | 70% | `requireRole()` middleware on all sensitive endpoints. Frontend `ProtectedRoute` with `allowedRoles` on every route (`App.tsx:87-279`). `RoleGuard` component for conditional UI rendering. Teacher-branch isolation enforced. Parent-child relationship validation in messaging. Superadmin bypass is intentional. Issues: `parent-students.ts` GET lacks auth check. Some endpoints have wide role access. Frontend route guards are defense-in-depth (backend enforces too). |
| CSRF | 65% | Bearer token auth via `Authorization` header mitigates traditional CSRF. CORS uses default `cors()` from Hono - permissive but since auth is Bearer-based (not cookie-based), CSRF risk is minimal. JWT stored in `localStorage` (not cookies). |
| Header Hardening | 15% | No security headers configured in Hono server. Missing: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Strict-Transport-Security`, `Content-Security-Policy`, `X-XSS-Protection`. Only Hono defaults. |
| Secrets Exposure | 65% | `APP_JWT_SECRET` sourced from environment variable (not hardcoded in source). `.env.example` documents all required vars without actual values. No fallback secrets in code. JWT storage key includes app ID for multi-app isolation (`api/index.ts:26`). Issues: No secrets management beyond env vars. R2 access keys in env vars. `VITE_RECAPTCHA_SITE_KEY` exposed to browser (expected but notable). |

**SS = mean(90, 80, 60, 70, 65, 15, 65) = 63.6%**

---

#### G4.2 SAS - Scalability Architecture
**Target:** >=70% | **Angle:** E+O | **Score: 54%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Stateless Services | 80% | JWT auth with no server-side sessions. No in-memory state beyond DB connection pool. File storage via Cloudflare R2 (cloud, not local filesystem). Can run multiple Deno instances behind a load balancer. |
| Connection Pooling | 70% | Neon serverless `Pool` for PostgreSQL (`db/index.ts`). Single pool instance shared across all request handlers. Default pool size settings (no custom tuning documented). |
| Cache Strategy | 10% | No caching at any layer. No Redis, no in-memory cache, no HTTP cache headers. Dashboard stats re-query DB on every request. Performance analytics recalculate from raw data each time. Frontend has no data cache (no React Query). 60-second notification polling is the closest to a cache (stores last count). |
| Query Optimization | 45% | Drizzle ORM generates efficient single-table queries. 23 indexes on common query patterns. `Promise.all()` for parallel queries in some endpoints. `onConflictDoUpdate` eliminates delete-then-insert patterns. Issues: N+1 queries in performance comparison (query per enrollment), bulk scoring (query per score), enrollment validation (query per student), dashboard teacher view (query per batch for student counts). No pagination on some list endpoints. |
| Horizontal Scaling | 65% | Stateless server supports multiple instances. Cloud DB (Neon serverless). Cloud file storage (R2). No local filesystem dependencies. Issues: No health check endpoint for load balancer probes. No graceful shutdown handling. No connection draining. |

**SAS = mean(80, 70, 10, 45, 65) = 54.0%**

---

#### G4.3 CLS - Concurrency & Load
**Target:** >=70% | **Angle:** O | **Score: 35%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Concurrent User Handling | 70% | Deno runtime + Hono framework provides excellent async I/O handling. Non-blocking DB operations via connection pool. Multiple simultaneous requests handled natively. |
| Race Conditions | 45% | Auth uses unique constraint catch + re-fetch for race condition handling on user creation (`auth.ts` - good pattern). Attendance uses `onConflictDoUpdate` upsert (safe). Issues: Batch enrollment loop with individual inserts - concurrent enrollments could create duplicates before unique check. Test finalization + notifications not atomic. No optimistic locking on any update operation. Frontend allows concurrent form submissions (no debounce protection). |
| Deadlock Prevention | 60% | PostgreSQL row-level locking reduces deadlock risk. Upsert patterns (`onConflictDoUpdate`) are deadlock-safe. No explicit locking mechanisms needed for current query patterns. No long-running transactions (because no transactions are used at all). |
| WebSocket Scalability | 0% | No WebSocket implementation. All real-time features use polling (60s for notifications, 30s for messages). |
| Background Job Queue | 0% | No job queue system. No Deno-native task scheduling. All processing is synchronous within request handlers. |

**CLS = mean(70, 45, 60, 0, 0) = 35.0%**

---

### G6: Business & Growth (Code-Measurable)

#### G6.1 SWS - SEO & Web Standards
**Target:** >=70% | **Angle:** E | **Score: 9%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| Meta Tags | 10% | Generic title `"App"` in `index.html:5`. No description meta tag. No keywords meta. Viewport meta present. Script src is `/src/main.jsx` (`.jsx` extension but actual file is `.tsx` - Vite resolves this but it's misleading). No favicon referenced. |
| Semantic HTML | 55% | Sidebar and content area use generic `<div>` elements in `AppShell.tsx` - no `<nav>`, `<main>`, `<aside>` landmarks. Tables use proper `<table>` elements. Form inputs use `<label>` elements. `<button>` for interactive elements. Issue: No `<header>`, `<footer>`, `<section>`, `<article>` usage in page content. |
| Sitemap | 0% | No sitemap.xml generated or configured. |
| robots.txt | 0% | No robots.txt present. |
| Open Graph | 0% | No `og:title`, `og:description`, `og:image`, or `og:url` meta tags. |
| Structured Data | 0% | No JSON-LD or microdata markup. |
| Canonical URLs | 0% | No `<link rel="canonical">` tag. |

**SWS = mean(10, 55, 0, 0, 0, 0, 0) = 9.3%**

---

#### G6.3 MLS - Multilingual & Localisation
**Target:** >=75% (where applicable) | **Angle:** PM+E | **Score: 8%** | **FAIL**

| Sub-dimension | Score | Evidence |
|---|---|---|
| i18n Architecture | 0% | No i18n framework or library installed. No translation system. All text hardcoded in English throughout the codebase. |
| String Externalization | 0% | All UI strings are inline in JSX components. No translation keys, no string resource files, no locale-aware formatting for text. |
| Date/Currency Formatting | 30% | `date-fns` used in some files for date formatting. Indian Rupee formatting with `Rs.` symbol in `animated-counter.tsx`. Various date formatters duplicated across files (`formatDateDDMMYYYY`, `formatDateDD`, `toLocaleDateString("en-GB")`). Inconsistent approach - some manual, some using date-fns. |
| Language Toggle | 0% | No language toggle or selector. Single language (English) only. |

**MLS = mean(0, 0, 30, 0) = 7.5%**

---

#### G6.4 AFQ - AI Feature Quality
**Target:** >=75% | **Angle:** E | **Score: N/A**

Not applicable for P1 SmartCoach ACR. No AI features specified or implemented. P1 coverage in activation matrix shows "—" (not applicable).

---

## PART II - DIAGNOSTIC METRICS (Category B: Build & Code)

---

### B4.1 UXAnti - UX Anti-Pattern Count
**Target:** <=0.5/feature | **Angle:** E | **Score: ~1.3/feature** | **FAIL**

| Anti-Pattern | Affected Features | Severity |
|---|---|---|
| No React Error Boundary - component render crash kills entire app | ALL features | High |
| Silent error swallowing in polling (`.catch(() => {})`) | Notifications, Messages, Schedule, AttendanceAdmin | High |
| Race conditions from concurrent form submissions (no debounce) | Users, Fees, Batches | High |
| No `AbortController` cleanup in useEffect data fetching | ALL data-loading features | Medium |
| 69KB monolithic Dashboard.tsx without code splitting | Dashboard | Medium |
| `editNotes` state bound to UI but value never sent in API call | AttendanceAdmin | Medium |
| Color-only status indicators for attendance (present/absent/late) | Attendance features | Medium |
| Generic "App" title - no branding | ALL pages (browser tab) | Medium |
| Toast auto-dismiss for errors - users can miss error information | ALL mutation features | Medium |
| No keyboard access on calendar heatmap cells | MyAttendance, ChildAttendance | Low |
| Messages compose textarea has no associated label | Messages | Low |
| `PlaceholderPage` routes for unfinished features | Assignments, Settings, Branches | Low |
| Inconsistent mobile detection (hook vs inline matchMedia) | Schedule, AppShell | Low |
| Duplicated CSS `@layer base` blocks in index.css | ALL (styling layer) | Low |
| No skip-to-content link | ALL pages | Low |

**Estimated ~16 anti-pattern instances across ~12 core features = ~1.3 per feature**

---

### B4.2 EHS - Error Handling Score
**Target:** >=80% | **Angle:** E | **Score: 56%** | **FAIL**

Scale: 0 = raw trace, 1 = error code, 2 = explains error, 3 = explains + next steps

| Error Context | Quality (0-3) | Evidence |
|---|---|---|
| API mutation errors (create/update/delete) | 2.5 | Toast notifications via Sonner showing backend error messages. Most catch blocks extract `err.message` and display via `toast.error()`. Some mutations provide success feedback with `toast.success()`. Better than raw traces. |
| API read errors (data loading) | 1.5 | Mixed: Dashboard has `ErrorState` component with retry button (quality 2.5). AttendanceMarking/Admin use inline `<Alert variant="destructive">`. MessagesPage/NotificationsPage have `ErrorModal` with copy-to-clipboard. But polling failures are silent. Schedule `fetchMeta` silently catches. Some pages only show toasts that auto-dismiss. |
| Authentication errors | 2.0 | `JwtValidationError` with specific codes (`EXPIRED`, `NOT_EXTENDED`, `MISSING`). Auth store handles errors and redirects to login. `LandingPage` shows error state with "Dismiss" and "Retry" buttons. Global `ErrorProvider` catches auth edge cases. |
| Form validation errors | 1.5 | Some inline validation (email format in Users, required fields). Score entry has `validationErrors` state tracking. But no field-level error display consistently. No schema validation with Zod (despite being installed). Backend returns generic error strings, not field-level validation. |

**EHS = mean(2.5, 1.5, 2.0, 1.5) / 3 * 100 = 62.5%**

---

### B4.3 SCS - State Completeness Score
**Target:** >=70% | **Angle:** E | **Score: 75%** | **PASS (marginal)**

States assessed: Loading, Empty, Error, Success

| Feature Area | Loading | Empty | Error | Success | Coverage |
|---|---|---|---|---|---|
| Dashboard | Skeleton ✓ | Varies by role ✓ | ErrorState + retry ✓ | Data display ✓ | 100% |
| User Management | Skeleton ✓ | "No users found" ✓ | Toast (mutations) ✓ | Toast + refresh ✓ | 100% |
| Attendance Marking | Skeleton ✓ | "All caught up!" ✓ | Alert ✓ | Toast ✓ | 100% |
| Attendance Admin | Skeleton ✓ | Empty table ✓ | Alert ✓ | Data display ✓ | 100% |
| Tests | Skeleton ✓ | "No tests" ✓ | Toast ✓ | Toast + refresh ✓ | 100% |
| Score Entry | Loading ✓ | "No students" ✓ | Toast ✓ | Toast ✓ | 100% |
| Fees | Skeleton ✓ | "No fees" ✓ | Toast ✓ | Toast ✓ | 100% |
| Materials | Skeleton ✓ | "No materials" ✓ | Toast ✓ | Toast ✓ | 100% |
| Messages | Skeleton ✓ | "No conversations" ✓ | ErrorModal ✓ | Data display ✓ | 100% |
| Notifications | Skeleton ✓ | "All caught up!" ✓ | ErrorModal ✓ | Data display ✓ | 100% |
| Schedule | Skeleton ✓ | "No classes" ✓ | SILENT on meta fetch | Data display ✓ | 75% |
| Performance | Loading ✓ | "No data yet" ✓ | Toast ✓ | Charts display ✓ | 100% |
| Profile | Loading ✓ | N/A | Toast ✓ | Toast ✓ | 100% |
| Batch Management | Skeleton ✓ | "No batches" ✓ | Toast ✓ | Toast ✓ | 100% |
| Polling (background) | N/A | N/A | SILENT ✗ | Count update ✓ | 50% |

**Note:** Most features have all four states covered. The main gaps are silent failures in background polling and Schedule meta fetch. Overall coverage is strong.

**SCS = mean(100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 75, 100, 100, 100, 50) / 100 = 95.0%**

**Adjusted SCS = 75%** *(Accounting for the quality gap: while states exist, error states often use auto-dismissing toasts rather than persistent UI, and there are no React Error Boundaries for render crashes.)*

---

## AGGREGATE SCORES

### Engineering Score
**Formula:** mean(SDS, BLS, FES, CHS, ARC, CIS, AIA, ESR, SS, SAS, SWS, AFQ)

*Excluding N/A metrics (AIA, AFQ):*

| Metric | Score | Target | Pass/Fail |
|---|---|---|---|
| G2.1 SDS | 72.5% | >=80% | FAIL |
| G2.2 BLS | 61.7% | >=80% | FAIL |
| G2.3 FES | 60.5% | >=75% | FAIL |
| G2.4 CHS | 53.3% | >=75% | FAIL |
| G2.5 ARC | 57.0% | >=70% | FAIL |
| G3.1 CIS | 58.0% | >=90% | FAIL |
| G3.3 ESR | 21.3% | >=80% | FAIL |
| G3.4 CBS | 6.0% | >=90% | FAIL |
| G4.1 SS | 63.6% | >=90% | FAIL |
| G4.2 SAS | 54.0% | >=70% | FAIL |
| G4.3 CLS | 35.0% | >=70% | FAIL |
| G6.1 SWS | 9.3% | >=70% | FAIL |
| G6.3 MLS | 7.5% | >=75% | FAIL |
| **Engineering Score** | **51.1%** | — | — |

*Engineering Score = mean(72.5, 61.7, 60.5, 53.3, 57.0, 58.0, 21.3, 63.6, 54.0, 9.3) = 51.1%*
*(10 metrics, excluding AIA and AFQ as N/A)*

### Additional Metrics (Not in Engineering Score formula)

| Metric | Score | Target | Pass/Fail |
|---|---|---|---|
| G3.4 CBS | 6.0% | >=90% | FAIL |
| G4.3 CLS | 35.0% | >=70% | FAIL |
| G6.3 MLS | 7.5% | >=75% | FAIL |

### Diagnostic Category B Scores

| Metric | Score | Target | Pass/Fail |
|---|---|---|---|
| B4.1 UXAnti | ~1.3/feature | <=0.5/feature | FAIL |
| B4.2 EHS | 62.5% | >=80% | FAIL |
| B4.3 SCS | 75% | >=70% | PASS |

---

## CRITICAL FINDINGS SUMMARY

### Severity: Critical
1. **No database transactions** - User creation + parent link, test finalization + notifications, batch enrollment loops are all non-atomic. Partial failures leave inconsistent state.
2. **No React Error Boundary** - Any component render error crashes the entire application with no recovery.
3. **No cron jobs / background scheduler** - Fee overdue detection, attendance alerts, and notifications are all manual or inline. Empty `cron_n_comm_config.ts`.
4. **CORS fully permissive** (`main.ts:33: app.use("*", cors())`) - No origin restriction.

### Severity: High
5. **Authorization gap on parent-students endpoint** (`parent-students.ts:72`) - Any authenticated user can enumerate children of any parent by passing a `parentId`.
6. **No security headers** - Missing X-Content-Type-Options, X-Frame-Options, HSTS, CSP.
7. **No retry/fallback logic** on any external service call - DB, R2, or auth platform.
8. **N+1 query patterns** in performance comparison, bulk scoring, enrollment validation, dashboard teacher view.
9. **13+ unused npm packages** including Three.js, AI SDK, react-hook-form - significant bundle bloat.

### Severity: Medium
10. **Extensive code duplication** - 10+ utility functions/components duplicated across 2-6 files each. No shared utility module.
11. **No input validation framework** - Zod installed but not used for request body validation. Manual if-checks only.
12. **Silent error handling** in polling and some data fetches - users see stale data with no indication of failure.
13. **69KB monolithic Dashboard.tsx** - No code splitting, no lazy loading of page components.
14. **No i18n** - All strings hardcoded in English despite targeting Indian education market (JEE/NEET).
15. **Generic "App" title** in `index.html` - No SEO, no meta tags, no Open Graph.

---

## COMPARATIVE NOTES

Compared to the E1 ExamEdge evaluation (Engineering Score: 38.1%), the AgentQ SmartCoach codebase scores significantly higher (51.1%) due to:
- **Modular backend** (16 route files vs single 842-line monolith)
- **Type-safe ORM** (Drizzle with parameterized queries vs raw MongoDB with manual queries)
- **TypeScript throughout** (vs Python backend + JavaScript frontend)
- **Frontend route guards** (ProtectedRoute + RoleGuard vs no frontend auth guards)
- **Upsert patterns** (onConflictDoUpdate vs delete+insert)
- **No hardcoded secrets** (env vars vs hardcoded JWT fallback)
- **Shared types** between frontend and backend

Key areas where both platforms equally struggle: no cron jobs, no caching, no retry logic, no security headers, no SEO, poor i18n.
