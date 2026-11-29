import { PairwiseDebt, UserSettlementRow } from './types';

/**
 * Calculates equal splits with 2-decimal precision without IEEE drift or rounding loss
 */
export function calculateEqualSplits(
  totalAmount: number,
  participatingUserIds: number[]
): { userId: number; amount: number }[] {
  if (!participatingUserIds || participatingUserIds.length === 0 || totalAmount <= 0) {
    return [];
  }

  const count = participatingUserIds.length;
  const baseShare = Math.floor((totalAmount * 100) / count) / 100;
  let remainderCents = Math.round((totalAmount - baseShare * count) * 100);

  return participatingUserIds.map((userId) => {
    let share = baseShare;
    if (remainderCents > 0) {
      share = Math.round((share + 0.01) * 100) / 100;
      remainderCents--;
    }
    return { userId, amount: share };
  });
}

/**
 * Calculates pairwise debt minimization settlements from user net balances.
 * Converts net positive and net negative balances into the minimum number of payment instructions.
 */
export function minimizeDebts(userSummaries: UserSettlementRow[]): PairwiseDebt[] {
  const debtors: { id: number; name: string; amount: number }[] = [];
  const creditors: { id: number; name: string; amount: number }[] = [];

  for (const u of userSummaries) {
    const net = Math.round(u.netBalance * 100) / 100;
    if (net < -0.01) {
      debtors.push({ id: u.userId, name: u.userName, amount: Math.abs(net) });
    } else if (net > 0.01) {
      creditors.push({ id: u.userId, name: u.userName, amount: net });
    }
  }

  // Sort descending by amount
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transactions: PairwiseDebt[] = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];
    const amount = Math.min(debtor.amount, creditor.amount);
    const roundedAmount = Math.round(amount * 100) / 100;

    if (roundedAmount > 0.01) {
      transactions.push({
        debtorId: debtor.id,
        debtorName: debtor.name,
        creditorId: creditor.id,
        creditorName: creditor.name,
        amount: roundedAmount,
        description: `${debtor.name} needs to pay ₹${roundedAmount.toFixed(2)} to ${creditor.name}`
      });
    }

    debtor.amount -= amount;
    creditor.amount -= amount;

    if (debtor.amount < 0.01) dIdx++;
    if (creditor.amount < 0.01) cIdx++;
  }

  return transactions;
}
