// src/auth/store.ts
//
// Zustand Auth Store - Handles OAuth callback and automatic token extension
//
// INITIALIZATION (prevents flash of loading state on refresh):
// - On module load, synchronously checks localStorage for existing session
// - If valid JWT found → user/jwt populated immediately, isInitialized=true
// - If OAuth callback (token in URL) → waits for initializeAuth() to process
//
// OAUTH FLOW:
// 1. User clicks sign-in → triggerSignIn() redirects to QwikBuild OAuth
// 2. After auth, user is redirected back with ?token=<QB_JWT> in URL
// 3. initializeAuth() automatically:
//    - Captures the QB JWT from URL
//    - Calls extendToken() to exchange for extended JWT
//    - Redirects using backend redirectTo, or DEFAULT_AUTH_REDIRECT for active users (never home when token present)
//    - Stores the extended JWT for API calls
// 4. API calls via @/api automatically use the stored extended JWT
//
// STATES:
// - isLoading: true while extending token (OAuth callback only)
// - isAuthenticated: true when valid extended JWT is stored
// - user: { id, role } extracted from JWT payload
// - isNewUser: true if this is a first-time signup

import { create } from "zustand";
import type { AppUser } from "@shared/types/auth.ts";
import { getOAuthUrl, ROUTES } from "@/constants";
import {
	extendToken,
	storeJwt,
	getStoredJwt,
	clearStoredJwt,
	isExtendedJwt,
	isJwtExpired,
	decodeJwt,
} from "@/api";

// ═══════════════════════════════════════════════════════════════════════════════
// SYNCHRONOUS INITIALIZATION FROM STORAGE
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Extract user info from JWT payload
 * Extended JWTs have app_userId and app_role
 */
function getUserFromJwt(jwt: string): AppUser | null {
	const payload = decodeJwt(jwt);
	if (!payload?.app_userId || !payload?.app_role) return null;
	return {
		id: payload.app_userId as string,
		role: payload.app_role as string,
	};
}

/**
 * Get role-based dashboard redirect path.
 * Used when backend doesn't provide a specific redirectTo.
 */
function getRoleDashboardPath(jwt: string): string {
	const payload = decodeJwt(jwt);
	const role = payload?.app_role as string | undefined;
	switch (role) {
		case "superadmin": return "/admin/dashboard";
		case "teacher": return "/teacher/dashboard";
		case "student": return "/student/dashboard";
		case "parent": return "/parent/dashboard";
		default: return "/admin/dashboard";
	}
}

/** Fallback path when backend omits redirectTo for an active user (avoids landing on home). App can override. */
const DEFAULT_AUTH_REDIRECT = "/admin/dashboard";

/**
 * Get initial auth state synchronously from localStorage
 * This prevents flash of unauthenticated content on page refresh
 */
function getInitialAuthState(): {
	jwt: string | null;
	user: AppUser | null;
	isInitialized: boolean;
} {
	// Check if we're in an OAuth callback (token in URL)
	// If so, don't restore from storage - let initializeAuth handle it
	if (typeof window !== "undefined") {
		const searchParams = new URLSearchParams(window.location.search);
		if (searchParams.has("token")) {
			// OAuth callback - don't initialize from storage yet
			return { jwt: null, user: null, isInitialized: false };
		}
	}

	// No OAuth callback - restore from storage synchronously
	const storedJwt = getStoredJwt();
	const hasValidJwt =
		storedJwt && isExtendedJwt(storedJwt) && !isJwtExpired(storedJwt);

	if (hasValidJwt) {
		return {
			jwt: storedJwt,
			user: getUserFromJwt(storedJwt),
			isInitialized: true, // Already initialized from storage
		};
	}

	return { jwt: null, user: null, isInitialized: true };
}

// Get initial state once at module load time
const initialState = getInitialAuthState();

// ═══════════════════════════════════════════════════════════════════════════════
// STATE TYPES
// ═══════════════════════════════════════════════════════════════════════════════

interface AuthState {
	/** Current JWT (extended JWT after successful auth, null if not authenticated) */
	jwt: string | null;
	/** User info from token extension ({ id, role }) */
	user: AppUser | null;
	/** True if this is a new user (first-time signup) */
	isNewUser: boolean;
	/** True while processing OAuth callback or extending token */
	isLoading: boolean;
	/** True when auth has been initialized (checked URL and storage) */
	isInitialized: boolean;
	/** Error message if token extension failed */
	error: string | null;
}

interface AuthActions {
	/** Computed: Whether user is authenticated with valid extended JWT */
	isAuthenticated: () => boolean;
	/** Initialize auth - check URL for OAuth callback, then check storage */
	initializeAuth: () => Promise<void>;
	/** Redirect to QwikBuild OAuth for sign-in/sign-up */
	triggerSignIn: (options?: TriggerSignInOptions) => void;
	/** Clear JWT and log user out */
	logout: () => void;
	/** Manually refresh/extend the token (useful if token is about to expire) */
	refreshToken: () => Promise<void>;
	/** Clear error state */
	clearError: () => void;
}

