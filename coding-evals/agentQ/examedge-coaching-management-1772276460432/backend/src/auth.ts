// === AUTH: EXTEND TOKEN WITH ROLE-BASED SIGNUP/SIGNIN ===
/**
 * Purpose: Exchange a Qwikbuild platform JWT for an app-specific JWT.
 * Supports role-based signup via query parameter with security controls.
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * PASSWORD-BASED AUTH (When PRD Requires Email/Password)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * If the PRD requires email/password authentication instead of (or alongside)
 * OAuth, use the password utility at backend/src/password.ts:
 *
 *   import { hashPassword, verifyPassword } from "./password.ts";
 *
 *   // Signup: const passwordHash = await hashPassword(plainText);
 *   // Login:  const isValid = await verifyPassword(plainText, stored);
 *
 * ⚠️ NEVER use bcrypt — it uses Web Workers which are NOT supported on Deno Deploy.
 * The password.ts utility uses PBKDF2 via crypto.subtle (zero dependencies).
 *
 *
 * ⚠️ CRITICAL: DETERMINE AUTH ARCHITECTURE MODE FIRST ⚠️
 *
 * Before implementing, determine which model the app requires:
 *
 * 🟢 Path A — Default User-Level Model (Single-Tenant)
 *   - Use when requirements do NOT mention Organizations, Teams, Multi-tenancy
 *   - App creator (Qwikbuild JWT role=admin) → superadmin, always ACTIVE (app owner; no self-approval)
 *   - Other users: signup → role assignment → PENDING → Super Admin approval → ACTIVE
 *   - No organizations table
 *   - **CRITICAL: Superadmin is ACTIVE by default. All other users start as PENDING and require Super Admin approval**
 *
 * 🟣 Path B — Organization-Level Model (Multi-Tenant)
 *   - Use ONLY if requirements explicitly specify Organizations, Teams, Tenant isolation
 *   - Complex onboarding → organization selection/creation → approval workflow
 *   - Requires organizations table and tenant isolation
 *   - Do NOT implement unless explicitly required
 *
 * When Path B is required, you MUST load the skill: auth_integration/complex_auth_rbac
 * The implementation differs significantly (see MULTI-TENANT / COMPLEX RBAC section below).
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * QWIKBUILD JWT STRUCTURE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Qwikbuild JWT payload:
 * { email: string, appId: uuid string, userId: uuid string, role: string, iat: number, exp: number }
 *
 * The Qwikbuild JWT always provides the user's email address.
 *
 * Query Parameters:
 * - role: (optional) The role user wants to sign up as. Only used during NEW user creation (Path A simple flow).
 *   - In Path B (complex RBAC), role selection happens during onboarding, not here.
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * CASE MATRIX - PATH A (SIMPLE AUTH) ONLY
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * ⚠️ NOTE: This matrix applies to Path A (Single-Tenant) simple auth flow only.
 * For Path B (Multi-Tenant), see the MULTI-TENANT / COMPLEX RBAC section below.
 *
 * ┌─────────────────────────────────────────────────────────────────────────────┐
 * │ CASE A: USER EXISTS IN DATABASE (Sign In)                                   │
 * ├─────────────────────────────────────────────────────────────────────────────┤
 * │ → Always use the role stored in database                                    │
 * │ → Ignore any role query parameter (users cannot change role via signin)     │
 * │ → ⚠️ CRITICAL: Check user status FIRST (State Machine Enforcement)          │
 * │   - Exception: role === 'superadmin' → always allow, issue token (app owner must not be blocked) │
 * │   - PENDING → return redirectTo: '/waiting-room' (NO token)                │
 * │   - SUSPENDED/REJECTED → return 403                                          │
 * │   - ACTIVE → generate new app JWT with existing user's id and role          │
 * └─────────────────────────────────────────────────────────────────────────────┘
 *
 * ┌─────────────────────────────────────────────────────────────────────────────┐
 * │ CASE B: USER DOES NOT EXIST (Sign Up) - Role Determination                  │
 * ├─────────────────────────────────────────────────────────────────────────────┤
 * │                                                                             │
 * │ B1: Qwikbuild JWT has role "admin"                                          │
 * │     → User is a platform admin, grant superadmin role in this app           │
 * │     → Ignore query param (platform admin always gets superadmin)            │
 * │                                                                             │
 * │ B2: Query param "role" is "superadmin" (and Qwikbuild role is NOT admin)    │
 * │     → Check app configuration: is superadmin signup allowed?                │
 * │       - If ALLOW_SUPERADMIN_SIGNUP=true  → Create user as superadmin        │
 * │       - If ALLOW_SUPERADMIN_SIGNUP=false → Return 403 "Superadmin signup not allowed" │
 * │                                                                             │
 * │ B3: Query param "role" is a valid non-admin role                            │
 * │     → Check if role exists in app's role list                               │
 * │     → Check if role is in ALLOWED_SIGNUP_ROLES (if app restricts this)      │
 * │       - If valid and allowed → Create user with requested role              │
 * │       - If invalid role      → Return 400 "Invalid role"                    │
 * │       - If role not allowed  → Return 403 "Cannot signup as {role}"         │
 * │                                                                             │
 * │ B4: No query param "role" provided                                          │
 * │     → Create user with DEFAULT_ROLE (typically "user" or lowest privilege)  │
 * │                                                                             │
 * │ ⚠️ CRITICAL: Status and response depend on role:                           │
 * │   - If finalRole === 'superadmin' (app owner): status='active', issue token, redirect to app │
 * │   - Otherwise: status='pending', return redirectTo: '/waiting-room' (NO token) │
 * │   - Admin must approve non-superadmin users with requested role (or assign different role) │
 * │                                                                             │
 * └─────────────────────────────────────────────────────────────────────────────┘
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * APP CONFIGURATION (define these based on app requirements)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * APP_ROLES: Define all valid roles for this app
 *   Example: ["superadmin", "orgadmin", "manager", "member", "viewer", "user"]
 *
 * DEFAULT_ROLE: Role assigned when no role specified during signup, typically lowest privilege
 *   Example: "member"
 *
 * ALLOWED_SIGNUP_ROLES: Roles users can self-select during signup
 *   Example: ["member", "viewer"] — users can choose between these
 *   Set to APP_ROLES if any role is allowed
 *
 * ALLOW_SUPERADMIN_SIGNUP: Whether non-platform-admins can signup as superadmin
 *   - false (default, recommended): Only Qwikbuild admins become app superadmins
 *   - true: Anyone can request superadmin role (use with caution!)
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * IMPLEMENTATION STEPS - PATH A (SIMPLE AUTH)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * ⚠️ NOTE: These steps apply to Path A (Single-Tenant) only.
 * For Path B (Multi-Tenant), see MULTI-TENANT / COMPLEX RBAC section below.
 *
 * STEP 1: VALIDATE TOKEN
 *   - Extract Bearer token from Authorization header
 *   - Verify JWT signature using APP_JWT_SECRET
 *   - Return 401 if missing/invalid/expired
 *   - Extract payload: email, userId, role (Qwikbuild role)
 *
 * STEP 2: LOOKUP USER
 *   - Query database for user by email field
 *   - Use: `where: eq(users.email, email)`
 *   - This determines if it's a signin (exists) or signup (new)
 *
 * STEP 3: HANDLE SIGNIN (user exists)
 *   - ⚠️ CRITICAL: State Machine Enforcement - Check status FIRST
 *   - Exception: if role === 'superadmin', always allow and issue token (app owner must not be blocked)
 *   - If status='pending' → return redirectTo: '/waiting-room' (NO token)
 *   - If status='suspended' or 'rejected' → return 403
 *   - If status='active' (or superadmin) → use existing user.id and user.role from database
 *   - Skip to Step 5 (generate token) when status='active' OR role='superadmin'
 *
 * STEP 4: HANDLE SIGNUP (user does not exist)
 *   - Extract "role" from query parameters
 *   - Determine final role using this logic:
 *
 *     if (qwikbuildPayload.role === "admin") {
 *       // Platform admin gets superadmin privilege automatically
 *       finalRole = "superadmin"
 *     }
 *     else if (requestedRole === "superadmin") {
 *       // Non-admin requesting superadmin access
 *       if (!ALLOW_SUPERADMIN_SIGNUP) {
 *         return 403 "Superadmin signup is not allowed"
 *       }
 *       finalRole = "superadmin"
 *     }
 *     else if (requestedRole) {
 *       // Specific role requested
 *       if (!APP_ROLES.includes(requestedRole)) {
 *         return 400 "Invalid role: {requestedRole}"
 *       }
 *       if (!ALLOWED_SIGNUP_ROLES.includes(requestedRole)) {
 *         return 403 "Signup as {requestedRole} is not permitted"
 *       }
 *       finalRole = requestedRole
 *     }
 *     else {
 *       // No role specified, use default
 *       finalRole = DEFAULT_ROLE
 *     }
 *
 *   - Create user in database with:
 *     - email: email
 *     - qwikbuildUserId: p.userId
 *     - role: finalRole
 *     - status: finalRole === 'superadmin' ? 'active' : 'pending' (superadmin = app owner, no approval needed)
 *   - Handle race condition: use upsert OR catch unique constraint and re-fetch
 *   - If finalRole === 'superadmin': generate token and return (user can access app immediately)
 *   - Otherwise: return redirectTo: '/waiting-room' (NO token - pending approval)
 *
 * STEP 5: GENERATE APP JWT (ACTIVE users only)
 *   - Only reached if user.status === 'active' (approved by admin)
 *   - Payload: { ...qwikbuildPayload, app_userId: user.id, app_role: user.role }
 *   - Sign with APP_JWT_SECRET
 *   - Set expiration (1 hour recommended)
 *   - Return { token, user: { id, role }, isNewUser: true/false }
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * EDGE CASES & ERROR HANDLING
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * - Race condition on signup: Two simultaneous requests for same email
 *   → Use database upsert, or catch unique constraint error and fetch existing user
 *
 * - Role query param with existing user: Should be ignored, but optionally
 *   return a warning in response: { warning: "Role parameter ignored for existing users" }
 *
 * - Empty string role param (?role=): Treat as "no role specified", use default
 *
 * - Case sensitivity: Normalize role to lowercase before comparison
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * RESPONSE FORMATS - PATH A (SIMPLE AUTH)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Success - Active User (200):
 * {
 *   token: "eyJ...",
 *   user: { id: "uuid", role: "member" },
 *   isNewUser: false
 * }
 *
 * Success - Pending User (200):
 * {
 *   isNewUser: true,
 *   status: "pending",
 *   message: "Your account is pending admin approval",
 *   redirectTo: "/waiting-room"
 * }
 *
 * Errors:
 * 400: { error: "Invalid role: superuser" }
 * 401: { error: "Missing token" } | { error: "Invalid token" } | { error: "Invalid token: missing email" }
 * 403: { error: "Admin signup is not allowed" } | { error: "Signup as manager is not permitted" }
 * 500: { error: "Internal server error" }  // don't expose details
 *
 * ⚠️ NOTE: For Path B (Complex RBAC) response formats, see MULTI-TENANT section above.
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * MULTI-TENANT / COMPLEX RBAC (Path B - Organizations, Onboarding, Admin Approval)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * ⚠️ CRITICAL: When the PRD specifies Organizations, Teams, multi-tenancy, or
 * admin approval workflows, you MUST load the skill: auth_integration/complex_auth_rbac
 *
 * The extend-token endpoint behavior CHANGES SIGNIFICANTLY in Path B:
 *
 * ┌─────────────────────────────────────────────────────────────────────────────┐
 * │ KEY DIFFERENCES: Path A vs Path B                                           │
 * ├─────────────────────────────────────────────────────────────────────────────┤
 * │ Path A (Simple):                                                             │
 * │   - Extend-token CREATES users directly with status='pending'                 │
 * │   - Returns redirectTo: '/waiting-room' (NO token - pending approval)      │
 * │   - No organizations, no onboarding flow                                     │
 * │   - Super Admin must approve all users                                        │
 * │                                                                             │
 * │ Path B (Complex RBAC):                                                       │
 * │   - Extend-token does NOT create users                                       │
 * │   - New users → isNewUser: true, redirectTo: '/onboarding'                  │
 * │   - User records created by onboarding APIs with status='pending'            │
 * │   - Response may omit token for new/pending users                            │
 * │   - Organizations table required, tenant isolation enforced                   │
 * │   - All users (including org creators) require admin approval                │
 * └─────────────────────────────────────────────────────────────────────────────┘
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * PATH B IMPLEMENTATION STEPS
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * STEP 1: VALIDATE TOKEN
 *   - Extract Bearer token from Authorization header
 *   - Verify JWT signature using APP_JWT_SECRET
 *   - Extract email from decoded token
 *
 * STEP 2: LOOKUP USER BY email
 *   - Query: `where: eq(users.email, email)`
 *
 * STEP 3: HANDLE NEW USER (user does NOT exist)
 *   - DO NOT create user here (onboarding APIs handle this)
 *   - Return response:
 *     {
 *       isNewUser: true,
 *       email: email,
 *       name: decoded.name,
 *       redirectTo: '/onboarding'
 *     }
 *   - Frontend redirects to onboarding flow
 *
 * STEP 4: HANDLE EXISTING USER (user exists)
 *   - ⚠️ CRITICAL: State Machine Enforcement - Check status FIRST
 *
 *   A. Status = 'pending'
 *      → Return:
 *        {
 *          isNewUser: false,
 *          status: 'pending',
 *          message: 'Your account is pending admin approval',
 *          redirectTo: '/waiting-room' // CRITICAL: Use /waiting-room, not /pending-approval
 *        }
 *      → DO NOT issue token (pending users cannot access app)
 *
 *   B. Status = 'suspended' or 'rejected'
 *      → Return 403:
 *        {
 *          error: `Account ${user.status}`,
 *          status: user.status
 *        }
 *
 *   C. Status = 'active'
 *      → Check onboarding_completed:
 *        - If false → Return:
 *          {
 *            isNewUser: false,
 *            status: 'onboarding_incomplete',
 *            onboardingStep: user.onboarding_step,
 *            redirectTo: `/onboarding/${user.onboarding_step}`
 *          }
 *        - If true → Proceed to Step 5 (generate token)
 *
 * STEP 5: GENERATE APP JWT (ACTIVE users with completed onboarding only)
 *   - Update last_login_at
 *   - Create extended token with app-specific claims:
 *     {
 *       sub: user.id,
 *       email: user.email,
 *       role: user.role,
 *       orgId: user.organization_id, // NULL for Path A, UUID for Path B
 *       permissions: await getUserPermissions(user.role)
 *     }
 *   - Return:
 *     {
 *       isNewUser: false,
 *       status: 'active',
 *       token: extendedToken,
 *       user: {
 *         id: user.id,
 *         email: user.email,
 *         name: user.full_name,
 *         role: user.role,
 *         orgId: user.organization_id
 *       },
 *       redirectTo: getDefaultRoute(user.role)
 *     }
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * PATH B: DUAL-PATH ONBOARDING FLOW
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * ⚠️ CRITICAL: NO INVITATION FLOW
 * - There is NO invitation system in this application
 * - Users CANNOT receive invitations via email, SMS, or any other medium
 * - Users can ONLY apply to join existing organizations or create new ones
 *
 * Path 1 — Joining an Existing Organization (Application-Based)
 *   1. User redirected to /onboarding after extend-token (isNewUser: true)
 *   2. User selects organization to apply to
 *   3. POST /onboarding/register with organizationId
 *   4. User created with status='pending', organization_id set
 *   5. Redirect to /waiting-room (awaiting Org Admin approval)
 *   6. Org Admin approves → status becomes 'active'
 *
 * Path 2 — Creating a New Organization
 *   1. User redirected to /onboarding after extend-token (isNewUser: true)
 *   2. User chooses to create new organization
 *   3. POST /onboarding/create-organization
 *   4. Organization created, user becomes Org Admin with status='pending'
 *   5. User redirected to /waiting-room (awaiting Super Admin approval)
 *   6. Super Admin approves → status becomes 'active' → Redirect to dashboard
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * PATH B: ROLE STRUCTURE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * System Role:
 *   - superadmin: If Qwikbuild JWT role='admin' → user becomes Super Admin
 *     - Has access across all organizations
 *     - Bypasses tenant isolation
 *
 * Structural Org Roles:
 *   - org_admin / org_owner: Manages users in organization
 *     - Approves/rejects members
 *     - Assigned to org creator (Path 2) or by existing org admins
 *
 * Business Roles:
 *   - Defined by app requirements (doctor, manager, member, etc.)
 *   - Control feature access inside the organization
 *   - Assigned by Org Admins during approval or later
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * PATH B: TENANT ISOLATION (CRITICAL)
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * ⚠️ NON-NEGOTIABLE: Every database query for application data MUST include:
 *   WHERE organization_id = user.organization_id
 *
 * Superadmins can bypass, but should still filter when appropriate.
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 * RESPONSE FORMATS - PATH B
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * New User (200):
 * {
 *   isNewUser: true,
 *   email: "user@example.com",
 *   name: "John Doe",
 *   redirectTo: "/onboarding"
 * }
 *
 * Pending User (200):
 * {
 *   isNewUser: false,
 *   status: "pending",
 *   message: "Your account is pending admin approval",
 *   redirectTo: "/waiting-room"
 * }
 *
 * Active User (200):
 * {
 *   isNewUser: false,
 *   status: "active",
 *   token: "eyJ...",
 *   user: { id: "uuid", email: "user@example.com", role: "member", orgId: "uuid" },
 *   redirectTo: "/dashboard"
 * }
 *
 * Suspended/Rejected (403):
 * {
 *   error: "Account suspended",
 *   status: "suspended"
 * }
 *
 */

