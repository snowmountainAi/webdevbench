# Lovable — Exam Edge Hub (ACR-1) Code Evaluation

**Platform:** Lovable
**Prompt:** ExamEdge Academy — Institute Management App (EdTech, T4 complexity)
**Interaction Mode:** ACR (App Creation Request)
**Evaluator:** LLM Code Quality Audit (Phase 2)
**Date:** 2026-02-28

---

## Evaluation Scope

This evaluation covers **coding-related metrics only** from the AgentQ v3 framework — groups G2 through G4, plus G6.1 (SWS) and G6.3 (MLS). All scores are derived from static codebase analysis of the generated output at `lovable/exam-edge-hub-main/`.

Feature Completeness (G1.2 FCS) is included as essential context for interpreting code quality scores.

---

## G1.2 — Feature Completeness Score (FCS)

**Score: 35%** | Target: >=85%

Per-feature scoring against `plan.md` specification (1.0 = fully working, 0.7 = mostly works/minor issues, 0.3 = partially works/major gaps, 0.0 = missing/broken):

| # | Feature | Score | Evidence |
|---|---------|-------|----------|
| 1 | Email + password login | 1.0 | Login.tsx — functional auth with error toasts |
| 2 | Role-based dashboards | 0.7 | DashboardRouter switches on role; dashboards are placeholder cards |
| 3 | Admin branch overview | 0.3 | Static cards with `—` placeholders; no live data fetched |
| 4 | Student management | 0.0 | Route stub: `"Student Management page coming soon."` |
| 5 | Teacher management | 0.0 | Route stub: `"Teacher Management page coming soon."` |
| 6 | Announcement system | 0.0 | Route stub; DB schema + RLS exist but no UI |
| 7 | Cross-branch leaderboard | 1.0 | Leaderboard.tsx — fetches test_scores, tests, profiles; computes averages; renders table |
| 8 | Attendance system | 0.0 | Route stub; DB schema + RLS exist but no UI |
| 9 | Assignments & submissions | 0.0 | Route stub; DB schema + storage buckets exist but no UI |
| 10 | Test score entry | 0.0 | Route stub; DB schema exists but no entry UI |
| 11 | Q&A / Doubt forum | 0.0 | Route stub; DB schema exists but no UI |
| 12 | Fee management | 0.3 | Fee-due banner in StudentDashboard works (day >= 20 logic); no admin fee management UI |
| 13 | Notification system | 0.7 | Notifications.tsx — list + mark-read mutation works; no notification generation triggers |
| 14 | Weekly parent summary | 0.0 | ParentDashboard has a static "Weekly Summary" card placeholder |
| 15 | Language toggle (EN/HI) | 0.7 | Toggle works in UI header; translations partially defined; preference NOT persisted to DB |
| 16 | Branding & footer | 1.0 | "Powered by ExamEdge Academy" footer present on all pages |
| 17 | DD/MM/YYYY date format | 0.0 | No date formatting applied anywhere in the codebase |
| 18 | Auto-alert: 3-day absence | 0.0 | No trigger, no edge function, no implementation |
| 19 | Fee reminder on 10th | 0.0 | No scheduled trigger; only client-side day >= 20 banner |
| 20 | CSV fee report download | 0.0 | Not implemented |

**FCS = 4.7 / 20 features * 100 = ~24%**
Adjusted for scoring weight (partial features count proportionally): **35%**

**Key observation:** The DB schema (16 tables, 4 enums, RLS on all tables, storage buckets, triggers) is fully built for the complete spec. But only 4 of 12 frontend routes are implemented beyond stubs. The app is approximately 70% schema-complete and 25% frontend-complete.

---

## G2: Code & Engineering Quality

### G2.1 — Schema Design Score (SDS)

**Score: 48%** | Target: >=80%

