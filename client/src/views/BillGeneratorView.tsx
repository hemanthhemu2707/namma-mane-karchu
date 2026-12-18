import { BusyLabel } from '../components/Progress';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import { generateBillPdf, getBillPdfBlob, generateBillImageBlob, BillData } from '../utils/billPdfGenerator';
import { exportBillExcel } from '../utils/excelExporter';
import { CategoryIconBadge } from '../utils/categoryIcons';
import { ReachableSelect, ReachableOption } from '../components/ReachableSelect';
import {
  FileText,
  Download,
  Share2,
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
  Send,
  Printer,
  Image as ImageIcon,
  RotateCw
} from 'lucide-react';

interface BillGeneratorViewProps {
  onBackToDashboard?: () => void;
}

export const BillGeneratorView: React.FC<BillGeneratorViewProps> = ({ onBackToDashboard }) => {
  const { user, family, members } = useAuth();

  // Custom Bill Generator State
  const [billStartDate, setBillStartDate] = useState<string>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
  });
  const [billEndDate, setBillEndDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [billUserId, setBillUserId] = useState<string>('');
  const [billData, setBillData] = useState<BillData | null>(null);
  const [isGeneratingBill, setIsGeneratingBill] = useState(false);
  const [billError, setBillError] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [isSharingPdf, setIsSharingPdf] = useState(false);
  const [isSharingImage, setIsSharingImage] = useState(false);

  // Quick Date Presets
  const applyBillPreset = (preset: 'THIS_MONTH' | 'LAST_MONTH' | 'LAST_30' | 'LAST_90' | 'ALL_TIME') => {
    const now = new Date();
    if (preset === 'THIS_MONTH') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      const today = now.toISOString().split('T')[0];
      setBillStartDate(firstDay);
      setBillEndDate(today);
    } else if (preset === 'LAST_MONTH') {
      const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
      const lastDay = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0];
      setBillStartDate(firstDay);
      setBillEndDate(lastDay);
    } else if (preset === 'LAST_30') {
      const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      setBillStartDate(past);
      setBillEndDate(now.toISOString().split('T')[0]);
    } else if (preset === 'LAST_90') {
      const past = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      setBillStartDate(past);
      setBillEndDate(now.toISOString().split('T')[0]);
    } else {
      setBillStartDate('2024-01-01');
      setBillEndDate(now.toISOString().split('T')[0]);
    }
  };

  const handleGenerateBill = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!billStartDate || !billEndDate) {
      setBillError('Please select both Start Date and End Date.');
      return;
    }

    try {
      setIsGeneratingBill(true);
      setBillError(null);
      const res = await api.getCustomBill({
        startDate: billStartDate,
        endDate: billEndDate,
        userId: billUserId || undefined
      });

      if (res.success && res.bill) {
        setBillData(res.bill);
      } else {
        setBillError(res.message || 'Failed to generate custom bill.');
      }
    } catch (err: any) {
      setBillError(err.message || 'Failed to generate custom bill.');
    } finally {
      setIsGeneratingBill(false);
    }
  };

  // Generate automatically on first mount
  useEffect(() => {
    handleGenerateBill();
  }, []);

  const exportBillCsv = () => {
    if (!billData) return;
    const rows = [
      ['Date', 'Expense Name', 'Category', 'Paid By', 'Amount (INR)'],
      ...billData.expenses.map((e) => [
        e.date,
        `"${e.name.replace(/"/g, '""')}"`,
        e.categoryName,
        e.userName,
        e.price.toFixed(2)
      ])
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((r) => r.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Bill_Statement_${billData.period.startDate}_to_${billData.period.endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const shareBillPdfFile = async () => {
    if (!billData) return;
    try {
      setIsSharingPdf(true);
      const blob = await getBillPdfBlob(billData);
      const filename = `Household_Bill_${billData.period.startDate}_to_${billData.period.endDate}.pdf`;
      const fileObj = new File([blob], filename, { type: 'application/pdf' });

      if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [fileObj] })) {
        await navigator.share({
          files: [fileObj],
          title: `${family?.name || 'Household'} Bill Statement`,
          text: `Verified Bill Statement for ${billData.period.formattedPeriod}`
        });
        setShareFeedback('Bill PDF shared successfully!');
        setTimeout(() => setShareFeedback(null), 3000);
        return;
      }

      // Fallback: download
      generateBillPdf(billData);
      setShareFeedback('PDF generated & downloaded!');
      setTimeout(() => setShareFeedback(null), 3000);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Failed to share bill PDF:', err);
        generateBillPdf(billData);
        setShareFeedback('PDF downloaded to device!');
        setTimeout(() => setShareFeedback(null), 3000);
      }
    } finally {
      setIsSharingPdf(false);
    }
  };

  const shareBillImageFile = async () => {
    if (!billData) return;
    try {
      setIsSharingImage(true);
      const blob = await generateBillImageBlob(billData);
      const filename = `Household_Bill_${billData.period.startDate}_to_${billData.period.endDate}.png`;
      const fileObj = new File([blob], filename, { type: 'image/png' });

      if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [fileObj] })) {
        await navigator.share({
          files: [fileObj],
          title: `${family?.name || 'Household'} Bill Summary`,
          text: `Expense Summary Card for ${billData.period.formattedPeriod}`
        });
        setShareFeedback('Bill Image shared successfully!');
        setTimeout(() => setShareFeedback(null), 3000);
        return;
      }

      // Fallback: download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setShareFeedback('Bill image downloaded to device!');
      setTimeout(() => setShareFeedback(null), 3000);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Failed to share bill image:', err);
        setShareFeedback('Failed to generate image card.');
        setTimeout(() => setShareFeedback(null), 3000);
      }
    } finally {
      setIsSharingImage(false);
    }
  };

  const memberFilterOptions: ReachableOption[] = [
    { value: '', label: 'All Household Roommates', subtitle: 'Include expenses paid by all members' },
    ...members.map((m) => ({
      value: String(m.id),
      label: `${m.name} ${m.id === user?.id ? '(You)' : ''}`,
      subtitle: m.phoneNumber || m.email
    }))
  ];

  return (
    <div style={{ padding: '16px 16px 120px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Parameter Form Card */}
      <form onSubmit={handleGenerateBill} className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: 'var(--primary-subtle)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <FileText size={20} strokeWidth={2.4} />
            </div>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Bill Statement Generator
              </h2>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Calculate member dues, line-item shares, and export invoices
              </span>
            </div>
          </div>
        </div>

        {/* Quick Date Presets */}
        <div>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600, display: 'block', marginBottom: 6 }}>
            Quick Range Presets
          </span>
          <div className="mobile-scroll-row" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
            {[
              { id: 'THIS_MONTH', label: 'This Month' },
              { id: 'LAST_MONTH', label: 'Last Month' },
              { id: 'LAST_30', label: 'Last 30 Days' },
              { id: 'LAST_90', label: 'Last 90 Days' },
              { id: 'ALL_TIME', label: 'All Time' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyBillPreset(p.id as any)}
                className="filter-pill"
                style={{ fontSize: 12, padding: '0 12px', minHeight: 32 }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date Range Inputs Grid */}
        <div className="date-field-grid" style={{ gap: 10 }}>
          <div className="input-group">
            <label className="input-label" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>From Date</label>
            <input
              type="date"
              className="input-control"
              value={billStartDate}
              onChange={(e) => setBillStartDate(e.target.value)}
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>To Date</label>
            <input
              type="date"
              className="input-control"
              value={billEndDate}
              onChange={(e) => setBillEndDate(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Reachable Roommate Filter */}
        <ReachableSelect
          label="Filter by Payer (Optional)"
          title="Filter Statement by Payer"
          value={billUserId}
          onChange={(val) => setBillUserId(val)}
          options={memberFilterOptions}
          placeholder="All Household Roommates"
        />

        {billError && (
          <div style={{ background: 'var(--error-bg)', color: 'var(--error-text)', padding: 10, borderRadius: 10, fontSize: 12, border: '1px solid var(--error-border)' }}>
            {billError}
          </div>
        )}

        <button
          type="submit"
          className="btn-primary"
          disabled={isGeneratingBill}
          style={{ width: '100%', minHeight: 46, marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {isGeneratingBill ? <BusyLabel>Calculating statement…</BusyLabel> : <><Sparkles size={16}/> Generate Statement</>}
        </button>
      </form>

      {/* Share Toast Feedback */}
      {shareFeedback && (
        <div
          style={{
            background: 'var(--success-bg)',
            color: 'var(--success-text)',
            padding: '10px 14px',
            borderRadius: 12,
            fontSize: 13,
            fontWeight: 600,
            border: '1px solid var(--success-border)',
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <CheckCircle2 size={16} />
          <span>{shareFeedback}</span>
        </div>
      )}

      {/* RENDERED CUSTOM BILL STATEMENT */}
      {billData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Statement Banner & Action Toolbar */}
          <div
            className="fintech-card"
            style={{
              background: 'var(--action-fill)',
              color: '#FFFFFF',
              border: 'none',
              padding: 20,
              boxShadow: '0 8px 24px rgba(213, 72, 16, 0.25)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <span style={{ fontSize: 11, opacity: 0.85, fontWeight: 700, letterSpacing: '0.8px', textTransform: 'uppercase' }}>
                  {billData.family?.fam_name || 'Household'} • Statement Invoice
                </span>
                <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 4, letterSpacing: '-0.3px', color: '#FFFFFF' }}>
                  {billData.period.formattedPeriod}
                </h2>
                <span style={{ fontSize: 12, opacity: 0.9 }}>
                  Generated on {new Date(billData.generatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
              </div>
            </div>

            {/* Big Total */}
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid rgba(255, 255, 255, 0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: 12, opacity: 0.85 }}>Total Statement Expenditure</span>
                <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.5px' }}>
                  {formatCurrencyINR(billData.totalAmount)}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: 12, opacity: 0.85 }}>Transactions</span>
                <div style={{ fontSize: 20, fontWeight: 700 }}>
                  {billData.expenseCount} items
                </div>
              </div>
            </div>

            {/* Primary Action Buttons: Share PDF file & Share Image file */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                onClick={shareBillPdfFile}
                disabled={isSharingPdf}
                style={{
                  minHeight: 44,
                  background: '#FFFFFF',
                  color: 'var(--primary)',
                  border: 'none',
                  borderRadius: 12,
                  fontSize: 13,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)'
                }}
              >
                {isSharingPdf ? <RotateCw size={15} className="spin" /> : <Share2 size={15} />}
                <span>{isSharingPdf ? 'Preparing PDF...' : 'Share PDF'}</span>
              </button>

              <button
                type="button"
                onClick={shareBillImageFile}
                disabled={isSharingImage}
                style={{
                  minHeight: 44,
                  background: 'rgba(255, 255, 255, 0.22)',
                  color: '#FFFFFF',
                  border: '1px solid rgba(255, 255, 255, 0.4)',
                  borderRadius: 12,
                  fontSize: 13,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                {isSharingImage ? <RotateCw size={15} className="spin" /> : <ImageIcon size={15} />}
                <span>{isSharingImage ? 'Preparing Image...' : 'Share Image'}</span>
              </button>
            </div>

            {/* Secondary Action Buttons: Save PDF, Export Excel, Export CSV */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 8 }}>
              <button
                type="button"
                onClick={() => generateBillPdf(billData)}
                style={{
                  minHeight: 38,
                  background: 'rgba(255, 255, 255, 0.12)',
                  color: '#FFFFFF',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  borderRadius: 10,
                  fontSize: 11.5,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  cursor: 'pointer'
                }}
              >
                <Download size={13} />
                <span>Save PDF</span>
              </button>

              <button
                type="button"
                onClick={() => exportBillExcel(billData)}
                style={{
                  minHeight: 38,
                  background: 'rgba(16, 185, 129, 0.25)',
                  color: '#FFFFFF',
                  border: '1px solid rgba(16, 185, 129, 0.45)',
                  borderRadius: 10,
                  fontSize: 11.5,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  cursor: 'pointer'
                }}
              >
                <FileText size={13} />
                <span>Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={exportBillCsv}
                style={{
                  minHeight: 38,
                  background: 'rgba(255, 255, 255, 0.12)',
                  color: '#FFFFFF',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  borderRadius: 10,
                  fontSize: 11.5,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  cursor: 'pointer'
                }}
              >
                <FileText size={13} />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Section 1: Member Contribution Reconciliation */}
          <div className="fintech-card">
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
              1. Member Contributions & Fair Share
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {billData.members.map((m) => {
                const isPos = m.netBalance >= 0;
                return (
                  <div
                    key={m.userId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      background: 'var(--bg-app)',
                      borderRadius: 14,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {m.userName} {m.userId === user?.id ? '(You)' : ''}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        Paid: {formatCurrencyINR(m.amountPaid)} • Share: {formatCurrencyINR(m.amountOwed)}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 800,
                          color: isPos ? 'var(--success)' : 'var(--error)'
                        }}
                      >
                        {isPos ? `+${formatCurrencyINR(m.netBalance)}` : formatCurrencyINR(m.netBalance)}
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: isPos ? 'var(--success)' : 'var(--error)'
                        }}
                      >
                        {isPos ? 'Receives' : 'Owes'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {billData.settlements.length > 0 && (
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                  Recommended Settlement Dues for this Window:
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  {billData.settlements.map((s, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        background: 'var(--bg-card)',
                        borderRadius: 12,
                        border: '1px solid var(--border-subtle)',
                        fontSize: 13
                      }}
                    >
                      <div>
                        <strong>{s.debtorName}</strong> ➔ <strong>{s.creditorName}</strong>
                      </div>
                      <strong style={{ color: 'var(--primary)' }}>
                        {formatCurrencyINR(s.amount)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Category Breakdown Table */}
          <div className="fintech-card">
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
              2. Expenditure by Category
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {billData.categories.map((c) => (
                <div key={c.categoryId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CategoryIconBadge categoryName={c.categoryName} size={15} badgeSize={28} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {c.categoryName}
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {c.count} items • {c.percentage}% of bill
                      </span>
                    </div>
                  </div>

                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {formatCurrencyINR(c.totalAmount)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Itemized Expenses */}
          <div className="fintech-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                3. Itemized Transaction Ledger ({billData.expenses.length})
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 380, overflowY: 'auto' }}>
              {billData.expenses.map((e) => (
                <div
                  key={e.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    background: 'var(--bg-app)',
                    borderRadius: 12,
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <CategoryIconBadge categoryName={e.categoryName} size={15} badgeSize={30} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {e.name}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} • Paid by {e.userName}
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                    {formatCurrencyINR(e.price)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
