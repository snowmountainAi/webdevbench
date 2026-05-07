// src/auth/index.tsx
//
// Auth module - Zustand-based authentication
//
// USAGE:
//   import { useAuth, useAuthStore } from "@/auth";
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
// 4. API calls via @/api automatically use the stored extended JWT

import { useEffect } from "react";
import { useNavigate } from "react-router";
import { ROUTES } from "@/constants";
import { useAuthStore, type TriggerSignInOptions } from "./store.ts";

// Re-export types
export type { QwikbuildJwtPayload } from "@shared/types/auth.ts";
export type { TriggerSignInOptions } from "./store.ts";

// Re-export store for direct access
export { useAuthStore } from "./store.ts";

// ═══════════════════════════════════════════════════════════════════════════════
// AUTH INITIALIZER COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * AuthInitializer - Must be rendered once at app root to initialize auth
 * Handles OAuth callback and restores session from storage
 */
export function AuthInitializer({ children }: { children: React.ReactNode }) {
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;

    initializeAuth().then((redirectTarget) => {
      if (!mounted || !redirectTarget) return;

      switch (redirectTarget) {
        case "onboarding":
          navigate(ROUTES.ONBOARDING, { replace: true });
          break;
        case "waiting-room":
          navigate(ROUTES.WAITING_ROOM, { replace: true });
          break;
        case "dashboard":
          navigate(ROUTES.DASHBOARD, { replace: true });
          break;
        case "error":
          navigate(ROUTES.HOME, { replace: true });
          break;
        default:
          // Empty string or unknown — no redirect needed
          break;
      }
    });

    return () => {
      mounted = false;
    };
  }, [initializeAuth, navigate]);

  // Wait for initialization before rendering children
  // This prevents flash of unauthenticated content
  if (!isInitialized) {
    return null;
  }

  return <>{children}</>;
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
  const isNewUser = useAuthStore((s) => s.isNewUser);
  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const triggerSignIn = useAuthStore((s) => s.triggerSignIn);
  const logout = useAuthStore((s) => s.logout);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearError = useAuthStore((s) => s.clearError);
  const setAuthFromResponse = useAuthStore((s) => s.setAuthFromResponse);
  const workspace = useAuthStore((s) => s.workspace);
  const workspaces = useAuthStore((s) => s.workspaces);
  const workspaceUser = useAuthStore((s) => s.workspaceUser);

  return {
    /** Current authentication state */
    authState: {
      jwt,
      user,
      isNewUser,
      isLoading,
      error,
    },
    /** Whether user is authenticated with valid extended JWT */
    isAuthenticated: isAuthenticated(),
    /** Redirect to QwikBuild OAuth for sign-in/sign-up */
    triggerSignIn,
    /** Clear JWT and log user out */
    logout,
    /** Manually refresh/extend the token */
    refreshToken,
    /** Clear error state */
    clearError,
    /** Set auth state from an API response (e.g. after onboarding) */
    setAuthFromResponse,
    /** Current active workspace */
    workspace,
    /** All workspaces the user belongs to */
    workspaces,
    /** Workspace user info (available even during onboarding/waiting) */
    workspaceUser,
  };
}
