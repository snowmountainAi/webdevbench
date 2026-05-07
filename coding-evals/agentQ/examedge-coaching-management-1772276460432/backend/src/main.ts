// Hono API Server - Add routes below
import { Hono, type Context, type Next } from "hono";
import { jwt } from "hono/jwt";
import { cors } from "hono/cors";
import { db } from "./db/index.ts";
import { extendTokenHandler } from "./auth.ts";
import type {
	ApiErrorResponse,
	HealthCheckResponse,
} from "@shared/types/api.ts";
import {
	getPresignedUrlForUpload,
	getPresignedUrlForDownload,
} from "./utils.ts";
import adminUsers from "./routes/admin/users.ts";
import adminBatches from "./routes/admin/batches.ts";
import adminBranches from "./routes/admin/branches.ts";
import adminParentStudent from "./routes/admin/parentStudent.ts";
import adminSubjects from "./routes/admin/subjects.ts";
import adminDashboard from "./routes/admin/dashboard.ts";
import adminAttendance from "./routes/admin/attendance.ts";
import profileRoutes from "./routes/profile.ts";
import notificationRoutes from "./routes/notifications.ts";
import leaderboardRoutes from "./routes/leaderboard.ts";
import teacherAttendance from "./routes/teacher/attendance.ts";
import teacherAssignments from "./routes/teacher/assignments.ts";
import teacherTests from "./routes/teacher/tests.ts";
import teacherDoubts from "./routes/teacher/doubts.ts";
import studentAttendance from "./routes/student/attendance.ts";
import studentAssignments from "./routes/student/assignments.ts";
import studentTests from "./routes/student/tests.ts";
import parentAttendance from "./routes/parent/attendance.ts";
import parentAssignments from "./routes/parent/assignments.ts";
import parentTests from "./routes/parent/tests.ts";
import adminTests from "./routes/admin/tests.ts";
import adminFees from "./routes/admin/fees.ts";
import adminAnnouncements from "./routes/admin/announcements.ts";
import studentFees from "./routes/student/fees.ts";
import studentDoubts from "./routes/student/doubts.ts";
import parentFees from "./routes/parent/fees.ts";
import cronRoutes from "./routes/cron.ts";
import dashboardRoutes from "./routes/dashboard.routes.ts";

const app = new Hono();
app.use("*", cors());

// JWT middleware - skip public routes
app.use("*", async (c: Context, next: Next): Promise<Response | void> => {
	if (
		c.req.path.startsWith("/data/public/") ||
		c.req.path === "/auth/extend-token" ||
		c.req.path.startsWith("/cron/")
	) {
		return next();
	}
	const secret = Deno.env.get("VITE_JWT_SECRET") || Deno.env.get("APP_JWT_SECRET");
	if (!secret)
		return c.json(
			{ error: "Server config error" } satisfies ApiErrorResponse,
			500,
		);
	try {
		await jwt({ secret, alg: "HS256" })(c, next);
	} catch {
		return c.json({ error: "Unauthorized" } satisfies ApiErrorResponse, 401);
	}
});

// === AUTH: EXTEND TOKEN ===
// The extend token handler is implemented in backend/src/auth.ts
// ⚠️ DO NOT DELETE OR MODIFY COMMENTS in auth.ts - they contain essential documentation
app.post("/auth/extend-token", extendTokenHandler);

// === PUBLIC ROUTES ===
app.get(
	"/data/public/health",
	(c: Context): Response =>
		c.json({ status: "ok" } satisfies HealthCheckResponse),
);

// === FILES: PRESIGNED URL ===
// Get presigned URL for uploading a file to S3
// POST /files/presigned-url/upload
app.post("/files/presigned-url/upload", async (c: Context) => {
	const { fileName, contentType } = await c.req.json();
	const { url, key } = await getPresignedUrlForUpload({
		fileName,
		contentType,
	});
	return c.json({ url, key });
});

// Get presigned URL for downloading a file from S3
// GET /files/presigned-url/download
app.get("/files/presigned-url/download", async (c: Context) => {
	const key = c.req.query("key");
	const { url } = await getPresignedUrlForDownload({ key });
	return c.json({ url });
});

// === PROTECTED ROUTES ===

// Profile routes (/profile/me, /profile/me/language)
app.route("/profile", profileRoutes);

// Admin routes (all require superadmin via middleware in each sub-router)
app.route("/admin/users", adminUsers);
app.route("/admin/batches", adminBatches);
app.route("/admin/branches", adminBranches);
app.route("/admin/parent-student", adminParentStudent);
app.route("/admin/subjects", adminSubjects);
app.route("/admin/dashboard", adminDashboard);
app.route("/admin/attendance", adminAttendance);
app.route("/admin/tests", adminTests);
app.route("/admin", adminFees);
app.route("/admin/announcements", adminAnnouncements);

// Teacher routes
app.route("/teacher/attendance", teacherAttendance);
app.route("/teacher/assignments", teacherAssignments);
app.route("/teacher/tests", teacherTests);
app.route("/teacher/doubts", teacherDoubts);

// Student routes
app.route("/student/attendance", studentAttendance);
app.route("/student/assignments", studentAssignments);
app.route("/student/tests", studentTests);
app.route("/student/fees", studentFees);
app.route("/student/doubts", studentDoubts);

// Parent routes
app.route("/parent/attendance", parentAttendance);
app.route("/parent/assignments", parentAssignments);
app.route("/parent/tests", parentTests);
app.route("/parent/fees", parentFees);

// Dashboard routes (role-specific, auth handled per-endpoint)
app.route("/dashboard", dashboardRoutes);

// Leaderboard routes (authenticated users, no superadmin required)
app.route("/leaderboard", leaderboardRoutes);

// Notification routes
app.route("/notifications", notificationRoutes);

// Cron routes (called by scheduler)
app.route("/cron", cronRoutes);

app.notFound(
	(c: Context): Response =>
		c.json({ error: "Not found" } satisfies ApiErrorResponse, 404),
);
app.onError(
	(e: Error, c: Context): Response =>
		c.json({ error: e.message } satisfies ApiErrorResponse, 500),
);

export default app;
