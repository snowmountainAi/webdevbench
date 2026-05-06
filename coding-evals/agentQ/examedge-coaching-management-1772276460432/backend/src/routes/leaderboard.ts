import { Hono } from "hono";
import { db } from "../db/index.ts";
import { testScores, tests, users, branches } from "../db/schema.ts";
import { sql } from "drizzle-orm";
import { requireAuth } from "../middleware/requireAuth.ts";

const app = new Hono();

app.use("*", requireAuth);

// GET /top10 — Top 10 students by average percentage across ALL tests
app.get("/top10", async (c) => {
  try {
    const rows = await db.execute(sql`
      SELECT
        u.id AS student_id,
        u.name AS student_name,
        COALESCE(b.name, 'N/A') AS branch_name,
        ROUND(AVG(ts.score::float / t.total_marks * 100)::numeric, 1) AS average_percentage,
        COUNT(ts.id)::int AS tests_taken
      FROM test_scores ts
      INNER JOIN tests t ON ts.test_id = t.id
      INNER JOIN users u ON ts.student_id = u.id
      LEFT JOIN branches b ON u.branch_id = b.id
      WHERE t.total_marks > 0
      GROUP BY u.id, u.name, b.name
      ORDER BY average_percentage DESC
      LIMIT 10
    `);

    const data = (rows.rows || rows).map((row: any, index: number) => ({
      rank: index + 1,
      studentName: row.student_name,
      branchName: row.branch_name,
      averagePercentage: Number(row.average_percentage),
      testsTaken: Number(row.tests_taken),
    }));

    return c.json({ data });
  } catch (err: any) {
    console.error("Error fetching leaderboard:", err);
    return c.json({ data: [], error: "Failed to fetch leaderboard" }, 500);
  }
});

export default app;