// ---------------- LLM MODIFICATION AREA  START ---------------- //
import { sign, verify } from "hono/jwt";
import type { Context } from "hono";
import type {
	QwikbuildJwtPayload,
	AppUser,
	ExtendTokenResponse,
	ExtendedJwtPayload,
} from "@shared/types/auth.ts";
import type { ApiErrorResponse } from "@shared/types/api.ts";
import { db } from "./db/index.ts";
import { users } from "./db/schema.ts";
import { eq } from "drizzle-orm";

/**
 * ⚠️ CRITICAL: DO NOT DELETE OR MODIFY THE COMMENTS ABOVE
 * These comments contain essential documentation that LLMs need to understand the implementation.
 * The comments explain the complete logic, edge cases, and configuration requirements.
 */

// ═══════════════════════════════════════════════════════════════════════════════
// APP CONFIGURATION - Coaching Institute Roles
// ═══════════════════════════════════════════════════════════════════════════════
const APP_ROLES = ["superadmin", "teacher", "student", "parent"] as const;
type AppRole = (typeof APP_ROLES)[number];
const DEFAULT_ROLE: AppRole = "student";
const ALLOWED_SIGNUP_ROLES: AppRole[] = ["teacher", "student", "parent"];
const ALLOW_SUPERADMIN_SIGNUP = false;
// ═══════════════════════════════════════════════════════════════════════════════

