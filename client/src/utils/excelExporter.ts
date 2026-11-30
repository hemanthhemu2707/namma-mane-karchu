import * as XLSX from 'xlsx';
import { BillData } from './billPdfGenerator';

/**
 * Exports a multi-sheet formatted Excel workbook (.xlsx) for a statement bill.
 * Sheet 1: Executive Summary & Member Balances
 * Sheet 2: Category Breakdown
 * Sheet 3: Full Line-Item Transactions
 */
export function exportBillExcel(bill: BillData): void {
  const wb = XLSX.utils.book_new();

  // --- Sheet 1: Executive Summary & Member Balances ---
  const summaryRows: any[] = [
    ['NAMMA MANE KARCHU - HOUSEHOLD FINANCIAL STATEMENT'],
    ['Household:', bill.family?.fam_name || bill.family?.name || 'Household'],
    ['Period:', bill.period.formattedPeriod],
    ['Generated At:', new Date(bill.generatedAt).toLocaleString('en-IN')],
    ['Total Expenditure (INR):', bill.totalAmount],
    ['Total Transactions:', bill.expenseCount],
    [],
    ['MEMBER BALANCES & RECONCILIATION'],
    ['Member Name', 'Total Paid (INR)', 'Fair Share Owed (INR)', 'Net Balance (INR)', 'Status']
  ];

  bill.members.forEach((m) => {
    summaryRows.push([
      m.userName,
      m.amountPaid,
      m.amountOwed,
      m.netBalance,
      m.netBalance >= 0 ? 'Receives (+)' : 'Owes (-)'
    ]);
  });

  if (bill.settlements.length > 0) {
    summaryRows.push([]);
    summaryRows.push(['RECOMMENDED SETTLEMENTS']);
    summaryRows.push(['Payer (Debtor)', 'Receiver (Creditor)', 'Amount (INR)']);
    bill.settlements.forEach((s) => {
      summaryRows.push([s.debtorName, s.creditorName, s.amount]);
    });
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  // Column width hints
  wsSummary['!cols'] = [{ wch: 28 }, { wch: 22 }, { wch: 22 }, { wch: 20 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary & Balances');

  // --- Sheet 2: Category Breakdown ---
  const catRows: any[] = [
    ['Category', 'Transactions Count', 'Share Percentage (%)', 'Total Expenditure (INR)']
  ];
  bill.categories.forEach((c) => {
    catRows.push([c.categoryName, c.count, c.percentage, c.totalAmount]);
  });
  const wsCat = XLSX.utils.aoa_to_sheet(catRows);
  wsCat['!cols'] = [{ wch: 25 }, { wch: 20 }, { wch: 22 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, wsCat, 'Category Breakdown');

  // --- Sheet 3: Detailed Line-Item Transactions ---
  const txRows: any[] = [
    ['Date', 'Expense / Item Name', 'Category', 'Paid By', 'Amount (INR)']
  ];
  bill.expenses.forEach((e) => {
    txRows.push([
      e.date ? new Date(e.date).toLocaleDateString('en-IN') : '',
      e.name,
      e.categoryName,
      e.userName,
      e.price
    ]);
  });
  const wsTx = XLSX.utils.aoa_to_sheet(txRows);
  wsTx['!cols'] = [{ wch: 15 }, { wch: 35 }, { wch: 22 }, { wch: 20 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsTx, 'All Transactions');

  // Generate binary and trigger browser download
  const wbOut = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbOut], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const filename = `Household_Statement_${bill.period.startDate}_to_${bill.period.endDate}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports Ledger transactions to an Excel (.xlsx) file
 */
export function exportLedgerExcel(expenses: any[], familyName = 'Household'): void {
  const wb = XLSX.utils.book_new();

  const rows: any[] = [
    ['NAMMA MANE KARCHU - TRANSACTION LEDGER'],
    ['Household:', familyName],
    ['Export Date:', new Date().toLocaleDateString('en-IN')],
    ['Total Records:', expenses.length],
    [],
    ['Date', 'Expense / Item Name', 'Category', 'Paid By', 'Amount (INR)', 'Trip / Event Tag', 'Notes']
  ];

  expenses.forEach((e) => {
    rows.push([
      e.date ? new Date(e.date).toLocaleDateString('en-IN') : '',
      e.name,
      e.categoryName,
      e.userName,
      e.price,
      e.tripTitle || '',
      e.description || ''
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 15 }, { wch: 35 }, { wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 20 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Ledger Transactions');

  const wbOut = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbOut], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const filename = `Household_Ledger_${new Date().toISOString().split('T')[0]}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
