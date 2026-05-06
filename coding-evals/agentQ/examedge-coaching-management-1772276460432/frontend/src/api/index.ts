// App Server API client - For calling your backend routes
//
// ⚠️ IMPORTANT FOR LLMs:
// - extendToken() is COMPULSORY and MUST be called after receiving QB JWT from sign-in
// - All API calls require the EXTENDED JWT (from extendToken), NOT the QB platform JWT
// - See extendToken() function below for usage
//
// ⚠️ CRITICAL: Server URL Path Rules
// - NEVER use VITE_API_BASE_URL directly for server calls
// - ALWAYS use BACKEND_SERVER_URL from @/constants (full routing path)
// - The path is: {VITE_API_BASE_URL}/api/apps/v1/{VITE_APP_ID}/server
// - The /api/ prefix is part of the frontend routing path (routes through QwikBuild platform)
// - The actual Deno server URL (set during deployment) does NOT have /api/ prefix

import type { ExtendTokenResponse, AppUser } from "@shared/types/auth.ts";
import type { ApiErrorResponse } from "@shared/types/api.ts";
import {
	APP_ID,
	BACKEND_SERVER_URL,
	JWT_STORAGE_KEY,
	PRESIGNED_UPLOAD_URL,
	PRESIGNED_DOWNLOAD_URL,
} from "@/constants";

// Re-export for convenience (single import from @/api)
export { JWT_STORAGE_KEY };

// ═══════════════════════════════════════════════════════════════════════════════
// JWT STORAGE HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Get the stored JWT from localStorage.
 * Returns the extended JWT if available, null otherwise.
 *
 * ⚠️ Note: After OAuth callback, this may contain the raw QB JWT until
 * extendToken() is called and the extended JWT is stored.
 */
export function getStoredJwt(): string | null {
	try {
		return localStorage.getItem(JWT_STORAGE_KEY);
	} catch {
		return null;
	}
}

/**
 * Store the extended JWT in localStorage.
 * Call this after extendToken() to save the extended JWT.
 *
 * @param jwt - The extended JWT token from extendToken()
 */
export function storeJwt(jwt: string): void {
	try {
		localStorage.setItem(JWT_STORAGE_KEY, jwt);
	} catch (error) {
		console.warn("Failed to store JWT:", error);
	}
}

/**
 * Remove the stored JWT from localStorage (for logout).
 */
export function clearStoredJwt(): void {
	try {
		localStorage.removeItem(JWT_STORAGE_KEY);
	} catch (error) {
		console.warn("Failed to clear JWT:", error);
	}
}

// ═══════════════════════════════════════════════════════════════════════════════
// JWT VALIDATION HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/** Decoded JWT payload structure for validation */
interface JwtPayload {
	exp?: number;
	iat?: number;
	app_role?: string;
	app_userId?: string;
	role?: string;
	userId?: string;
	[key: string]: unknown;
}

/**
 * Decode a JWT token and return the payload.
 * Returns null if the token is invalid or cannot be decoded.
 */
export function decodeJwt(jwt: string): JwtPayload | null {
	try {
		const parts = jwt.split(".");
		if (parts.length !== 3) return null;
		const payload = JSON.parse(atob(parts[1]));
		return payload as JwtPayload;
	} catch {
		return null;
	}
}

/**
 * Check if a JWT token is expired.
 * Returns true if expired or invalid, false if valid.
 *
 * @param jwt - JWT token string
 * @param bufferSeconds - Optional buffer time in seconds (default: 60). Token is considered
 *                        expired if it will expire within this many seconds.
 */
export function isJwtExpired(jwt: string, bufferSeconds = 60): boolean {
	const payload = decodeJwt(jwt);
	if (!payload?.exp) return true;

	const expirationMs = payload.exp * 1000;
	const bufferMs = bufferSeconds * 1000;
	return Date.now() >= expirationMs - bufferMs;
}

/**
 * Check if a JWT is an extended JWT (has app_role and app_userId).
 * Raw QB JWTs have `role` and `userId`, extended JWTs have `app_role` and `app_userId`.
 *
 * @param jwt - JWT token string
 * @returns true if extended JWT, false if raw QB JWT or invalid
 */
export function isExtendedJwt(jwt: string): boolean {
	const payload = decodeJwt(jwt);
	if (!payload) return false;
	return (
		typeof payload.app_role === "string" &&
		typeof payload.app_userId === "string"
	);
}