/** Options for triggerSignIn (e.g. onboarding flow via extraParams). */
export interface TriggerSignInOptions {
	role?: string;
	/** Extra query params sent to OAuth (e.g. { step: "onboarding", source: "welcome" }). */
	extraParams?: Record<string, string>;
}

type AuthStore = AuthState & AuthActions;

// ═══════════════════════════════════════════════════════════════════════════════
// ZUSTAND STORE
// ═══════════════════════════════════════════════════════════════════════════════

export const useAuthStore = create<AuthStore>((set, get) => ({
	// Initial state - synchronously restored from localStorage
	jwt: initialState.jwt,
	user: initialState.user,
	isNewUser: false,
	isLoading: false,
	isInitialized: initialState.isInitialized,
	error: null,

	// Computed: check if authenticated with valid extended JWT
	isAuthenticated: () => {
		const { jwt } = get();
		return Boolean(jwt && isExtendedJwt(jwt) && !isJwtExpired(jwt));
	},

	// Initialize auth - handles OAuth callback only
	// Storage restoration is done synchronously at store creation
	initializeAuth: async () => {
		const state = get();

		// Already initialized (from storage or previous call)
		if (state.isInitialized) return;

		// Prevent concurrent initialization
		if (state.isLoading) return;

		const searchParams = new URLSearchParams(window.location.search);
		const qbJwt = searchParams.get("token");

		// No OAuth callback and not initialized means we're in SSR or edge case
		// Just mark as initialized
		if (!qbJwt) {
			set({ isInitialized: true });
			return;
		}

		// OAuth callback - process token extension
		set({ isLoading: true, error: null });

		// Get role from URL if provided (for role-specific signup)
		const role =
			searchParams.get("role") || searchParams.get("as") || undefined;

		try {
			// Extend the QB JWT to get app-specific extended JWT (or redirect-only for pending user)
			const response = await extendToken(qbJwt, { role });
			const { token, user, isNewUser, redirectTo } = response;

			// Resolve redirect path: use role-based dashboard if we have a token, else fallback
			const redirectPath =
				redirectTo ?? (token ? getRoleDashboardPath(token) : ROUTES.HOME);

			// Clear OAuth token from URL (security) and set path to where we're going
			window.history.replaceState({}, "", redirectPath);

			// Branch A: Backend returned no token (e.g. pending → /waiting-room)
			if (!token) {
				set({
					jwt: null,
					user: null,
					isNewUser: isNewUser ?? false,
					isLoading: false,
					isInitialized: true,
					error: null,
				});
				if (redirectPath !== ROUTES.HOME) {
					window.location.href = location.origin + redirectPath;
				}
				return;
			}

			// Branch B: Active user — store token, then redirect so post-load has session
			const resolvedUser = user ?? getUserFromJwt(token);
			storeJwt(token);
			set({
				jwt: token,
				user: resolvedUser,
				isNewUser: isNewUser ?? false,
				isLoading: false,
				isInitialized: true,
				error: null,
			});

			// Always redirect (backend redirectTo or DEFAULT_AUTH_REDIRECT for active users)
			window.location.href = location.origin + redirectPath;
		} catch (error) {
			console.error("Failed to extend token:", error);

			// Clear URL params even on error to prevent retry loops
			window.history.replaceState({}, "", ROUTES.HOME);

			set({
				jwt: null,
				user: null,
				isNewUser: false,
				isLoading: false,
				isInitialized: true,
				error: error instanceof Error ? error.message : "Authentication failed",
			});
		}
	},

	// Redirect to OAuth
	triggerSignIn: (options?: TriggerSignInOptions) => {
		window.location.href = getOAuthUrl(
			location.origin,
			options?.role,
			options?.extraParams,
		);
	},

	// Logout
	logout: () => {
		clearStoredJwt();
		set({
			jwt: null,
			user: null,
			isNewUser: false,
			isLoading: false,
			error: null,
		});
	},

	// Refresh token
	refreshToken: async () => {
		const currentJwt = getStoredJwt();
		if (!currentJwt) {
			throw new Error("No token to refresh - user must sign in");
		}

		set({ isLoading: true, error: null });

		try {
			const { token, user, isNewUser } = await extendToken(currentJwt);
			if (!token) {
				throw new Error("Token refresh failed: no token in response");
			}
			storeJwt(token);
			set({
				jwt: token,
				// Use API response user, or extract from JWT as fallback
				user: user ?? getUserFromJwt(token),
				isNewUser: isNewUser ?? false,
				isLoading: false,
				error: null,
			});
		} catch (error) {
			// If refresh fails, log out the user
			clearStoredJwt();
			set({
				jwt: null,
				user: null,
				isNewUser: false,
				isLoading: false,
				error: error instanceof Error ? error.message : "Token refresh failed",
			});
			throw error;
		}
	},

	// Clear error
	clearError: () => {
		set({ error: null });
	},
}));
