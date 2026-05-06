# AGENTQ.md

This file provides guidance to Agents when working with code in this repository.

---

## Lessons Learned (Auto-Generated Rules)

- **NEVER add unused npm packages to `deno.jsonc` imports.** Packages declared in `deno.jsonc` but never imported in source files can cause Deno Deploy build failures. Only add packages you actually import. (e.g., `@composio/core` and `@composio/vercel` were declared but never used, adding unnecessary bloat.)
- **Always verify `backend/src/db/schema.ts` after auto-generation.** The `drizzle-kit pull` command can produce corrupted output, e.g., `.default(')` instead of `.default('')` for empty string defaults. A corrupted schema.ts will pass `deno check` locally but FAIL on Deno Deploy with cryptic parse errors like `Expected ',', got 'entityId'`. Always inspect the generated file for syntax issues.
- **Deno Deploy build errors may not match local `deno check` results.** The Deno Deploy isolate builder parses files differently. If deployment fails with a parse error but `deno check` passes locally, manually inspect the referenced file and line number from the deployment error message.

---

## Quick Reference for Agents

### Imports You'll Need

```typescript
// API calls and JWT handling
import { api, publicApi, extendToken, storeJwt, getStoredJwt, isJwtExpired, getPresignedUrlForUpload, getPresignedUrlForDownload } from "@/api";

// Constants
import { BACKEND_SERVER_URL, ROUTES, JWT_STORAGE_KEY } from "@/constants";

// Auth hook
import { useAuth } from "@/auth";
```

### Authentication (Automatic!)

The auth system (Zustand-based) **automatically handles token extension** on OAuth callback:

```typescript
// In your component - just use the hook
const { isAuthenticated, authState, triggerSignIn, logout } = useAuth();

// Check auth status
if (!isAuthenticated) {
  return <button onClick={() => triggerSignIn()}>Sign In</button>;
}

// Access user info
const { user, isNewUser, isLoading, error } = authState;
```

### API Calls (JWT handled automatically)

```typescript
// Protected routes - uses stored JWT automatically
const users = await api("/data/users");
const user = await api("/data/users/123");
await api("/data/users", undefined, { method: "POST", body: JSON.stringify(data) });

// Public routes - no JWT needed
const posts = await publicApi("/data/public/posts");
```

### Files to Edit

| File | Purpose |
|------|---------|
| `frontend/src/App.tsx` | UI and routes |
| `frontend/src/api/index.ts` | API functions |
| `backend/src/main.ts` | Backend routes |
| `backend/src/db/schema.ts` | Database tables |
| `backend/src/auth.ts` | Complete the auth stub |
| `backend/src/password.ts` | Password hashing (use for email/password auth) |

### Constants Quick Reference

| Constant | Use For |
|----------|---------|
| `BACKEND_SERVER_URL` | ✅ All backend API calls |
| `ROUTES` | ✅ React Router navigation |
| `JWT_STORAGE_KEY` | ✅ localStorage JWT key |
| `getOAuthUrl()` | ✅ Build sign-in URLs |

---

## Project Overview

Fullstack template: React 19 frontend + Hono backend on Deno + PostgreSQL
(Neon). Part of the QwikBuild platform. Uses Typescript.

## Technology Stack (FIXED - Do Not Change)

- **pnpm** - Package manager
- **React**: 19.x (NOT 18.x)
- **Shadcn/ui**: shadcn/ui
- **Vite**: 7.x (NOT 5.x)
- **State Management**: Zustand 5.x (NOT Redux, NOT Context API)
- **Hono**: Hono 4
- **Deno**: Deno
- **Drizzle**: Drizzle ORM
- **Database**: Neon Postgres
- **Language**: Typescript

## Template Context

**IMPORTANT**: This is a **template codebase** designed to serve as the initial
starting point for coder agents. When an agent begins working with this
template:

1. **This is a fresh starting point** - The codebase is minimal and ready for
   customization
2. **All paths are relative to the repository root** - There is no `app/`
   directory prefix
3. **The structure is production-ready** - Authentication, database, and API
   patterns are already established
4. **Agents should extend, not replace** - Build upon existing patterns rather
   than restructuring

## Full Stack Architecture

This is a full-stack template using React frontend with Hono backend running on
Deno runtime and PostgreSQL database. The project is designed for the QwikBuild
platform and includes authentication, database management, and API integration
capabilities.

## Initial Setup Workflow

When starting with this template, follow these steps in order:

### Step 1: Verify Prerequisites

- Node.js (v18+) and pnpm installed
- Deno installed and accessible
- PostgreSQL database available (local or Neon serverless)
- Git repository initialized

## Quick Start

```bash
pnpm frontend:lint  # Linting Frontend
pnpm frontend:dev   # Frontend dev server (localhost:15173)
pnpm backend:dev    # Backend dev server with hot reload
pnpm db:migrate     # Apply migrations (agents: use run_database_migration tool)
pnpm frontend:build # Frontend to dist/
pnpm backend:deploy # Deploy to Deno Deploy: Make sure to run in background so that you can capture errors. This may take 5-10 minutes
pnpm deploy:cron-and-comms    # Deploy cron jobs + SMS/email templates
```

## Structure