/**
 * Get the stored JWT, validating it's an extended JWT and not expired.
 * Returns null if no JWT stored, if it's a raw QB JWT, or if expired.
 *
 * @param options - Validation options
 * @param options.allowExpired - If true, returns expired tokens (default: false)
 * @param options.allowRaw - If true, returns raw QB JWTs (default: false)
 */
export function getValidStoredJwt(
	options: { allowExpired?: boolean; allowRaw?: boolean } = {},
): string | null {
	const jwt = getStoredJwt();
	if (!jwt) return null;

	if (!options.allowRaw && !isExtendedJwt(jwt)) {
		console.warn(
			"Stored JWT is not an extended JWT. Call extendToken() first.",
		);
		return null;
	}

	if (!options.allowExpired && isJwtExpired(jwt)) {
		console.warn("Stored JWT is expired. User needs to re-authenticate.");
		return null;
	}

	return jwt;
}
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * ⚠️ COMPULSORY: Extend QwikBuild JWT to app-specific extended JWT
 *
 * **MUST BE CALLED** after receiving the QB JWT from QwikBuild platform sign-in.
 * This exchanges the platform JWT for an extended JWT with app-specific claims.
 *
 * **Authentication Flow:**
 * 1. User signs in via QwikBuild platform → receives QB JWT
 * 2. **MUST call extendToken(qbJwt, options?)** to get extended JWT
 * 3. Use extended JWT for all subsequent API calls
 *
 * **Role Behavior:**
 * - SIGNIN (existing user): Role parameter is IGNORED. User keeps their database role.
 * - SIGNUP (new user): Role parameter determines initial role assignment.
 *   - No role specified → DEFAULT_ROLE assigned by backend
 *   - Valid role specified → User created with that role (if allowed)
 *   - "admin" specified → Only works if backend ALLOW_ADMIN_SIGNUP=true
 *   - Platform admins (QB role="admin") → Automatically get app admin role
 *
 * @param qbJwt - QwikBuild platform JWT token (from sign-in redirect)
 * @param options - Optional configuration
 * @param options.role - Requested role for signup (ignored for existing users)
 *   - Only used when user doesn't exist in app database
 *   - Must be in app's ALLOWED_SIGNUP_ROLES list
 *   - "admin" requires ALLOW_ADMIN_SIGNUP=true on backend
 *
 * @returns Promise with token, user info, and isNewUser flag
 *
 * @example
 * // Basic usage - signin or signup with default role
 * const qbJwt = new URLSearchParams(window.location.search).get("token");
 * const { token, user, isNewUser } = await extendToken(qbJwt);
 * storeJwt(token); // or: localStorage.setItem(`app_jwt_${APP_ID}`, token);
 * if (isNewUser) showOnboarding();
 *
 * @example
 * // Signup as specific role (e.g., from a role selection screen)
 * const { token, user } = await extendToken(qbJwt, { role: "seller" });
 *
 * @example
 * // Role-specific signup pages (role in URL)
 * // URL: /signup?token=xxx&as=vendor
 * const qbJwt = new URLSearchParams(window.location.search).get("token");
 * const signupRole = new URLSearchParams(window.location.search).get("as");
 * const { token, user, isNewUser } = await extendToken(qbJwt, { role: signupRole });
 *
 * @throws {Error} "QwikBuild JWT token is required" - No token provided
 * @throws {Error} "Invalid role: {role}" - Role doesn't exist in app (400)
 * @throws {Error} "Admin signup is not allowed" - Tried admin without permission (403)
 * @throws {Error} "Signup as {role} is not permitted" - Role not in ALLOWED_SIGNUP_ROLES (403)
 */
