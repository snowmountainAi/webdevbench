import type { Context, Next } from "hono";

/**
 * Middleware factory that checks if the authenticated user has one of the required roles.
 * Superadmin always bypasses role checks.
 */
export function requireRole(...roles: string[]) {
	return async (c: Context, next: Next) => {
		const jwtPayload = c.get("jwtPayload");
		if (!jwtPayload) {
			return c.json({ error: "Unauthorized" }, 401);
		}

		const appRole = jwtPayload.app_role as string;

		// Superadmin always allowed
		if (appRole === "superadmin") {
			return next();
		}

		if (!roles.includes(appRole)) {
			return c.json({ error: "Forbidden: Insufficient role" }, 403);
		}

		return next();
	};
}

/**
 * Middleware that extracts and validates branch_id from JWT payload.
 * Admin/superadmin can have null branch_id (they see all branches).
 * Teacher/student/parent must have a branch assigned.
 */
export function requireBranch() {
	return async (c: Context, next: Next) => {
		const jwtPayload = c.get("jwtPayload");
		if (!jwtPayload) {
			return c.json({ error: "Unauthorized" }, 401);
		}

		const branchId = jwtPayload.branch_id as string | null;
		const appRole = jwtPayload.app_role as string;

		// Set branchId for downstream handlers
		c.set("branchId", branchId);

		// Admin/superadmin can have null branch_id
		if (appRole === "superadmin" || appRole === "admin") {
			return next();
		}

		// Teacher/student/parent must have a branch assigned
		if (!branchId) {
			return c.json({ error: "No branch assigned" }, 403);
		}

		return next();
	};
}

/**
 * Helper function to extract authenticated user info from JWT payload.
 * Returns { userId, role, branchId } from the JWT payload.
 */
export function getAuthUser(c: Context): {
	userId: string;
	role: string;
	branchId: string | null;
} {
	const jwtPayload = c.get("jwtPayload");
	return {
		userId: jwtPayload?.app_userId as string,
		role: jwtPayload?.app_role as string,
		branchId: (jwtPayload?.branch_id as string) ?? null,
	};
}