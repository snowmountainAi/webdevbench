/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * CONSTANTS - Single Source of Truth for URLs, Keys, and Routes
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * ⚠️ FOR LLM AGENTS - READ THIS:
 *
 * WHAT TO USE:
 * ✅ BACKEND_SERVER_URL  - For all backend API calls (used by api/index.ts)
 * ✅ ROUTES          - For React Router navigation paths
 * ✅ JWT_STORAGE_KEY - For localStorage JWT operations
 * ✅ getOAuthUrl()   - For building sign-in redirect URLs
 *
 * WHAT NOT TO USE DIRECTLY:
 * ❌ PLATFORM_BASE   - Internal, use BACKEND_SERVER_URL instead
 * ❌ PLATFORM_*_URL  - Internal, used only by qbapi/index.ts (don't edit that file)
 *
 * NEVER construct URLs manually from env vars - always use these constants.
 * ═══════════════════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════════════════
// ENVIRONMENT VARIABLES (read once, with graceful defaults for development)
// ═══════════════════════════════════════════════════════════════════════════════

/** @internal QwikBuild platform base URL from environment */
const PLATFORM_BASE = import.meta.env.VITE_API_BASE_URL as string | undefined;

/** Application ID from environment - used in URL construction */
const _APP_ID = import.meta.env.VITE_APP_ID as string | undefined;

// Track if environment is configured (for conditional features)
export const IS_ENV_CONFIGURED = Boolean(PLATFORM_BASE && _APP_ID);

if (!PLATFORM_BASE) {
	// Log warnings in development if env vars are missing (but don't crash)
	console.warn(
		"[AgentQ] Missing VITE_API_BASE_URL environment variable.\n" +
			"The app will display in preview mode. To enable full functionality:\n" +
			"1. Create a .env file in the frontend directory\n" +
			"2. Add: VITE_API_BASE_URL=https://your-qwikbuild-platform-url",
	);
}

if (!_APP_ID) {
	console.warn(
		"[AgentQ] Missing VITE_APP_ID environment variable.\n" +
			"The app will display in preview mode. To enable full functionality:\n" +
			"1. Create a .env file in the frontend directory\n" +
			"2. Add: VITE_APP_ID=your_app_id",
	);
}

// Use placeholder values when env vars are missing (allows landing page to render)
const SAFE_PLATFORM_BASE = PLATFORM_BASE || "https://api.qwikbuild.com";
const SAFE_APP_ID = _APP_ID || "preview";

// Export values (will be placeholders if not configured)
export const APP_ID: string = SAFE_APP_ID;

// Export PLATFORM_BASE for qbapi (but agents shouldn't use it directly)
export { SAFE_PLATFORM_BASE as PLATFORM_BASE };

// ═══════════════════════════════════════════════════════════════════════════════
// APP SERVER URL - USE THIS FOR BACKEND CALLS
// ═══════════════════════════════════════════════════════════════════════════════
/**
 * ✅ PRIMARY: URL for your app's backend server
 *
 * Use this for all backend API calls via api/index.ts.
 * Path: {PLATFORM_BASE}/api/apps/v1/{APP_ID}/server
 *
 * @example
 * import { BACKEND_SERVER_URL } from "@/constants";
 * fetch(`${BACKEND_SERVER_URL}/data/users`, { headers: { Authorization: `Bearer ${jwt}` } });
 */
export const BACKEND_SERVER_URL = `${SAFE_PLATFORM_BASE}/api/apps/v1/${SAFE_APP_ID}/server`;

/** @deprecated Use BACKEND_SERVER_URL instead. Kept only for backward compatibility. */
export const API_BASE_URL = BACKEND_SERVER_URL;

// ═══════════════════════════════════════════════════════════════════════════════
// JWT STORAGE - Single source of truth for localStorage key
// ═══════════════════════════════════════════════════════════════════════════════
/**
 * ✅ localStorage key for storing the JWT token
 *
 * After OAuth callback, store the EXTENDED JWT (from extendToken) here.
 * The api/index.ts functions automatically read from this key if jwt not provided.
 *
 * @example
 * // Store extended JWT
 * localStorage.setItem(JWT_STORAGE_KEY, extendedToken);
 * // Or use helper: storeJwt(extendedToken) from @/api
 */
export const JWT_STORAGE_KEY = `app_jwt_${SAFE_APP_ID}`;

// ═══════════════════════════════════════════════════════════════════════════════
// FRONTEND ROUTES - For React Router
// ═══════════════════════════════════════════════════════════════════════════════
/**
 * ✅ Frontend route paths for React Router navigation
 *
 * Add new routes here as your app grows.
 *
 * @example
 * import { ROUTES } from "@/constants";
 * <Link to={ROUTES.APP}>Go to App</Link>
 * navigate(ROUTES.HOME);
 */
export const ROUTES = {
	HOME: "/",
	ONBOARDING: "/onboarding",
	WAITING_ROOM: "/waiting-room",
	DASHBOARD: "/dashboard",
	CASES: "/cases",
	CASE_DETAIL: "/cases/:id",
	REPORTS: "/reports",
	REPORT_VIEWER: "/reports/:id",
	SHARED_REPORT: "/reports/shared/:token",
	AUDIT_TRAIL: "/audit-trail",
	CREDITS: "/credits",
	SETTINGS: "/settings",
	TEAM: "/team",
	APP: "/dashboard",
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// ROLES - Single source of truth for role identifiers
// ═══════════════════════════════════════════════════════════════════════════════

export const ROLES = {
	FIRM_ADMIN: "firm_admin",
	LEAD_ANALYST: "lead_analyst",
	JUNIOR_ANALYST: "junior_analyst",
	COMPLIANCE_OFFICER: "compliance_officer",
	VIEWER: "viewer",
} as const;

export type RoleType = (typeof ROLES)[keyof typeof ROLES];

// ═══════════════════════════════════════════════════════════════════════════════
// LOCAL STORAGE KEYS - Single source of truth for localStorage keys
// ═══════════════════════════════════════════════════════════════════════════════

export const LOCAL_STORAGE_KEYS = {
	LANGUAGE: "vettai-language",
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// PLATFORM API URLs - Used internally by qbapi/index.ts
// ═══════════════════════════════════════════════════════════════════════════════
// ⚠️ These are for qbapi functions only. Don't use directly - use qbapi functions instead.
// Note: Most use v1 API, but leads uses v2 (platform versioning, not app-specific)

/** @internal Admin check endpoint */
export const PLATFORM_IS_ADMIN_URL = `${SAFE_PLATFORM_BASE}/api/apps/v1/${SAFE_APP_ID}/is-admin`;

/** @internal Leads endpoint (uses v2 API) */
export const PLATFORM_LEADS_URL = `${SAFE_PLATFORM_BASE}/api/apps/v2/${SAFE_APP_ID}/leads`;

/** @internal Presigned URL endpoint for file uploads */
export const PRESIGNED_UPLOAD_URL = `${BACKEND_SERVER_URL}/files/presigned-url/upload`;

/** @internal Presigned URL endpoint for file downloads */
export const PRESIGNED_DOWNLOAD_URL = `${BACKEND_SERVER_URL}/files/presigned-url/download`;

// ═══════════════════════════════════════════════════════════════════════════════
// AUTHENTICATION URL BUILDER
// ═══════════════════════════════════════════════════════════════════════════════
/**
 * ✅ Build OAuth redirect URL for QwikBuild sign-in
 *
 * Use this (or triggerSignIn from useAuth) to redirect users to sign-in.
 *
 * @param redirectUrl - Where to return after auth (usually location.origin)
 * @param role - Optional role for signup (e.g., "member"). Omit for sign-in.
 * @param extraParams - Optional extra query params for custom flows
 * @returns Full OAuth URL to redirect to
 *
 * @example
 * // Basic sign-in
 * window.location.href = getOAuthUrl(location.origin);
 *
 * @example
 * // Sign-up with role
 * window.location.href = getOAuthUrl(location.origin, "seller");
 *
 * @example
 * // With extra params for onboarding
 * window.location.href = getOAuthUrl(location.origin, "member", { step: "welcome" });
 */
export function getOAuthUrl(
	redirectUrl: string,
	role?: string,
	extraParams?: Record<string, string>,
): string {
	const url = new URL(`${SAFE_PLATFORM_BASE}/email-auth`);
	url.searchParams.set("app_id", SAFE_APP_ID);

	// Build redirect URL with role and extraParams as query params if provided
	let finalRedirectUrl = redirectUrl;
	if (role || extraParams) {
		const redirectUrlObj = new URL(redirectUrl);
		if (role) {
			redirectUrlObj.searchParams.set("role", role);
		}
		if (extraParams) {
			for (const [key, value] of Object.entries(extraParams)) {
				if (value !== undefined && value !== "") {
					redirectUrlObj.searchParams.set(key, value);
				}
			}
		}
		finalRedirectUrl = redirectUrlObj.toString();
	}
	url.searchParams.set("redirect_url", finalRedirectUrl);
	return url.toString();
}