```
shared/types/          # Shared TypeScript types (frontend + backend)
  auth.ts              # Auth types: QwikbuildJwtPayload, AppUser, ExtendTokenResponse
  api.ts               # API types: ApiErrorResponse, PaginatedResponse, etc.
  index.ts             # Barrel export

frontend/src/
  App.tsx              # Main UI - EDIT HERE (uses React Router)
  constants.ts         # URLs, routes, JWT_STORAGE_KEY - single source of truth
  auth/index.tsx       # Auth (useAuth hook, triggerSignIn with options)
  api/index.ts         # Backend API client + JWT helpers - EDIT HERE
                       # Exports: api, extendToken, storeJwt, getStoredJwt, clearStoredJwt
  qbapi/index.ts       # QwikBuild platform utilities (AI, file upload, etc.)
  lib/utils.ts         # cn() helper for classes
  components/ui/       # shadcn components (pre-installed)
  components/          # Your custom components (includes ScrollToTop)
  pages/               # Page components (LandingPage, Dashboard)

backend/src/
  main.ts              # Routes - ADD HERE
  auth.ts              # Extend token handler - DO NOT DELETE COMMENTS
  password.ts          # Password hashing (PBKDF2) - USE for email/password auth
  db/schema.ts         # Tables - ADD HERE
  db/index.ts          # DB connection
  cron_n_comm_config.ts # Cron jobs and communication templates

backend/data/seed/     # Seed data
  seed-data.sql        # Database seed file (run via pnpm db:seed)
```

## Pre-installed shadcn Components

Component (Import): Usage

- **Button** (`@/components/ui/button`):
  `<Button variant="default">Click</Button>`
- **Input** (`@/components/ui/input`): `<Input placeholder="Email" />`
- **Label** (`@/components/ui/label`): `<Label htmlFor="email">Email</Label>`
- **Textarea** (`@/components/ui/textarea`):
  `<Textarea placeholder="Message" />`
- **Card** (`@/components/ui/card`): `<Card><CardHeader>...</CardHeader></Card>`
- **Dialog** (`@/components/ui/dialog`):
  **CRITICAL: `DialogTrigger` and `DialogContent` MUST be children of `Dialog`.**
  ```tsx
  // Trigger-based dialog (user clicks button to open)
  <Dialog>
    <DialogTrigger asChild>
      <Button>Open Dialog</Button>
    </DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Description</DialogDescription>
      </DialogHeader>
      {/* content */}
      <DialogFooter>
        <Button>Save</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  // Controlled dialog (open/close via state, no trigger needed)
  <Dialog open={isOpen} onOpenChange={setIsOpen}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Description</DialogDescription>
      </DialogHeader>
      {/* content */}
    </DialogContent>
  </Dialog>
  ```
  **Common mistake**: Using `<DialogTrigger>` outside `<Dialog>` causes:
  `Uncaught Error: DialogTrigger must be used within Dialog`
- **Select** (`@/components/ui/select`):
  `<Select><SelectTrigger>...</SelectTrigger></Select>`
- **Table** (`@/components/ui/table`):
  `<Table><TableHeader>...</TableHeader></Table>`
- **Badge** (`@/components/ui/badge`): `<Badge variant="secondary">New</Badge>`
- **Skeleton** (`@/components/ui/skeleton`):
  `<Skeleton className="h-4 w-[200px]" />`
- **Separator** (`@/components/ui/separator`): `<Separator />`

### Add More Components

```bash
pnpm dlx shadcn@latest add --yes accordion alert checkbox dropdown-menu tabs sonner
```

Full list: https://ui.shadcn.com/docs/components

---

## Architecture

### Shared Types

Types are shared between frontend and backend via the `shared/types/` directory:

```typescript
// Import in frontend
import type { QwikbuildJwtPayload, AppUser } from "@shared/types/auth.ts";
import type { ApiErrorResponse } from "@shared/types/api.ts";

// Import in backend (Deno)
import type { QwikbuildJwtPayload, AppUser } from "@shared/types/auth.ts";
import type { ApiErrorResponse } from "@shared/types/api.ts";
```

**Available shared types:**
- `QwikbuildJwtPayload` - JWT payload from QwikBuild platform (contains `email`)
- `AppUser` - App user structure (id, role)
- `ExtendTokenResponse` - Response from extend-token endpoint (may include `redirectTo`, `status` for Path B)
- `ExtendedJwtPayload` - Extended JWT with app-specific claims
- `ApiErrorResponse` - Standard error response
- `PaginatedResponse<T>` - Paginated list response
- `HealthCheckResponse` - Health check response

**⚠️ CRITICAL: Keep types in sync with backend!**
When creating/modifying API endpoints, ensure `shared/types/` definitions match the actual response shape exactly. Mismatched types cause frontend runtime errors.

### Project Structure

- `shared/types/` - Shared TypeScript types (used by both frontend and backend)
- `frontend/src/constants.ts` - All URLs and route paths (single source of truth)
- `frontend/src/App.tsx` - Main UI component with React Router (primary edit point)
- `frontend/src/auth/index.tsx` - Auth context with `useAuth()` and
  `triggerSignIn(options?)` (supports role and extraParams for onboarding)
