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

export function createBillPdfDoc(bill: BillData): jsPDF {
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
  doc.text('2. Spending by Category', 14, y);
  y += 6;

  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, pageWidth - 28, 7, 'F');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('CATEGORY', 18, y + 4.5);
  doc.text('COUNT', 90, y + 4.5, { align: 'right' });
  doc.text('SHARE %', 130, y + 4.5, { align: 'right' });
  doc.text('TOTAL AMOUNT', pageWidth - 18, y + 4.5, { align: 'right' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  bill.categories.forEach((c) => {
    doc.setTextColor(15, 23, 42);
    doc.text(c.categoryName, 18, y + 4);
    doc.text(`${c.count} items`, 90, y + 4, { align: 'right' });
    doc.text(`${c.percentage.toFixed(1)}%`, 130, y + 4, { align: 'right' });
    doc.text(`INR ${c.totalAmount.toFixed(2)}`, pageWidth - 18, y + 4, { align: 'right' });

    doc.setDrawColor(241, 245, 249);
    doc.line(14, y + 6, pageWidth - 14, y + 6);
    y += 7;
  });

  y += 6;

  // Check if we need a new page for Line-item Expenses
  if (y > pageHeight - 60) {
    doc.addPage();
    y = 20;
  }

  // 3. Line-Item Expenses
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(95, 37, 159);
  doc.text('3. Detailed Line-Item Transactions', 14, y);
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

  return doc;
}

export function generateBillPdf(bill: BillData): void {
  const doc = createBillPdfDoc(bill);
  const safeFilename = `Household_Bill_${bill.period.startDate}_to_${bill.period.endDate}.pdf`;
  doc.save(safeFilename);
}

export async function getBillPdfBlob(bill: BillData): Promise<Blob> {
  const doc = createBillPdfDoc(bill);
  return doc.output('blob');
}

/**
 * Generates a high-definition (2x retina) graphic image card of the bill summary.
 * Ideal for direct sharing to WhatsApp, Messages, or saving to Camera Roll.
 */
export async function generateBillImageBlob(bill: BillData): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      const scale = 2; // High-DPI crispness
      const baseWidth = 580;
      
      // Calculate dynamic height based on members and settlements
      const memberCount = bill.members?.length || 0;
      const settlementCount = bill.settlements?.length || 0;
      const baseHeight = 440 + (memberCount * 38) + (settlementCount > 0 ? 50 + (settlementCount * 28) : 0);

      const canvas = document.createElement('canvas');
      canvas.width = baseWidth * scale;
      canvas.height = baseHeight * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      ctx.scale(scale, scale);

      // 1. Background Gradient (Fintech Dark Purple)
      const bgGrad = ctx.createLinearGradient(0, 0, baseWidth, baseHeight);
      bgGrad.addColorStop(0, '#1E1233');
      bgGrad.addColorStop(0.5, '#170E28');
      bgGrad.addColorStop(1, '#0F091A');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, baseWidth, baseHeight);

      // Outer accent border
      ctx.strokeStyle = '#5F259F';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, baseWidth - 2, baseHeight - 2);

      // 2. Header Banner
      const headerGrad = ctx.createLinearGradient(0, 0, baseWidth, 80);
      headerGrad.addColorStop(0, '#5F259F');
      headerGrad.addColorStop(1, '#7C3AED');
      ctx.fillStyle = headerGrad;
      ctx.fillRect(0, 0, baseWidth, 76);

      // App Brand Name
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('NAMMA MANE KARCHU', 24, 34);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`${bill.family?.fam_name || 'Household'} • Statement Invoice`, 24, 54);

      // Period on right
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(bill.period.formattedPeriod, baseWidth - 24, 36);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), baseWidth - 24, 54);
      ctx.textAlign = 'left';

      // 3. Highlight Total Spending Card
      let y = 96;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.roundRect(20, y, baseWidth - 40, 78, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.stroke();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('TOTAL EXPENDITURE', 36, y + 26);
      ctx.fillText('TRANSACTIONS', baseWidth - 140, y + 26);

      ctx.fillStyle = '#38BDF8';
      ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`₹${bill.totalAmount.toLocaleString('en-IN')}`, 36, y + 56);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`${bill.expenseCount} items`, baseWidth - 140, y + 54);

      y += 98;

      // 4. Section: Member Contributions & Fair Shares
      ctx.fillStyle = '#A78BFA';
      ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('MEMBER CONTRIBUTIONS & BALANCES', 24, y);
      y += 12;

      // Table Header Row
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.fillRect(20, y, baseWidth - 40, 24);
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('MEMBER', 32, y + 16);
      ctx.textAlign = 'right';
      ctx.fillText('PAID', 240, y + 16);
      ctx.fillText('FAIR SHARE', 360, y + 16);
      ctx.fillText('NET BALANCE', baseWidth - 32, y + 16);
      ctx.textAlign = 'left';
      y += 28;

      // Table Rows
      bill.members.forEach((m) => {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.beginPath();
        ctx.roundRect(20, y - 4, baseWidth - 40, 32, 8);
        ctx.fill();

        ctx.fillStyle = '#F1F5F9';
        ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillText(m.userName, 32, y + 16);

        ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#CBD5E1';
        ctx.fillText(`₹${m.amountPaid.toFixed(0)}`, 240, y + 16);
        ctx.fillText(`₹${m.amountOwed.toFixed(0)}`, 360, y + 16);

        const isPos = m.netBalance >= 0;
        ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        if (isPos) {
          ctx.fillStyle = '#34D399';
          ctx.fillText(`+₹${m.netBalance.toFixed(0)} (Receives)`, baseWidth - 32, y + 16);
        } else {
          ctx.fillStyle = '#F87171';
          ctx.fillText(`-₹${Math.abs(m.netBalance).toFixed(0)} (Owes)`, baseWidth - 32, y + 16);
        }
        ctx.textAlign = 'left';
        y += 36;
      });

      // 5. Settlements Section
      if (settlementCount > 0) {
        y += 12;
        ctx.fillStyle = '#A78BFA';
        ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillText('RECOMMENDED SETTLEMENTS', 24, y);
        y += 12;

        bill.settlements.forEach((s) => {
          ctx.fillStyle = 'rgba(95, 37, 159, 0.2)';
          ctx.beginPath();
          ctx.roundRect(20, y - 2, baseWidth - 40, 26, 6);
          ctx.fill();

          ctx.fillStyle = '#E2E8F0';
          ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.fillText(`💸 ${s.debtorName} pays ${s.creditorName}:`, 32, y + 15);

          ctx.textAlign = 'right';
          ctx.fillStyle = '#FBBF24';
          ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.fillText(`₹${s.amount.toFixed(0)}`, baseWidth - 32, y + 15);
          ctx.textAlign = 'left';
          y += 30;
        });
      }

      // 6. Footer
      y += 16;
      ctx.fillStyle = '#64748B';
      ctx.font = '10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Generated by Namma Mane Karchu • Verified Household Bill', baseWidth / 2, y);

      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to create image blob'));
        }
      }, 'image/png');
    } catch (err) {
      reject(err);
    }
  });
}
