import { Hono } from "hono";
import type { Context } from "hono";
import { db } from "../db/index.ts";
import {
	fees,
	users,
	parentStudent,
	notifications,
} from "../db/schema.ts";
import { eq, and, sql, desc, inArray, count, lt } from "drizzle-orm";
import { requireRole, getAuthUser } from "../middleware/auth.ts";

const app = new Hono();

// ═══════════════════════════════════════════════════════════════════════════════
// 1. POST /bulk — Bulk create fees
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/bulk", requireRole("admin"), async (c: Context) => {
	try {
		const { role } = getAuthUser(c);
		const body = await c.req.json();

		const { student_ids, branch_id, amount, due_date, month, year } = body;

		if (
			!student_ids || !Array.isArray(student_ids) || student_ids.length === 0 ||
			!branch_id || !amount || !due_date || !month || !year
		) {
			return c.json(
				{ error: "student_ids (non-empty array), branch_id, amount, due_date, month, year are required" },
				400,
			);
		}

		if (month < 1 || month > 12) {
			return c.json({ error: "month must be between 1 and 12" }, 400);
		}

		const createdFees = [];
		for (const studentId of student_ids) {
			// Validate student exists and has role='student'
			const student = await db.query.users.findFirst({
				where: and(eq(users.id, studentId), eq(users.role, "student")),
			});
			if (!student) continue; // skip invalid student IDs

			const [created] = await db
				.insert(fees)
				.values({
					studentId,
					branchId: branch_id,
					amount: String(amount),
					dueDate: due_date,
					month,
					year,
				})
				.returning();
			createdFees.push(created);
		}

		return c.json({ created: createdFees.length, fees: createdFees }, 201);
	} catch (error) {
		console.error("Error bulk creating fees:", error);
		return c.json({ error: "Failed to bulk create fees" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. GET /overdue — Get overdue fees
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/overdue", requireRole("admin"), async (c: Context) => {
	try {
		const branchId = c.req.query("branch_id") ?? null;
		const today = new Date().toISOString().split("T")[0];

		const conditions: any[] = [
			lt(fees.dueDate, today),
			inArray(fees.status, ["pending", "partially_paid"]),
		];

		if (branchId) {
			conditions.push(eq(fees.branchId, branchId));
		}

		const overdueFees = await db
			.select({
				id: fees.id,
				studentId: fees.studentId,
				branchId: fees.branchId,
				amount: fees.amount,
				dueDate: fees.dueDate,
				status: fees.status,
				month: fees.month,
				year: fees.year,
				notes: fees.notes,
				createdAt: fees.createdAt,
				studentName: users.fullName,
			})
			.from(fees)
			.leftJoin(users, eq(fees.studentId, users.id))
			.where(and(...conditions))
			.orderBy(desc(fees.dueDate));

		return c.json({ data: overdueFees });
	} catch (error) {
		console.error("Error fetching overdue fees:", error);
		return c.json({ error: "Failed to fetch overdue fees" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. GET /summary — Admin dashboard fee stats
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/summary", requireRole("admin"), async (c: Context) => {
	try {
		const branchId = c.req.query("branch_id") ?? null;
		const month = c.req.query("month") ?? null;
		const year = c.req.query("year") ?? null;

		const conditions: any[] = [];
		if (branchId) conditions.push(eq(fees.branchId, branchId));
		if (month) conditions.push(eq(fees.month, parseInt(month)));
		if (year) conditions.push(eq(fees.year, parseInt(year)));

		const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

		const [result] = await db
			.select({
				totalBilled: sql<string>`coalesce(sum(${fees.amount}::numeric), 0)`,
				totalCollected: sql<string>`coalesce(sum(case when ${fees.status} = 'paid' then ${fees.amount}::numeric else 0 end), 0)`,
				totalPending: sql<string>`coalesce(sum(case when ${fees.status} in ('pending', 'partially_paid') then ${fees.amount}::numeric else 0 end), 0)`,
				totalOverdue: sql<string>`coalesce(sum(case when ${fees.status} = 'overdue' then ${fees.amount}::numeric else 0 end), 0)`,
				totalStudents: sql<number>`count(distinct ${fees.studentId})::int`,
				paidCount: sql<number>`count(*) filter (where ${fees.status} = 'paid')::int`,
				pendingCount: sql<number>`count(*) filter (where ${fees.status} in ('pending', 'partially_paid'))::int`,
				overdueCount: sql<number>`count(*) filter (where ${fees.status} = 'overdue')::int`,
			})
			.from(fees)
			.where(whereClause);

		return c.json({
			totalBilled: result.totalBilled,
			totalCollected: result.totalCollected,
			totalPending: result.totalPending,
			totalOverdue: result.totalOverdue,
			totalStudents: result.totalStudents,
			paidCount: result.paidCount,
			pendingCount: result.pendingCount,
			overdueCount: result.overdueCount,
		});
	} catch (error) {
		console.error("Error fetching fee summary:", error);
		return c.json({ error: "Failed to fetch fee summary" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 4. GET /payment-info — Static payment details
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/payment-info", async (c: Context) => {
	return c.json({
		bankName: "State Bank of India",
		accountNumber: "XXXX1234",
		ifscCode: "SBIN0001234",
		upiId: "smartcoach@upi",
		accountHolderName: "SmartCoach Academy",
	});
});

// ═══════════════════════════════════════════════════════════════════════════════
// 5. GET /student/:studentId/summary — Student fee summary
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/student/:studentId/summary", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const { studentId } = c.req.param();

		// Access control
		if (role === "student") {
			if (studentId !== userId) {
				return c.json({ error: "Forbidden: you can only view your own fees" }, 403);
			}
		} else if (role === "parent") {
			const link = await db
				.select({ id: parentStudent.id })
				.from(parentStudent)
				.where(
					and(
						eq(parentStudent.parentId, userId),
						eq(parentStudent.studentId, studentId),
					),
				)
				.limit(1);
			if (link.length === 0) {
				return c.json({ error: "Forbidden: student is not linked to you" }, 403);
			}
		} else if (role === "teacher") {
			return c.json({ error: "Forbidden" }, 403);
		}
		// admin/superadmin: no restriction

		const [summary] = await db
			.select({
				totalDue: sql<string>`coalesce(sum(${fees.amount}::numeric), 0)`,
				totalPaid: sql<string>`coalesce(sum(case when ${fees.status} = 'paid' then ${fees.amount}::numeric else 0 end), 0)`,
			})
			.from(fees)
			.where(eq(fees.studentId, studentId));

		const totalDue = parseFloat(summary.totalDue);
		const totalPaid = parseFloat(summary.totalPaid);
		const outstandingBalance = totalDue - totalPaid;

		const studentFees = await db
			.select({
				id: fees.id,
				studentId: fees.studentId,
				branchId: fees.branchId,
				amount: fees.amount,
				dueDate: fees.dueDate,
				status: fees.status,
				month: fees.month,
				year: fees.year,
				paidAt: fees.paidAt,
				markedBy: fees.markedBy,
				notes: fees.notes,
				createdAt: fees.createdAt,
				updatedAt: fees.updatedAt,
			})
			.from(fees)
			.where(eq(fees.studentId, studentId))
			.orderBy(desc(fees.dueDate));

		return c.json({
			totalDue: totalDue.toFixed(2),
			totalPaid: totalPaid.toFixed(2),
			outstandingBalance: outstandingBalance.toFixed(2),
			fees: studentFees,
		});
	} catch (error) {
		console.error("Error fetching student fee summary:", error);
		return c.json({ error: "Failed to fetch student fee summary" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 6. POST /check-overdue — Trigger overdue check and notify parents
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/check-overdue", requireRole("admin"), async (c: Context) => {
	try {
		const today = new Date().toISOString().split("T")[0];

		// Find pending fees that are past due date
		const overdueFeeRecords = await db
			.select({
				id: fees.id,
				studentId: fees.studentId,
				branchId: fees.branchId,
				amount: fees.amount,
				month: fees.month,
				year: fees.year,
			})
			.from(fees)
			.where(
				and(
					lt(fees.dueDate, today),
					eq(fees.status, "pending"),
				),
			);

		if (overdueFeeRecords.length === 0) {
			return c.json({ updatedCount: 0 });
		}

		const overdueIds = overdueFeeRecords.map((f) => f.id);

		// Update all to overdue
		await db
			.update(fees)
			.set({
				status: "overdue",
				updatedAt: new Date(),
			})
			.where(inArray(fees.id, overdueIds));

		// Create parent notifications
		for (const fee of overdueFeeRecords) {
			try {
				const parentLinks = await db
					.select({ parentId: parentStudent.parentId })
					.from(parentStudent)
					.where(eq(parentStudent.studentId, fee.studentId));

				for (const link of parentLinks) {
					await db.insert(notifications).values({
						userId: link.parentId,
						type: "fee",
						title: "Fee Overdue",
						message: `Fee for ${fee.month}/${fee.year} of amount ₹${fee.amount} is overdue for your child.`,
						referenceId: fee.id,
						referenceType: "fee",
					});
				}
			} catch (err) {
				console.error("Error sending fee overdue notification:", err);
			}
		}

		return c.json({ updatedCount: overdueFeeRecords.length });
	} catch (error) {
		console.error("Error checking overdue fees:", error);
		return c.json({ error: "Failed to check overdue fees" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 7. GET / — List fees with filters
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const studentIdFilter = c.req.query("student_id") ?? null;
		const branchId = c.req.query("branch_id") ?? null;
		const status = c.req.query("status") ?? null;
		const month = c.req.query("month") ?? null;
		const year = c.req.query("year") ?? null;
		const page = parseInt(c.req.query("page") || "1");
		const limit = parseInt(c.req.query("limit") || "20");
		const offset = (page - 1) * limit;

		// Role-based access
		if (role === "teacher") {
			return c.json({ error: "Forbidden" }, 403);
		}

		const conditions: any[] = [];

		if (role === "student") {
			// Students can only see their own fees
			conditions.push(eq(fees.studentId, userId));
		} else if (role === "parent") {
			// Parents can only see their linked children's fees
			const children = await db
				.select({ studentId: parentStudent.studentId })
				.from(parentStudent)
				.where(eq(parentStudent.parentId, userId));
			const childIds = children.map((ch) => ch.studentId);
			if (childIds.length === 0) {
				return c.json({ data: [], total: 0, page, limit });
			}
			conditions.push(inArray(fees.studentId, childIds));
		} else {
			// admin/superadmin: apply optional filters
			if (studentIdFilter) {
				conditions.push(eq(fees.studentId, studentIdFilter));
			}
		}

		// Common filters (for all roles)
		if (branchId) conditions.push(eq(fees.branchId, branchId));
		if (status) conditions.push(eq(fees.status, status as any));
		if (month) conditions.push(eq(fees.month, parseInt(month)));
		if (year) conditions.push(eq(fees.year, parseInt(year)));

		const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

		// Count total
		const [totalResult] = await db
			.select({ value: count() })
			.from(fees)
			.where(whereClause);

		// Fetch fees with student name
		const feeRecords = await db
			.select({
				id: fees.id,
				studentId: fees.studentId,
				branchId: fees.branchId,
				amount: fees.amount,
				dueDate: fees.dueDate,
				status: fees.status,
				month: fees.month,
				year: fees.year,
				paidAt: fees.paidAt,
				markedBy: fees.markedBy,
				notes: fees.notes,
				createdAt: fees.createdAt,
				updatedAt: fees.updatedAt,
				studentName: users.fullName,
			})
			.from(fees)
			.leftJoin(users, eq(fees.studentId, users.id))
			.where(whereClause)
			.orderBy(desc(fees.dueDate))
			.limit(limit)
			.offset(offset);

		return c.json({
			data: feeRecords,
			total: totalResult.value,
			page,
			limit,
		});
	} catch (error) {
		console.error("Error listing fees:", error);
		return c.json({ error: "Failed to list fees" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 8. POST / — Create single fee
// ═══════════════════════════════════════════════════════════════════════════════
app.post("/", requireRole("admin"), async (c: Context) => {
	try {
		const body = await c.req.json();
		const { student_id, branch_id, amount, due_date, month, year, notes } = body;

		if (!student_id || !branch_id || !amount || !due_date || !month || !year) {
			return c.json(
				{ error: "student_id, branch_id, amount, due_date, month, year are required" },
				400,
			);
		}

		if (month < 1 || month > 12) {
			return c.json({ error: "month must be between 1 and 12" }, 400);
		}

		// Validate student exists and has role='student'
		const student = await db.query.users.findFirst({
			where: and(eq(users.id, student_id), eq(users.role, "student")),
		});
		if (!student) {
			return c.json({ error: "Student not found or user is not a student" }, 404);
		}

		const [created] = await db
			.insert(fees)
			.values({
				studentId: student_id,
				branchId: branch_id,
				amount: String(amount),
				dueDate: due_date,
				month,
				year,
				notes: notes ?? null,
			})
			.returning();

		return c.json(created, 201);
	} catch (error: any) {
		if (error.code === "23503" || error.message?.includes("foreign key")) {
			return c.json({ error: "Invalid student_id or branch_id reference" }, 400);
		}
		console.error("Error creating fee:", error);
		return c.json({ error: "Failed to create fee" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 9. GET /:id — Get single fee
// ═══════════════════════════════════════════════════════════════════════════════
app.get("/:id", async (c: Context) => {
	try {
		const { userId, role } = getAuthUser(c);
		const { id } = c.req.param();

		const [feeRecord] = await db
			.select({
				id: fees.id,
				studentId: fees.studentId,
				branchId: fees.branchId,
				amount: fees.amount,
				dueDate: fees.dueDate,
				status: fees.status,
				month: fees.month,
				year: fees.year,
				paidAt: fees.paidAt,
				markedBy: fees.markedBy,
				notes: fees.notes,
				createdAt: fees.createdAt,
				updatedAt: fees.updatedAt,
				studentName: users.fullName,
			})
			.from(fees)
			.leftJoin(users, eq(fees.studentId, users.id))
			.where(eq(fees.id, id));

		if (!feeRecord) {
			return c.json({ error: "Fee not found" }, 404);
		}

		// Access control
		if (role === "student") {
			if (feeRecord.studentId !== userId) {
				return c.json({ error: "Forbidden" }, 403);
			}
		} else if (role === "parent") {
			const link = await db
				.select({ id: parentStudent.id })
				.from(parentStudent)
				.where(
					and(
						eq(parentStudent.parentId, userId),
						eq(parentStudent.studentId, feeRecord.studentId),
					),
				)
				.limit(1);
			if (link.length === 0) {
				return c.json({ error: "Forbidden: student is not linked to you" }, 403);
			}
		} else if (role === "teacher") {
			return c.json({ error: "Forbidden" }, 403);
		}
		// admin/superadmin: no restriction

		return c.json(feeRecord);
	} catch (error) {
		console.error("Error fetching fee:", error);
		return c.json({ error: "Failed to fetch fee" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 10. PUT /:id — Update fee
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id", requireRole("admin"), async (c: Context) => {
	try {
		const { id } = c.req.param();
		const body = await c.req.json();

		// Check fee exists
		const existing = await db.query.fees.findFirst({
			where: eq(fees.id, id),
		});
		if (!existing) {
			return c.json({ error: "Fee not found" }, 404);
		}

		// Cannot update if paid
		if (existing.status === "paid") {
			return c.json({ error: "Cannot update a paid fee" }, 400);
		}

		if (body.month !== undefined && (body.month < 1 || body.month > 12)) {
			return c.json({ error: "month must be between 1 and 12" }, 400);
		}

		const updateData: Record<string, any> = {
			updatedAt: new Date(),
		};
		if (body.amount !== undefined) updateData.amount = String(body.amount);
		if (body.due_date !== undefined) updateData.dueDate = body.due_date;
		if (body.notes !== undefined) updateData.notes = body.notes;
		if (body.month !== undefined) updateData.month = body.month;
		if (body.year !== undefined) updateData.year = body.year;

		const [updated] = await db
			.update(fees)
			.set(updateData)
			.where(eq(fees.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error updating fee:", error);
		return c.json({ error: "Failed to update fee" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 11. DELETE /:id — Delete fee
// ═══════════════════════════════════════════════════════════════════════════════
app.delete("/:id", requireRole("admin"), async (c: Context) => {
	try {
		const { id } = c.req.param();

		const existing = await db.query.fees.findFirst({
			where: eq(fees.id, id),
		});
		if (!existing) {
			return c.json({ error: "Fee not found" }, 404);
		}

		if (existing.status !== "pending") {
			return c.json({ error: "Can only delete fees with 'pending' status" }, 400);
		}

		await db.delete(fees).where(eq(fees.id, id));

		return c.json({ success: true });
	} catch (error) {
		console.error("Error deleting fee:", error);
		return c.json({ error: "Failed to delete fee" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 12. PUT /:id/mark-paid — Mark fee as paid
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id/mark-paid", requireRole("admin"), async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);
		const { id } = c.req.param();
		const body = await c.req.json();

		const existing = await db.query.fees.findFirst({
			where: eq(fees.id, id),
		});
		if (!existing) {
			return c.json({ error: "Fee not found" }, 404);
		}

		if (existing.status === "paid") {
			return c.json({ error: "Fee is already marked as paid" }, 400);
		}

		const updateData: Record<string, any> = {
			status: "paid" as const,
			paidAt: body.paid_at ? new Date(body.paid_at) : new Date(),
			markedBy: userId,
			updatedAt: new Date(),
		};

		if (body.notes !== undefined) {
			updateData.notes = body.notes;
		}

		const [updated] = await db
			.update(fees)
			.set(updateData)
			.where(eq(fees.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error marking fee as paid:", error);
		return c.json({ error: "Failed to mark fee as paid" }, 500);
	}
});

// ═══════════════════════════════════════════════════════════════════════════════
// 13. PUT /:id/mark-partial — Mark partial payment
// ═══════════════════════════════════════════════════════════════════════════════
app.put("/:id/mark-partial", requireRole("admin"), async (c: Context) => {
	try {
		const { userId } = getAuthUser(c);
		const { id } = c.req.param();
		const body = await c.req.json();

		if (!body.amount_paid) {
			return c.json({ error: "amount_paid is required" }, 400);
		}

		const existing = await db.query.fees.findFirst({
			where: eq(fees.id, id),
		});
		if (!existing) {
			return c.json({ error: "Fee not found" }, 404);
		}

		if (existing.status === "paid") {
			return c.json({ error: "Fee is already fully paid" }, 400);
		}

		let updatedNotes = `Partial payment: ₹${body.amount_paid} of ₹${existing.amount}`;
		if (existing.notes) {
			updatedNotes = `${existing.notes}\n${updatedNotes}`;
		}
		if (body.notes) {
			updatedNotes = `${updatedNotes}\n${body.notes}`;
		}

		const [updated] = await db
			.update(fees)
			.set({
				status: "partially_paid" as const,
				notes: updatedNotes,
				markedBy: userId,
				updatedAt: new Date(),
			})
			.where(eq(fees.id, id))
			.returning();

		return c.json(updated);
	} catch (error) {
		console.error("Error marking partial payment:", error);
		return c.json({ error: "Failed to mark partial payment" }, 500);
	}
});

export default app;