- `frontend/src/api/index.ts` - App server API client (uses `BACKEND_SERVER_URL` from
  constants; primary edit point)
- `frontend/src/qbapi/index.ts` - QwikBuild platform utilities (AI, file upload,
  etc.; uses constants for URLs)
- `frontend/src/components/ui/` - Pre-installed shadcn components
- `backend/src/main.ts` - API routes (primary edit point)
- `backend/src/auth.ts` - Extend token handler (DO NOT delete comments)
- `backend/src/db/schema.ts` - Drizzle ORM table definitions (primary edit
  point)
- `backend/src/cron_n_comm_config.ts` - Cron jobs and communication templates

### Authentication Flow (Automatic)

The auth system (Zustand-based) **automatically handles token extension**:

1. User clicks sign-in → `triggerSignIn()` redirects to QwikBuild OAuth
2. After auth, user is redirected back with `?token=<QB_JWT>` in URL
3. **AuthInitializer automatically**:
   - Captures the QB JWT from URL
   - Calls `extendToken()` to exchange for extended JWT
   - **Path A (Simple)**: New users → redirect to `/waiting-room` (pending approval), Active users → stores the extended JWT via `storeJwt()`
   - **Path B (Complex RBAC)**: May redirect to `/onboarding` (new user) or `/waiting-room` (pending user) instead of storing token
   - **Both paths**: Only ACTIVE users get tokens - PENDING users redirect to `/waiting-room`
4. API calls via `@/api` automatically use the stored extended JWT (if available)

```typescript
// Using the auth hook in your component
import { useAuth } from "@/auth";

function MyComponent() {
  const { isAuthenticated, authState, triggerSignIn, logout } = useAuth();

  // Check loading state
  if (authState.isLoading) return <div>Loading...</div>;

  // Check for auth errors
  if (authState.error) return <div>Error: {authState.error}</div>;

  // Not authenticated - show sign in
  if (!isAuthenticated) {
    return <button onClick={() => triggerSignIn()}>Sign In</button>;
  }

  // Authenticated - show user info
  const { user, isNewUser } = authState;
  return (
    <div>
      <p>Welcome, {user?.role}!</p>
      {isNewUser && <p>Thanks for signing up!</p>}
      <button onClick={logout}>Logout</button>
    </div>
  );
}
```

**AuthState properties:**
- `jwt` - Extended JWT (null if not authenticated)
- `user` - `{ id, role }` from token extension
- `isNewUser` - True if first-time signup
- `isLoading` - True while extending token
- `error` - Error message if auth failed

**useAuth() hook returns:**
- `triggerSignIn(options?)` - Redirect to OAuth
- `logout()` - Clear JWT and log out
- `refreshToken()` - Manually refresh token before expiration
- `clearError()` - Clear error state
- `isAuthenticated` - Boolean, true if valid extended JWT exists

JWT stored in localStorage key: `JWT_STORAGE_KEY` (value: `app_jwt_{APP_ID}`)

### QwikBuild Identity Provider Auth URL

**⚠️ CRITICAL**: The sign-in URL cannot be changed. This URL is built via
`getOAuthUrl()` from `@/constants`. Use it for both sign-in and sign-up; you
can pass optional `role` and `extraParams` (e.g. for onboarding flow).

**URLs and constants:** All app and platform URLs live in
`frontend/src/constants.ts`. Import `getOAuthUrl`, `BACKEND_SERVER_URL`, `ROUTES`,
etc. from `@/constants`. Do not construct auth or API URLs manually.

**Usage in Frontend:**

- Access via `useAuth()` hook: `const { triggerSignIn } = useAuth();`
- **triggerSignIn(options?)** – optional `TriggerSignInOptions`:
  - `triggerSignIn()` – basic sign-in (no role, no extra params)
  - `triggerSignIn({ role: "regular" })` – sign-up with role
  - `triggerSignIn({ extraParams: { step: "onboarding", source: "welcome" } })` –
    pass extra query params (e.g. for onboarding flow)
  - `triggerSignIn({ role: "member", extraParams: { ref: "landing" } })` –
    role and extra params together
- The URL redirects to QwikBuild identity provider for authentication
- After successful authentication, user is redirected back to `redirect_url`
  with a `token` query parameter
- The token is automatically extracted from URL and stored in localStorage

**Building the URL directly (if needed):** Use `getOAuthUrl(redirectUrl, role?,
extraParams?)` from `@/constants`. Example:
`getOAuthUrl(location.origin, "member", { step: "onboarding" })`

**Implementation Location:**

- `frontend/src/constants.ts` – `getOAuthUrl()`, all URL constants
- `frontend/src/auth/index.tsx` – `useAuth()` hook and `AuthInitializer`
- `frontend/src/auth/store.ts` – Zustand auth store with `triggerSignIn(options?)`

### API Patterns and URLs

**Constants Quick Reference** (`frontend/src/constants.ts`):

| Constant | Use For | Example |
|----------|---------|---------|
| `BACKEND_SERVER_URL` | ✅ All backend API calls | `fetch(\`${BACKEND_SERVER_URL}/data/users\`)` |
| `ROUTES` | ✅ React Router navigation | `navigate(ROUTES.APP)` |
| `JWT_STORAGE_KEY` | ✅ localStorage JWT ops | `localStorage.getItem(JWT_STORAGE_KEY)` |
| `getOAuthUrl()` | ✅ Sign-in redirect URLs | `getOAuthUrl(location.origin, "member")` |
| `PLATFORM_*` | ❌ Internal (qbapi only) | Don't use directly |

