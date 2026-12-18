import { formatCurrencyINR } from '@family-expense-tracker/shared';
import { ArrowDownLeft, ArrowUpRight, ChevronRight } from 'lucide-react';

interface Props {
  report: {
    settlements?: { debtorId: number; creditorId: number; amount: number }[];
    billMonthLabel?: string;
    billMonth?: string;
    totalFamilyExpense?: number;
  };
  userId?: number;
  onPayments: () => void;
  onMembers?: () => void;
}

export function BalanceSummary({ report, userId, onPayments, onMembers }: Props) {
  const payments = report.settlements || [];
  let payable = 0;
  let receivable = 0;
  for (const payment of payments) {
    if (payment.debtorId === userId) payable += Number(payment.amount);
    if (payment.creditorId === userId) receivable += Number(payment.amount);
  }

  return (
    <section className="balance-overview journey" aria-label="Your settlement summary">
      <div>{report.billMonthLabel || report.billMonth || 'Current cycle'}</div>
      <div className="balance-figures">
        <div><span><ArrowUpRight size={16}/> You owe</span><strong>{formatCurrencyINR(payable)}</strong></div>
        <div><span><ArrowDownLeft size={16}/> You receive</span><strong>{formatCurrencyINR(receivable)}</strong></div>
      </div>
      <div className="balance-links">
        <button onClick={onPayments}>{payments.length} household payment{payments.length === 1 ? '' : 's'}<ChevronRight size={14}/></button>
        {onMembers && <button onClick={onMembers}>Household spend · {formatCurrencyINR(report.totalFamilyExpense || 0)}<ChevronRight size={14}/></button>}
      </div>
    </section>
  );
}