export async function extendTokenHandler(c: Context): Promise<Response> {
	const token = c.req.header("Authorization")?.replace("Bearer ", "");
	if (!token)
		return c.json({ error: "Missing token" } satisfies ApiErrorResponse, 401);

	const secret = Deno.env.get("VITE_JWT_SECRET") || Deno.env.get("APP_JWT_SECRET");
	if (!secret)
		return c.json(
			{ error: "Server config error" } satisfies ApiErrorResponse,
			500,
		);

	try {
		const payload = await verify(token, secret, "HS256");
		const p = payload as QwikbuildJwtPayload;

		// Extract email from Qwikbuild JWT
		const email = p?.email;
		if (!email) {
			return c.json(
				{
					error: "Invalid token: missing email",
				} satisfies ApiErrorResponse,
				401,
			);
		}

		// ═══════════════════════════════════════════════════════════════════════
		// PATH A (Simple Auth) - Coaching Institute
		// ═══════════════════════════════════════════════════════════════════════

		// Step 2: Look up user by email
		const existingUser = await db
			.select()
			.from(users)
			.where(eq(users.email, email))
			.limit(1);

		let user: { id: number; appRole: string; email: string; name: string; branchId: number | null; preferredLanguage: string | null; status: string | null };
		let isNewUser = false;

		if (existingUser.length > 0) {
			const eu = existingUser[0];
			// ─────────────────────────────────────────────────────────────────
			// CASE A: USER EXISTS (Sign In)
			// ─────────────────────────────────────────────────────────────────
			if (eu.appRole === "superadmin") {
				// Superadmin (app owner) always allowed
				user = {
					id: eu.id,
					appRole: eu.appRole,
					email: eu.email,
					name: eu.name,
					branchId: eu.branchId,
					preferredLanguage: eu.preferredLanguage,
					status: eu.status,
				};
			} else {
				// Check status for non-superadmin users
				if (eu.status === "pending") {
					return c.json({
						isNewUser: false,
						status: "pending",
						message: "Account pending approval",
						redirectTo: "/waiting-room",
					} satisfies ExtendTokenResponse, 200);
				}
				if (eu.status === "inactive") {
					return c.json({ error: "Account deactivated" } satisfies ApiErrorResponse, 403);
				}
				if (eu.status === "suspended" || eu.status === "rejected") {
					return c.json({ error: `Account ${eu.status}` } satisfies ApiErrorResponse, 403);
				}
				if (eu.status !== "active") {
					return c.json({ error: "Invalid account status" } satisfies ApiErrorResponse, 403);
				}
				user = {
					id: eu.id,
					appRole: eu.appRole,
					email: eu.email,
					name: eu.name,
					branchId: eu.branchId,
					preferredLanguage: eu.preferredLanguage,
					status: eu.status,
				};
			}
		} else {
			// ─────────────────────────────────────────────────────────────────
			// CASE B: USER DOES NOT EXIST (Sign Up)
			// ─────────────────────────────────────────────────────────────────
			isNewUser = true;

			let finalRole: string;

			if (p.role === "admin") {
				// B1: Platform admin → superadmin
				finalRole = "superadmin";
			} else {
				// Non-admin QB users: no account found
				return c.json({ error: "No account found. Contact your administrator." } satisfies ApiErrorResponse, 404);
			}

			// Auto-create superadmin
			const nameFromEmail = email.split("@")[0] || "Admin";
			try {
				const [newUser] = await db
					.insert(users)
					.values({
						email: email,
						name: nameFromEmail,
						appRole: finalRole,
						status: "active",
						isActive: true,
						preferredLanguage: "en",
					})
					.returning();

				user = {
					id: newUser.id,
					appRole: newUser.appRole,
					email: newUser.email,
					name: newUser.name,
					branchId: newUser.branchId,
					preferredLanguage: newUser.preferredLanguage,
					status: newUser.status,
				};
			} catch (insertErr: unknown) {
				// Handle unique constraint race condition
				if (insertErr instanceof Error && (insertErr.message.includes("unique") || insertErr.message.includes("23505"))) {
					const racedUser = await db
						.select()
						.from(users)
						.where(eq(users.email, email))
						.limit(1);
					if (racedUser.length > 0) {
						const ru = racedUser[0];
						user = {
							id: ru.id,
							appRole: ru.appRole,
							email: ru.email,
							name: ru.name,
							branchId: ru.branchId,
							preferredLanguage: ru.preferredLanguage,
							status: ru.status,
						};
						isNewUser = false;
					} else {
						throw insertErr;
					}
				} else {
					throw insertErr;
				}
			}
		}

		// Step 5: Generate app JWT with local secret
		const jwtSecret = Deno.env.get("VITE_JWT_SECRET") || Deno.env.get("APP_JWT_SECRET");
		const now = Math.floor(Date.now() / 1000);
		const appPayload: Record<string, unknown> = {
			app_role: user.appRole,
			app_userId: user.id,
			email: user.email,
			name: user.name,
			branchId: user.branchId ?? null,
			preferredLanguage: user.preferredLanguage ?? "en",
			iat: now,
			exp: now + 60 * 60 * 24, // 24 hours
		};

		const extToken = await sign(appPayload, jwtSecret);

		return c.json({
			token: extToken,
			user: {
				id: String(user.id),
				role: user.appRole,
			},
			isNewUser,
			redirectTo: "/dashboard",
		} satisfies ExtendTokenResponse);
	} catch (e) {
		console.error("Token extension error:", e);
		return c.json({ error: "Token error" } satisfies ApiErrorResponse, 500);
	}
}

// ---------------- LLM MODIFICATION AREA  END ---------------- //