- **App server URL:** Use `BACKEND_SERVER_URL` from `@/constants` (same as
  `${VITE_API_BASE_URL}/api/apps/v1/${VITE_APP_ID}/server`). The api client
  (`frontend/src/api/index.ts`) imports it for all server calls.
- **Frontend routing:** React Router v7; route paths are in `ROUTES` (e.g.
  `ROUTES.HOME` = `/`, `ROUTES.APP` = `/app`). Scroll to top on navigation is
  handled by `ScrollToTop` in the app.
- **Actual Deno Server URL** (deployed): May not include the `/api/` prefix;
  check deployment config.

- Protected routes require JWT; public routes use prefix `/data/public/`
- Access JWT payload in routes: `c.get("jwtPayload")`

⚠️ CRITICAL: Server URL Path Rules

- NEVER use VITE_API_BASE_URL or VITE_APP_ID directly for server or auth URLs
- ALWAYS use constants from `@/constants` (e.g. `BACKEND_SERVER_URL`, `getOAuthUrl`, `JWT_STORAGE_KEY`)
- The actual Deno server URL (set during deployment) may NOT have /api/ prefix.
  Always check the code first.

### App Server API (`frontend/src/api/index.ts`)

Import: `import { extendToken, api, storeJwt, getStoredJwt, ... } from "@/api";`

**⚠️ COMPULSORY - Authentication:**

⚠️ **CRITICAL: Determine Auth Architecture Mode First**
- **Path A (Single-Tenant)**: Default model - simple signup, no organizations
- **Path B (Multi-Tenant)**: Only if PRD explicitly requires organizations/teams/tenant isolation
- See `backend/src/auth.ts` for detailed documentation on both paths

- `/auth/extend-token` - In backend, implement this as required based on the app.
  The sample function is present in `backend/src/auth.ts`.
  
  **Path A (Simple Auth):**
  - When user not found, create user with role from Qwikbuild JWT or query param
  - If Qwikbuild JWT role is "admin", assign `superadmin` role (highest privilege)
  - **CRITICAL: All users start as PENDING and require Super Admin approval**
  - Returns `{ isNewUser: true, status: 'pending', redirectTo: '/waiting-room' }` (NO token)
  - When user exists, check status: PENDING → `/waiting-room`, ACTIVE → issue token, SUSPENDED/REJECTED → 403
  
  **Path B (Complex RBAC):**
  - When user not found, DO NOT create user - return `{ isNewUser: true, redirectTo: '/onboarding' }`
  - User creation happens in onboarding APIs with status='pending'
  - Response may omit `token` for new/pending users (they must complete onboarding or wait for approval)
  - Check user.status: PENDING → `/waiting-room`, ACTIVE → issue token, SUSPENDED/REJECTED → 403
  - **CRITICAL: All users (including org creators) start as PENDING and require admin approval**
  
  **Qwikbuild JWT Structure:**
  - JWT contains the user's `email`
  - Database uses `email` field
  - Query: `where: eq(users.email, email)`

- `extendToken(qbJwt)` - In frontend, **MUST BE CALLED** after receiving QB JWT
  from sign-in
  - Exchanges QwikBuild platform JWT for extended JWT with app-specific claims
  - **Path A**: New users return `{ isNewUser: true, status: 'pending', redirectTo: '/waiting-room' }` (NO token)
  - **Path A**: Existing users check status - PENDING → `/waiting-room`, ACTIVE → `{ token, user, isNewUser }`
  - **Path B**: May return `{ isNewUser: true, redirectTo: '/onboarding' }` or `{ status: 'pending', redirectTo: '/waiting-room' }` without token
  - **Path B**: Active users return `{ token, user, isNewUser }`
  - Handle `redirectTo` in response to navigate appropriately
  - Example:
    ```typescript
    const response = await extendToken(qbJwt);
    if (response.redirectTo) {
      // Path A (pending) or Path B (new/pending): Redirect to waiting-room or onboarding
      navigate(response.redirectTo);
    } else if (response.token) {
      // Path A or Path B (active user): Store token
      storeJwt(response.token);
      if (response.isNewUser) showOnboarding();
    }
    ```

**JWT Storage Helpers:**

- `storeJwt(token)` - Store extended JWT in localStorage
- `getStoredJwt()` - Get stored JWT from localStorage (returns null if not found)
- `clearStoredJwt()` - Remove JWT from localStorage (for logout)
- `JWT_STORAGE_KEY` - The localStorage key (`app_jwt_{APP_ID}`)

**JWT Validation Helpers:**

- `isJwtExpired(jwt, bufferSeconds?)` - Check if JWT is expired (default 60s buffer)
- `isExtendedJwt(jwt)` - Check if JWT has `app_role`/`app_userId` (is extended)
- `decodeJwt(jwt)` - Decode JWT payload (returns null if invalid)
- `getValidStoredJwt(options?)` - Get stored JWT only if valid and extended

