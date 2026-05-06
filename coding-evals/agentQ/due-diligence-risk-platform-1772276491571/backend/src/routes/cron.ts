import { Hono } from "hono";
import { eq, and, sql, desc, count, gte, lte, inArray, isNotNull } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  cases,
  workspaces,
  workspaceMemberships,
  notifications,
  auditTrail,
  creditLedger,
  analysisResults,
} from "../db/schema.ts";
import { getWorkspaceBalance } from "../services/credits.ts";

const cronApp = new Hono();

// Cron auth middleware - check x-cron-secret header
cronApp.use("*", async (c, next) => {
  const cronSecret = Deno.env.get("CRON_SECRET");
  if (cronSecret) {
    const providedSecret = c.req.header("x-cron-secret");
    if (providedSecret !== cronSecret) {
      return c.json({ error: "Unauthorized" }, 401);
    }
  }
  // If CRON_SECRET is not set, allow the request (development mode)
  await next();
});

// POST /deadline-alerts
cronApp.post("/deadline-alerts", async (c) => {
  try {
    // Get all active cases with deadlines
    const activeCases = await db
      .select({
        id: cases.id,
        workspaceId: cases.workspaceId,
        caseName: cases.caseName,
        deadline: cases.deadline,
      })
      .from(cases)
      .where(
        and(
          eq(cases.status, "active"),
          isNotNull(cases.deadline)
        )
      );

    let totalAlertsSent = 0;

    for (const caseRow of activeCases) {
      const deadlineDate = new Date(caseRow.deadline!);
      const now = new Date();
      const daysRemaining = (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);

      let alertMembers: { userId: string }[] = [];
      let notifTitle = "";
      let notifMessage = "";

      if (daysRemaining >= 6.5 && daysRemaining <= 7.5) {
        // 7-day alert - notify lead_analysts
        alertMembers = await db
          .select({ userId: workspaceMemberships.userId })
          .from(workspaceMemberships)
          .where(
            and(
              eq(workspaceMemberships.workspaceId, caseRow.workspaceId),
              eq(workspaceMemberships.role, "lead_analyst"),
              eq(workspaceMemberships.status, "active")
            )
          );
        notifTitle = "Case Deadline Approaching (7 days)";
        notifMessage = `The case '${caseRow.caseName}' has a deadline on ${caseRow.deadline} (approximately 7 days remaining). Please review and take necessary action.`;
      } else if (daysRemaining >= 1.5 && daysRemaining <= 2.5) {
        // 2-day alert - notify lead_analysts and firm_admins
        alertMembers = await db
          .select({ userId: workspaceMemberships.userId })
          .from(workspaceMemberships)
          .where(
            and(
              eq(workspaceMemberships.workspaceId, caseRow.workspaceId),
              inArray(workspaceMemberships.role, ["lead_analyst", "firm_admin"]),
              eq(workspaceMemberships.status, "active")
            )
          );
        notifTitle = "URGENT: Case Deadline in 2 Days";
        notifMessage = `URGENT: The case '${caseRow.caseName}' has a deadline on ${caseRow.deadline} (approximately 2 days remaining). Immediate attention required.`;
      } else {
        continue;
      }

      // Insert notifications for each member
      for (const member of alertMembers) {
        await db.insert(notifications).values({
          workspaceId: caseRow.workspaceId,
          userId: member.userId,
          type: "deadline_alert",
          title: notifTitle,
          message: notifMessage,
          relatedEntityType: "case",
          relatedEntityId: caseRow.id,
        });
        totalAlertsSent++;
      }

      // Insert audit trail for this case alert
      if (alertMembers.length > 0) {
        await db.insert(auditTrail).values({
          workspaceId: caseRow.workspaceId,
          userId: null,
          action: "cron_deadline_alert",
          entityType: "case",
          entityId: caseRow.id,
          metadata: { daysRemaining: Math.round(daysRemaining), alertsSent: alertMembers.length },
        });
      }
    }

    return c.json({
      alerts_sent: totalAlertsSent,
      cases_checked: activeCases.length,
    });
  } catch (err: any) {
    console.error("cron deadline-alerts error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// POST /daily-summary
cronApp.post("/daily-summary", async (c) => {
  try {
    const allWorkspaces = await db.select({ id: workspaces.id, name: workspaces.name }).from(workspaces);

    let totalNotifications = 0;
    let workspacesProcessed = 0;

    for (const ws of allWorkspaces) {
      // Get analyst members
      const members = await db
        .select({ userId: workspaceMemberships.userId })
        .from(workspaceMemberships)
        .where(
          and(
            eq(workspaceMemberships.workspaceId, ws.id),
            inArray(workspaceMemberships.role, ["lead_analyst", "junior_analyst"]),
            eq(workspaceMemberships.status, "active")
          )
        );

      if (members.length === 0) continue;

      // Count active cases
      const [activeCasesResult] = await db
        .select({ count: count() })
        .from(cases)
        .where(
          and(
            eq(cases.workspaceId, ws.id),
            eq(cases.status, "active")
          )
        );

      // Count pending/processing analyses
      const [pendingAnalysesResult] = await db
        .select({ count: count() })
        .from(analysisResults)
        .where(
          and(
            eq(analysisResults.workspaceId, ws.id),
            inArray(analysisResults.status, ["pending", "processing"])
          )
        );

      // Count cases with deadline within next 7 days
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
      const [approachingDeadlinesResult] = await db
        .select({ count: count() })
        .from(cases)
        .where(
          and(
            eq(cases.workspaceId, ws.id),
            isNotNull(cases.deadline),
            sql`${cases.deadline} > now()`,
            sql`${cases.deadline} <= ${sevenDaysFromNow.toISOString()}`
          )
        );

      const activeCasesCount = activeCasesResult.count;
      const pendingCount = pendingAnalysesResult.count;
      const approachingCount = approachingDeadlinesResult.count;

      const message = `Your daily summary for '${ws.name}': ${activeCasesCount} active cases, ${pendingCount} pending analyses, ${approachingCount} approaching deadlines.`;

      for (const member of members) {
        await db.insert(notifications).values({
          workspaceId: ws.id,
          userId: member.userId,
          type: "case_summary",
          title: "Your Daily Case Summary",
          message,
        });
        totalNotifications++;
      }

      // Audit trail per workspace
      await db.insert(auditTrail).values({
        workspaceId: ws.id,
        userId: null,
        action: "cron_daily_summary",
        entityType: "workspace",
        entityId: ws.id,
        metadata: { activeCases: activeCasesCount, pendingAnalyses: pendingCount, approachingDeadlines: approachingCount },
      });

      workspacesProcessed++;
    }

    return c.json({
      notifications_created: totalNotifications,
      workspaces_processed: workspacesProcessed,
    });
  } catch (err: any) {
    console.error("cron daily-summary error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// POST /monthly-credit-report
cronApp.post("/monthly-credit-report", async (c) => {
  try {
    const allWorkspaces = await db.select({ id: workspaces.id, name: workspaces.name }).from(workspaces);

    const summaries: any[] = [];

    for (const ws of allWorkspaces) {
      // First day of current month
      const now = new Date();
      const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      // Total credits consumed this month
      const [totalConsumedResult] = await db
        .select({
          total: sql<number>`COALESCE(SUM(ABS(${creditLedger.changeAmount})), 0)`,
        })
        .from(creditLedger)
        .where(
          and(
            eq(creditLedger.workspaceId, ws.id),
            sql`${creditLedger.changeAmount} < 0`,
            gte(creditLedger.createdAt, firstDayOfMonth.toISOString())
          )
        );

      const totalConsumed = Number(totalConsumedResult.total);

      // Credits by user
      const creditsByUser = await db
        .select({
          userId: creditLedger.userId,
          total: sql<number>`SUM(ABS(${creditLedger.changeAmount}))`,
        })
        .from(creditLedger)
        .where(
          and(
            eq(creditLedger.workspaceId, ws.id),
            sql`${creditLedger.changeAmount} < 0`,
            gte(creditLedger.createdAt, firstDayOfMonth.toISOString())
          )
        )
        .groupBy(creditLedger.userId);

      // Credits by action type
      const creditsByAction = await db
        .select({
          actionType: creditLedger.actionType,
          total: sql<number>`SUM(ABS(${creditLedger.changeAmount}))`,
        })
        .from(creditLedger)
        .where(
          and(
            eq(creditLedger.workspaceId, ws.id),
            sql`${creditLedger.changeAmount} < 0`,
            gte(creditLedger.createdAt, firstDayOfMonth.toISOString())
          )
        )
        .groupBy(creditLedger.actionType);

      // Burn rate: credits used in last 30 days / 30
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const [last30Result] = await db
        .select({
          total: sql<number>`COALESCE(SUM(ABS(${creditLedger.changeAmount})), 0)`,
        })
        .from(creditLedger)
        .where(
          and(
            eq(creditLedger.workspaceId, ws.id),
            sql`${creditLedger.changeAmount} < 0`,
            gte(creditLedger.createdAt, thirtyDaysAgo.toISOString())
          )
        );

      const burnRate = Number(last30Result.total) / 30;

      // Current balance
      const currentBalance = await getWorkspaceBalance(db, ws.id);

      // Projected runway
      const projectedRunway = burnRate > 0 ? Math.floor(currentBalance / burnRate) : null;

      // Get firm_admin members
      const admins = await db
        .select({ userId: workspaceMemberships.userId })
        .from(workspaceMemberships)
        .where(
          and(
            eq(workspaceMemberships.workspaceId, ws.id),
            eq(workspaceMemberships.role, "firm_admin"),
            eq(workspaceMemberships.status, "active")
          )
        );

      const summaryMessage = `Monthly credit report for '${ws.name}': ${totalConsumed} credits consumed this month, ${currentBalance} remaining, burn rate ${burnRate.toFixed(1)}/day, projected runway ${projectedRunway !== null ? projectedRunway + " days" : "N/A"}.`;

      for (const admin of admins) {
        await db.insert(notifications).values({
          workspaceId: ws.id,
          userId: admin.userId,
          type: "credit_warning",
          title: "Monthly Credit Usage Report",
          message: summaryMessage,
        });
      }

      // Audit trail
      await db.insert(auditTrail).values({
        workspaceId: ws.id,
        userId: null,
        action: "cron_monthly_credit_report",
        entityType: "workspace",
        entityId: ws.id,
        metadata: {
          totalConsumed,
          currentBalance,
          burnRate: Number(burnRate.toFixed(2)),
          projectedRunway,
        },
      });

      summaries.push({
        workspaceId: ws.id,
        workspaceName: ws.name,
        totalConsumed,
        currentBalance,
        burnRate: Number(burnRate.toFixed(2)),
        projectedRunway,
        creditsByUser: creditsByUser.map((r) => ({
          userId: r.userId,
          total: Number(r.total),
        })),
        creditsByAction: creditsByAction.map((r) => ({
          actionType: r.actionType,
          total: Number(r.total),
        })),
        adminsNotified: admins.length,
      });
    }

    return c.json({
      workspaces_processed: allWorkspaces.length,
      summaries,
    });
  } catch (err: any) {
    console.error("cron monthly-credit-report error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

// POST /stale-case-detection
cronApp.post("/stale-case-detection", async (c) => {
  try {
    // Get all active cases across all workspaces
    const activeCases = await db
      .select({
        id: cases.id,
        workspaceId: cases.workspaceId,
        caseName: cases.caseName,
        updatedAt: cases.updatedAt,
      })
      .from(cases)
      .where(eq(cases.status, "active"));

    let remindersSent = 0;
    let casesArchived = 0;

    for (const caseRow of activeCases) {
      // Find most recent audit trail entry for this case
      const [latestAudit] = await db
        .select({ createdAt: auditTrail.createdAt })
        .from(auditTrail)
        .where(
          and(
            eq(auditTrail.entityType, "case"),
            eq(auditTrail.entityId, caseRow.id)
          )
        )
        .orderBy(desc(auditTrail.createdAt))
        .limit(1);

      const lastActivityStr = latestAudit?.createdAt ?? caseRow.updatedAt;
      const lastActivity = new Date(lastActivityStr);
      const now = new Date();
      const daysSinceActivity = (now.getTime() - lastActivity.getTime()) / (1000 * 60 * 60 * 24);

      if (daysSinceActivity > 30) {
        // Auto-archive
        await db
          .update(cases)
          .set({ status: "archived", updatedAt: sql`now()` })
          .where(eq(cases.id, caseRow.id));

        // Get lead_analyst members
        const members = await db
          .select({ userId: workspaceMemberships.userId })
          .from(workspaceMemberships)
          .where(
            and(
              eq(workspaceMemberships.workspaceId, caseRow.workspaceId),
              eq(workspaceMemberships.role, "lead_analyst"),
              eq(workspaceMemberships.status, "active")
            )
          );

        for (const member of members) {
          await db.insert(notifications).values({
            workspaceId: caseRow.workspaceId,
            userId: member.userId,
            type: "stale_case",
            title: "Case Auto-Archived Due to Inactivity",
            message: `The case '${caseRow.caseName}' has been automatically archived due to 30+ days of inactivity.`,
            relatedEntityType: "case",
            relatedEntityId: caseRow.id,
          });
        }

        casesArchived++;

        // Audit trail
        await db.insert(auditTrail).values({
          workspaceId: caseRow.workspaceId,
          userId: null,
          action: "cron_stale_case_detection",
          entityType: "case",
          entityId: caseRow.id,
          metadata: { daysSinceActivity: Math.round(daysSinceActivity), action: "archived" },
        });
      } else if (daysSinceActivity > 14) {
        // Reminder
        const members = await db
          .select({ userId: workspaceMemberships.userId })
          .from(workspaceMemberships)
          .where(
            and(
              eq(workspaceMemberships.workspaceId, caseRow.workspaceId),
              eq(workspaceMemberships.role, "lead_analyst"),
              eq(workspaceMemberships.status, "active")
            )
          );

        for (const member of members) {
          await db.insert(notifications).values({
            workspaceId: caseRow.workspaceId,
            userId: member.userId,
            type: "stale_case",
            title: "Inactive Case Reminder",
            message: `The case '${caseRow.caseName}' has been inactive for ${Math.round(daysSinceActivity)} days. Please review or consider archiving.`,
            relatedEntityType: "case",
            relatedEntityId: caseRow.id,
          });
          remindersSent++;
        }

        // Audit trail
        await db.insert(auditTrail).values({
          workspaceId: caseRow.workspaceId,
          userId: null,
          action: "cron_stale_case_detection",
          entityType: "case",
          entityId: caseRow.id,
          metadata: { daysSinceActivity: Math.round(daysSinceActivity), action: "reminder" },
        });
      }
    }

    return c.json({
      reminders_sent: remindersSent,
      cases_archived: casesArchived,
      total_cases_checked: activeCases.length,
    });
  } catch (err: any) {
    console.error("cron stale-case-detection error:", err);
    return c.json({ error: "Internal server error", details: err.message }, 500);
  }
});

export default cronApp;
