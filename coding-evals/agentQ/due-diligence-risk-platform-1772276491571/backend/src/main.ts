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
import onboardingApp from "./routes/onboarding.ts";
import authRoutes from "./routes/auth.ts";
import workspaceApp from "./routes/workspace.ts";
import dashboardApp from "./routes/dashboard.ts";
import casesApp from "./routes/cases.ts";
import documentsApp from "./routes/documents.ts";
import searchApp from "./routes/search.ts";
import creditsApp from "./routes/credits.ts";
import analysisApp from "./routes/analysis.ts";
import reportsApp, { publicReportsApp } from "./routes/reports.ts";
import auditTrailApp from "./routes/auditTrail.ts";
import notificationsApp from "./routes/notifications.ts";
import simulationsApp from "./routes/simulations.ts";
import cronApp from "./routes/cron.ts";

const app = new Hono();
app.use("*", cors());

// JWT middleware - skip public routes
app.use("*", async (c: Context, next: Next): Promise<Response | void> => {
		if (
		c.req.path.startsWith("/data/public/") ||
		c.req.path === "/auth/extend-token" ||
		c.req.path.startsWith("/data/reports/shared/") ||
		c.req.path.startsWith("/data/cron/")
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
	if (!key) return c.json({ error: "Missing 'key' query parameter" }, 400);
	const { url } = await getPresignedUrlForDownload({ key });
	return c.json({ url });
});

// === PROTECTED ROUTES ===
// Mount sub-route apps
app.route("/data/public/onboarding", onboardingApp);
app.route("/data/auth", authRoutes);
app.route("/data/workspace", workspaceApp);
app.route("/data/dashboard", dashboardApp);
app.route("/data/cases", casesApp);
app.route("/data/documents", documentsApp);
app.route("/data/search", searchApp);
app.route("/data/credits", creditsApp);
app.route("/data/analysis", analysisApp);
app.route("/data/simulations", simulationsApp);
app.route("/data", publicReportsApp);
app.route("/data", reportsApp);
app.route("/data", auditTrailApp);
app.route("/data", notificationsApp);
app.route("/data/cron", cronApp);

app.notFound(
	(c: Context): Response =>
		c.json({ error: "Not found" } satisfies ApiErrorResponse, 404),
);
app.onError(
	(e: Error, c: Context): Response =>
		c.json({ error: e.message } satisfies ApiErrorResponse, 500),
);

export default app;
