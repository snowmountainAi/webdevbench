import { eq, desc } from "drizzle-orm";
import { creditLedger } from "../db/schema.ts";

/**
 * Get the current credit balance for a workspace.
 * Returns the balanceAfter from the most recent ledger entry, or 1000 as the default.
 */
export async function getWorkspaceCredits(db: any, workspaceId: string): Promise<number> {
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
 * Deduct credits from a workspace's balance.
 * Inserts a new ledger entry with a negative changeAmount.
 * Returns success=false if insufficient balance.
 */
export async function deductCredits(
  db: any,
  params: {
    workspaceId: string;
    userId: string;
    amount: number;
    referenceType?: string;
    referenceId?: string;
    description: string;
  }
): Promise<{ success: boolean; balanceBefore: number; balanceAfter: number }> {
  const { workspaceId, userId, amount, referenceType, referenceId, description } = params;

  const currentBalance = await getWorkspaceCredits(db, workspaceId);

  if (currentBalance < amount) {
    return {
      success: false,
      balanceBefore: currentBalance,
      balanceAfter: currentBalance,
    };
  }

  const newBalance = currentBalance - amount;

  await db.insert(creditLedger).values({
    workspaceId,
    changeAmount: -amount,
    balanceAfter: newBalance,
    description,
    triggeredBy: userId,
    referenceType: referenceType ?? null,
    referenceId: referenceId ?? null,
  });

  return {
    success: true,
    balanceBefore: currentBalance,
    balanceAfter: newBalance,
  };
}
