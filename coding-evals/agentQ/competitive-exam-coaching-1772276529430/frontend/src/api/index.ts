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
import { APP_ID, BACKEND_SERVER_URL, JWT_STORAGE_KEY } from "@/constants";

// Re-export for convenience (single import from @/api)
export { JWT_STORAGE_KEY };

// ═══════════════════════════════════════════════════════════════════════════════
// JWT STORAGE HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Get the stored JWT from localStorage.
 * Returns the extended JWT if available, null otherwise.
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
    const parts = jwt.split('.');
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
 */
export function isJwtExpired(jwt: string, bufferSeconds = 60): boolean {
  const payload = decodeJwt(jwt);
  if (!payload?.exp) return true;

  const expirationMs = payload.exp * 1000;
  const bufferMs = bufferSeconds * 1000;
  return Date.now() >= (expirationMs - bufferMs);
}

/**
 * Check if a JWT is an extended JWT (has app_role and app_userId).
 */
export function isExtendedJwt(jwt: string): boolean {
  const payload = decodeJwt(jwt);
  if (!payload) return false;
  return typeof payload.app_role === 'string' && typeof payload.app_userId === 'string';
}

/**
 * Get the stored JWT, validating it's an extended JWT and not expired.
 * Returns null if no JWT stored, if it's a raw QB JWT, or if expired.
 */
export function getValidStoredJwt(options: { allowExpired?: boolean; allowRaw?: boolean } = {}): string | null {
  const jwt = getStoredJwt();
  if (!jwt) return null;

  if (!options.allowRaw && !isExtendedJwt(jwt)) {
    console.warn("Stored JWT is not an extended JWT. Call extendToken() first.");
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
 * @param qbJwt - QwikBuild platform JWT token (from sign-in redirect)
 * @param options - Optional configuration
 * @param options.role - Requested role for signup (ignored for existing users)
 * @returns Promise with token, user info, and isNewUser flag
 */
export async function extendToken(qbJwt: string, options: { role?: string } = {}): Promise<ExtendTokenResponse> {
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
      "Authorization": `Bearer ${qbJwt}`,
    },
  });

  if (!response.ok) {
    const error: ApiErrorResponse = await response.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error || `Failed to extend token: ${response.status} ${response.statusText}`);
  }

  const data: ExtendTokenResponse = await response.json();

  // Return response even without token (pending users don't get tokens)
  // The caller (auth store) handles redirectTo for pending/new users
  return {
    token: data.token,
    user: data.user,           // { id, role }
    isNewUser: data.isNewUser ?? false,
    warning: data.warning,     // e.g., "Role parameter ignored for existing users"
    status: data.status,       // 'active' | 'pending' | 'suspended' | 'rejected'
    message: data.message,     // Human-readable message
    redirectTo: data.redirectTo, // Where frontend should redirect
  };
}


/**
 * Helper: Extend token with role from URL parameter
 */
export async function extendTokenWithUrlRole(qbJwt: string, urlParamName = "as"): Promise<ExtendTokenResponse> {
  const role = new URLSearchParams(window.location.search).get(urlParamName);
  return extendToken(qbJwt, role ? { role } : {});
}

/** Error thrown when JWT validation fails */
export class JwtValidationError extends Error {
  constructor(
    message: string,
    public readonly code: 'EXPIRED' | 'NOT_EXTENDED' | 'MISSING'
  ) {
    super(message);
    this.name = 'JwtValidationError';
  }
}

/**
 * Generic API client for backend calls
 *
 * @param path - API endpoint path (e.g., "/data/users", "/data/public/posts")
 * @param jwt - Extended JWT token (optional - falls back to validated localStorage JWT)
 * @param opts - Fetch options (method, body, headers, etc.)
 * @returns Promise with JSON response from the server
 */
export async function api<T = unknown>(path: string, jwt?: string, opts: RequestInit = {}): Promise<T> {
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
          'NOT_EXTENDED'
        );
      }
      if (isJwtExpired(storedJwt)) {
        throw new JwtValidationError(
          "Stored JWT is expired. User needs to re-authenticate.",
          'EXPIRED'
        );
      }
      token = storedJwt;
    }
  }

  const headers = new Headers(opts.headers || {});
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${BACKEND_SERVER_URL}${path}`, { ...opts, headers });
  if (!response.ok) {
    const error: ApiErrorResponse = await response.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error || `Request failed: ${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

/**
 * API client for public routes (no authentication required).
 */
export async function publicApi<T = unknown>(path: string, opts: RequestInit = {}): Promise<T> {
  return api<T>(path, "", opts);
}

/**
 * Example: Get all users
 */
export async function getUsers(jwt?: string): Promise<AppUser[]> {
  return api<AppUser[]>("/data/users", jwt);
}

/**
 * Example: Get a single user by ID
 */
export async function getUserById(id: string, jwt?: string): Promise<AppUser> {
  return api<AppUser>(`/data/users/${id}`, jwt);
}

/**
 * Example: Create a new user
 */
export async function createUser(userData: Partial<AppUser>, jwt?: string): Promise<AppUser> {
  return api<AppUser>("/data/users", jwt, {
    method: "POST",
    body: JSON.stringify(userData),
  });
}

/**
 * Example: Update a user
 */
export async function updateUser(id: string, userData: Partial<AppUser>, jwt?: string): Promise<AppUser> {
  return api<AppUser>(`/data/users/${id}`, jwt, {
    method: "PUT",
    body: JSON.stringify(userData),
  });
}

/**
 * Example: Delete a user
 */
export async function deleteUser(id: string, jwt?: string): Promise<{ success: boolean }> {
  return api<{ success: boolean }>(`/data/users/${id}`, jwt, {
    method: "DELETE",
  });
}

/**
 * Example: Public route - Get public posts (no auth required)
 */
export async function getPublicPosts<T = unknown>(): Promise<T[]> {
  return publicApi<T[]>("/data/public/posts");
}