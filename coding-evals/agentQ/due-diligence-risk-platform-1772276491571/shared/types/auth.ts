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
	email?: string;
	name?: string;
	avatarUrl?: string;
	status?: string;
}

/**
 * Workspace information for multi-tenant support
 */
export interface WorkspaceInfo {
	id: string;
	name: string;
	role: string;
}

/**
 * Response from the extend-token endpoint
 *
 * - Active user: backend returns token + user + workspace + redirectTo (e.g. /dashboard).
 * - Pending user: backend returns status + message + redirectTo (e.g. /waiting-room), NO token.
 * - New user: backend returns isNewUser + email + name + redirectTo (e.g. /onboarding), NO token.
 */
export interface ExtendTokenResponse {
	/** Present when user is active and can use the app; absent when pending or redirect-only (e.g. waiting-room) */
	token?: string;
	/** Rich user object returned for active users with workspace membership */
	user?: {
		id: string;
		role: string;
		email?: string;
		name?: string | null;
		avatarUrl?: string | null;
		status?: string;
	};
	/** Workspace details for the user's active workspace membership */
	workspace?: {
		id: string;
		name: string;
		role: string;
	};
	isNewUser?: boolean;
	warning?: string;
	/** e.g. "pending", "active" */
	status?: string;
	/** Human-readable message from the backend (e.g. "Your account is pending admin approval") */
	message?: string;
	/** Email address returned for new users (from Qwikbuild JWT) */
	email?: string;
	/** Display name returned for new users (from Qwikbuild JWT) */
	name?: string;
	/** Backend-directed route: always honour (waiting-room, onboarding, or role-based destination) */
	redirectTo?: string;
	/** List of all workspaces the user belongs to (for workspace switching) */
	workspaces?: WorkspaceInfo[];
}

/**
 * Extended JWT payload (after token extension)
 * Contains both Qwikbuild claims and app-specific claims
 */
export interface ExtendedJwtPayload extends QwikbuildJwtPayload {
	app_userId: string;
	app_role: string;
	workspace_id?: string;
}
