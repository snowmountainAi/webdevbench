/**
 * Shared authentication types between frontend and backend
 */

/**
 * Qwikbuild platform JWT payload structure
 * This is the JWT received from the Qwikbuild platform after sign-in
 */
export interface QwikbuildJwtPayload {
  phone?: string;
  appId: string;
  email?: string;
  userId: string;
  role: string;
  iat: number;
  exp: number;
}

/**
 * App-specific user structure
 */
export interface AppUser {
  id: string;
  role: string;
}

/**
 * Response from the extend-token endpoint
 * Supports both active users (with token) and pending users (without token)
 */
export interface ExtendTokenResponse {
  token?: string;           // Optional - not present for pending/new users
  user?: AppUser;
  isNewUser?: boolean;
  warning?: string;
  status?: string;          // 'active' | 'pending' | 'suspended' | 'rejected'
  message?: string;         // Human-readable message
  redirectTo?: string;      // Where frontend should redirect
}

/**
 * Extended JWT payload (after token extension)
 * Contains both Qwikbuild claims and app-specific claims
 */
export interface ExtendedJwtPayload extends QwikbuildJwtPayload {
  app_userId: string;
  app_role: string;
  branch_id: string | null;
}