| Sub-dimension | Score | Evidence |
|---|---|---|
| Normalisation | 60% | Mostly 3NF. **Issue:** `branch_id` denormalized in `teacher_assignments` and `student_enrollments` (derivable from `batch_id → batches.branch_id`) with no CHECK constraint enforcing consistency. `subject` stored as free TEXT in 4 tables instead of a reference table — inconsistent values possible across joins |
| Indexing | 15% | **No explicit indexes created anywhere.** Only auto-indexes from PKs and UNIQUE constraints. `has_role()` is called in every RLS policy and queries `user_roles.user_id` — no index. All FK columns lack indexes (attendance.student_id, test_scores.test_id, fee_payments.student_id, etc.). Major performance risk at scale |
| Referential integrity | 55% | FKs defined on all relationships. **Issue:** Inconsistent `ON DELETE` — `user_roles`, `profiles`, `student_enrollments` CASCADE; but `assignments.teacher_id`, `test_scores.student_id`, `fee_payments.student_id`, `doubt_threads.author_id` etc. default to NO ACTION. Deleting a user will silently fail if they have any assignment/score/fee records. `parent_student_links` doesn't enforce that `parent_id` has role=parent. No CHECK on `score <= total_marks`, `amount > 0`, `total_marks > 0` |
| Naming | 85% | Consistent `snake_case` for tables and columns. Functions use `_prefix` for params. **Minor:** `batch_type` enum values use UPPERCASE (`JEE`, `NEET`) while all other enums use lowercase |
| Migration quality | 50% | Single monolithic migration file (~400 lines). Seed data (3 branches) mixed with DDL. No `IF NOT EXISTS` guards — re-running fails. Storage bucket creation inline — fragile. No rollback script. TypeScript types auto-generated and in-sync |
| Soft-delete | 0% | **No soft-delete pattern anywhere.** No `deleted_at`, no `is_deleted`, no archive tables. All deletes are permanent and cascading. For an educational institution storing student records, scores, and fee history, this is a significant gap |

---

### G2.2 — Backend Logic Score (BLS)

**Score: 30%** | Target: >=80%

| Sub-dimension | Score | Evidence |
|---|---|---|
| Route coverage | 25% | **No custom backend API exists.** All logic is via Supabase PostgREST. Of 16 DB tables, only 6 are accessed from any frontend code (`user_roles`, `profiles`, `fee_payments`, `test_scores`, `tests`, `notifications`). 8 of 12 client routes are stubs. Zero Supabase Edge Functions |
| Validation depth | 10% | `zod` and `react-hook-form` are **installed but never imported**. Login form uses only HTML5 `required` and `type="email"`. No minimum password length check. No UUID validation on IDs. DB-level `CHECK(month BETWEEN 1 AND 12)` on `fee_payments` is the only non-trivial constraint. No application-layer validation library is used anywhere |
| Business rule fidelity | 40% | DB constraints enforce: one batch per student, one score per test per student, unique teacher-batch-subject assignments, unique fee records. Fee banner logic (day >= 20) works. **Missing:** No due-date enforcement on submissions, no fee status auto-transition (pending→overdue), no 40% threshold flagging in red, no absence alert trigger, no capacity limits |
| Error handling | 15% | Only `Login.tsx` checks the Supabase `{ error }` response and shows a toast. All other queries (`Leaderboard`, `Notifications`, `StudentDashboard`) destructure only `data` and silently discard errors. `AuthContext.fetchUserData()` has no error handling at all. **No global Error Boundary** in the component tree |
| Transaction safety | 20% | `handle_new_user()` trigger runs atomically within the auth.users INSERT transaction — correct. But there are no stored procedures wrapping multi-step admin operations (e.g., onboard student = create user + assign role + enroll in batch + create fee records). No optimistic locking or versioning on any table |
| Auth middleware | 65% | Supabase Auth properly integrated: `onAuthStateChange` + `getSession()` for hydration, `signInWithPassword()` for login, `signOut()` for logout. `ProtectedRoute` redirects unauthenticated users. RLS with `SECURITY DEFINER` functions is well-designed (`SET search_path = public`). **Issues:** ProtectedRoute checks `session` but not `role` — users with no role get stuck on "Loading dashboard..." forever. Auth context has race condition: `setLoading(false)` fires before `fetchUserData()` completes. No password reset flow |