**Core Functions:**

- `api(path, jwt?, opts)` - Generic backend API call with automatic JWT validation
  - **jwt is OPTIONAL** - if not provided, uses stored JWT from localStorage
  - **Validates stored JWT** - throws `JwtValidationError` if expired or not extended
  - Use for protected routes:
    ```typescript
    // Let it use stored JWT (recommended)
    const users = await api("/data/users");
    await api("/data/users", undefined, { method: "POST", body: JSON.stringify(data) });

    // Pass JWT explicitly if needed
    await api("/data/users", extendedJwt);
    ```

- `publicApi(path, opts)` - API calls for public routes (no JWT needed)
  ```typescript
  const posts = await publicApi("/data/public/posts");
  const item = await publicApi("/data/public/items/123");
  ```

**Error Handling:**

```typescript
import { api, JwtValidationError } from "@/api";

try {
  const data = await api("/data/users");
} catch (error) {
  if (error instanceof JwtValidationError) {
    // Handle auth errors
    if (error.code === 'EXPIRED') {
      // Token expired - redirect to sign in
    } else if (error.code === 'NOT_EXTENDED') {
      // Raw QB JWT stored - should not happen with AuthInitializer
    }
  } else {
    // Other API errors
  }
}
```

**Example Functions (customize as needed based on backend functionality):**

⚠️ **IMPORTANT**: These are example functions only. The corresponding backend routes
do NOT exist in `backend/src/main.ts` by default. You must implement the routes
before using these functions, or they will return 404 errors.

All example functions have **optional jwt parameter** - if not provided, they use stored JWT:

- `getUsers(jwt?)` - Get all users
- `getUserById(id, jwt?)` - Get user by ID
- `createUser(userData, jwt?)` - Create new user
- `updateUser(id, userData, jwt?)` - Update user
- `deleteUser(id, jwt?)` - Delete user
- `getPublicPosts()` - Get public posts (no auth)

### QB Platform Utility Functions (`frontend/src/qbapi/index.ts`)

Import: `import { createLead, ...} from "@/qbapi";`

**Core Functions:**

- `createLead(data)` - Create lead with reCAPTCHA validation

**File Upload/Download:**

⚠️ **IMPORTANT**: Presigned URL functions are in `@/api`:

- `getPresignedUrlForUpload({ jwt, fileName, contentType })` - Get upload URL (returns `{url, key}`)
  - Import from: `import { getPresignedUrlForUpload } from "@/api";`
- `getPresignedUrlForDownload({ key, jwt })` - Get download URL for file key (returns `url` string)
  - Import from: `import { getPresignedUrlForDownload } from "@/api";`
  - ⚠️ **CRITICAL**: Requires `jwt` parameter

**⚠️ CRITICAL: AI Integration is Backend-First**

AI functionality is implemented **backend-first**. The frontend calls backend API endpoints, which then use the AI SDK to communicate with the QwikBuild proxy server.

**Backend Implementation:**
- All AI operations MUST be implemented in backend API endpoints
- Use `@ai-sdk/google` and `ai` packages in backend
- AI is provided through QwikBuild proxy server: `${VITE_API_BASE_URL}/api/apps/v1/${VITE_APP_ID}/ai`
- NEVER use Google API keys directly - always use JWT tokens from Authorization header
- Frontend calls backend endpoints using `api()` function from `@/api`

**Frontend Usage:**
- Frontend calls backend AI endpoints (e.g., `POST /data/ai/generate-text`, `POST /data/ai/generate-image`)
- Do NOT call AI functions directly from frontend
- Use `api()` from `@/api` to call backend endpoints

**Media Operations (⚠️ CRITICAL):**
- When working with AI-generated media files, MUST use presigned URLs:
  - Backend: Use `getPresignedUrlForUpload` and `getPresignedUrlForDownload` from `./utils.ts`
  - Frontend: Use `getPresignedUrlForUpload` and `getPresignedUrlForDownload` from `@/api` (NOT from `@/qbapi`)
    - Import: `import { getPresignedUrlForUpload, getPresignedUrlForDownload } from "@/api";`
    - ⚠️ **CRITICAL**: `getPresignedUrlForDownload` requires `jwt` parameter: `getPresignedUrlForDownload({ key, jwt })`
- NEVER store media data directly in database
- Store ONLY the storage `key` in database

**Note:** File uploads limited to 5MB (10MB for audio). **Always use presigned URLs for media operations and save only storage keys to database.**

## 📚 Skills - Load When Needed

For detailed documentation on specific topics, **load the appropriate skill**:

| Topic | Skill | When to Load |
|-------|-------|--------------|
| **AI Integration** | `QBAIFeaturesIntegrationSDK` | Implementing AI text/image generation, document analysis, audio transcription (backend endpoints) |
| **File Storage (R2)** | `FileStorageIntegration` | Uploading/downloading files, storing user content |
| **Complex Auth/RBAC** | `ComplexAuthRBAC` | Multi-role systems, onboarding flows, admin approval |
| **Troubleshooting** | `Troubleshooting` | Debugging common errors (Deno permissions, DB connection, build errors) |

**How to load a skill:** Use `load_skill` tool with the skill name.

### Quick Summary (Details in Skills)

