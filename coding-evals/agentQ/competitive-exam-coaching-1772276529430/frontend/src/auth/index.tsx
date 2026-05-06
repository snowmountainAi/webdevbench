// src/auth/index.tsx
//
// Auth module - Zustand-based authentication
//
// USAGE:
//   import { useAuth, useAuthStore, AuthNavigator } from "@/auth";
//
//   // Option 1: useAuth hook (convenience wrapper)
//   const { isAuthenticated, authState, triggerSignIn, logout } = useAuth();
//
//   // Option 2: Direct Zustand store access (for selectors)
//   const jwt = useAuthStore((s) => s.jwt);
//   const isLoading = useAuthStore((s) => s.isLoading);
//
// FLOW:
// 1. User clicks sign-in → triggerSignIn() redirects to QwikBuild OAuth
// 2. After auth, user is redirected back with ?token=<QB_JWT> in URL
// 3. AuthInitializer calls initializeAuth() which:
//    - Captures the QB JWT from URL
//    - Calls extendToken() to exchange for extended JWT
//    - Clears URL params AFTER successful extension
//    - Stores the extended JWT for API calls
// 4. AuthNavigator watches for redirectTo changes and navigates using React Router
// 5. API calls via @/api automatically use the stored extended JWT

import { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router";
import { useAuthStore, type TriggerSignInOptions, type AppUserProfile } from "./store.ts";

// Re-export types
export type { QwikbuildJwtPayload } from "@shared/types/auth.ts";
export type { TriggerSignInOptions, AppRole, AppUserProfile } from "./store.ts";

// Re-export store for direct access
export { useAuthStore } from "./store.ts";

// Re-export parseJwtPayload for session utilities
export { parseJwtPayload } from "./store.ts";

// ═══════════════════════════════════════════════════════════════════════════════
// AUTH INITIALIZER COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * AuthInitializer - Must be rendered once at app root to initialize auth.
 * Handles OAuth callback and restores session from storage.
 *
 * IMPORTANT: This component does NOT use useNavigate(). Navigation based on
 * auth state (e.g., redirectTo) is handled by AuthNavigator, which must be
 * placed inside a Router context.
 */
export function AuthInitializer({ children }: { children: React.ReactNode }) {
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const isInitialized = useAuthStore((s) => s.isInitialized);

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  // Wait for initialization before rendering children
  // This prevents flash of unauthenticated content
  if (!isInitialized) {
    return null;
  }

  return <>{children}</>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// AUTH NAVIGATOR COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * AuthNavigator - Watches auth store for redirectTo changes and navigates
 * using React Router's useNavigate(). Must be placed INSIDE a Router context.
 *
 * This component renders nothing (null) — it only handles navigation side effects.
 *
 * Usage in main.tsx or App.tsx:
 *   <BrowserRouter>
 *     <AuthNavigator />
 *     <Routes>...</Routes>
 *   </BrowserRouter>
 */
export function AuthNavigator() {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = useAuthStore((s) => s.redirectTo);
  const setRedirectTo = useAuthStore((s) => s.setRedirectTo);
  const isInitialized = useAuthStore((s) => s.isInitialized);

  // Track last redirected path to prevent infinite loops
  const lastRedirectedRef = useRef<string | null>(null);

  useEffect(() => {
    // Only act after auth is initialized and when redirectTo is set
    if (!isInitialized || !redirectTo) {
      // Reset tracking when redirectTo is cleared
      if (!redirectTo) {
        lastRedirectedRef.current = null;
      }
      return;
    }

    // Don't redirect if we're already on the target path
    if (location.pathname === redirectTo) {
      // Clear redirectTo since we're already there
      setRedirectTo(null);
      return;
    }

    // Don't redirect to the same path we just redirected to (prevent loops)
    if (lastRedirectedRef.current === redirectTo) {
      return;
    }

    // Perform the navigation
    lastRedirectedRef.current = redirectTo;
    void navigate(redirectTo, { replace: true });

    // Clear redirectTo after navigation so it doesn't fire again
    setRedirectTo(null);
  }, [redirectTo, isInitialized, location.pathname, navigate, setRedirectTo]);

  // This component renders nothing - it's purely for side effects
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CURRENT USER HOOK
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * useCurrentUser - returns the full AppUserProfile from the auth store
 * Moved here from store.ts to avoid Fast Refresh issues with mixed exports.
 */
export function useCurrentUser(): AppUserProfile | null {
  return useAuthStore((s) => s.appUser);
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONVENIENCE HOOK
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * useAuth hook - convenient access to auth state and actions
 */
export function useAuth() {
  const jwt = useAuthStore((s) => s.jwt);
  const user = useAuthStore((s) => s.user);
  const appUser = useAuthStore((s) => s.appUser);
  const isAppAuthenticated = useAuthStore((s) => s.isAppAuthenticated);
  const redirectTo = useAuthStore((s) => s.redirectTo);
  const isNewUser = useAuthStore((s) => s.isNewUser);
  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const triggerSignIn = useAuthStore((s) => s.triggerSignIn);
  const logout = useAuthStore((s) => s.logout);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearError = useAuthStore((s) => s.clearError);

  return {
    /** Current authentication state */
    authState: {
      jwt,
      user,
      appUser,
      isNewUser,
      isLoading,
      error,
    },
    /** Whether user is authenticated with valid extended JWT */
    isAuthenticated: isAuthenticated(),
    /** Whether user has full app authentication (extended token + profile) */
    isAppAuthenticated,
    /** Redirect path (e.g., waiting room) */
    redirectTo,
    /** Full app user profile */
    appUser,
    /** Redirect to QwikBuild OAuth for sign-in/sign-up */
    triggerSignIn,
    /** Clear JWT and log user out */
    logout,
    /** Manually refresh/extend the token */
    refreshToken,
    /** Clear error state */
    clearError,
  };
}