export async function extendToken(
	qbJwt: string,
	options: { role?: string } = {},
): Promise<ExtendTokenResponse> {
	if (!qbJwt) {
		throw new Error("QwikBuild JWT token is required for extendToken");
	}

	// Build URL with optional role query parameter
	const url = new URL(`${BACKEND_SERVER_URL}/auth/extend-token`);
	if (options.role) {
		url.searchParams.set("role", options.role.toLowerCase().trim());
	}

	const response = await fetch(url.toString(), {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${qbJwt}`,
		},
	});

	if (!response.ok) {
		const error: ApiErrorResponse = await response
			.json()
			.catch(() => ({ error: "Unknown error" }));
		throw new Error(
			error.error ||
				`Failed to extend token: ${response.status} ${response.statusText}`,
		);
	}

	const data: ExtendTokenResponse = await response.json();

	// Backend may return redirectTo without token (e.g. pending → /waiting-room)
	if (!data.token && !data.redirectTo) {
		throw new Error("Invalid response: missing token and redirectTo");
	}

	return {
		token: data.token,
		user: data.user,
		isNewUser: data.isNewUser ?? false,
		warning: data.warning,
		status: data.status,
		redirectTo: data.redirectTo,
	};
}

/**
 * Helper: Extend token with role from URL parameter
 * Useful for role-specific signup links like /signup?as=vendor
 *
 * @param qbJwt - QwikBuild JWT
 * @param urlParamName - Query param name containing role
 * @returns Promise with token, user info, and isNewUser flag
 *
 * @example
 * // URL: /signup?token=xxx&as=seller
 * const result = await extendTokenWithUrlRole(qbJwt, "as");
 */
export async function extendTokenWithUrlRole(
	qbJwt: string,
	urlParamName = "as",
): Promise<ExtendTokenResponse> {
	const role = new URLSearchParams(window.location.search).get(urlParamName);
	return extendToken(qbJwt, role ? { role } : {});
}

/** Error thrown when JWT validation fails */
export class JwtValidationError extends Error {
	constructor(
		message: string,
		public readonly code: "EXPIRED" | "NOT_EXTENDED" | "MISSING",
	) {
		super(message);
		this.name = "JwtValidationError";
	}
}

/**
 * Generic API client for backend calls
 *
 * **IMPORTANT:** The `jwt` parameter must be the EXTENDED JWT token (from extendToken),
 * NOT the QwikBuild platform JWT. Always call extendToken() first to get the extended token.
 *
 * **JWT Fallback:** If jwt is not provided, automatically looks up from localStorage
 * and validates it's an extended JWT that isn't expired.
 *
 * **Validation:** When using stored JWT, the function validates:
 * - Token exists
 * - Token is an extended JWT (has app_role, app_userId)
 * - Token is not expired (with 60s buffer)
 *
 * @param path - API endpoint path (e.g., "/data/users", "/data/public/posts")
 * @param jwt - Extended JWT token (optional - falls back to validated localStorage JWT)
 * @param opts - Fetch options (method, body, headers, etc.)
 * @returns Promise with JSON response from the server
 * @throws {JwtValidationError} When stored JWT is missing, not extended, or expired
 *
 * @example
 * // Option 1: Pass JWT explicitly
 * const users = await api("/data/users", extendedJwt);
 *
 * @example
 * // Option 2: Let it use stored JWT from localStorage (after extendToken + storeJwt)
 * const users = await api("/data/users");
 *
 * @example
 * // POST request
 * const newUser = await api("/data/users", undefined, {
 *   method: "POST",
 *   body: JSON.stringify({ name: "John", email: "john@example.com" })
 * });
 *
 * @example
 * // Public route (no JWT needed - pass empty string to skip auth)
 * const posts = await api("/data/public/posts", "");
 */
export async function api<T = unknown>(
	path: string,
	jwt?: string,
	opts: RequestInit = {},
): Promise<T> {
	let token: string | null = null;

	if (jwt !== undefined) {
		// Explicit JWT provided (including empty string for public routes)
		token = jwt || null;
	} else {
		// Fallback to stored JWT with validation
		const storedJwt = getStoredJwt();
		if (storedJwt) {
			if (!isExtendedJwt(storedJwt)) {
				throw new JwtValidationError(
					"Stored JWT is not an extended JWT. You must call extendToken() and storeJwt() after sign-in.",
					"NOT_EXTENDED",
				);
			}
			if (isJwtExpired(storedJwt)) {
				throw new JwtValidationError(
					"Stored JWT is expired. User needs to re-authenticate.",
					"EXPIRED",
				);
			}
			token = storedJwt;
		}
	}

	const headers = new Headers(opts.headers || {});
	headers.set("Content-Type", "application/json");
	if (token) headers.set("Authorization", `Bearer ${token}`);
	const response = await fetch(`${BACKEND_SERVER_URL}${path}`, {
		...opts,
		headers,
	});
	if (!response.ok) {
		const error: ApiErrorResponse = await response
			.json()
			.catch(() => ({ error: "Unknown error" }));
		throw new Error(
			error.error ||
				`Request failed: ${response.status} ${response.statusText}`,
		);
	}
	return response.json() as Promise<T>;
}

/**
 * API client for public routes (no authentication required).
 * Use this instead of passing empty string to api().
 *
 * @param path - API endpoint path (should start with /data/public/)
 * @param opts - Fetch options (method, body, headers, etc.)
 * @returns Promise with JSON response from the server
 *
 * @example
 * const posts = await publicApi("/data/public/posts");
 * const item = await publicApi("/data/public/items/123");
 */
export async function publicApi<T = unknown>(
	path: string,
	opts: RequestInit = {},
): Promise<T> {
	return api<T>(path, "", opts);
}

/**
 * Example: Get all users
 * @param jwt - Extended JWT token (optional - falls back to localStorage)
 * @returns Promise with array of users
 */
export async function getUsers(jwt?: string): Promise<AppUser[]> {
	return api<AppUser[]>("/data/users", jwt);
}

/**
 * Example: Get a single user by ID
 * @param id - User ID
 * @param jwt - Extended JWT token (optional - falls back to localStorage)
 * @returns Promise with user object
 */
export async function getUserById(id: string, jwt?: string): Promise<AppUser> {
	return api<AppUser>(`/data/users/${id}`, jwt);
}

/**
 * Example: Create a new user
 * @param userData - User data (name, email, etc.)
 * @param jwt - Extended JWT token (optional - falls back to localStorage)
 * @returns Promise with created user object
 */
export async function createUser(
	userData: Partial<AppUser>,
	jwt?: string,
): Promise<AppUser> {
	return api<AppUser>("/data/users", jwt, {
		method: "POST",
		body: JSON.stringify(userData),
	});
}

/**
 * Example: Update a user
 * @param id - User ID
 * @param userData - Updated user data
 * @param jwt - Extended JWT token (optional - falls back to localStorage)
 * @returns Promise with updated user object
 */
export async function updateUser(
	id: string,
	userData: Partial<AppUser>,
	jwt?: string,
): Promise<AppUser> {
	return api<AppUser>(`/data/users/${id}`, jwt, {
		method: "PUT",
		body: JSON.stringify(userData),
	});
}

/**
 * Example: Delete a user
 * @param id - User ID
 * @param jwt - Extended JWT token (optional - falls back to localStorage)
 * @returns Promise with deletion confirmation
 */
export async function deleteUser(
	id: string,
	jwt?: string,
): Promise<{ success: boolean }> {
	return api<{ success: boolean }>(`/data/users/${id}`, jwt, {
		method: "DELETE",
	});
}

/**
 * Example: Public route - Get public posts (no auth required)
 * @returns Promise with array of public posts
 */
export async function getPublicPosts<T = unknown>(): Promise<T[]> {
	return publicApi<T[]>("/data/public/posts");
}

// ═══════════════════════════════════════════════════════════════════════════════
// DASHBOARD API FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Fetch teacher dashboard data
 * @returns Promise with teacher dashboard data
 */
export async function fetchTeacherDashboard<T = unknown>(): Promise<T> {
	return api<T>("/dashboard/teacher");
}

/**
 * Fetch student dashboard data
 * @returns Promise with student dashboard data
 */
export async function fetchStudentDashboard<T = unknown>(): Promise<T> {
	return api<T>("/dashboard/student");
}

/**
 * Fetch parent dashboard data
 * @param childId - Optional child ID for multi-child parents
 * @returns Promise with parent dashboard data
 */
export async function fetchParentDashboard<T = unknown>(childId?: string): Promise<T> {
	const path = childId ? `/dashboard/parent?childId=${childId}` : "/dashboard/parent";
	return api<T>(path);
}

export const getPresignedUrlForUpload = async ({
	fileName,
	contentType,
	jwt,
}: {
	fileName: string;
	contentType: string;
	jwt: string;
}) => {
	const response = await fetch(PRESIGNED_UPLOAD_URL, {
		method: "POST",
		body: JSON.stringify({ fileName, contentType }),
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${jwt}`,
		},
	});

	const { url, key } = await response.json();
	return { url, key };
};

export const getPresignedUrlForDownload = async ({
	key,
	jwt,
}: {
	key: string;
	jwt: string;
}) => {
	const downloadUrl = new URL(PRESIGNED_DOWNLOAD_URL);
	downloadUrl.searchParams.set("key", key);

	const response = await fetch(downloadUrl.toString(), {
		method: "GET",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${jwt}`,
		},
	});

	const { url } = await response.json();
	return url;
};