**AI Integration (Backend-First):**
- **Backend**: Implement AI endpoints using `@ai-sdk/google` and `ai` packages
- **Backend**: Use JWT token from Authorization header (NOT Google API keys)
- **Backend**: Use QwikBuild proxy URL: `${VITE_API_BASE_URL}/api/apps/v1/${VITE_APP_ID}/ai`
- **Backend**: For media operations, use `getPresignedUrlForUpload` and `getPresignedUrlForDownload` from `./utils.ts`
- **Frontend**: Call backend AI endpoints using `api()` from `@/api`
- **Frontend**: For media operations, use `getPresignedUrlForUpload` and `getPresignedUrlForDownload` from `@/api`
  - Import: `import { getPresignedUrlForUpload, getPresignedUrlForDownload } from "@/api";`
  - ⚠️ **CRITICAL**: `getPresignedUrlForDownload` requires `jwt` parameter: `getPresignedUrlForDownload({ key, jwt })`
- Always save only storage KEY to database, never file content
- Load `QBAIFeaturesIntegrationSDK` skill for complete examples and patterns

**File Storage (R2):**
- Backend: Use `getPresignedUrlForUpload` and `getPresignedUrlForDownload` from `./utils.ts`
- Frontend: Use `getPresignedUrlForUpload` and `getPresignedUrlForDownload` from `@/api` (NOT from `@/qbapi`)
  - Import: `import { getPresignedUrlForUpload, getPresignedUrlForDownload } from "@/api";`
  - ⚠️ **CRITICAL**: `getPresignedUrlForDownload` requires `jwt` parameter: `getPresignedUrlForDownload({ key, jwt })`
- Always save file KEY to database, never the URL or file data
- Load `FileStorageIntegration` skill for upload/download patterns

**Auth:**
- **Path A (Basic auth)**: Already configured in template (useAuth hook, extendToken). Simple signup → role assignment → PENDING → Super Admin approval → ACTIVE. No organizations. **CRITICAL: All users start as PENDING and require Super Admin approval.**
- **Path B (Complex RBAC)**: Load `ComplexAuthRBAC` skill when PRD requires organizations/multi-tenancy. Key differences:
  - Extend-token does NOT create users (returns `isNewUser: true, redirectTo: '/onboarding'`)
  - User creation in onboarding APIs (join existing org → PENDING → `/waiting-room`, or create org → PENDING → `/waiting-room`)
  - Response may omit token for new/pending users (they redirect to onboarding or waiting-room)
  - State machine: PENDING → `/waiting-room` only, ACTIVE → token, SUSPENDED/REJECTED → 403
  - **CRITICAL: All users (including org creators) start as PENDING and require admin approval**
  - **⚠️ NO INVITATION FLOW**: Users can ONLY apply to join organizations, no invitations sent

### Database

- PostgreSQL via Neon serverless
- Drizzle ORM with migrations in `backend/migrations/`
- **Critical**: Use `pgEnum` (not `enum`) from drizzle-orm/pg-core

Schema example:

```typescript
import { pgEnum, pgTable, serial, text } from "drizzle-orm/pg-core";
export const roleEnum = pgEnum("role", ["user", "superadmin"]);
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  role: roleEnum("role").default("user"),
});
```

## Auth: Extend Token Endpoint

The `/auth/extend-token` endpoint exchanges a QwikBuild JWT for an app-specific JWT.
See `backend/src/auth.ts` for the implementation stub.

⚠️ **CRITICAL: Determine Auth Architecture Mode First**
- **Path A (Single-Tenant)**: Default model - use when PRD does NOT mention organizations/teams/multi-tenancy
- **Path B (Multi-Tenant)**: Only if PRD explicitly requires organizations, teams, tenant isolation
- When Path B is required, you MUST load the skill: `auth_integration/complex_auth_rbac`

**Qwikbuild JWT Structure:**
- Contains the user's `email`
- Database uses `email` field
- Query users: `where: eq(users.email, email)`

**Path A (Simple Auth) - Quick Reference:**
- **Signin (existing user)**: Check status FIRST - PENDING → `/waiting-room`, ACTIVE → return role from database, ignores query param
- **Signup (new user)**: Uses `?role=` param or DEFAULT_ROLE, creates user with `status='pending'`
- Use `verify()` and `sign()` from `hono/jwt`
- **New users**: Return `{ isNewUser: true, status: 'pending', redirectTo: '/waiting-room' }` (NO token)
- **Active users**: Return `{ token, user: { id, role }, isNewUser }`
- **CRITICAL: All users start as PENDING and require Super Admin approval**

**Path B (Complex RBAC) - Key Differences:**
- **Extend-token does NOT create users** - new users get `{ isNewUser: true, redirectTo: '/onboarding' }`
- **User creation happens in onboarding APIs** (`/onboarding/register`, `/onboarding/create-organization`)
- **Response shape varies**: May include `redirectTo`, `status`, and may omit `token` for:
  - New users → redirect to `/onboarding`
  - Pending users → redirect to `/waiting-room` (awaiting admin approval)
