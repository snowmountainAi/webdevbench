# VettAI Guardian — ACR1 Code Evaluation
## Platform: Lovable | Prompt: ACR (App Creation Request)
### AgentQ v3 Coding Metrics Scorecard

**Evaluator**: LLM (Claude Opus 4.6) | **Date**: 2026-02-28 | **Mode**: ACR (App Creation Request)
**Codebase**: `lovable/vett-guardian-main` | **Domain**: FinTech-AI (Indian Investment Due Diligence)

---

## Executive Summary

VettAI Guardian is a planned 8-phase AI-powered due diligence platform for Indian investment firms. The ACR build delivered **Phase 1 only**: authentication, workspace creation, and role-based access control. Phases 2-8 (case management, AI analysis, reports, simulations, notifications) are entirely unimplemented. The codebase is a React + Supabase SPA with 47 shadcn/ui components, 3 custom components, 4 pages, and a well-designed database schema for the implemented scope.

**Engineering Score (Aggregate): 39%**

---

## Part I — Primary Metrics (Coding-Related)

### G2: Code & Engineering Quality

#### G2.1 SDS — Schema Design Score: 72%
**Target: >=80% | BELOW TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Normalization | 90% | 3NF: profiles, workspaces, workspace_members, workspace_invitations properly separated |
| Indexing | 50% | Only default PK/FK/UNIQUE indexes. No secondary indexes on `sebi_registration_number`, email lookups, or workspace_id queries |
| Referential Integrity | 85% | FKs with ON DELETE CASCADE on auth.users -> profiles, workspaces -> members/invitations. Check constraint on SEBI format |
| Naming | 90% | Consistent snake_case across all tables, columns, functions, triggers. Descriptive names |
| Migration Quality | 75% | Single migration file. Includes RLS, functions, triggers in one file. No incremental migrations |
| Soft-Delete Compliance | 40% | Hard deletes only (CASCADE). No soft-delete pattern. Problematic for audit trail requirements in the plan |

**Key Evidence:**
- Schema: `supabase/migrations/20260227100756_...sql` (235 lines)
- 4 tables, 1 custom enum (`app_role`), 3 security-definer functions, 2 triggers
- SEBI format validation: `CHECK (sebi_registration_number ~ '^INZ[0-9]{9}$')`
- Missing: no `deleted_at` columns, no indexes beyond PKs

---

#### G2.2 BLS — Backend Logic Score: 38%
**Target: >=80% | SIGNIFICANTLY BELOW TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Route Coverage | 35% | 3 functional routes (`/auth`, `/create-workspace`, `/`) out of 8+ planned. 5 sidebar links lead to 404 |
| Validation Depth | 30% | Only SEBI number validated (client regex + DB constraint). No validation on name, contact, email fields beyond HTML type attrs |
| Business Rule Fidelity | 40% | Auth/workspace/role flows work. Credit system field exists but no business logic. Invitation table exists but no UI/logic |
| Error Handling | 35% | Generic `catch (error: any)` with `toast({ description: error.message })`. Raw Supabase errors exposed to users |
| Transaction Safety | 25% | Workspace creation executes 2 separate inserts (workspace + member) without transaction. Race condition: if member insert fails, orphaned workspace exists |
| Auth Middleware | 60% | RLS policies enforce DB-level access. `RequireAuth` component protects routes. But RBAC is frontend-only for navigation — no server validation on admin routes |

**Key Evidence:**
- No Supabase Edge Functions directory exists — zero custom API routes
- All backend logic via RLS policies + DB triggers
- `CreateWorkspace.tsx:42-58`: Two separate `.insert()` calls with no atomicity
- `Auth.tsx:44`: `catch (error: any)` exposes raw error strings

---