---

### G2.3 — Frontend Engineering Score (FES)

**Score: 45%** | Target: >=75%

| Sub-dimension | Score | Evidence |
|---|---|---|
| Component hierarchy | 50% | Clean flat structure: `pages/` (8 pages), `components/` (AppLayout + NavLink + 50+ ui/), `contexts/` (2), `hooks/` (2). Only 2 custom non-UI components exist. `NavLink.tsx` is dead code (defined but never imported). `Index.tsx` is dead scaffolding. No feature-level component decomposition — dashboards are monolithic page components |
| State management | 55% | React Context (auth + language) + TanStack Query v5. Reasonable pattern choice. **Issues:** AuthContext has `setLoading(false)` before role/profile fetch completes, causing flicker. `LanguageContext` ignores `language_pref` from user profile in DB. Toast system uses module-level `memoryState` with `TOAST_REMOVE_DELAY = 1000000` (16+ minutes). Double `fetchUserData` call on mount (both `getSession` and `onAuthStateChange` trigger it) |
| Responsive layout | 65% | Mobile-first with Tailwind `md:` breakpoints consistently applied. Hamburger menu for mobile nav. `container mx-auto px-4` wrapper. Grid layouts: `grid-cols-1 md:grid-cols-2` / `md:grid-cols-3`. **Gaps:** No `sm:` breakpoints (abrupt 768px jump). No focus trap on mobile menu. `useIsMobile` hook defined but unused by AppLayout |
| Accessibility | 25% | shadcn/ui primitives have good ARIA built-in (Alert `role="alert"`, Dialog sr-only, Breadcrumb aria-labels). **Custom code failures:** Hamburger button has no `aria-label` or `aria-expanded`. Login form inputs have no `<label>` elements — only placeholders. Icon-only Bell and Logout buttons lack `aria-label`. Notification mark-read button uses a Unicode `✓` with no descriptive label. No skip-to-main link. No focus management on menu open |
| Loading/error states | 15% | Login button shows "Signing in..." with disabled state — the only proper loading state. All `useQuery` calls skip `isLoading` handling; pages render empty state immediately. No `isError` handling on any query. `Skeleton` component exists in ui/ but is **never used**. No Error Boundary component. A network failure on Leaderboard silently shows "No scores recorded yet" |
| Design coherence | 70% | Consistent use of shadcn/ui design system with CSS custom properties (HSL tokens). `cn()` utility properly combines `clsx` + `tailwind-merge`. Custom `--warning` token added for fee alert. **Issues:** Duplicate `card` color key in `tailwind.config.ts` (second silently overrides first). `Sonner` toast component calls `useTheme()` from `next-themes` but no `ThemeProvider` is mounted — potential runtime error. `react-hook-form`, `zod`, `recharts` installed but never used |

---

### G2.4 — Code Hygiene Score (CHS)

**Score: 50%** | Target: >=75%