- **State machine enforcement**: PENDING → `/waiting-room` only, ACTIVE → issue token, SUSPENDED/REJECTED → 403
- **Dual-path onboarding**: Users can apply to join existing org (PENDING) OR create new org (PENDING - requires Super Admin approval)
- **CRITICAL: All users (including org creators) start as PENDING and require admin approval**
- **⚠️ NO INVITATION FLOW**: Users can ONLY apply to join organizations, no invitations are sent

⚠️ **DO NOT** delete comments in `backend/src/auth.ts` - they contain essential documentation for both Path A and Path B.

## Key Conventions

### Frontend

- Import alias: `@/` maps to `frontend/src/`
- Import alias: `@shared/` maps to `shared/` (for shared types)
- Use `cn()` from `@/lib/utils.ts` for class merging
- Icons from `lucide-react`
- Add shadcn components: `pnpm dlx shadcn@latest add --yes [component]`

### Backend

- Hono middleware skips auth for `/data/public/*` and `/auth/extend-token`
- JWT validation uses `hono/jwt` with `APP_JWT_SECRET`: `verify()` to verify
  incoming tokens, `sign()` to create extended tokens
- All backend code is fully typed TypeScript

### Password-Based Auth (When Required)

**⚠️ CRITICAL: NEVER use bcrypt on Deno Deploy** — bcrypt uses Web Workers which
are NOT supported on Deno Deploy. It will crash with Internal Server Error.

A ready-to-use password utility is provided at `backend/src/password.ts`:

```typescript
import { hashPassword, verifyPassword } from "./password.ts";

// Signup: hash before storing
const passwordHash = await hashPassword(plainTextPassword);
// Store passwordHash in users.password_hash column

// Login: verify against stored hash
const isValid = await verifyPassword(plainTextPassword, storedHash);
```

**Implementation:** PBKDF2 with 100,000 iterations + SHA-256, 16-byte random salt,
`hex_salt:hex_hash` storage format, constant-time comparison. Zero external dependencies
— uses only built-in `crypto.subtle`.

When the PRD requires email/password authentication, add a `password_hash TEXT` column
to the users table and use these functions for signup/login endpoints.

### Environment Variables

Frontend (VITE_ prefix): `VITE_APP_ID`, `VITE_API_BASE_URL`,
`VITE_RECAPTCHA_SITE_KEY` Backend: `DATABASE_URL`, `APP_JWT_SECRET`

## Tech Stack (Fixed - Do Not Change)

- pnpm package manager
- React 19, Vite 7, react-router 7
- shadcn/ui + Radix UI + Tailwind CSS v4 (OKLch colors)
- Hono 4, Deno runtime (uses `hono/jwt` for JWT operations)
- Drizzle ORM, Neon PostgreSQL
- TypeScript throughout (strict mode enabled)
- Shared types between frontend and backend via `@shared/` alias

## TypeScript Configuration

### Shared Types Setup

Types are shared between frontend and backend to ensure type safety across the
full stack.

**Directory Structure:**
```
shared/
  types/
    auth.ts      # Authentication types
    api.ts       # API response types
    index.ts     # Barrel export
```

**Import Aliases:**
- Frontend: `@shared/*` → `../shared/*` (configured in `tsconfig.json` + `vite.config.ts`)
- Backend: `@shared/` → `../shared/` (configured in `deno.jsonc` imports)

**Adding New Shared Types:**
1. Create/edit files in `shared/types/`
2. Export from `shared/types/index.ts`
3. Import using `@shared/types/` in both frontend and backend

### TypeScript Configurations

**Frontend (`frontend/tsconfig.json`):**
- Strict mode enabled
- Path aliases: `@/*` for src, `@shared/*` for shared types
- Uses `tsconfig.app.json` for app code, `tsconfig.node.json` for build tools

**Backend (`backend/deno.jsonc`):**
- Deno runtime with import maps
- `@shared/` mapped to `../shared/`

**Root (`tsconfig.json`):**
- Scripts run with `tsx` (Node.js TypeScript executor)

### Database Scripts

**Database Migration workflow:**

For agents: Use the `run_database_migration` tool after writing migration SQL files. The tool handles migration execution and schema sync automatically, returning next steps on success or error.

**Database Seeding:**

- Seed file: `backend/data/seed/seed-data.sql`
- Run with: `seed_database(seed_file='backend/data/seed/seed-data.sql')` or `pnpm db:seed backend/data/seed/seed-data.sql`
- **IMPORTANT**: Always specify the seed file path. Both the tool and pnpm command require an explicit path to work.
- **Golden Rule: Seed from the root outward. Never seed children first.**
  - Order: Independent tables → First-level dependents → Junction tables
  - This prevents 90% of foreign key violation errors

## Tailwind CSS v4 Configuration (CRITICAL)

**⚠️ IMPORTANT**: This template uses **Tailwind CSS v4** with the
`@tailwindcss/vite` plugin. The configuration is DIFFERENT from Tailwind v3.

### How Tailwind v4 Works in This Template

1. **Vite Plugin**: Tailwind is processed via `@tailwindcss/vite` plugin in
   `vite.config.ts`
   - ✅ **DO NOT** add Tailwind to `postcss.config.js`
   - ✅ Tailwind processing is handled by the Vite plugin automatically