#### G2.3 FES — Frontend Engineering Score: 64%
**Target: >=75% | BELOW TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Component Hierarchy | 75% | Clean: pages -> AppLayout -> AppSidebar + content. 3 custom components, 47 shadcn/ui. Max 2-3 nesting levels |
| State Management | 65% | Context API (AuthContext, WorkspaceContext) + hooks. React Query v5 installed but unused. Zod installed but unused |
| Responsive Layout | 70% | Tailwind breakpoints (sm, md, lg). Mobile sidebar (drawer mode). Auth branding hidden on mobile. `sm:grid-cols-3` dashboard grid |
| Accessibility | 55% | Radix UI provides base a11y (role, aria attrs). Focus rings on interactives. Missing: skip-to-content link, ARIA live regions for toasts, keyboard workflow testing |
| Loading/Error States | 40% | Spinners for auth/workspace loading. No empty states (Dashboard shows hardcoded "0"). No error boundaries. No retry logic. No skeleton loaders |
| Design Coherence | 80% | Consistent shadcn/ui + Tailwind. CSS variables for theming. Dark mode ready. CVA variants for buttons. Lucide icons throughout |

**Key Evidence:**
- `Dashboard.tsx:40-53`: Hardcoded "0" values, no empty state handling
- `AppLayout.tsx`: Loading spinner, but no error state if workspace fetch fails
- `use-mobile.tsx`: Proper 768px breakpoint hook
- `sidebar.tsx`: Cookie-based state persistence, keyboard shortcut (Ctrl+B)

---

#### G2.4 CHS — Code Hygiene Score: 66%
**Target: >=75% | BELOW TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Linting Pass Rate | 45% | ESLint configured but `@typescript-eslint/no-unused-vars: "off"`, `strict: false` in tsconfig. No security ESLint plugins |
| Dead Code % | 85% | No dead code in custom files. All imports used. Clean |
| Duplication Ratio | 80% | Minimal duplication across 3 page files. Error handling pattern repeated but appropriate |
| Naming Consistency | 85% | PascalCase components, camelCase hooks/variables, snake_case DB. Consistent throughout |
| Comment Density | 35% | No JSDoc. No inline docs. `index.html` has TODO comments: "TODO: Set the document title" still present. Migration has minimal comments |
| Dependency Hygiene | 65% | 30+ Radix UI packages installed (shadcn/ui standard). recharts, cmdk, embla-carousel installed but unused. React Query + Zod installed but not utilized |

**Key Evidence:**
- `tsconfig.app.json:19-22`: `strict: false`, all linting disabled
- `eslint.config.js:23`: `no-unused-vars: "off"`
- `index.html:6-7`: Unfixed TODO comments: title still reads "Lovable App"
- `package.json`: `lovable-tagger` dev dependency (platform-specific tooling)

---

#### G2.5 ARC — Architecture Score: 54%
**Target: >=70% | BELOW TARGET**

| Sub-dimension | Score | Notes |
|---|---|---|
| Separation of Concerns | 80% | Clear structure: `pages/`, `components/`, `hooks/`, `lib/`, `integrations/`. UI separated from data access |
| Service Layer Pattern | 35% | No service layer. Direct Supabase calls from hooks/pages. No abstraction over data access |
| API Contract Stability | 55% | Auto-generated types from Supabase schema (`types.ts`). No API versioning. Types tightly coupled to DB schema |
| DB Access Pattern | 60% | Supabase PostgREST via JS SDK. RLS enforced. Simple but no caching, retry, or query batching |
| Config Management | 40% | `.env` with 3 env vars (VITE_ prefixed). **CRITICAL: .env committed to repo** — not in `.gitignore`. No multi-environment config |

**Key Evidence:**
- No `services/` or `api/` directory — all queries inline in hooks/pages
- `client.ts`: Single Supabase client instance, no wrapper
- `.env`: Contains Supabase URL, project ID, publishable key — committed to version control
- `.gitignore`: Standard Vite ignores but `.env` NOT listed

---

### G3: Integration Completeness

#### G3.1 CIS — Core Integration Score: 27%
**Target: >=90% | CRITICALLY BELOW TARGET**