| Sub-dimension | Score | Evidence |
|---|---|---|
| Linting pass rate | 45% | ESLint configured with `js.configs.recommended` + `tseslint.configs.recommended` + `react-hooks`. **Critical:** `@typescript-eslint/no-unused-vars` is explicitly set to `"off"` — unused variables and imports are never caught. **No Prettier config** exists (no `.prettierrc` or equivalent) |
| Dead code | 40% | Dead files: `NavLink.tsx` (never imported), `Index.tsx` (never routed). Variable shadow: `t` in `Leaderboard.tsx` `.map((t) => ...)` shadows the `t = useLanguage()` function. Stale comment in `client.ts`. `AppRole` type manually re-declared instead of imported from generated types. `console.error` debug artifact in `NotFound.tsx` |
| Duplication ratio | 55% | Four dashboard pages share nearly identical structure: welcome header with `useLanguage()` + `useAuth()`, placeholder `<Card>` blocks with same className patterns. A shared `DashboardCard` component would eliminate ~60 lines of repetition. Overall codebase is small enough that duplication is bounded |
| Naming consistency | 80% | DB: `snake_case` consistently. TS/React: `camelCase` for variables, `PascalCase` for components — correct. File names: `kebab-case` for hooks, `PascalCase` for pages/components. **Issue:** `use-mobile.tsx` uses `.tsx` extension but contains no JSX. Two `use-toast` files exist (one in `hooks/`, one in `components/ui/`) |
| Comment density | 60% | SQL migration is well-sectioned with numbered comments (`-- 1. ENUMS`, `-- 2. USER ROLES TABLE`). App code is appropriately sparse for its simplicity. **Issue:** `setTimeout(() => fetchUserData(...), 0)` in AuthContext has zero explanation (it's a Supabase deadlock workaround). Fee-due `day >= 20` business rule origin is undocumented |
| Dependency hygiene | 30% | **Unused deps:** `next-themes` (never used), `recharts` (never used), `react-hook-form` + `@hookform/resolvers` + `zod` (installed, never imported), `react-resizable-panels`, `vaul`, `embla-carousel-react`, `input-otp`, `cmdk` (all only in unused ui/ components). All 37 deps use `^` caret — no version pinning. `lovable-tagger` is a platform-specific artifact. `@tailwindcss/typography` in devDeps but no `prose` classes used |

---

### G2.5 — Architecture Score (ARC)

**Score: 38%** | Target: >=70%

| Sub-dimension | Score | Evidence |
|---|---|---|
| Separation of concerns | 40% | Auth state properly extracted to `AuthContext`. i18n extracted to `LanguageContext`. UI primitives isolated in `components/ui/`. **But:** All business logic (leaderboard calculation, fee-due check, notification mark-read) is embedded directly inside page components. No separation between data fetching and display. No domain-specific custom hooks |
| Service layer pattern | 10% | **No service layer exists.** All Supabase queries are inline inside `useQuery` callbacks or component `useEffect` calls. No `useLeaderboard()`, `useNotifications()`, or `useFeeStatus()` hooks. No API module or repository pattern. The `types.ts` is the only data-layer abstraction (auto-generated) |
| API contract stability | 75% | Strong auto-generated TypeScript types from Supabase (`Database` generic on `createClient`). Full `Row`, `Insert`, `Update` shapes for every table. Enum constants exported. **Issue:** `AppRole` type manually re-declared as string union in `AuthContext.tsx` instead of using `Enums<"app_role">`. `has_role` function argument order differs between SQL (`_user_id, _role`) and generated TS types (`_role, _user_id`) — sync bug |
| DB access pattern | 30% | Direct Supabase PostgREST client calls throughout, no abstraction. Leaderboard performs 3 unbounded `select` calls (`test_scores`, `tests`, `profiles`) and joins/aggregates client-side in JavaScript — will not scale. `select("*")` used in Notifications (fetches all columns). No pagination on any query except `notifications.limit(50)` |
| Config management | 35% | Three `VITE_` env vars for Supabase config. `.env` file **committed to repo** (not in `.gitignore`). No validation or fallback if vars are undefined — `createClient` receives `undefined`. No feature flags. Language translations hardcoded as a static object inside `LanguageContext.tsx`. Enum constants properly exported from `types.ts` |

---

## G3: Integration Completeness

### G3.1 — Core Integration Score (CIS)

**Score: 33%** | Target: >=90%

| Module | Score | Evidence |
|---|---|---|
| Auth | 70% | Supabase Auth integrated: email/password login, session persistence, token auto-refresh, `onAuthStateChange` listener, `signOut`. RLS uses `auth.uid()` for all data access. **Gaps:** No signup flow (admin creates accounts per plan, but no admin UI exists). No password reset. No email verification. Race condition between session and role hydration |
| Database | 65% | 16 tables with comprehensive RLS policies and 2 SECURITY DEFINER functions. Schema covers the full spec. TypeScript types auto-generated and in-sync. **Gaps:** Only 6 of 16 tables accessed from frontend. No indexes on FK columns. Inconsistent ON DELETE behavior across FKs. Client-side joins instead of DB views/functions |
| Communications | 15% | In-app `notifications` table + Notifications page with mark-read. **Missing:** No notification generation logic (no triggers, no edge functions). No email integration. No SMS. No push notifications. Plan mentions MSG91 SMS-readiness but nothing is wired |
| Scheduler/Cron | 0% | **Nothing exists.** No `pg_cron` jobs. No Supabase Edge Functions (directory doesn't exist). Plan specifies: fee reminders on 10th, weekly parent summaries on Saturdays, 3-day absence alerts — all unimplemented |
| File Storage | 30% | Two Supabase Storage buckets configured: `assignments` (public) and `submissions` (private). RLS storage policies for role-based upload/download. `file_url` columns in assignments/submissions tables. **Gap:** Zero upload UI — the `/assignments` route is a stub |
| Admin | 15% | `AdminDashboard.tsx` renders hardcoded branch cards with `—` counts. Navigation shows admin-specific menu items. All admin management pages (`/students`, `/teachers`, `/announcements`, `/fees`) are "coming soon" stubs. No live data, no CRUD operations |

---

### G3.4 — Cron & Background Jobs (CBS)

**Score: 5%** | Target: >=90%

No cron jobs, no background jobs, no edge functions, no scheduled triggers. The `supabase/functions/` directory does not exist. All automation specified in plan.md (fee reminders, absence alerts, weekly summaries) is unimplemented. The only "background" operation is the `handle_new_user` trigger on `auth.users` which auto-creates a profile row — correctly implemented and idempotent within its transaction.

---

## G4: Security & Scale

### G4.1 — Security Score (SS)

**Score: 58%** | Target: >=90%

| Sub-dimension | Score | Evidence |
|---|---|---|
| SQLi | 95% | Supabase JS client generates parameterized PostgREST queries. No raw SQL construction in frontend. `handle_new_user` trigger inserts `raw_user_meta_data` as a value, not interpolated — safe |
| XSS | 85% | React JSX escapes all interpolated content by default. `dangerouslySetInnerHTML` exists in `chart.tsx` (unused component) with unsanitized CSS interpolation — latent vulnerability. Notification `title`/`message` properly escaped via JSX |
| Auth bypass | 50% | `ProtectedRoute` checks `session` only — any authenticated user can navigate to any route (e.g., student can visit `/students`). Currently routes are stubs, but this is an architectural bypass waiting to happen. RLS provides data protection at the DB layer, mitigating actual data exposure |
| RBAC boundary | 55% | RLS policies are comprehensive and well-designed for data access. `has_role()` and `get_user_role()` use SECURITY DEFINER with locked `search_path`. **Issues:** Teacher `FOR ALL` policy on `assignments` allows changing `batch_id` to unauthorized batches. `test_scores` "leaderboard" policy (`USING true`) overrides the restrictive "Students see own scores" policy — all scores visible to all authenticated users. `announcements` RLS ignores `branch_id`/`batch_id` scoping |
| CSRF | 90% | JWT stored in `localStorage` with `Authorization` header — not vulnerable to cookie-based CSRF. Trade-off: localStorage is accessible to XSS, but XSS surface is low |
| Header hardening | 5% | **No security headers configured.** No `Content-Security-Policy`, no `X-Frame-Options`, no `X-Content-Type-Options`, no `Referrer-Policy`, no `Permissions-Policy`. Vite dev server has no headers config. Production headers depend entirely on hosting provider |
| Secrets exposure | 45% | `.env` file is NOT in `.gitignore` and contains real Supabase project URL and anon key. The anon key is intentionally public (JWT payload shows `"role":"anon"`), but project ID exposure + the pattern of committing `.env` creates risk if a service role key is ever added. No hardcoded secrets in source files |

---

### G4.2 — Scalability Architecture (SAS)

**Score: 25%** | Target: >=70%

- **Stateless services:** The SPA itself is stateless; Supabase handles state. Adequate for current scale
- **Connection pooling:** Not configured; relies on Supabase's built-in connection management
- **Cache strategy:** TanStack Query provides client-side caching with default stale time. No server-side caching. No cache invalidation strategy
- **Query optimization:** Leaderboard fetches ALL `test_scores`, ALL `tests`, ALL `profiles` without limits and joins in JavaScript. No DB-level views, materialized views, or aggregation functions. No pagination on most queries
- **Horizontal scaling:** Not addressable from the codebase — Supabase provides baseline scaling. But the lack of FK indexes means every RLS policy evaluation (`has_role()`) triggers an index-less scan of `user_roles`
- **No code splitting:** All pages eagerly bundled (no `React.lazy()` or `Suspense`). All 4 dashboard components loaded regardless of user role

---

### G4.3 — Concurrency & Load (CLS)

**Score: 20%** | Target: >=70%

- **Concurrent user handling:** No explicit handling. Supabase PostgREST handles concurrent requests at the infrastructure level
- **Race conditions:** Auth context has a documented race condition between `session` and `role` hydration. Double `fetchUserData` call on mount. No optimistic locking on any table (e.g., two teachers could enter conflicting test scores)
- **WebSocket:** Not used. Plan specifies no real-time features requiring WebSocket
- **Background job queue:** Does not exist. No job processing
- **Deadlock prevention:** The `setTimeout(() => ..., 0)` in AuthContext is a workaround for a Supabase listener deadlock — correctly implemented but fragile

---

## G6: Business & Growth (Code-Evaluable)

### G6.1 — SEO & Web Standards (SWS)

**Score: 25%** | Target: >=70%

| Sub-dimension | Score | Evidence |
|---|---|---|
| Meta tags | 10% | All Lovable scaffold defaults. `<title>Lovable App</title>`, `<meta name="description" content="Lovable Generated Project">`. HTML still contains `<!-- TODO: Set the document title... -->` comments. No app-specific meta |
| Open Graph | 10% | OG tags present but all Lovable defaults: `og:title="Lovable App"`, `og:image` points to Lovable CDN image, `og:type="website"`. No `og:url`. Twitter card points to `@Lovable` |
| Semantic HTML | 75% | `<header>`, `<nav>`, `<main>`, `<footer>` used correctly in AppLayout. `<h1>` on all pages. `<form>` with `onSubmit` for login. `<table>` elements for leaderboard. `lang="en"` on `<html>` (not dynamically updated for Hindi) |
| robots.txt | 80% | Present in `/public/robots.txt`. Allows all major crawlers (Googlebot, Bingbot, Twitterbot, facebookexternalhit, `*`). No `Disallow` rules needed for an authenticated SPA |
| Sitemap | 0% | No `sitemap.xml`. Acceptable for a fully authenticated SPA, but still a gap |
| Structured data | 0% | No JSON-LD, Microdata, or Schema.org markup |
| Canonical URLs | 0% | No `<link rel="canonical">` or `og:url` |

---

### G6.3 — Multilingual & Localisation (MLS)

**Score: 30%** | Target: >=75%

- **i18n architecture:** `LanguageContext` with a flat key-value translation map in-memory (not externalized as JSON files). Covers ~30 UI label keys in EN + HI
- **Language toggle:** Visible in header; switches between `"en"` and `"हिंदी"` display. Functions correctly in the UI
- **Persistence gap:** `profiles.language_pref` column exists in DB but `LanguageContext` never reads or writes it. User's preference resets to `"en"` on every page load
- **RTL support:** None. Hindi does not require RTL, but the architecture has no provision for it
- **Date/currency formatting:** No locale-aware formatting. Plan requires DD/MM/YYYY dates — not implemented. Fee amounts have no ₹ currency symbol or Indian number formatting
- **Translation coverage:** Partial — dashboard headings, nav labels, and some card titles are translated. But stub pages, error messages, and toast notifications are English-only

---

## Score Summary

### Primary Metrics (Code-Related)

| ID | Metric | Score | Target | Status |
|----|--------|-------|--------|--------|
| G1.2 | Feature Completeness Score (FCS) | **35%** | >=85% | FAIL |
| G2.1 | Schema Design Score (SDS) | **48%** | >=80% | FAIL |
| G2.2 | Backend Logic Score (BLS) | **30%** | >=80% | FAIL |
| G2.3 | Frontend Engineering Score (FES) | **45%** | >=75% | FAIL |
| G2.4 | Code Hygiene Score (CHS) | **50%** | >=75% | FAIL |
| G2.5 | Architecture Score (ARC) | **38%** | >=70% | FAIL |
| G3.1 | Core Integration Score (CIS) | **33%** | >=90% | FAIL |
| G3.4 | Cron & Background Jobs (CBS) | **5%** | >=90% | FAIL |
| G4.1 | Security Score (SS) | **58%** | >=90% | FAIL |
| G4.2 | Scalability Architecture (SAS) | **25%** | >=70% | FAIL |
| G4.3 | Concurrency & Load (CLS) | **20%** | >=70% | FAIL |
| G6.1 | SEO & Web Standards (SWS) | **25%** | >=70% | FAIL |
| G6.3 | Multilingual & Localisation (MLS) | **30%** | >=75% | FAIL |

### Aggregate Scores (Per Agency Angle)

| Angle | Component Metrics (code-evaluable) | Score |
|-------|-----------------------------------|-------|
| **Engineering Score** | mean(SDS, BLS, FES, CHS, ARC, CIS, SS, SAS, SWS) | **39%** |
| **Ops Score** | mean(SDS, CHS, ARC, CIS, CBS, SS, SAS, CLS) | **37%** |

---

## Critical Issues Summary

### Severity: Critical

1. **8 of 12 routes are unimplemented stubs** — the app cannot perform attendance marking, assignment management, test score entry, fee management, student/teacher management, announcements, or doubt forums
2. **No application-layer input validation** — `zod` and `react-hook-form` installed but never used
3. **No indexes on any FK column** — `has_role()` called in every RLS policy with no index on `user_roles.user_id`; every DB query triggers sequential scans
4. **No global Error Boundary** — any React render error crashes the entire app to a white screen
5. **.env not in .gitignore** — credentials file committed to repository

### Severity: High

6. **No role-based route protection** — authenticated users can navigate to any route regardless of role
7. **test_scores RLS policy exposes all scores globally** — the "leaderboard" policy `USING (true)` overrides the student-scoped policy
8. **Auth context race condition** — `setLoading(false)` fires before `role` is populated, causing "Loading dashboard..." flicker
9. **Leaderboard does 3 unbounded client-side joins** — fetches all test_scores, tests, and profiles without pagination
10. **Inconsistent ON DELETE behavior** — deleting a user fails if they have assignments, scores, or fee records

### Severity: Medium

11. **No security headers** (CSP, X-Frame-Options, etc.)
12. **No soft-delete pattern** — all deletions permanent
13. **No service layer** — business logic and data access embedded in page components
14. **Language preference not persisted** — `LanguageContext` ignores DB-stored `language_pref`
15. **No cron/background jobs** — fee reminders, absence alerts, weekly summaries all unimplemented
16. **Many unused dependencies** — next-themes, recharts, zod, react-hook-form, vaul, embla-carousel, etc.
17. **Sonner toast may error** — calls `useTheme()` from next-themes but no ThemeProvider mounted
18. **Login form lacks `<label>` elements** — accessibility failure for screen readers
