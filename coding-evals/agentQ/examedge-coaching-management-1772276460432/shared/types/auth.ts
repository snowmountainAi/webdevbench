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
 *
 * - Active user: backend returns token + optional redirectTo (e.g. /dashboard, /admin/dashboard).
 * - Pending user: backend returns redirectTo without token (e.g. /waiting-room).
 */
export interface ExtendTokenResponse {
	/** Present when user is active and can use the app; absent when pending or redirect-only (e.g. waiting-room) */
	token?: string;
	user?: AppUser;
	isNewUser?: boolean;
	warning?: string;
	/** e.g. "pending", "active" */
	status?: string;
	/** Backend-directed route: always honour (waiting-room, onboarding, or role-based destination) */
	redirectTo?: string;
}

/**
 * Extended JWT payload (after token extension)
 * Contains both Qwikbuild claims and app-specific claims
 */
export interface ExtendedJwtPayload extends QwikbuildJwtPayload {
	app_userId: string;
	app_role: string;
}
