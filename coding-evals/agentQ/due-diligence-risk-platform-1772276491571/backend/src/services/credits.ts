import { eq, desc } from "drizzle-orm";
import { creditLedger } from "../db/schema.ts";

/**
 * Get the current credit balance for a workspace.
 * Returns the balanceAfter from the most recent ledger entry, or 1000 as default.
 */
export async function getWorkspaceBalance(db: any, workspaceId: string): Promise<number> {
  const result = await db
    .select({ balanceAfter: creditLedger.balanceAfter })
    .from(creditLedger)
    .where(eq(creditLedger.workspaceId, workspaceId))
    .orderBy(desc(creditLedger.createdAt))
    .limit(1);

  if (result.length === 0) {
    return 1000; // default starting credits
  }

  return result[0].balanceAfter;
}

/**
 * Deduct credits atomically using a transaction.
 * Inserts a negative ledger entry and returns it.
 * Throws an HTTP-like error with status 402 if insufficient credits.
 */
export async function deductCredits(
  db: any,
  workspaceId: string,
  userId: string,
  amount: number,
  actionType: string,
  options?: {
    caseId?: string;
    documentId?: string;
    description?: string;
    aiModelUsed?: string;
  }
): Promise<any> {
  const caseId = options?.caseId ?? null;
  const documentId = options?.documentId ?? null;
  const description = options?.description ?? `Credit deduction: ${actionType}`;
  const aiModelUsed = options?.aiModelUsed ?? null;

  // Use transaction for atomicity
  const result = await db.transaction(async (tx: any) => {
    // Get current balance from the latest ledger entry
    const balanceResult = await tx
      .select({ balanceAfter: creditLedger.balanceAfter })
      .from(creditLedger)
      .where(eq(creditLedger.workspaceId, workspaceId))
      .orderBy(desc(creditLedger.createdAt))
      .limit(1);

    const currentBalance = balanceResult.length > 0 ? balanceResult[0].balanceAfter : 1000;

    if (currentBalance < amount) {
      const error = new Error("Insufficient credits");
      (error as any).status = 402;
      (error as any).currentBalance = currentBalance;
      (error as any).required = amount;
      throw error;
    }

    const balanceAfter = currentBalance - amount;

    // Insert negative ledger entry
    const [ledgerEntry] = await tx
      .insert(creditLedger)
      .values({
        workspaceId,
        userId,
        changeAmount: -amount,
        balanceAfter,
        actionType,
        caseId,
        documentId,
        description,
        aiModelUsed,
        isRefund: false,
        triggeredBy: userId,
      })
      .returning();

    return { ledgerEntry, currentBalance, balanceAfter };
  });

  return result.ledgerEntry;
}

/**
 * Refund credits by looking up the original ledger entry and inserting a positive entry.
 */
export async function refundCredits(
  db: any,
  workspaceId: string,
  originalLedgerId: string,
  reason: string
): Promise<any> {
  // Look up the original ledger entry
  const [original] = await db
    .select()
    .from(creditLedger)
    .where(eq(creditLedger.id, originalLedgerId))
    .limit(1);

  if (!original) {
    throw new Error("Original ledger entry not found");
  }

  const refundAmount = Math.abs(original.changeAmount);

  const result = await db.transaction(async (tx: any) => {
    // Get current balance
    const balanceResult = await tx
      .select({ balanceAfter: creditLedger.balanceAfter })
      .from(creditLedger)
      .where(eq(creditLedger.workspaceId, workspaceId))
      .orderBy(desc(creditLedger.createdAt))
      .limit(1);

    const currentBalance = balanceResult.length > 0 ? balanceResult[0].balanceAfter : 1000;
    const balanceAfter = currentBalance + refundAmount;

    // Insert positive refund ledger entry
    const [refundEntry] = await tx
      .insert(creditLedger)
      .values({
        workspaceId,
        userId: original.userId,
        changeAmount: refundAmount,
        balanceAfter,
        actionType: original.actionType ? `refund_${original.actionType}` : "refund",
        caseId: original.caseId,
        documentId: original.documentId,
        description: reason,
        isRefund: true,
        relatedLedgerId: originalLedgerId,
        triggeredBy: original.triggeredBy,
      })
      .returning();

    return refundEntry;
  });

  return result;
}