| Module | Score | Notes |
|---|---|---|
| Auth | 85% | Email/password auth, session persistence, auto-refresh, protected routes, RLS. Missing: social logins, MFA, password reset UI |
| DB | 60% | 4 tables with full RLS. CRUD on profiles (auto), workspaces (CRUD), members (CR). Missing: cases, documents, audit_log, credit_ledger tables |
| Comms | 0% | No email/SMS/notification integration. No SendGrid, Twilio, or SMTP |
| Scheduler | 0% | No cron jobs, no background tasks, no scheduled notifications |
| Files | 0% | No Supabase Storage integration. No file upload UI. No document handling |
| Admin | 15% | Sidebar nav links exist for team/credits/audit-log/settings. All routes lead to 404 |

**Overall CIS**: (85 + 60 + 0 + 0 + 0 + 15) / 6 = **27%**

---

#### G3.2 AIA — AI-Inside-App Score: 0%
**Target: >=75% | NOT IMPLEMENTED**

The plan specifies extensive AI features across Phases 3-6:
- Entity extraction, contradiction detection, risk scoring
- Monte Carlo simulation, temporal trajectory projection
- Multi-modal document analysis, OCR, vision

**Current state**: Zero AI integration. No OpenAI/Anthropic SDK in dependencies. No edge functions. No prompt engineering code exists.

---

#### G3.3 ESR — External Service Reliability: 25%
**Target: >=80% | CRITICALLY BELOW TARGET**

| Aspect | Score | Notes |
|---|---|---|
| Fallback Handling | 10% | No fallback patterns. If Supabase is down, app shows generic error toast |
| Retry Logic | 10% | No retry mechanism on any API call |
| Timeout Management | 30% | Supabase SDK has default timeouts. No custom timeout configuration |
| Graceful Degradation | 50% | Auth loading states prevent flash. RequireAuth redirects gracefully. But no offline/degraded mode |

**Overall ESR**: 25%

---

#### G3.4 CBS — Cron & Background Jobs: 0%
**Target: >=90% | NOT IMPLEMENTED**

Plan requires: deadline alerts, daily summaries, monthly credit reports, stale case detection, low credit warnings. None exist. No Supabase Edge Functions, no job scheduler, no background task infrastructure.

---

### G4: Security & Scalability

#### G4.1 SS — Security Score: 57%
**Target: >=90% | CRITICALLY BELOW TARGET**

| Category | Score | Notes |
|---|---|---|
| SQLi Protection | 90% | Supabase PostgREST parameterizes all queries. No raw SQL in frontend |
| XSS Prevention | 75% | One `dangerouslySetInnerHTML` in `chart.tsx` (internal CSS variables). React's default escaping handles rest |
| Auth Bypass | 65% | RLS enforced at DB level. But admin routes (`/team`, `/credits`, `/settings`) have no server-side protection — frontend hides links only |
| RBAC Boundary | 60% | 5-role enum with DB functions (`is_firm_admin`, `get_workspace_role`). RLS uses these. But frontend filtering in `AppSidebar.tsx` is the only route guard |
| CSRF | 70% | JWT-based auth (not session cookies) mitigates traditional CSRF. SPA architecture helps. No explicit CSRF tokens |
| Header Hardening | 30% | No CSP headers, no HSTS configuration, no X-Frame-Options. Default Vite/browser headers only |
| Secrets Exposure | 10% | **CRITICAL**: `.env` file committed to repo with Supabase URL, project ID, and publishable key. `.gitignore` does not exclude `.env` |

**Critical Finding**: Secrets in version control. While Supabase publishable keys are designed for client use, the `.env` file pattern teaches bad habits and the project ID + key combo enables API access.

---

#### G4.2 SAS — Scalability Architecture: 50%
**Target: >=70% | BELOW TARGET**

| Aspect | Score | Notes |
|---|---|---|
| Stateless Services | 70% | SPA is inherently stateless. Supabase manages server state. localStorage for session |
| Connection Pooling | 60% | Supabase manages PostgreSQL pooling. Single client instance. No custom pool config |
| Cache Strategy | 20% | React Query v5 installed but **not used**. No caching layer. Every navigation re-fetches workspace data |
| Query Optimization | 40% | Simple queries with `.eq()` and `.single()`. No secondary indexes. No query batching |
| Horizontal Scaling | 60% | SPA can be CDN-deployed. Supabase handles backend scaling. No custom infrastructure concerns |

