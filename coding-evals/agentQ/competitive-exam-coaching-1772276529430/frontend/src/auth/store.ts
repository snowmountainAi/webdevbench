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
//    - Extracts user info from JWT payload
//    - Stores the extended JWT for API calls
// 4. API calls via @/api automatically use the stored extended JWT
//
// STATES:
// - isLoading: true while extending token (OAuth callback only)
// - isExtending: true specifically during the extend-token API call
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
// APP USER TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export type AppRole = 'superadmin' | 'admin' | 'teacher' | 'student' | 'parent';

export type AppUserProfile = {
  id: string;
  role: AppRole;
  branchId: string | null;
  email: string;
  fullName: string;
};

// ═══════════════════════════════════════════════════════════════════════════════
// JWT PAYLOAD PARSER
// ═══════════════════════════════════════════════════════════════════════════════

export function parseJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload: unknown = JSON.parse(atob(parts[1]));
    if (typeof payload === 'object' && payload !== null) {
      return payload as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function extractAppUserFromJwt(jwt: string): AppUserProfile | null {
  const payload = parseJwtPayload(jwt);
  if (!payload?.app_userId || !payload?.app_role) return null;
  return {
    id: payload.app_userId as string,
    role: payload.app_role as AppRole,
    branchId: (payload.branch_id as string) ?? null,
    email: (payload.email as string) ?? '',
    fullName: (payload.full_name as string) ?? (payload.email as string) ?? '',
  };
}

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
    id: payload.app_userId,
    role: payload.app_role,
  };
}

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
  const hasValidJwt = storedJwt && isExtendedJwt(storedJwt) && !isJwtExpired(storedJwt);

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
  /** Full app user profile extracted from JWT */
  appUser: AppUserProfile | null;
  /** True when we have extended token + appUser */
  isAppAuthenticated: boolean;
  /** Redirect path for waiting room etc */
  redirectTo: string | null;
  /** True if this is a new user (first-time signup) */
  isNewUser: boolean;
  /** True while processing OAuth callback or extending token */
  isLoading: boolean;
  /** True specifically while extend-token API call is in progress */
  isExtending: boolean;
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
  /** Set app user profile */
  setAppUser: (user: AppUserProfile) => void;
  /** Set redirect path */
  setRedirectTo: (path: string | null) => void;
  /** Clear app user */
  clearAppUser: () => void;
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
  appUser: initialState.jwt ? extractAppUserFromJwt(initialState.jwt) : null,
  isAppAuthenticated: Boolean(initialState.jwt && initialState.user && extractAppUserFromJwt(initialState.jwt)),
  redirectTo: null,
  isNewUser: false,
  isLoading: false,
  isExtending: false,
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
    set({ isLoading: true, isExtending: true, error: null });

    // Get role from URL if provided (for role-specific signup)
    const role = searchParams.get("role") || searchParams.get("as") || undefined;

    try {
      // Extend the QB JWT to get app-specific extended JWT
      const response = await extendToken(qbJwt, { role });

      // Handle redirectTo (pending users, new users needing approval)
      if (response.redirectTo) {
        // Clear URL params before redirect
        window.history.replaceState({}, "", ROUTES.HOME);

        set({
          jwt: null,
          user: response.user || null,
          appUser: null,
          isAppAuthenticated: false,
          redirectTo: response.redirectTo,
          isNewUser: response.isNewUser ?? false,
          isLoading: false,
          isExtending: false,
          isInitialized: true,
          error: response.message || null,
        });

        // Navigation is handled by AuthNavigator component (inside Router context)
        // which watches redirectTo changes and calls useNavigate()
        return;
      }

      if (response.token) {
        // Active user: Store the extended JWT
        storeJwt(response.token);

        // Extract app user profile from the extended JWT
        const appUserProfile = extractAppUserFromJwt(response.token);

        // Clear URL params AFTER successful extension (not before!)
        window.history.replaceState({}, "", ROUTES.HOME);

        set({
          jwt: response.token,
          // Use API response user, or extract from JWT as fallback
          user: response.user || getUserFromJwt(response.token),
          appUser: appUserProfile,
          isAppAuthenticated: Boolean(appUserProfile),
          redirectTo: null,
          isNewUser: response.isNewUser ?? false,
          isLoading: false,
          isExtending: false,
          isInitialized: true,
          error: null,
        });
      } else {
        // No token and no redirectTo - unexpected state
        window.history.replaceState({}, "", ROUTES.HOME);

        set({
          jwt: null,
          user: null,
          appUser: null,
          isAppAuthenticated: false,
          redirectTo: null,
          isNewUser: false,
          isLoading: false,
          isExtending: false,
          isInitialized: true,
          error: response.message || "Authentication failed - no token received",
        });
      }
    } catch (error) {
      console.error("Failed to extend token:", error);

      // Clear URL params even on error to prevent retry loops
      window.history.replaceState({}, "", ROUTES.HOME);

      set({
        jwt: null,
        user: null,
        isNewUser: false,
        isLoading: false,
        isExtending: false,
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
      options?.extraParams
    );
  },

  // Logout
  logout: () => {
    clearStoredJwt();
    set({
      jwt: null,
      user: null,
      appUser: null,
      isAppAuthenticated: false,
      redirectTo: null,
      isNewUser: false,
      isLoading: false,
      isExtending: false,
      error: null,
    });
  },

  // Refresh token
  refreshToken: async () => {
    const currentJwt = getStoredJwt();
    if (!currentJwt) {
      throw new Error("No token to refresh - user must sign in");
    }

    set({ isLoading: true, isExtending: true, error: null });

    try {
      const response = await extendToken(currentJwt);

      if (response.redirectTo) {
        // User status changed to pending/suspended
        clearStoredJwt();
        set({
          jwt: null,
          user: null,
          appUser: null,
          isAppAuthenticated: false,
          redirectTo: response.redirectTo,
          isNewUser: false,
          isLoading: false,
          isExtending: false,
          error: response.message || "Session expired",
        });
        // Navigation is handled by AuthNavigator component (inside Router context)
        // which watches redirectTo changes and calls useNavigate()
        return;
      }

      if (response.token) {
        storeJwt(response.token);
        const appUserProfile = extractAppUserFromJwt(response.token);
        set({
          jwt: response.token,
          user: response.user || getUserFromJwt(response.token),
          appUser: appUserProfile,
          isAppAuthenticated: Boolean(appUserProfile),
          redirectTo: null,
          isNewUser: response.isNewUser ?? false,
          isLoading: false,
          isExtending: false,
          error: null,
        });
      } else {
        throw new Error("Token refresh failed - no token received");
      }
    } catch (error) {
      // If refresh fails, log out the user
      clearStoredJwt();
      set({
        jwt: null,
        user: null,
        appUser: null,
        isAppAuthenticated: false,
        redirectTo: null,
        isNewUser: false,
        isLoading: false,
        isExtending: false,
        error: error instanceof Error ? error.message : "Token refresh failed",
      });
      throw error;
    }
  },

  // Clear error
  clearError: () => {
    set({ error: null });
  },

  // Set app user profile
  setAppUser: (appUser: AppUserProfile) => {
    set({ appUser, isAppAuthenticated: true });
  },

  // Set redirect path
  setRedirectTo: (path: string | null) => {
    set({ redirectTo: path });
  },

  // Clear app user
  clearAppUser: () => {
    set({ appUser: null, isAppAuthenticated: false });
  },
}));

// NOTE: useCurrentUser hook has been moved to index.tsx to avoid
// Fast Refresh issues with mixed exports in .tsx barrel files.