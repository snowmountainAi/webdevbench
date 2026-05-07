// src/auth/session.ts
//
// Session utilities for extending tokens and managing user sessions.
// This module provides helper functions that work with the auth store.

import { extendToken, storeJwt } from "@/api";
import { useAuthStore } from "./store";
import type { AppUserProfile, AppRole } from "./store";
import { parseJwtPayload } from "./store";

// Re-export for convenience
export { parseJwtPayload };

/**
 * Parse an extended JWT and extract the AppUserProfile.
 * Maps JWT claims to AppUserProfile fields:
 *   app_user_id / app_userId → id
 *   app_role → role
 *   branch_id → branchId
 *   email → email
 *   full_name → fullName
 */
export function parseAppUserFromJwt(token: string): AppUserProfile | null {
  const payload = parseJwtPayload(token);
  if (!payload) return null;

  const id = (payload.app_user_id as string) ?? (payload.app_userId as string) ?? null;
  const role = (payload.app_role as string) ?? null;

  if (!id || !role) return null;

  return {
    id,
    role: role as AppRole,
    branchId: (payload.branch_id as string) ?? null,
    email: (payload.email as string) ?? '',
    fullName: (payload.full_name as string) ?? (payload.email as string) ?? '',
  };
}

/**
 * Extend a QB token and update the auth store with the result.
 *
 * This function:
 * 1. Sets isExtending = true in the store
 * 2. Calls the extend-token API
 * 3. Parses the JWT payload to extract AppUser data
 * 4. Updates the store with appUser and token
 * 5. If the API returns redirectTo, sets that in the store
 *
 * @param qbJwt - The QwikBuild platform JWT to extend
 * @param options - Optional role for signup
 * @returns The extend token response
 */
export async function extendTokenAndSetUser(
  qbJwt: string,
  options: { role?: string } = {},
): Promise<{ success: boolean; redirectTo?: string; error?: string }> {
  const store = useAuthStore.getState();

  try {
    // Signal that we're extending
    useAuthStore.setState({ isExtending: true, error: null });

    const response = await extendToken(qbJwt, options);

    // Handle redirectTo (pending users, waiting room, etc.)
    if (response.redirectTo) {
      useAuthStore.setState({
        redirectTo: response.redirectTo,
        isExtending: false,
        error: response.message ?? null,
      });
      return { success: false, redirectTo: response.redirectTo };
    }

    // Handle successful token
    if (response.token) {
      storeJwt(response.token);

      const appUser = parseAppUserFromJwt(response.token);

      useAuthStore.setState({
        jwt: response.token,
        user: response.user ?? null,
        appUser,
        isAppAuthenticated: Boolean(appUser),
        redirectTo: null,
        isNewUser: response.isNewUser ?? false,
        isExtending: false,
        error: null,
      });

      return { success: true };
    }

    // No token and no redirect - unexpected
    useAuthStore.setState({
      isExtending: false,
      error: response.message ?? "Authentication failed - no token received",
    });
    return { success: false, error: response.message ?? "No token received" };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Failed to extend token";
    console.error("extendTokenAndSetUser failed:", errorMessage);

    useAuthStore.setState({
      isExtending: false,
      error: errorMessage,
    });

    return { success: false, error: errorMessage };
  }
}