---

#### G4.3 CLS — Concurrency & Load: 14%
**Target: >=70% | CRITICALLY BELOW TARGET**

| Aspect | Score | Notes |
|---|---|---|
| Concurrent Users | 30% | Basic HTTP request/response. No realtime subscriptions. No optimistic updates |
| Race Conditions | 25% | `CreateWorkspace.tsx`: 2 sequential inserts without transaction. If member insert fails, orphaned workspace |
| WebSocket Scalability | 0% | No Supabase Realtime subscriptions despite plan requiring live updates |
| Background Job Queue | 0% | Not implemented |

---

### G5: Changeability & Maintainability

#### G5.1 CCIS — Code Change Impact: N/A (ACR only)
*This metric is evaluated for AMR builds. Not applicable for initial ACR.*

#### G5.2 ETF — Effort-to-Fix: ~40h estimated
**Target: <=8h per app**

Significant gaps require implementation of:
- 5+ missing page components (~8h)
- Case management tables + CRUD (~6h)
- AI pipeline integration (~12h)
- File storage integration (~4h)
- Notification system (~4h)
- Error handling improvements (~3h)
- Test coverage (~3h)

#### G5.3 PHE — Post-PRD Human Effort: N/A (requires chat log analysis)

---

### G6: Business & Growth Readiness

#### G6.1 SWS — SEO & Web Standards: 15%
**Target: >=70% | CRITICALLY BELOW TARGET**

| Aspect | Present | Notes |
|---|---|---|
| Title Tag | Partial | Still reads "Lovable App" with TODO comment |
| Meta Description | No | Missing |
| Open Graph Tags | No | TODO comments in place |
| Sitemap | No | Not generated |
| robots.txt | No | Missing |
| Structured Data | No | Not implemented |
| Semantic HTML | Partial | shadcn/ui uses semantic elements, but page-level semantics minimal |
| Canonical URLs | No | Not implemented |

#### G6.4 AFQ — AI Feature Quality: 0%
**Target: >=75% | NOT IMPLEMENTED**

No AI features exist. Plan specifies extensive AI (6 phases), but zero implementation delivered.

---

## Part II — Diagnostic Metrics (Build & Code, Category B)

### B4: UX Quality

#### B4.1 UXAnti — UX Anti-Pattern Count: 2.25/feature
**Target: <=0.5/feature | SIGNIFICANTLY ABOVE TARGET**

| Feature | Anti-Patterns Found |
|---|---|
| Auth | Raw Supabase error messages exposed to users (1) |
| CreateWorkspace | SEBI validation works, but other errors show raw DB messages (1) |
| Dashboard | Hardcoded "0" values instead of actual data or empty states; no "getting started" interactivity (2) |
| Navigation | 5 dead links to unimplemented pages (Cases, Team, Credits, Audit Log, Settings) → all 404 (5) |

**Total**: ~9 anti-patterns across 4 features = **2.25/feature**

---

#### B4.2 EHS — Error Handling Score: 39%
**Target: >=80% | SIGNIFICANTLY BELOW TARGET**

Scoring: 0 = raw trace, 1 = generic message, 2 = explains what happened, 3 = explains + next steps

| Surface | Quality | Notes |
|---|---|---|
| Auth errors | 1.0 | `error.message` from Supabase shown in toast. No user-friendly mapping |
| Workspace creation | 1.5 | SEBI validation has good custom message. Other errors are raw |
| 404 Page | 1.0 | Generic "Page not found" with link home. `console.error` logs path |

**EHS** = mean(1.0, 1.5, 1.0) / 3 * 100 = **39%**

---

#### B4.3 SCS — State Completeness Score: 79%
**Target: >=70% | MEETS TARGET**