2. **CSS Configuration**: Tailwind v4 uses CSS-based configuration
   - ✅ Use `@import "tailwindcss"` in `src/index.css` (already configured)
   - ✅ Use `@theme {}` blocks in CSS for custom theme values (already
     configured)
   - ❌ **DO NOT** create or modify `tailwind.config.js` - it's not needed in v4

3. **PostCSS Config**: `postcss.config.js` should ONLY contain `autoprefixer`
   - ✅ Keep `autoprefixer: {}` for vendor prefix support
   - ❌ **DO NOT** add `tailwindcss: {}` to PostCSS plugins
   - ❌ **DO NOT** add `@tailwindcss/postcss` - the Vite plugin handles
     everything

### Common Mistakes to Avoid

- ❌ **DO NOT** add `tailwindcss: {}` to `postcss.config.js` - this causes the
  error:
  ```
  [vite:css] [postcss] It looks like you're trying to use `tailwindcss` directly as a PostCSS plugin.
  ```
- ❌ **DO NOT** install `@tailwindcss/postcss` - not needed when using
  `@tailwindcss/vite`
- ❌ **DO NOT** create `tailwind.config.js` - v4 uses CSS `@theme {}` instead
- ❌ **DO NOT** use `@tailwind base/components/utilities` - use
  `@import "tailwindcss"` instead

### Current Correct Setup

- `vite.config.ts`: Uses `@tailwindcss/vite` plugin ✅
- `postcss.config.js`: Only contains `autoprefixer: {}` ✅
- `src/index.css`: Uses `@import "tailwindcss"` and `@theme {}` ✅

## Troubleshooting

For common issues (Deno permissions, database connection, build errors, Drizzle enum), load the `troubleshooting` skill.

## Additional Notes for Agents

- **Always check existing patterns** before creating new ones
- **Follow the established architecture** - don't restructure unnecessarily
- **Use import aliases** (`@/` for src, `@shared/` for shared types) for cleaner code
- **Use shared types** when defining API interfaces to ensure type safety
- **Add new shared types** to `shared/types/` when needed by both frontend and backend
- **Test both frontend and backend** when making changes
- **Update this file** if you add new patterns or conventions
- **Keep environment variables secure** - never commit `.env` files
- **Document complex logic** with comments
- **Follow the existing code style** and formatting
- **Make sure to call provision_database_resources_tool** if DB is required for
  the app
- **Make sure to call provision_storage_bucket_tool** if storage of images and
  documents is required for the app

## Security Considerations

### JWT Storage

JWTs are stored in `localStorage` for simplicity. Be aware of the security implications:

- **XSS Vulnerability**: localStorage is accessible to any JavaScript on the page.
  If your app has an XSS vulnerability, attackers could steal the JWT.
- **Mitigation**: Always sanitize user input, use Content Security Policy (CSP)
  headers, and keep dependencies updated.

**For production apps handling sensitive data**, consider:
- Using httpOnly cookies instead of localStorage
- Implementing CSRF protection
- Adding Content Security Policy headers
- Setting short JWT expiration times (currently 1 hour)

### Environment Variables

- **Never commit `.env` files** - they contain secrets
- Frontend vars (`VITE_*`) are exposed to the browser - never put secrets there
- Backend vars (`APP_JWT_SECRET`, `DATABASE_URL`) must stay server-side only

### Role-Based Access

- The `ALLOW_SUPERADMIN_SIGNUP` flag in `backend/src/auth.ts` controls whether
  non-platform users can sign up as superadmin. Keep it `false` unless you have
  a specific use case.
- When Qwikbuild JWT has `role: "admin"`, the user is assigned `superadmin` role in the app.
- Always validate user roles on the backend before allowing sensitive operations.

## CRITICAL

- **ALWAYS check backend route mounting prefix.** In `backend/src/main.ts`, routes are
  mounted with `app.route("/data/credits", creditsApp)`. This means the frontend must
  call `/data/credits/balance`, NOT `/credits/balance`. Always read `main.ts` to find
  the full route prefix before writing frontend API calls.
- Make sure that server api path exists when using in frontend. You should never
  hallucinate the path.
- **ALWAYS check the route mounting prefix in `main.ts` before writing frontend `api()` calls.**
  Routes mounted as `app.route("/data/workspace", workspaceApp)` mean every endpoint in
  `workspaceApp` must be called with the `/data/workspace/` prefix from the frontend.
  For example, `workspaceApp.get("/members")` becomes `/data/workspace/members` in the
  frontend `api()` call. Forgetting the prefix causes 404 errors.
- **When creating or modifying the landing page**, set `const IS_APP_READY = true;`
  in `frontend/src/pages/LandingPage.tsx`. Without this the app shows a placeholder
  "building" screen instead of your landing page.
- **NEVER hallucinate table or column names.** Always read `backend/src/db/schema.ts`
  before writing any database query. The PRD describes requirements, NOT the actual
  schema. Only `schema.ts` is truth. Common mistakes: inventing `organizations`,
  `memberships`, `teams` tables, or using `firstName`/`lastName` when schema has `name`.
- **Avoid import name conflicts.** When importing icons from `lucide-react` that clash
  with type/variable names (e.g., `User`, `Users`, `Mail`), alias them with `Icon`
  suffix: `import { User as UserIcon } from "lucide-react"`.
