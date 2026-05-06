import { Hono } from "hono";
import { db } from "../../db/index.ts";
import { studentFees, feePlans, parentStudents } from "../../db/schema.ts";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);
app.use("*", requireRole("parent"));

// Helper: format date as DD/MM/YYYY
function formatDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

// GET /:studentId - Get a specific child's fee records
app.get("/:studentId", async (c) => {
  try {
    const jwt = c.get("jwtPayload");
    const parentId = jwt.app_userId;
    const studentId = Number(c.req.param("studentId"));

    if (isNaN(studentId)) {
      return c.json({ error: "Invalid student ID" }, 400);
    }

    // Verify parent-student link via parentStudents table
    const [link] = await db
      .select({ id: parentStudents.id })
      .from(parentStudents)
      .where(
        and(
          eq(parentStudents.parentId, parentId),
          eq(parentStudents.studentId, studentId)
        )
      );

    if (!link) {
      return c.json({ error: "You do not have access to this student's data" }, 403);
    }

    // Get all fee records for this student
    const fees = await db
      .select({
        id: studentFees.id,
        month: studentFees.month,
        year: studentFees.year,
        amount_due: studentFees.amountDue,
        amount_paid: studentFees.amountPaid,
        status: studentFees.status,
        due_date: studentFees.dueDate,
        paid_date: studentFees.paidDate,
        fee_plan_id: studentFees.feePlanId,
      })
      .from(studentFees)
      .where(eq(studentFees.studentId, studentId))
      .orderBy(desc(studentFees.year), desc(studentFees.month));

    // Get fee plan info
    let feePlan = null;
    if (fees.length > 0) {
      const [plan] = await db
        .select({
          name: feePlans.name,
          plan_type: feePlans.planType,
          amount: feePlans.amount,
        })
        .from(feePlans)
        .where(eq(feePlans.id, fees[0].fee_plan_id));

      if (plan) {
        feePlan = plan;
      }
    }

    const formattedFees = fees.map((f) => ({
      id: f.id,
      month: f.month,
      year: f.year,
      amount_due: f.amount_due,
      amount_paid: f.amount_paid,
      status: f.status,
      due_date: formatDate(f.due_date),
      paid_date: formatDate(f.paid_date),
    }));

    return c.json({
      fee_plan: feePlan,
      fees: formattedFees,
    });
  } catch (err: any) {
    console.error("Error fetching child fees:", err);
    return c.json({ error: "Failed to fetch fees" }, 500);
  }
});

export default app;
