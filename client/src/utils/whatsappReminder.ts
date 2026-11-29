export interface WhatsAppReminderParams {
  memberName: string;
  memberPhone?: string;
  amount: number;
  householdName?: string;
  payeeName?: string;
  payeeUpiId?: string;
}

export function openWhatsAppReminder({
  memberName,
  memberPhone,
  amount,
  householdName = 'Sri Raam Nilaya',
  payeeName = 'Roommate',
  payeeUpiId
}: WhatsAppReminderParams): void {
  const formattedAmount = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(amount);

  const lines = [
    `Namaskara ${memberName}! 👋`,
    ``,
    `🏠 *${householdName}* Expense Settlement Reminder`,
    `Your pending share for this cycle is *${formattedAmount}*.`,
    ``,
    `💳 *Settle via UPI:*`,
    `• Payee: *${payeeName}*`,
    payeeUpiId && payeeUpiId !== 'NA' ? `• UPI ID: *${payeeUpiId}*` : null,
    ``,
    `📊 Check details & split breakdown on Namma Mane Karchu:`,
    `https://namma-mane-karchu.vercel.app`
  ].filter(Boolean);

  const text = encodeURIComponent(lines.join('\n'));
  const cleanPhone = (memberPhone || '').replace(/[^0-9]/g, '').slice(-10);

  if (cleanPhone.length === 10) {
    window.open(`https://wa.me/91${cleanPhone}?text=${text}`, '_blank');
  } else {
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  }
}