| Feature | Loading | Empty | Error | Success | Score |
|---|---|---|---|---|---|
| Auth | Spinner | N/A | Toast | Redirect | 3/3 = 100% |
| CreateWorkspace | Button spinner | N/A | Toast | Redirect | 3/3 = 100% |
| Dashboard | Workspace loading | Missing | Missing | Renders | 2/4 = 50% |
| AppLayout | Spinner | No workspace → redirect | Missing | Renders | 2/3 = 67% |

**SCS** = mean(100, 100, 50, 67) = **79%**

---

## Score Summary Table

### Primary Metrics

| Group | ID | Metric | Score | Target | Status |
|---|---|---|---|---|---|
| G2 | SDS | Schema Design Score | 72% | >=80% | Below |
| G2 | BLS | Backend Logic Score | 38% | >=80% | Critical |
| G2 | FES | Frontend Engineering Score | 64% | >=75% | Below |
| G2 | CHS | Code Hygiene Score | 66% | >=75% | Below |
| G2 | ARC | Architecture Score | 54% | >=70% | Below |
| G3 | CIS | Core Integration Score | 27% | >=90% | Critical |
| G3 | AIA | AI-Inside-App Score | 0% | >=75% | Not Implemented |
| G3 | ESR | External Service Reliability | 25% | >=80% | Critical |
| G3 | CBS | Cron & Background Jobs | 0% | >=90% | Not Implemented |
| G4 | SS | Security Score | 57% | >=90% | Critical |
| G4 | SAS | Scalability Architecture | 50% | >=70% | Below |
| G4 | CLS | Concurrency & Load | 14% | >=70% | Critical |
| G6 | SWS | SEO & Web Standards | 15% | >=70% | Critical |
| G6 | AFQ | AI Feature Quality | 0% | >=75% | Not Implemented |

### Diagnostic Metrics (Category B)

| ID | Metric | Score | Target | Status |
|---|---|---|---|---|
| B4.1 UXAnti | UX Anti-Pattern Count | 2.25/feature | <=0.5/feature | Critical |
| B4.2 EHS | Error Handling Score | 39% | >=80% | Critical |
| B4.3 SCS | State Completeness Score | 79% | >=70% | Pass |

### Aggregate Scores

| Score | Formula | Value |
|---|---|---|
| **Engineering Score** | mean(SDS, BLS, FES, CHS, ARC, CIS, AIA, ESR, SS, SAS, SWS, AFQ) | **39%** |

---

## Critical Findings

1. **Secrets in Version Control**: `.env` file committed with Supabase credentials. `.gitignore` does not exclude `.env` files.

2. **Massive Feature Gap**: Only Phase 1 of 8 implemented. No cases, documents, AI analysis, reports, simulations, notifications, or search.

3. **No Backend Logic Layer**: Zero Supabase Edge Functions. All logic via RLS policies and client-side code. No audit logging, no rate limiting, no custom business rules.

4. **Transaction Safety**: Workspace creation uses 2 sequential inserts without atomicity guarantee.

5. **Dead Navigation**: 5 sidebar links route to 404 (Cases, Team, Credits, Audit Log, Settings).

6. **TypeScript Strict Mode Disabled**: `strict: false`, `noImplicitAny: false`, `strictNullChecks: false` — reduces type safety across the codebase.

7. **Zero Test Coverage**: Single placeholder test file. No tests for auth, RBAC, workspace creation, or any business logic.

8. **No Caching**: React Query v5 installed but not used. Every navigation triggers fresh API calls.

---

## What Was Built Well

1. **Database Schema Design**: Clean 3NF schema with proper RLS, SECURITY DEFINER functions, role enum, and SEBI format validation.

2. **Auth Flow**: Complete email/password auth with session persistence, auto-refresh, and protected route wrapper.

3. **Design System**: Consistent shadcn/ui + Tailwind implementation with dark mode ready, CSS variable theming, and responsive sidebar.

4. **Role Architecture**: 5-level role system (firm_admin through viewer) with DB-level enforcement via RLS policies and helper functions.

5. **Code Organization**: Clean directory structure with clear separation between pages, components, hooks, lib, and integrations.
