import jsPDF from 'jspdf';
import { formatCurrencyINR } from '@family-expense-tracker/shared';

export interface BillData {
  family: any;
  period: {
    startDate: string;
    endDate: string;
    formattedPeriod: string;
  };
  generatedAt: string;
  totalAmount: number;
  expenseCount: number;
  members: {
    userId: number;
    userName: string;
    email?: string;
    phoneNumber?: string;
    amountPaid: number;
    amountOwed: number;
    netBalance: number;
  }[];
  settlements: {
    debtorName: string;
    creditorName: string;
    amount: number;
    description: string;
  }[];
  categories: {
    categoryId: number;
    categoryName: string;
    totalAmount: number;
    count: number;
    percentage: number;
  }[];
  expenses: {
    id: number;
    date: string;
    name: string;
    price: number;
    userName: string;
    categoryName: string;
  }[];
}

export function generateBillPdf(bill: BillData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 16;

  // Header Banner (PhonePe Signature Purple)
  doc.setFillColor(95, 37, 159);
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('NAMMA MANE KARCHU', 14, 12);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Household Financial Statement & Expense Bill', 14, 18);

  // Household & Period on right side of banner
  doc.setFont('helvetica', 'bold');
  doc.text(bill.family?.fam_name || 'Household', pageWidth - 14, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(bill.period.formattedPeriod, pageWidth - 14, 18, { align: 'right' });

  y = 36;

  // Summary Cards Bar
  doc.setFillColor(247, 248, 250);
  doc.roundedRect(14, y, pageWidth - 28, 20, 3, 3, 'F');

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text('TOTAL EXPENDITURE', 20, y + 6);
  doc.text('TOTAL TRANSACTIONS', 80, y + 6);
  doc.text('STATEMENT PERIOD', 140, y + 6);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`INR ${bill.totalAmount.toFixed(2)}`, 20, y + 14);
  doc.text(`${bill.expenseCount} items`, 80, y + 14);
  doc.setFontSize(9);
  doc.text(bill.period.formattedPeriod, 140, y + 14);

  y += 28;

  // 1. Member Financial Balances Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(95, 37, 159);
  doc.text('1. Member Contributions & Reconciliation', 14, y);
  y += 6;

  // Table Header
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, pageWidth - 28, 7, 'F');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('MEMBER', 18, y + 4.5);
  doc.text('TOTAL PAID', 80, y + 4.5, { align: 'right' });
  doc.text('FAIR SHARE OWED', 130, y + 4.5, { align: 'right' });
  doc.text('NET BALANCE', pageWidth - 18, y + 4.5, { align: 'right' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  bill.members.forEach((m) => {
    doc.setTextColor(15, 23, 42);
    doc.text(m.userName, 18, y + 4);
    doc.text(`INR ${m.amountPaid.toFixed(2)}`, 80, y + 4, { align: 'right' });
    doc.text(`INR ${m.amountOwed.toFixed(2)}`, 130, y + 4, { align: 'right' });

    const isPos = m.netBalance >= 0;
    if (isPos) {
      doc.setTextColor(5, 150, 105);
      doc.text(`+INR ${m.netBalance.toFixed(2)} (Receives)`, pageWidth - 18, y + 4, { align: 'right' });
    } else {
      doc.setTextColor(220, 38, 38);
      doc.text(`-INR ${Math.abs(m.netBalance).toFixed(2)} (Owes)`, pageWidth - 18, y + 4, { align: 'right' });
    }

    doc.setDrawColor(241, 245, 249);
    doc.line(14, y + 6, pageWidth - 14, y + 6);
    y += 7;
  });

  // Recommended Settlements
  if (bill.settlements.length > 0) {
    y += 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Recommended Settlements to Balance Dues:', 18, y + 3);
    y += 5;

    doc.setFont('helvetica', 'normal');
    bill.settlements.forEach((s) => {
      doc.setTextColor(15, 23, 42);
      doc.text(`• ${s.debtorName} pays ${s.creditorName}: INR ${s.amount.toFixed(2)}`, 22, y + 3);
      y += 5;
    });
  }

  y += 6;

  // 2. Category Breakdown Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(95, 37, 159);
  doc.text('2. Expenditure by Category', 14, y);
  y += 6;

  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, pageWidth - 28, 7, 'F');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('CATEGORY', 18, y + 4.5);
  doc.text('TXNS', 90, y + 4.5, { align: 'center' });
  doc.text('SHARE %', 130, y + 4.5, { align: 'right' });
  doc.text('TOTAL AMOUNT', pageWidth - 18, y + 4.5, { align: 'right' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  bill.categories.forEach((c) => {
    doc.setTextColor(15, 23, 42);
    doc.text(c.categoryName, 18, y + 4);
    doc.text(`${c.count}`, 90, y + 4, { align: 'center' });
    doc.text(`${c.percentage}%`, 130, y + 4, { align: 'right' });
    doc.text(`INR ${c.totalAmount.toFixed(2)}`, pageWidth - 18, y + 4, { align: 'right' });

    doc.setDrawColor(241, 245, 249);
    doc.line(14, y + 6, pageWidth - 14, y + 6);
    y += 7;
  });

  y += 6;

  // 3. Itemized Expenses (Check for page break)
  if (y > 220) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(95, 37, 159);
  doc.text('3. Itemized Transaction Ledger', 14, y);
  y += 6;

  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, pageWidth - 28, 7, 'F');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('DATE', 18, y + 4.5);
  doc.text('EXPENSE / ITEM', 44, y + 4.5);
  doc.text('CATEGORY', 110, y + 4.5);
  doc.text('PAID BY', 145, y + 4.5);
  doc.text('AMOUNT', pageWidth - 18, y + 4.5, { align: 'right' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  bill.expenses.forEach((e) => {
    if (y > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }

    doc.setTextColor(15, 23, 42);
    const dateFormatted = new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    doc.text(dateFormatted, 18, y + 4);

    const safeTitle = e.name.length > 32 ? e.name.substring(0, 30) + '...' : e.name;
    doc.text(safeTitle, 44, y + 4);
    doc.text(e.categoryName, 110, y + 4);
    doc.text(e.userName, 145, y + 4);

    doc.setFont('helvetica', 'bold');
    doc.text(`INR ${e.price.toFixed(2)}`, pageWidth - 18, y + 4, { align: 'right' });
    doc.setFont('helvetica', 'normal');

    doc.setDrawColor(241, 245, 249);
    doc.line(14, y + 6, pageWidth - 14, y + 6);
    y += 7;
  });

  // Footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Generated by Namma Mane Karchu • Page ${i} of ${totalPages} • Verified Statement`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  // Trigger download
  const safeFilename = `Household_Bill_${bill.period.startDate}_to_${bill.period.endDate}.pdf`;
  doc.save(safeFilename);
}
