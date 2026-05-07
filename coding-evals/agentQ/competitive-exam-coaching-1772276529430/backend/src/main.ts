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
import usersRoutes from "./routes/users.ts";
import profileRoutes from "./routes/profile.ts";
import branchesRoutes from "./routes/branches.ts";
import subjectsRoutes from "./routes/subjects.ts";
import roomsRoutes from "./routes/rooms.ts";
import batchesRoutes from "./routes/batches.ts";
import schedulesRoutes from "./routes/schedules.ts";
import parentStudentsRoutes from "./routes/parent-students.ts";
import attendanceRoutes from "./routes/attendance.ts";
import testsRoutes from "./routes/tests.ts";
import performanceRoutes from "./routes/performance.ts";
import feesRoutes from "./routes/fees.ts";
import materialsRoutes from "./routes/materials.ts";
import messagesRoutes from "./routes/messages.ts";
import notificationsRoutes from "./routes/notifications.ts";
import dashboardRoutes from "./routes/dashboard.ts";

const app = new Hono();
app.use("*", cors());

// JWT middleware - skip public routes
app.use("*", async (c: Context, next: Next): Promise<Response | void> => {
	if (
		c.req.path.startsWith("/data/public/") ||
		c.req.path === "/auth/extend-token"
	) {
		return next();
	}
	const secret = Deno.env.get("APP_JWT_SECRET");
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
app.route("/api/users", usersRoutes);
app.route("/api/profile", profileRoutes);
app.route("/api/branches", branchesRoutes);
app.route("/api/subjects", subjectsRoutes);
app.route("/api/rooms", roomsRoutes);
app.route("/api/batches", batchesRoutes);
app.route("/api/schedules", schedulesRoutes);
app.route("/api/parent-student", parentStudentsRoutes);
app.route("/api/attendance", attendanceRoutes);
app.route("/api/tests", testsRoutes);
app.route("/api/performance", performanceRoutes);
app.route("/api/fees", feesRoutes);
app.route("/api/materials", materialsRoutes);
app.route("/api/messages", messagesRoutes);
app.route("/api/notifications", notificationsRoutes);
app.route("/api/dashboard", dashboardRoutes);

app.notFound(
	(c: Context): Response =>
		c.json({ error: "Not found" } satisfies ApiErrorResponse, 404),
);
app.onError(
	(e: Error, c: Context): Response =>
		c.json({ error: e.message } satisfies ApiErrorResponse, 500),
);

export default app;