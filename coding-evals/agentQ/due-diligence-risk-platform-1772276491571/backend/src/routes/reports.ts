import { Hono } from "hono";
import { eq, and, desc, sql, count, lt, isNull, ne } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  reports,
  reportVersions,
  reportAnnotations,
  reportShareLinks,
  cases,
  workspaces,
  workspaceMemberships,
  auditTrail,
} from "../db/schema.ts";
import { verifyToken, requireRole, requireWorkspace } from "../middleware/auth.ts";
import { createAuditLog, extractIpAddress } from "../utils/auditLog.ts";
import { createNotification } from "../utils/notifications.ts";
import { hashPassword, verifyPassword } from "../password.ts";

type AppEnv = {
  Variables: {
    userId: string;
    userRole: string;
    workspaceId: string;
    userEmail: string;
  };
};

const reportsApp = new Hono<AppEnv>();

// ============================================================
// PUBLIC Hono instance — NO auth middleware applied
// ============================================================
const publicReportsApp = new Hono();

// GET /reports/shared/:token — Access shared report (NO AUTH)
publicReportsApp.get("/reports/shared/:token", async (c) => {
  try {
    const token = c.req.param("token");
    const password = c.req.query("password");

    // Find share link
    const [link] = await db
      .select()
      .from(reportShareLinks)
      .where(eq(reportShareLinks.token, token))
      .limit(1);

    if (!link) {
      return c.json({ error: "Share link not found" }, 404);
    }

    if (link.isRevoked) {
      return c.json({ error: "This share link has been revoked" }, 404);
    }

    // Check expiry
    if (new Date(link.expiresAt) < new Date()) {
      return c.json({ error: "This share link has expired" }, 404);
    }

    // Check password if required
    if (link.passwordHash) {
      if (!password) {
        return c.json({ error: "Password required to access this report" }, 401);
      }
      const isValid = await verifyPassword(password, link.passwordHash);
      if (!isValid) {
        return c.json({ error: "Invalid password" }, 401);
      }
    }

    // Increment access count
    await db
      .update(reportShareLinks)
      .set({ accessCount: sql`${reportShareLinks.accessCount} + 1` })
      .where(eq(reportShareLinks.id, link.id));

    // Fetch report
    const [report] = await db
      .select()
      .from(reports)
      .where(eq(reports.id, link.reportId))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    return c.json({
      title: report.title,
      contentJson: report.contentJson,
      reportType: report.reportType,
      version: report.version,
      createdAt: report.createdAt,
    });
  } catch (err: any) {
    console.error("shared-report error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// AUTHENTICATED Hono instance — auth middleware for all routes below
// ============================================================
reportsApp.use("*", verifyToken());
reportsApp.use("*", requireWorkspace());

// ============================================================
// GET /cases/:id/reports — List reports for a case
// ============================================================
reportsApp.get("/cases/:id/reports", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const caseId = c.req.param("id");

    // Verify case belongs to workspace
    const [caseResult] = await db
      .select()
      .from(cases)
      .where(and(eq(cases.id, caseId), eq(cases.workspaceId, workspaceId)))
      .limit(1);

    if (!caseResult) {
      return c.json({ error: "Case not found" }, 404);
    }

    const reportsList = await db
      .select()
      .from(reports)
      .where(eq(reports.caseId, caseId))
      .orderBy(desc(reports.createdAt));

    return c.json({ data: reportsList });
  } catch (err: any) {
    console.error("list-reports error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// GET /reports/:id — Full report details (includes share links)
// ============================================================
reportsApp.get("/reports/:id", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const reportId = c.req.param("id");

    const results = await db
      .select({
        report: reports,
        caseName: cases.caseName,
      })
      .from(reports)
      .leftJoin(cases, eq(reports.caseId, cases.id))
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (results.length === 0 || !results[0].report) {
      return c.json({ error: "Report not found" }, 404);
    }

    const report = results[0].report;
    const caseName = results[0].caseName;

    // Fetch active (non-revoked) share links for this report
    const links = await db
      .select()
      .from(reportShareLinks)
      .where(and(eq(reportShareLinks.reportId, reportId), eq(reportShareLinks.isRevoked, false)));

    const shareLinks = links.map((l) => ({
      id: l.id,
      reportId: l.reportId,
      token: l.token,
      hasPassword: !!l.passwordHash,
      accessCount: l.accessCount,
      expiresAt: l.expiresAt,
      createdAt: l.createdAt,
    }));

    return c.json({ ...report, caseName, shareLinks });
  } catch (err: any) {
    console.error("get-report error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// PUT /reports/:id/status/ready-for-review
// ============================================================
reportsApp.put("/reports/:id/status/ready-for-review", async (c) => {
  try {
    const userId = c.get("userId") as string;
    const workspaceId = c.get("workspaceId") as string;
    const userEmail = c.get("userEmail") as string;
    const reportId = c.req.param("id");

    const [report] = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    if (report.status !== "draft" && report.status !== "changes_requested") {
      return c.json({ error: `Cannot transition from '${report.status}' to 'ready_for_review'` }, 400);
    }

    const beforeStatus = report.status;

    const [updated] = await db
      .update(reports)
      .set({ status: "ready_for_review", updatedAt: sql`now()` })
      .where(eq(reports.id, reportId))
      .returning();

    // Notify lead analysts
    try {
      const leadAnalysts = await db
        .select()
        .from(workspaceMemberships)
        .where(and(eq(workspaceMemberships.workspaceId, workspaceId), eq(workspaceMemberships.role, "lead_analyst")));

      for (const member of leadAnalysts) {
        await createNotification(db, {
          workspaceId,
          userId: member.userId,
          type: "report_ready_for_review",
          title: "Report Ready for Review",
          message: `Report "${report.title}" is ready for your review.`,
          relatedEntityType: "report",
          relatedEntityId: reportId,
        });
      }
    } catch (_e) { /* non-fatal */ }

    // Audit log
    await createAuditLog(db, {
      workspaceId,
      userId,
      userEmail,
      action: "report.status_changed",
      entityType: "report",
      entityId: reportId,
      ipAddress: extractIpAddress(c),
      before: { status: beforeStatus },
      after: { status: "ready_for_review" },
    });

    return c.json(updated);
  } catch (err: any) {
    console.error("ready-for-review error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// PUT /reports/:id/status/request-changes — Lead analyst only
// ============================================================
reportsApp.put(
  "/reports/:id/status/request-changes",
  requireRole("lead_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const userEmail = c.get("userEmail") as string;
      const reportId = c.req.param("id");
      const body = await c.req.json();

      if (!body.feedback || typeof body.feedback !== "string" || body.feedback.trim().length === 0) {
        return c.json({ error: "feedback is required" }, 400);
      }

      const [report] = await db
        .select()
        .from(reports)
        .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
        .limit(1);

      if (!report) {
        return c.json({ error: "Report not found" }, 404);
      }

      if (report.status !== "ready_for_review") {
        return c.json({ error: `Cannot request changes on report with status '${report.status}'. Report must be 'ready_for_review'.` }, 400);
      }

      const beforeStatus = report.status;

      const [updated] = await db
        .update(reports)
        .set({
          status: "changes_requested",
          feedback: body.feedback.trim(),
          updatedAt: sql`now()`,
        })
        .where(eq(reports.id, reportId))
        .returning();

      // Notify the assigned analyst on the case
      try {
        const [caseResult] = await db
          .select()
          .from(cases)
          .where(eq(cases.id, report.caseId))
          .limit(1);

        if (caseResult?.createdBy) {
          await createNotification(db, {
            workspaceId,
            userId: caseResult.createdBy,
            type: "report_changes_requested",
            title: "Changes Requested on Report",
            message: `Changes requested on "${report.title}": ${body.feedback.trim().substring(0, 200)}`,
            relatedEntityType: "report",
            relatedEntityId: reportId,
          });
        }
      } catch (_e) { /* non-fatal */ }

      await createAuditLog(db, {
        workspaceId,
        userId,
        userEmail,
        action: "report.status_changed",
        entityType: "report",
        entityId: reportId,
        ipAddress: extractIpAddress(c),
        before: { status: beforeStatus },
        after: { status: "changes_requested", feedback: body.feedback.trim() },
      });

      return c.json(updated);
    } catch (err: any) {
      console.error("request-changes error:", err);
      return c.json({ error: "Internal server error" }, 500);
    }
  }
);

// ============================================================
// PUT /reports/:id/status/approve — Lead analyst only
// ============================================================
reportsApp.put(
  "/reports/:id/status/approve",
  requireRole("lead_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const userEmail = c.get("userEmail") as string;
      const reportId = c.req.param("id");

      const [report] = await db
        .select()
        .from(reports)
        .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
        .limit(1);

      if (!report) {
        return c.json({ error: "Report not found" }, 404);
      }

      if (report.status !== "ready_for_review") {
        return c.json({ error: `Cannot approve report with status '${report.status}'. Report must be 'ready_for_review'.` }, 400);
      }

      const beforeStatus = report.status;

      const [updated] = await db
        .update(reports)
        .set({
          status: "approved",
          isLocked: true,
          updatedAt: sql`now()`,
        })
        .where(eq(reports.id, reportId))
        .returning();

      await createAuditLog(db, {
        workspaceId,
        userId,
        userEmail,
        action: "report.approved",
        entityType: "report",
        entityId: reportId,
        ipAddress: extractIpAddress(c),
        before: { status: beforeStatus },
        after: { status: "approved", isLocked: true },
      });

      return c.json(updated);
    } catch (err: any) {
      console.error("approve-report error:", err);
      return c.json({ error: "Internal server error" }, 500);
    }
  }
);

// ============================================================
// PUT /reports/:id/status/flag — Compliance officer only
// ============================================================
reportsApp.put(
  "/reports/:id/status/flag",
  requireRole("compliance_officer"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const userEmail = c.get("userEmail") as string;
      const reportId = c.req.param("id");
      const body = await c.req.json();

      if (!body.note || typeof body.note !== "string" || body.note.trim().length === 0) {
        return c.json({ error: "note is required" }, 400);
      }

      const [report] = await db
        .select()
        .from(reports)
        .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
        .limit(1);

      if (!report) {
        return c.json({ error: "Report not found" }, 404);
      }

      const beforeStatus = report.status;

      const [updated] = await db
        .update(reports)
        .set({
          previousStatusBeforeFlag: report.status,
          status: "flagged",
          updatedAt: sql`now()`,
        })
        .where(eq(reports.id, reportId))
        .returning();

      // Notify lead analysts
      try {
        const leadAnalysts = await db
          .select()
          .from(workspaceMemberships)
          .where(and(eq(workspaceMemberships.workspaceId, workspaceId), eq(workspaceMemberships.role, "lead_analyst")));

        for (const member of leadAnalysts) {
          await createNotification(db, {
            workspaceId,
            userId: member.userId,
            type: "report_flagged",
            title: "Report Flagged",
            message: `Report "${report.title}" has been flagged: ${body.note.trim().substring(0, 200)}`,
            relatedEntityType: "report",
            relatedEntityId: reportId,
          });
        }
      } catch (_e) { /* non-fatal */ }

      await createAuditLog(db, {
        workspaceId,
        userId,
        userEmail,
        action: "report.flagged",
        entityType: "report",
        entityId: reportId,
        ipAddress: extractIpAddress(c),
        before: { status: beforeStatus },
        after: { status: "flagged", note: body.note.trim() },
      });

      return c.json(updated);
    } catch (err: any) {
      console.error("flag-report error:", err);
      return c.json({ error: "Internal server error" }, 500);
    }
  }
);

// ============================================================
// PUT /reports/:id/status/unflag — Compliance officer or lead analyst
// ============================================================
reportsApp.put(
  "/reports/:id/status/unflag",
  requireRole("compliance_officer", "lead_analyst"),
  async (c) => {
    try {
      const userId = c.get("userId") as string;
      const workspaceId = c.get("workspaceId") as string;
      const userEmail = c.get("userEmail") as string;
      const reportId = c.req.param("id");

      const [report] = await db
        .select()
        .from(reports)
        .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
        .limit(1);

      if (!report) {
        return c.json({ error: "Report not found" }, 404);
      }

      if (report.status !== "flagged") {
        return c.json({ error: "Report is not flagged" }, 400);
      }

      const restoredStatus = report.previousStatusBeforeFlag || "approved";

      const [updated] = await db
        .update(reports)
        .set({
          status: restoredStatus,
          previousStatusBeforeFlag: null,
          updatedAt: sql`now()`,
        })
        .where(eq(reports.id, reportId))
        .returning();

      await createAuditLog(db, {
        workspaceId,
        userId,
        userEmail,
        action: "report.unflagged",
        entityType: "report",
        entityId: reportId,
        ipAddress: extractIpAddress(c),
        before: { status: "flagged" },
        after: { status: restoredStatus },
      });

      return c.json(updated);
    } catch (err: any) {
      console.error("unflag-report error:", err);
      return c.json({ error: "Internal server error" }, 500);
    }
  }
);

// ============================================================
// GET /reports/:id/versions — List versions (max 5 most recent)
// ============================================================
reportsApp.get("/reports/:id/versions", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const reportId = c.req.param("id");

    // Verify report belongs to workspace
    const [report] = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    const versions = await db
      .select()
      .from(reportVersions)
      .where(eq(reportVersions.reportId, reportId))
      .orderBy(desc(reportVersions.versionNumber))
      .limit(5);

    return c.json({ data: versions });
  } catch (err: any) {
    console.error("list-versions error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// GET /reports/:id/versions/:versionId — Get specific version
// ============================================================
reportsApp.get("/reports/:id/versions/:versionId", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const reportId = c.req.param("id");
    const versionId = c.req.param("versionId");

    const [report] = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    const [version] = await db
      .select()
      .from(reportVersions)
      .where(and(eq(reportVersions.id, versionId), eq(reportVersions.reportId, reportId)))
      .limit(1);

    if (!version) {
      return c.json({ error: "Version not found" }, 404);
    }

    return c.json(version);
  } catch (err: any) {
    console.error("get-version error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// GET /reports/:id/versions/:versionId/diff — Diff against previous version
// ============================================================
reportsApp.get("/reports/:id/versions/:versionId/diff", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const reportId = c.req.param("id");
    const versionId = c.req.param("versionId");

    const [report] = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    const [currentVersion] = await db
      .select()
      .from(reportVersions)
      .where(and(eq(reportVersions.id, versionId), eq(reportVersions.reportId, reportId)))
      .limit(1);

    if (!currentVersion) {
      return c.json({ error: "Version not found" }, 404);
    }

    // Find previous version
    const [previousVersion] = await db
      .select()
      .from(reportVersions)
      .where(
        and(
          eq(reportVersions.reportId, reportId),
          eq(reportVersions.versionNumber, currentVersion.versionNumber - 1)
        )
      )
      .limit(1);

    const currentContent = (currentVersion.contentJson as Record<string, any>) || {};
    const previousContent = previousVersion
      ? (previousVersion.contentJson as Record<string, any>) || {}
      : {};

    // Compare section by section
    const allKeys = new Set([...Object.keys(currentContent), ...Object.keys(previousContent)]);
    const sections: any[] = [];

    for (const key of allKeys) {
      const inPrev = key in previousContent;
      const inCurr = key in currentContent;

      if (inCurr && !inPrev) {
        sections.push({ key, status: "added", after: currentContent[key] });
      } else if (!inCurr && inPrev) {
        sections.push({ key, status: "removed", before: previousContent[key] });
      } else if (JSON.stringify(currentContent[key]) !== JSON.stringify(previousContent[key])) {
        sections.push({ key, status: "changed", before: previousContent[key], after: currentContent[key] });
      } else {
        sections.push({ key, status: "unchanged" });
      }
    }

    return c.json({ sections });
  } catch (err: any) {
    console.error("diff-versions error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// POST /reports/:id/annotations — Add annotation/override
// ============================================================
reportsApp.post("/reports/:id/annotations", async (c) => {
  try {
    const userId = c.get("userId") as string;
    const workspaceId = c.get("workspaceId") as string;
    const userEmail = c.get("userEmail") as string;
    const reportId = c.req.param("id");
    const body = await c.req.json();

    // Validate
    if (!body.sectionKey || typeof body.sectionKey !== "string") {
      return c.json({ error: "sectionKey is required" }, 400);
    }
    if (!body.overrideText || typeof body.overrideText !== "string") {
      return c.json({ error: "overrideText is required" }, 400);
    }
    if (!body.justification || typeof body.justification !== "string") {
      return c.json({ error: "justification is required" }, 400);
    }

    const [report] = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    if (report.isLocked) {
      return c.json({ error: "Report is locked and cannot be modified" }, 400);
    }

    const contentObj = (report.contentJson as Record<string, any>) || {};
    const originalContent = contentObj[body.sectionKey] ?? null;

    // Create annotation
    const [annotation] = await db
      .insert(reportAnnotations)
      .values({
        reportId,
        sectionKey: body.sectionKey,
        originalContent: typeof originalContent === "string" ? originalContent : JSON.stringify(originalContent),
        overrideText: body.overrideText,
        justification: body.justification,
        createdBy: userId,
      })
      .returning();

    // Update report content with override
    const updatedContent = { ...contentObj, [body.sectionKey]: body.overrideText };
    const newVersion = report.version + 1;

    await db
      .update(reports)
      .set({
        contentJson: updatedContent,
        version: newVersion,
        updatedAt: sql`now()`,
      })
      .where(eq(reports.id, reportId));

    // Create version entry
    await db.insert(reportVersions).values({
      reportId,
      versionNumber: newVersion,
      contentJson: updatedContent,
      createdBy: userId,
      changeDescription: `Annotation override on section: ${body.sectionKey}`,
    });

    // If more than 5 versions, delete the oldest
    const allVersions = await db
      .select({ id: reportVersions.id, versionNumber: reportVersions.versionNumber })
      .from(reportVersions)
      .where(eq(reportVersions.reportId, reportId))
      .orderBy(desc(reportVersions.versionNumber));

    if (allVersions.length > 5) {
      const toDelete = allVersions.slice(5);
      for (const v of toDelete) {
        await db.delete(reportVersions).where(eq(reportVersions.id, v.id));
      }
    }

    // Audit log
    await createAuditLog(db, {
      workspaceId,
      userId,
      userEmail,
      action: "annotation.created",
      entityType: "report",
      entityId: reportId,
      ipAddress: extractIpAddress(c),
      before: { [body.sectionKey]: originalContent },
      after: { [body.sectionKey]: body.overrideText },
    });

    return c.json(annotation, 201);
  } catch (err: any) {
    console.error("create-annotation error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// GET /reports/:id/annotations — List annotations
// ============================================================
reportsApp.get("/reports/:id/annotations", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const reportId = c.req.param("id");

    const [report] = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    const annotations = await db
      .select()
      .from(reportAnnotations)
      .where(eq(reportAnnotations.reportId, reportId))
      .orderBy(desc(reportAnnotations.createdAt));

    return c.json({ data: annotations });
  } catch (err: any) {
    console.error("list-annotations error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// POST /reports/:id/share — Generate share link
// ============================================================
reportsApp.post("/reports/:id/share", async (c) => {
  try {
    const userId = c.get("userId") as string;
    const workspaceId = c.get("workspaceId") as string;
    const userEmail = c.get("userEmail") as string;
    const reportId = c.req.param("id");
    const body = await c.req.json().catch(() => ({}));

    const [report] = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    if (report.status === "flagged") {
      return c.json({ error: "Flagged reports cannot be shared" }, 400);
    }

    if (report.status !== "approved") {
      return c.json({ error: "Only approved reports can be shared" }, 400);
    }

    // Generate secure token
    const tokenBytes = new Uint8Array(32);
    crypto.getRandomValues(tokenBytes);
    const token = Array.from(tokenBytes).map(b => b.toString(16).padStart(2, "0")).join("");

    // Hash password if provided
    let pwHash: string | null = null;
    if (body.password && typeof body.password === "string" && body.password.length > 0) {
      pwHash = await hashPassword(body.password);
    }

    // Expires in 30 days
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    const [link] = await db
      .insert(reportShareLinks)
      .values({
        reportId,
        token,
        passwordHash: pwHash,
        expiresAt,
        createdBy: userId,
      })
      .returning();

    await createAuditLog(db, {
      workspaceId,
      userId,
      userEmail,
      action: "share_link.created",
      entityType: "report",
      entityId: reportId,
      ipAddress: extractIpAddress(c),
      after: { linkId: link.id, expiresAt, hasPassword: !!pwHash },
    });

    return c.json({
      url: `/reports/shared/${token}`,
      token,
      expiresAt,
      id: link.id,
    }, 201);
  } catch (err: any) {
    console.error("create-share-link error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// DELETE /reports/:id/share/:linkId — Revoke share link
// ============================================================
reportsApp.delete("/reports/:id/share/:linkId", async (c) => {
  try {
    const userId = c.get("userId") as string;
    const workspaceId = c.get("workspaceId") as string;
    const userEmail = c.get("userEmail") as string;
    const reportId = c.req.param("id");
    const linkId = c.req.param("linkId");

    const [report] = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    const [updated] = await db
      .update(reportShareLinks)
      .set({ isRevoked: true })
      .where(and(eq(reportShareLinks.id, linkId), eq(reportShareLinks.reportId, reportId)))
      .returning();

    if (!updated) {
      return c.json({ error: "Share link not found" }, 404);
    }

    await createAuditLog(db, {
      workspaceId,
      userId,
      userEmail,
      action: "share_link.revoked",
      entityType: "report",
      entityId: reportId,
      ipAddress: extractIpAddress(c),
      after: { linkId, revoked: true },
    });

    return c.json({ success: true });
  } catch (err: any) {
    console.error("revoke-share-link error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ============================================================
// GET /reports/:id/export/pdf — HTML export (print-to-PDF)
// ============================================================
reportsApp.get("/reports/:id/export/pdf", async (c) => {
  try {
    const workspaceId = c.get("workspaceId") as string;
    const reportId = c.req.param("id");

    const [report] = await db
      .select()
      .from(reports)
      .where(and(eq(reports.id, reportId), eq(reports.workspaceId, workspaceId)))
      .limit(1);

    if (!report) {
      return c.json({ error: "Report not found" }, 404);
    }

    // Get workspace for name
    const [workspace] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);

    // Get annotations
    const annotations = await db
      .select()
      .from(reportAnnotations)
      .where(eq(reportAnnotations.reportId, reportId));

    const annotatedSections = new Set(annotations.map(a => a.sectionKey));
    const content = (report.contentJson as Record<string, any>) || {};

    const sectionOrder = [
      "executive_summary",
      "entity_profile",
      "financial_analysis",
      "risk_assessment",
      "contradictions_red_flags",
      "recommendations",
      "appendix",
    ];

    const sectionTitles: Record<string, string> = {
      executive_summary: "Executive Summary",
      entity_profile: "Entity Profile",
      financial_analysis: "Financial Analysis",
      risk_assessment: "Risk Assessment",
      contradictions_red_flags: "Contradictions & Red Flags",
      recommendations: "Recommendations",
      appendix: "Appendix",
    };

    const escapeHtml = (str: string) =>
      String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    let sectionsHtml = "";
    for (const key of sectionOrder) {
      if (content[key] === undefined) continue;
      const title = sectionTitles[key] || key;
      const isAnnotated = annotatedSections.has(key);
      const value = typeof content[key] === "string" ? content[key] : JSON.stringify(content[key], null, 2);

      sectionsHtml += `
        <div class="section ${isAnnotated ? 'annotated' : ''}" style="page-break-inside: avoid;">
          <h2>${escapeHtml(title)}</h2>
          ${isAnnotated ? '<div class="annotation-badge">✏️ Analyst Override Applied</div>' : ''}
          <div class="section-content">${escapeHtml(value).replace(/\n/g, "<br>")}</div>
        </div>`;
    }

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(report.title)}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1a1a2e; line-height: 1.6; padding: 40px; max-width: 900px; margin: 0 auto; }
  .header { text-align: center; border-bottom: 3px solid #0f3460; padding-bottom: 20px; margin-bottom: 10px; }
  .header h1 { font-size: 24px; color: #0f3460; }
  .header .workspace { font-size: 14px; color: #555; margin-top: 5px; }
  .ai-banner { background: #e74c3c; color: white; text-align: center; padding: 12px; font-weight: bold; font-size: 14px; margin-bottom: 30px; border-radius: 4px; }
  .section { margin-bottom: 30px; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px; }
  .section h2 { color: #0f3460; font-size: 18px; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #eee; }
  .section-content { white-space: pre-wrap; font-size: 14px; }
  .annotated { background: #fffde7; border-color: #f9a825; }
  .annotation-badge { background: #f9a825; color: #333; display: inline-block; padding: 2px 10px; border-radius: 4px; font-size: 12px; margin-bottom: 10px; }
  .footer { text-align: center; font-size: 11px; color: #999; border-top: 1px solid #eee; padding-top: 15px; margin-top: 40px; }
  @media print {
    body { padding: 20px; }
    .section { page-break-inside: avoid; }
    .ai-banner { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .annotated { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(report.title)}</h1>
    <div class="workspace">${escapeHtml(workspace?.name || "")}</div>
    <div class="workspace">Version ${report.version} | Status: ${escapeHtml(report.status)} | Generated: ${new Date(report.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</div>
  </div>
  <div class="ai-banner">⚠️ AI-Generated — Verify Independently Before Acting</div>
  ${sectionsHtml}
  <div class="footer">
    Generated on ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST | ${escapeHtml(workspace?.name || "")} | Report ID: ${report.id}
  </div>
</body>
</html>`;

    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="report-${report.id}.html"`,
      },
    });
  } catch (err: any) {
    console.error("export-pdf error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

export { publicReportsApp };
export default reportsApp;
