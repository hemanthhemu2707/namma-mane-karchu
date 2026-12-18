import { BusyLabel } from '../components/Progress';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import {
  ArrowLeftRight,
  QrCode,
  CheckCircle2,
  Clock,
  Upload,
  MessageCircle,
  Share2,
  Check,
  X,
  Copy,
  Calendar,
  Filter,
  ChevronLeft,
  ChevronRight,
  Search,
  RotateCcw,
  Plus,
  Receipt,
  User,
  AlertCircle,
  ArrowRight
} from 'lucide-react';
import { BottomSheet } from '../components/BottomSheet';
import { AppLoader } from '../components/AppLoader';
import { ShareImageModal } from '../components/ShareImageModal';
import { generateReminderCard, generateReceiptCard } from '../utils/imageCardGenerator';
import { UpiPaymentModal } from '../components/UpiPaymentModal';
import { openWhatsAppReminder } from '../utils/whatsappReminder';
import { isValidUpi, isValidPhone } from '../utils/validation';
import { compressImageToBlob, uploadFileToBlob } from '../utils/blobUpload';

export interface SettlementsViewProps {
  proofCreditor?: number;
  onProofOpened: () => void;
  onNavigateToTab?: (tab: string) => void;
}

export const SettlementsView: React.FC<SettlementsViewProps> = ({ onNavigateToTab, proofCreditor, onProofOpened }) => {
  const { user, family } = useAuth();

  // Primary Tab
  const [activeTab, setActiveTab] = useState<'SUMMARY' | 'HISTORY'>('SUMMARY');
  const [loading, setLoading] = useState(true);

  // --- Summary / Balances State (Dynamic Date Range) ---
  const [report, setReport] = useState<any>(null);
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [activePreset, setActivePreset] = useState<'CURRENT_CYCLE' | 'PREV_CYCLE' | 'THIS_MONTH' | 'CUSTOM'>('CURRENT_CYCLE');

  // --- History Tab Filters State ---
  const [history, setHistory] = useState<any[]>([]);
  const [historyStats, setHistoryStats] = useState<any>({
    totalCount: 0,
    totalAmount: 0,
    confirmedAmount: 0,
    pendingAmount: 0,
    rejectedAmount: 0
  });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyPreset, setHistoryPreset] = useState<string>('ALL'); // ALL, THIS_MONTH, LAST_MONTH, LAST_30_DAYS, LAST_90_DAYS, THIS_YEAR, CUSTOM
  const [historyCustomStart, setHistoryCustomStart] = useState<string>('');
  const [historyCustomEnd, setHistoryCustomEnd] = useState<string>('');
  const [historyStatus, setHistoryStatus] = useState<string>('ALL'); // ALL, CONFIRMED, PENDING, REJECTED
  const [historyMemberId, setHistoryMemberId] = useState<string>('ALL');
  const [historySearch, setHistorySearch] = useState<string>('');
  const [showHistoryFilters, setShowHistoryFilters] = useState<boolean>(false);

  // --- Modal States ---
  const [selectedSettlement, setSelectedSettlement] = useState<any>(null);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const [showProofModal, setShowProofModal] = useState<boolean>(false);
  const [showRecordModal, setShowRecordModal] = useState<boolean>(false);
  const [inspectedReceipt, setInspectedReceipt] = useState<any>(null);
  const [copiedUpi, setCopiedUpi] = useState<boolean>(false);
  const [copiedUtrId, setCopiedUtrId] = useState<number | null>(null);

  // --- Proof Form State (When paying a debt) ---
  const [receiptImage, setReceiptImage] = useState<string>('');
  const [utrRef, setUtrRef] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [settlementDate, setSettlementDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // --- Image Card Generator & Sharing Modal State ---
  const [shareCanvas, setShareCanvas] = useState<HTMLCanvasElement | null>(null);
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [shareModalConfig, setShareModalConfig] = useState<any>({});
  const [isGeneratingImage, setIsGeneratingImage] = useState<boolean>(false);

  // --- Manual Record Form State ---
  const [recordRecipientId, setRecordRecipientId] = useState<string>('');
  const [recordAmount, setRecordAmount] = useState<string>('');
  const [recordPaymentMode, setRecordPaymentMode] = useState<string>('UPI');
  const [recordDate, setRecordDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [recordUtr, setRecordUtr] = useState<string>('');
  const [recordNotes, setRecordNotes] = useState<string>('');
  const [recordReceiptImage, setRecordReceiptImage] = useState<string>('');

  // Compute billing cycle date ranges based on household paycycle
  const getCycleDates = (offsetMonths: number = 0) => {
    const startDay = Number(family?.billCycleStartDay) || 10;
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth();

    if (now.getDate() < startDay) {
      month -= 1;
    }
    month += offsetMonths;

    const startDateObj = new Date(year, month, startDay);
    const endDateObj = new Date(year, month + 1, startDay - 1);

    const fmt = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    return {
      start: fmt(startDateObj),
      end: fmt(endDateObj)
    };
  };

  const formatDateLabel = (dStr?: string) => {
    if (!dStr) return '';
    const dateOnly = dStr.split('T')[0];
    const parts = dateOnly.split('-');
    if (parts.length === 3) {
      const y = Number(parts[0]);
      const m = Number(parts[1]);
      const d = Number(parts[2]);
      if (y && m && d) {
        return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      }
    }
    return dStr;
  };

  // 1. Load Settlement Summary (Balances & Minimal Debts)
  const [rangeError,setRangeError] = useState('');
  const fetchReport = async (customStart?: string, customEnd?: string) => {
    try {
      setRangeError('');
      setLoading(true);
      let params: { startDate?: string; endDate?: string } = {};

      if (customStart && customEnd) {
        params.startDate = customStart;
        params.endDate = customEnd;
      }

      const repRes = await api.getSettlementReport(params);
      if (!repRes.success || !repRes.report) throw new Error('Report unavailable');
      if (repRes.report) {
        setReport(repRes.report);
        if (!customStart && repRes.report.fromDate && repRes.report.toDate) {
          setFromDate(repRes.report.fromDate.split('T')[0]);
          setToDate(repRes.report.toDate.split('T')[0]);
        }
      }
    } catch (err) {
      setRangeError('Could not refresh settlements. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // 2. Load Settlement History with Date-wise & Old Details Filtering
  const fetchHistory = async () => {
    try {
      setHistoryLoading(true);
      let startDate = '';
      let endDate = '';
      const now = new Date();

      if (historyPreset === 'THIS_MONTH') {
        const first = new Date(now.getFullYear(), now.getMonth(), 1);
        startDate = first.toISOString().split('T')[0];
        endDate = now.toISOString().split('T')[0];
      } else if (historyPreset === 'LAST_MONTH') {
        const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const last = new Date(now.getFullYear(), now.getMonth(), 0);
        startDate = first.toISOString().split('T')[0];
        endDate = last.toISOString().split('T')[0];
      } else if (historyPreset === 'LAST_30_DAYS') {
        const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        startDate = past.toISOString().split('T')[0];
        endDate = now.toISOString().split('T')[0];
      } else if (historyPreset === 'LAST_90_DAYS') {
        const past = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        startDate = past.toISOString().split('T')[0];
        endDate = now.toISOString().split('T')[0];
      } else if (historyPreset === 'THIS_YEAR') {
        const first = new Date(now.getFullYear(), 0, 1);
        startDate = first.toISOString().split('T')[0];
        endDate = now.toISOString().split('T')[0];
      } else if (historyPreset === 'CUSTOM') {
        startDate = historyCustomStart;
        endDate = historyCustomEnd;
      }

      const params: any = {
        status: historyStatus !== 'ALL' ? historyStatus : undefined,
        userId: historyMemberId !== 'ALL' ? historyMemberId : undefined,
        search: historySearch.trim() || undefined
      };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const histRes = await api.getSettlementHistory(params);
      if (histRes.success) {
        setHistory(histRes.history || []);
        if (histRes.stats) {
          setHistoryStats(histRes.stats);
        }
      }
    } catch (err) {
      console.error('Failed to load settlement history:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Initial Load (Only settlement summary report; history loads on-demand if history tab selected)
  useEffect(() => {
    fetchReport();
  }, []);

  const handleApplyDateRange = () => {
    if (fromDate && toDate && fromDate <= toDate) {
      fetchReport(fromDate, toDate);
    } else {
      setRangeError('Choose a valid start and end date.');
    }
  };

  // A catch-up payment uses the current report and the same proof form as the settlement screen.
  useEffect(() => {
    if (!proofCreditor || loading || !report) return;
    const debt = report.settlements?.find((row:any) => row.debtorId === user?.id && row.creditorId === proofCreditor);
    if (debt) {
      setSelectedSettlement(debt);
      setShowProofModal(true);
    }
    onProofOpened();
  },[proofCreditor,loading,report,user?.id,onProofOpened]);

  // Trigger history search / filter changes
  useEffect(() => {
    if (activeTab === 'HISTORY') {
      fetchHistory();
    }
  }, [historyPreset, historyStatus, historyMemberId, activeTab]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'proof' | 'record') => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsSubmitting(true);
      const isImage = file.type.startsWith('image/');
      const payloadBlob = isImage ? await compressImageToBlob(file, 1200, 0.78) : file;
      const uploaded = await uploadFileToBlob(
        payloadBlob,
        'receipts',
        user?.familyId || 0,
        file.name
      );
      if (target === 'proof') {
        setReceiptImage(uploaded.url);
      } else {
        setRecordReceiptImage(uploaded.url);
      }
    } catch (err: any) {
      console.error('Failed to upload receipt:', err);
      alert(err?.message || 'Failed to upload receipt screenshot.');
    } finally {
      setIsSubmitting(false);
      e.target.value = '';
    }
  };

  // Submit proof for a minimal debt settlement
  const handleRecordSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSettlement) return;

    try {
      setIsSubmitting(true);
      const [y, m] = (fromDate || '').split('-').map(Number);
      await api.recordSettlement({
        toUserId: selectedSettlement.creditorId,
        amount: selectedSettlement.amount,
        paymentMode: 'UPI',
        transactionRef: utrRef.trim(),
        notes: notes.trim(),
        receiptData: receiptImage || null,
        receiptMimeType: 'image/jpeg',
        settledAt: settlementDate ? new Date(settlementDate).toISOString() : new Date().toISOString(),
        year: y || undefined,
        month: m || undefined
      });

      setShowProofModal(false);
      setReceiptImage('');
      setUtrRef('');
      setNotes('');
      fetchReport(fromDate, toDate);
      fetchHistory();
      setActiveTab('HISTORY');
    } catch (err: any) {
      console.error('Failed to submit settlement proof:', err);
      alert(err.message || 'Failed to submit settlement proof.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit manual / custom settlement
  const handleManualRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordRecipientId || !recordAmount) return;

    try {
      setIsSubmitting(true);
      await api.recordSettlement({
        toUserId: Number(recordRecipientId),
        amount: parseFloat(recordAmount),
        paymentMode: recordPaymentMode,
        transactionRef: recordUtr.trim(),
        notes: recordNotes.trim(),
        receiptData: recordReceiptImage || null,
        receiptMimeType: 'image/jpeg',
        settledAt: recordDate ? new Date(recordDate).toISOString() : new Date().toISOString()
      });

      setShowRecordModal(false);
      setRecordRecipientId('');
      setRecordAmount('');
      setRecordUtr('');
      setRecordNotes('');
      setRecordReceiptImage('');
      fetchReport(fromDate, toDate);
      fetchHistory();
      setActiveTab('HISTORY');
    } catch (err: any) {
      console.error('Failed to record settlement:', err);
      alert(err.message || 'Failed to record settlement.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmSettlement = async (settleId: number, status: 'CONFIRMED' | 'REJECTED') => {
    try {
      await api.confirmSettlement(settleId, status);
      fetchReport(fromDate, toDate);
      fetchHistory();
    } catch (err) {
      console.error('Failed to confirm settlement:', err);
    }
  };

  const handleShareReminderImage = async (debt: any) => {
    try {
      setIsGeneratingImage(true);
      const canvas = await generateReminderCard({
        debtorName: debt.debtorName,
        creditorName: debt.creditorName,
        creditorUpi: debt.creditorUpi,
        amount: debt.amount,
        cycleLabel: report?.billMonthLabel || report?.billMonth,
        familyName: family?.name || 'Sri Raam Nilaya'
      });
      setShareCanvas(canvas);
      setShareModalConfig({
        title: 'Settlement Reminder Card',
        subtitle: `Share image card for ₹${debt.amount.toFixed(2)} to ${debt.debtorName}`,
        filename: `reminder_${debt.debtorName.toLowerCase()}_${Date.now()}.png`,
        shareTitle: `Namma Mane Karchu • Reminder for ${debt.debtorName}`,
        shareText: `Hi ${debt.debtorName}, friendly reminder regarding your pending balance of ₹${debt.amount.toFixed(2)} payable to ${debt.creditorName}.`
      });
      setShowShareModal(true);
    } catch (err) {
      console.error('Failed to generate reminder card image:', err);
      shareReminderOnWhatsApp(debt);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleShareReceiptImage = async (h: any) => {
    try {
      setIsGeneratingImage(true);
      const canvas = await generateReceiptCard({
        payerName: h.fromUserName,
        receiverName: h.toUserName,
        amount: parseFloat(h.amount),
        status: h.status,
        paymentMode: h.paymentMode,
        transactionRef: h.transactionRef,
        settledAt: h.settledAt,
        confirmedAt: h.confirmedAt,
        confirmedByName: h.confirmedByName,
        notes: h.notes,
        familyName: family?.name || 'Sri Raam Nilaya'
      });
      setShareCanvas(canvas);
      setShareModalConfig({
        title: 'Payment Receipt Card',
        subtitle: `Official receipt for ₹${parseFloat(h.amount).toFixed(2)} payment`,
        filename: `receipt_${h.settleId}_${Date.now()}.png`,
        shareTitle: `Namma Mane Karchu • Payment Receipt`,
        shareText: `Official settlement receipt: ₹${parseFloat(h.amount).toFixed(2)} paid by ${h.fromUserName} to ${h.toUserName}.`
      });
      setShowShareModal(true);
    } catch (err) {
      console.error('Failed to generate receipt card image:', err);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const shareReminderOnWhatsApp = (debt: any) => {
    const text =
      `Hi ${debt.debtorName},\n\n` +
      `Friendly reminder from *Namma Mane Karchu (${family?.name || 'Household'})*:\n` +
      `Your balance for *${report?.billMonthLabel || 'this cycle'}* is *₹${debt.amount.toFixed(2)}* payable to *${debt.creditorName}*.\n\n` +
      (debt.creditorUpi ? `UPI ID: ${debt.creditorUpi}\n` : '') +
      `Please settle via UPI and upload your receipt in the app. Thank you! 🙏`;

    const phone = debt.debtorWhatsApp || debt.debtorPhone;
    const cleanPhone = phone && phone !== 'NA' ? phone.replace(/[^0-9]/g, '') : '';
    const url = cleanPhone
      ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const copyUpiId = (upiId: string) => {
    navigator.clipboard.writeText(upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const copyUtr = (utr: string, id: number) => {
    navigator.clipboard.writeText(utr);
    setCopiedUtrId(id);
    setTimeout(() => setCopiedUtrId(null), 2000);
  };

  if (loading && !report) {
    return <AppLoader message="Calculating roommate balances & debts..." compact />;
  }

  const settlements = report?.settlements || [];
  const userRows = report?.users || [];

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Top Header & Tabs Switcher */}
      <div className="settlement-tabs" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', background: 'var(--border-subtle)', padding: 3, borderRadius: 12, flex: 1, minWidth: 0 }}>
          <button
            onClick={() => setActiveTab('SUMMARY')}
            style={{
              flex: 1,
              background: activeTab === 'SUMMARY' ? 'var(--bg-card)' : 'transparent',
              color: activeTab === 'SUMMARY' ? 'var(--primary)' : 'var(--text-secondary)',
              border: 'none',
              borderRadius: 10,
              padding: '8px 8px',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all var(--transition-fast)',
              boxShadow: activeTab === 'SUMMARY' ? 'var(--shadow-sm)' : 'none',
              whiteSpace: 'nowrap',
              textAlign: 'center'
            }}
          >
            Balances & Debts
          </button>
          <button
            onClick={() => {
              setActiveTab('HISTORY');
              fetchHistory();
            }}
            style={{
              flex: 1,
              background: activeTab === 'HISTORY' ? 'var(--bg-card)' : 'transparent',
              color: activeTab === 'HISTORY' ? 'var(--primary)' : 'var(--text-secondary)',
              border: 'none',
              borderRadius: 10,
              padding: '8px 8px',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all var(--transition-fast)',
              boxShadow: activeTab === 'HISTORY' ? 'var(--shadow-sm)' : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              whiteSpace: 'nowrap'
            }}
          >
            <span>Settlement History</span>
            {historyStats.totalCount > 0 && (
              <span
                style={{
                  background: activeTab === 'HISTORY' ? 'var(--primary)' : 'var(--text-tertiary)',
                  color: '#FFFFFF',
                  borderRadius: 10,
                  padding: '1px 5px',
                  fontSize: 10,
                  fontWeight: 800
                }}
              >
                {historyStats.totalCount}
              </span>
            )}
          </button>
        </div>

        {/* Record Settlement Quick Action Button */}
        <button
          onClick={() => setShowRecordModal(true)}
          className="btn-primary"
          style={{
            minHeight: 38,
            padding: '0 12px',
            fontSize: 12,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            display: 'flex',
            alignItems: 'center',
            gap: 4
          }}
          title="Record a payment"
        >
          <Plus size={15} />
          <span>Record</span>
        </button>
      </div>

      {activeTab === 'SUMMARY' ? (
        <>
          {/* Missing UPI Alert Banner for Current User */}
          {user && !isValidUpi(user.upiId) && (
            <div
              className="fintech-card upi-notice"
              style={{
                background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(245, 158, 11, 0.12) 100%)',
                border: '1.5px solid rgba(239, 68, 68, 0.35)',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                borderRadius: 16
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: 'rgba(239, 68, 68, 0.2)',
                    color: '#EF4444',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <AlertCircle size={17} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    Your UPI ID is Not Configured
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    Roommates cannot pay you directly via PhonePe/GPay until you add your UPI ID.
                  </div>
                </div>
              </div>
              {onNavigateToTab && (
                <button
                  type="button"
                  onClick={() => onNavigateToTab('profile')}
                  className="btn-primary"
                  style={{
                    minHeight: 34,
                    padding: '0 12px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <span>Update Profile</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
          )}

          {/* Dynamic Date Picker Range Selector (From & To Date) */}
          <div
            className="fintech-card"
            style={{
              padding: '14px 16px',
              background: 'var(--bg-card)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              borderRadius: 18,
              border: '1px solid var(--border-subtle)'
            }}
          >
            {/* Header: Label & Transactions Count */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)', fontSize: 12, fontWeight: 700 }}>
                <Calendar size={15} color="var(--primary)" />
                <span style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Settlement Date Range</span>
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--primary)',
                  background: 'var(--primary-subtle)',
                  padding: '3px 8px',
                  borderRadius: 8
                }}
              >
                {report?.totalExpensesCount || 0} Transactions
              </span>
            </div>

            {/* From & To Date Pickers */}
            <div className="date-field-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4, display: 'block' }}>
                  From Date
                </label>
                <input
                  type="date"
                  className="input-control" disabled={loading}
                  style={{ height: 38, fontSize: 13, padding: '0 8px', fontWeight: 600, width: '100%', boxSizing: 'border-box' }}
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setActivePreset('CUSTOM');
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4, display: 'block' }}>
                  To Date
                </label>
                <input
                  type="date"
                  className="input-control" disabled={loading}
                  style={{ height: 38, fontSize: 13, padding: '0 8px', fontWeight: 600, width: '100%', boxSizing: 'border-box' }}
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setActivePreset('CUSTOM');
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              disabled={loading} aria-busy={loading}
              onClick={handleApplyDateRange}
              className="btn-primary"
              style={{
                width: '100%',
                height: 38,
                fontSize: 12.5,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              {loading ? <BusyLabel>Updating balances…</BusyLabel> : <><Check size={15}/><span>Apply Custom Date Range</span></>}
            </button>

            {rangeError && <p role="alert" className="range-error">{rangeError}</p>}
            {/* Quick Presets Row */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, marginRight: 2 }}>Presets:</span>
              <button
                type="button"
                disabled={loading} onClick={() => {
                  const c = getCycleDates(0);
                  setFromDate(c.start);
                  setToDate(c.end);
                  setActivePreset('CURRENT_CYCLE');
                  fetchReport(c.start, c.end);
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: 16,
                  border: activePreset === 'CURRENT_CYCLE' ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                  background: activePreset === 'CURRENT_CYCLE' ? 'var(--primary-subtle)' : 'var(--bg-app)',
                  color: activePreset === 'CURRENT_CYCLE' ? 'var(--primary)' : 'var(--text-secondary)',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Active Cycle
              </button>

              <button
                type="button"
                disabled={loading} onClick={() => {
                  const c = getCycleDates(-1);
                  setFromDate(c.start);
                  setToDate(c.end);
                  setActivePreset('PREV_CYCLE');
                  fetchReport(c.start, c.end);
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: 16,
                  border: activePreset === 'PREV_CYCLE' ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                  background: activePreset === 'PREV_CYCLE' ? 'var(--primary-subtle)' : 'var(--bg-app)',
                  color: activePreset === 'PREV_CYCLE' ? 'var(--primary)' : 'var(--text-secondary)',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Previous Cycle
              </button>

              <button
                type="button"
                disabled={loading} onClick={() => {
                  const now = new Date();
                  const y = now.getFullYear();
                  const m = now.getMonth();
                  const start = `${y}-${String(m + 1).padStart(2, '0')}-01`;
                  const end = new Date(y, m + 1, 0).toISOString().split('T')[0];
                  setFromDate(start);
                  setToDate(end);
                  setActivePreset('THIS_MONTH');
                  fetchReport(start, end);
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: 16,
                  border: activePreset === 'THIS_MONTH' ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                  background: activePreset === 'THIS_MONTH' ? 'var(--primary-subtle)' : 'var(--bg-app)',
                  color: activePreset === 'THIS_MONTH' ? 'var(--primary)' : 'var(--text-secondary)',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                This Month
              </button>
            </div>

            {/* Date Window Indicator */}
            {(fromDate || report?.fromDate) && (toDate || report?.toDate) && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: 'var(--text-secondary)', padding: '2px 2px 0', flexWrap: 'wrap', gap: 4 }}>
                <span>
                  Window: <strong>{formatDateLabel(fromDate || report?.fromDate)}</strong> – <strong>{formatDateLabel(toDate || report?.toDate)}</strong>
                </span>
                <span style={{ fontWeight: 600, color: 'var(--primary)' }}>
                  {report?.settlements?.length || 0} Settlements Required
                </span>
              </div>
            )}
          </div>

          {/* Bill Cycle Total Expenditure Banner */}
          <div
            className="fintech-card"
            style={{
              background: 'var(--action-fill)',
              color: '#FFFFFF',
              border: 'none',
              position: 'relative',
              overflow: 'hidden'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div>
                <span style={{ fontSize: 11, opacity: 0.9, fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                  {family?.name || 'Household'} • {report?.billMonthLabel || report?.billMonth}
                </span>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4, letterSpacing: '-0.5px' }}>
                  {formatCurrencyINR(report?.totalFamilyExpense || 0)}
                </div>
                <span style={{ fontSize: 12, opacity: 0.85 }}>
                  Total Household Expenses in Period
                </span>
              </div>
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.15)',
                  padding: '6px 12px',
                  borderRadius: 20,
                  fontSize: 11,
                  fontWeight: 700,
                  backdropFilter: 'blur(4px)',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                {report?.isCustomRange ? 'Custom Window' : 'Monthly Cycle'}
              </div>
            </div>
          </div>

          {/* Member Balances Table */}
          <div className="fintech-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Roommate Balances ({userRows.length})
              </h3>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Paid vs Share
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {userRows.map((u: any) => {
                const isPositive = u.netBalance >= 0;
                return (
                  <div
                    key={u.userId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      background: 'var(--bg-app)',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          background: 'var(--primary-subtle)',
                          color: 'var(--primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 12,
                          fontWeight: 700,
                          overflow: 'hidden',
                          flexShrink: 0
                        }}
                      >
                        {u.photo ? (
                          <img src={u.photo} alt={u.userName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          u.userName?.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {u.userName} {u.userId === user?.id ? '(You)' : ''}
                          {!u.isActive && (
                            <span style={{ fontSize: 10, color: 'var(--text-tertiary)', marginLeft: 6, fontWeight: 500 }}>
                              (Inactive)
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                          Paid: {formatCurrencyINR(u.amountPaid)} • Share: {formatCurrencyINR(u.amountOwed)}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 800,
                          color: isPositive ? 'var(--success)' : 'var(--error)'
                        }}
                      >
                        {isPositive ? `+${formatCurrencyINR(u.netBalance)}` : formatCurrencyINR(u.netBalance)}
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          color: isPositive ? 'var(--success)' : 'var(--error)',
                          fontWeight: 700
                        }}
                      >
                        {isPositive ? 'Receives' : 'Owes'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Minimal Settlement Payment Instructions (PhonePe Style) */}
          <div className="fintech-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: 'var(--primary-subtle)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <ArrowLeftRight size={18} />
              </div>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Pairwise Settlements
                </h3>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Minimum direct payments to clear all debts for this period
                </span>
              </div>
            </div>

            {settlements.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '28px 16px',
                  background: 'var(--bg-app)',
                  borderRadius: 12,
                  border: '1px dashed var(--border-subtle)',
                  color: 'var(--success)',
                  fontWeight: 600,
                  fontSize: 13
                }}
              >
                🎉 All balances settled! No pending payments for this period.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {settlements.map((s: any, idx: number) => {
                  const isDebtor = s.debtorId === user?.id;
                  const isCreditor = s.creditorId === user?.id;

                  return (
                    <div
                      key={idx}
                      style={{
                        background: 'var(--bg-app)',
                        border: '1.5px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-lg)',
                        padding: 14,
                        boxShadow: 'var(--shadow-sm)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            {/* Debtor */}
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                              <div
                                style={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: '50%',
                                  overflow: 'hidden',
                                  background: 'var(--border-subtle)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: 'var(--text-primary)',
                                  flexShrink: 0
                                }}
                              >
                                {s.debtorPhoto ? (
                                  <img src={s.debtorPhoto} alt={s.debtorName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  s.debtorName?.charAt(0).toUpperCase()
                                )}
                              </div>
                              <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                                {s.debtorName} {s.debtorId === user?.id ? '(You)' : ''}
                              </span>
                            </div>

                            <span style={{ color: 'var(--text-tertiary)', fontSize: 13, flexShrink: 0 }}>➔</span>

                            {/* Creditor */}
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                              <div
                                style={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: '50%',
                                  overflow: 'hidden',
                                  background: 'var(--primary-subtle)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: 'var(--primary)',
                                  flexShrink: 0
                                }}
                              >
                                {s.creditorPhoto ? (
                                  <img src={s.creditorPhoto} alt={s.creditorName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  s.creditorName?.charAt(0).toUpperCase()
                                )}
                              </div>
                              <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}>
                                {s.creditorName} {s.creditorId === user?.id ? '(You)' : ''}
                              </span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                            {isDebtor ? (
                              <span className="badge badge-error" style={{ fontSize: 11, padding: '2px 8px', whiteSpace: 'nowrap' }}>
                                You Owe
                              </span>
                            ) : isCreditor ? (
                              <span className="badge badge-success" style={{ fontSize: 11, padding: '2px 8px', whiteSpace: 'nowrap' }}>
                                You Receive
                              </span>
                            ) : (
                              <span className="badge" style={{ background: 'var(--bg-card)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)', fontSize: 11, padding: '2px 8px', whiteSpace: 'nowrap' }}>
                                Household
                              </span>
                            )}
                            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                              {isDebtor
                                ? `Pay ${s.creditorName} to clear your balance`
                                : isCreditor
                                ? `${s.debtorName} needs to pay you`
                                : `${s.debtorName} pays ${s.creditorName}`}
                            </span>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0, paddingLeft: 4 }}>
                          <div
                            style={{
                              fontSize: 18,
                              fontWeight: 800,
                              color: isDebtor ? 'var(--error)' : isCreditor ? 'var(--success)' : 'var(--primary)',
                              letterSpacing: '-0.3px',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {formatCurrencyINR(s.amount)}
                          </div>
                        </div>
                      </div>

                      {/* Creditor Missing UPI Notice */}
                      {!isValidUpi(s.creditorUpi) && isCreditor && (
                        <div style={{ background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: 10, padding: '8px 12px', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span style={{ fontSize: 11.5, color: 'var(--text-primary)', fontWeight: 600 }}>
                            ⚠️ Add your UPI ID to allow {s.debtorName} to settle with you with 1-tap.
                          </span>
                          {onNavigateToTab && (
                            <button
                              type="button"
                              onClick={() => onNavigateToTab('profile')}
                              style={{ background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                            >
                              Add UPI ➔
                            </button>
                          )}
                        </div>
                      )}
                      {!isValidUpi(s.creditorUpi) && isDebtor && (
                        <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: 10, padding: '8px 12px', marginBottom: 10, fontSize: 11.5, color: 'var(--text-primary)' }}>
                          ⚠️ <strong>{s.creditorName}</strong> has not configured a UPI ID yet. You can remind them via WhatsApp or settle in cash/bank transfer.
                        </div>
                      )}

                      {/* 1-Tap UPI App Launch Direct Deep-Links */}
                      {isValidUpi(s.creditorUpi) && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 8, width: '100%' }}>
                          <a
                            href={`phonepe://pay?pa=${encodeURIComponent(s.creditorUpi)}&pn=${encodeURIComponent(s.creditorName)}&am=${s.amount.toFixed(2)}&tn=${encodeURIComponent('Namma Mane Settlement')}&cu=INR`}
                            style={{
                              minHeight: 34,
                              background: 'var(--action-fill)',
                              color: '#FFFFFF',
                              borderRadius: 8,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11.5,
                              fontWeight: 700,
                              textDecoration: 'none',
                              boxShadow: '0 2px 6px rgba(213, 72, 16, 0.3)'
                            }}
                            title="Open in PhonePe app"
                          >
                            <span>⚡ PhonePe</span>
                          </a>

                          <a
                            href={`gpay://upi/pay?pa=${encodeURIComponent(s.creditorUpi)}&pn=${encodeURIComponent(s.creditorName)}&am=${s.amount.toFixed(2)}&tn=${encodeURIComponent('Namma Mane Settlement')}&cu=INR`}
                            style={{
                              minHeight: 34,
                              background: '#1A73E8',
                              color: '#FFFFFF',
                              borderRadius: 8,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11.5,
                              fontWeight: 700,
                              textDecoration: 'none',
                              boxShadow: '0 2px 6px rgba(26, 115, 232, 0.3)'
                            }}
                            title="Open in Google Pay app"
                          >
                            <span>⚡ GPay</span>
                          </a>

                          <a
                            href={`paytmmp://pay?pa=${encodeURIComponent(s.creditorUpi)}&pn=${encodeURIComponent(s.creditorName)}&am=${s.amount.toFixed(2)}&tn=${encodeURIComponent('Namma Mane Settlement')}&cu=INR`}
                            style={{
                              minHeight: 34,
                              background: '#00BAF2',
                              color: '#FFFFFF',
                              borderRadius: 8,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11.5,
                              fontWeight: 700,
                              textDecoration: 'none',
                              boxShadow: '0 2px 6px rgba(0, 186, 242, 0.3)'
                            }}
                            title="Open in Paytm app"
                          >
                            <span>⚡ Paytm</span>
                          </a>
                        </div>
                      )}

                      {/* Action Bar */}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                        {/* Dynamic UPI QR Payment Button */}
                        <button
                          onClick={() => {
                            setSelectedSettlement(s);
                            setShowQrModal(true);
                          }}
                          className={isValidUpi(s.creditorUpi) ? "btn-primary" : "btn-secondary"}
                          style={{ minHeight: 38, padding: '0 12px', fontSize: 12, flex: 1, ...(isValidUpi(s.creditorUpi) ? {} : { borderColor: 'rgba(239, 68, 68, 0.4)', color: '#EF4444' }) }}
                        >
                          <QrCode size={15} />
                          <span>{isValidUpi(s.creditorUpi) ? 'Pay via UPI' : 'UPI Not Set'}</span>
                        </button>

                        {/* 1-Tap WhatsApp Direct Reminder */}
                        <button
                          type="button"
                          onClick={() =>
                            openWhatsAppReminder({
                              memberName: s.debtorName,
                              memberPhone: s.debtorWhatsApp || s.debtorPhone,
                              amount: s.amount,
                              householdName: family?.name,
                              payeeName: s.creditorName,
                              payeeUpiId: s.creditorUpi
                            })
                          }
                          style={{
                            minHeight: 38,
                            background: '#25D366',
                            color: '#FFFFFF',
                            border: 'none',
                            borderRadius: 'var(--radius-md)',
                            padding: '0 12px',
                            fontSize: 12,
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(37, 211, 102, 0.25)',
                            flex: 1
                          }}
                        >
                          <MessageCircle size={15} />
                          <span>WhatsApp</span>
                        </button>

                        {/* WhatsApp Image Reminder Button */}
                        <button
                          onClick={() => handleShareReminderImage(s)}
                          disabled={isGeneratingImage}
                          className="btn-secondary"
                          style={{
                            minHeight: 38,
                            padding: '0 10px',
                            fontSize: 12,
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            cursor: 'pointer',
                            flex: 1
                          }}
                        >
                          <Share2 size={14} />
                          <span>{isGeneratingImage ? 'Generating...' : 'Card'}</span>
                        </button>

                        {/* Upload Proof / Record (Debtor or Admin) */}
                        {(isDebtor || user?.isAdmin) && (
                          <button
                            onClick={() => {
                              setSelectedSettlement(s);
                              setShowProofModal(true);
                            }}
                            className="btn-secondary"
                            style={{ minHeight: 38, padding: '0 12px', fontSize: 12, flex: 1 }}
                          >
                            <Upload size={14} />
                            <span>Upload Proof</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        /* History & Date-wise Old Details View */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Historical Filter Control Card */}
          <div className="fintech-card" style={{ padding: 14 }}>
            {/* Search + Toggle Filter Drawer */}
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
                <input
                  type="text"
                  placeholder="Search name, notes, or UTR reference..."
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchHistory()}
                  className="input-control"
                  style={{ height: 38, paddingLeft: 32, fontSize: 13 }}
                />
              </div>
              <button
                onClick={() => fetchHistory()}
                className="btn-primary"
                style={{ minHeight: 38, padding: '0 12px', fontSize: 12 }}
                title="Search"
              >
                Search
              </button>
              <button
                onClick={() => setShowHistoryFilters(!showHistoryFilters)}
                style={{
                  minHeight: 38,
                  width: 38,
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: showHistoryFilters ? 'var(--primary-subtle)' : 'var(--bg-app)',
                  color: showHistoryFilters ? 'var(--primary)' : 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title="Toggle Filters"
              >
                <Filter size={16} />
              </button>
            </div>

            {/* Date Preset Chips */}
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '10px 0 4px 0', scrollbarWidth: 'none' }}>
              {[
                { id: 'ALL', label: 'All Time' },
                { id: 'THIS_MONTH', label: 'This Month' },
                { id: 'LAST_MONTH', label: 'Last Month' },
                { id: 'LAST_30_DAYS', label: 'Last 30 Days' },
                { id: 'LAST_90_DAYS', label: 'Last 90 Days' },
                { id: 'THIS_YEAR', label: 'This Year' },
                { id: 'CUSTOM', label: 'Custom Range...' }
              ].map((p) => {
                const active = historyPreset === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setHistoryPreset(p.id);
                      if (p.id === 'CUSTOM') setShowHistoryFilters(true);
                    }}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 16,
                      fontSize: 12,
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      border: active ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                      background: active ? 'var(--primary)' : 'var(--bg-app)',
                      color: active ? '#FFFFFF' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Expanded Filter Panel */}
            {showHistoryFilters && (
              <div
                style={{
                  marginTop: 10,
                  paddingTop: 10,
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}
              >
                {/* Custom Date Pickers */}
                {historyPreset === 'CUSTOM' && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 130 }}>
                      <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>From Date</label>
                      <input
                        type="date"
                        className="input-control"
                        style={{ height: 34, fontSize: 12, padding: '0 8px', marginTop: 2 }}
                        value={historyCustomStart}
                        onChange={(e) => setHistoryCustomStart(e.target.value)}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 130 }}>
                      <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>To Date</label>
                      <input
                        type="date"
                        className="input-control"
                        style={{ height: 34, fontSize: 12, padding: '0 8px', marginTop: 2 }}
                        value={historyCustomEnd}
                        onChange={(e) => setHistoryCustomEnd(e.target.value)}
                      />
                    </div>
                    <button
                      onClick={fetchHistory}
                      className="btn-primary"
                      style={{ height: 34, alignSelf: 'flex-end', padding: '0 12px', fontSize: 12 }}
                    >
                      Filter
                    </button>
                  </div>
                )}

                {/* Status & Member Dropdowns */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {/* Status Filter */}
                  <div style={{ flex: 1, minWidth: 130 }}>
                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>Status</label>
                    <select
                      value={historyStatus}
                      onChange={(e) => setHistoryStatus(e.target.value)}
                      className="input-control"
                      style={{ height: 34, fontSize: 12, marginTop: 2 }}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="CONFIRMED">✓ Confirmed</option>
                      <option value="PENDING">⏱ Pending Verification</option>
                      <option value="REJECTED">✕ Rejected</option>
                    </select>
                  </div>

                  {/* Roommate Filter */}
                  <div style={{ flex: 1, minWidth: 130 }}>
                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>Roommate</label>
                    <select
                      value={historyMemberId}
                      onChange={(e) => setHistoryMemberId(e.target.value)}
                      className="input-control"
                      style={{ height: 34, fontSize: 12, marginTop: 2 }}
                    >
                      <option value="ALL">All Roommates</option>
                      {userRows.map((u: any) => (
                        <option key={u.userId} value={u.userId}>
                          {u.userName} {u.userId === user?.id ? '(You)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Reset Filters */}
                  <button
                    onClick={() => {
                      setHistoryPreset('ALL');
                      setHistoryStatus('ALL');
                      setHistoryMemberId('ALL');
                      setHistorySearch('');
                      setHistoryCustomStart('');
                      setHistoryCustomEnd('');
                      setShowHistoryFilters(false);
                      setTimeout(() => fetchHistory(), 10);
                    }}
                    style={{
                      height: 34,
                      alignSelf: 'flex-end',
                      background: 'var(--bg-app)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 8,
                      padding: '0 10px',
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      cursor: 'pointer'
                    }}
                  >
                    <RotateCcw size={13} />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* KPI Summary Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <div className="fintech-card" style={{ padding: 12, textAlign: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Total Settled</span>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                {formatCurrencyINR(historyStats.totalAmount || 0)}
              </div>
              <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{historyStats.totalCount || 0} Records</span>
            </div>

            <div className="fintech-card" style={{ padding: 12, textAlign: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--success)', fontWeight: 600 }}>Confirmed</span>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--success)', marginTop: 4 }}>
                {formatCurrencyINR(historyStats.confirmedAmount || 0)}
              </div>
              <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>Verified dues</span>
            </div>

            <div className="fintech-card" style={{ padding: 12, textAlign: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--warning)', fontWeight: 600 }}>Pending</span>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--warning)', marginTop: 4 }}>
                {formatCurrencyINR(historyStats.pendingAmount || 0)}
              </div>
              <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>Awaiting receipt check</span>
            </div>
          </div>

          {/* Historical Settlements List */}
          {historyLoading ? (
            <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-secondary)' }}>
              <AppLoader message="Loading historical settlements..." compact />
            </div>
          ) : history.length === 0 ? (
            <div
              className="fintech-card"
              style={{
                textAlign: 'center',
                padding: '36px 20px',
                color: 'var(--text-secondary)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8
              }}
            >
              <Receipt size={36} color="var(--text-tertiary)" />
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                No Settlements Found
              </div>
              <span style={{ fontSize: 12, maxWidth: 300 }}>
                No recorded settlements match your active date range or filters. Try choosing "All Time" or clearing filters.
              </span>
              <button
                onClick={() => {
                  setHistoryPreset('ALL');
                  setHistoryStatus('ALL');
                  setHistoryMemberId('ALL');
                  setHistorySearch('');
                  fetchHistory();
                }}
                className="btn-secondary"
                style={{ marginTop: 8, fontSize: 12, minHeight: 34, padding: '0 14px' }}
              >
                Clear Filters
              </button>
            </div>
          ) : (
            history.map((h) => {
              const isPending = h.status === 'PENDING';
              const canConfirm = isPending && (h.toUserId === user?.id || user?.isAdmin);

              return (
                <div
                  key={h.settleId}
                  className="fintech-card"
                  style={{
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    border: isPending ? '1.5px solid var(--warning)' : '1px solid var(--border-subtle)'
                  }}
                >
                  {/* Top Header: From ➔ To + Amount & Status */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {/* Payer */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: '50%',
                              overflow: 'hidden',
                              background: 'var(--border-subtle)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11,
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                              flexShrink: 0
                            }}
                          >
                            {h.fromUserPhoto ? (
                              <img src={h.fromUserPhoto} alt={h.fromUserName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              h.fromUserName?.charAt(0).toUpperCase()
                            )}
                          </div>
                          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                            {h.fromUserName} {h.fromUserId === user?.id ? '(You)' : ''}
                          </span>
                        </div>

                        <span style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>➔</span>

                        {/* Receiver */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: '50%',
                              overflow: 'hidden',
                              background: 'var(--primary-subtle)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11,
                              fontWeight: 700,
                              color: 'var(--primary)',
                              flexShrink: 0
                            }}
                          >
                            {h.toUserPhoto ? (
                              <img src={h.toUserPhoto} alt={h.toUserName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              h.toUserName?.charAt(0).toUpperCase()
                            )}
                          </div>
                          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary)' }}>
                            {h.toUserName} {h.toUserId === user?.id ? '(You)' : ''}
                          </span>
                        </div>
                      </div>

                      {/* Timestamps */}
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                        Paid on <strong>{new Date(h.settledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</strong> at {new Date(h.settledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.3px' }}>
                        {formatCurrencyINR(parseFloat(h.amount))}
                      </div>
                      <span
                        className={
                          h.status === 'CONFIRMED'
                            ? 'badge badge-success'
                            : h.status === 'PENDING'
                            ? 'badge badge-warning'
                            : 'badge badge-error'
                        }
                        style={{ marginTop: 4, display: 'inline-block' }}
                      >
                        {h.status === 'CONFIRMED' ? '✓ CONFIRMED' : h.status === 'PENDING' ? '⏱ PENDING' : '✕ REJECTED'}
                      </span>
                    </div>
                  </div>

                  {/* Transaction Details Strip */}
                  <div
                    style={{
                      background: 'var(--bg-app)',
                      padding: '8px 12px',
                      borderRadius: 10,
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 12,
                      alignItems: 'center',
                      fontSize: 12,
                      color: 'var(--text-secondary)'
                    }}
                  >
                    <span>Mode: <strong style={{ color: 'var(--text-primary)' }}>{h.paymentMode || 'UPI'}</strong></span>

                    {h.transactionRef && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span>UTR: <strong style={{ color: 'var(--text-primary)' }}>{h.transactionRef}</strong></span>
                        <button
                          onClick={() => copyUtr(h.transactionRef, h.settleId)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: 'var(--text-secondary)' }}
                          title="Copy UTR"
                        >
                          {copiedUtrId === h.settleId ? <Check size={12} color="var(--success)" /> : <Copy size={12} />}
                        </button>
                      </div>
                    )}

                    {h.toUserUpi && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span>UPI: <strong style={{ color: 'var(--text-primary)' }}>{h.toUserUpi}</strong></span>
                        <button
                          onClick={() => copyUpiId(h.toUserUpi)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: 'var(--text-secondary)' }}
                          title="Copy UPI"
                        >
                          <Copy size={12} />
                        </button>
                      </div>
                    )}

                    {h.confirmedByName && h.confirmedAt && (
                      <span style={{ color: 'var(--success)' }}>
                        Verified by <strong>{h.confirmedByName}</strong> on {new Date(h.confirmedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </span>
                    )}
                  </div>

                  {/* Notes if present */}
                  {h.notes && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic', paddingLeft: 4 }}>
                      "{h.notes}"
                    </div>
                  )}

                  {/* Receipt Proof & Image Sharing Strip */}
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {h.receiptData && (
                      <button
                        onClick={() => setInspectedReceipt(h.receiptData)}
                        style={{
                          fontSize: 12,
                          color: 'var(--primary)',
                          fontWeight: 700,
                          background: 'var(--primary-subtle)',
                          border: 'none',
                          borderRadius: 8,
                          padding: '6px 12px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6
                        }}
                      >
                        📸 View Screenshot Proof
                      </button>
                    )}

                    {/* Generate & Share Receipt Image Card */}
                    <button
                      onClick={() => handleShareReceiptImage(h)}
                      disabled={isGeneratingImage}
                      style={{
                        fontSize: 12,
                        color: '#FFFFFF',
                        fontWeight: 700,
                        background: 'var(--action-fill)',
                        border: 'none',
                        borderRadius: 8,
                        padding: '6px 12px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        boxShadow: '0 2px 8px rgba(213, 72, 16, 0.25)'
                      }}
                    >
                      <Share2 size={13} />
                      <span>Share Receipt Image</span>
                    </button>
                  </div>

                  {/* Recipient / Admin Confirmation Actions */}
                  {canConfirm && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 4, borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                      <button
                        onClick={() => handleConfirmSettlement(h.settleId, 'CONFIRMED')}
                        style={{
                          flex: 1,
                          minHeight: 38,
                          background: 'var(--success)',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: 'var(--radius-md)',
                          padding: '0 12px',
                          fontSize: 12,
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 4,
                          cursor: 'pointer'
                        }}
                      >
                        <Check size={15} />
                        <span>Confirm Payment Received</span>
                      </button>
                      <button
                        onClick={() => handleConfirmSettlement(h.settleId, 'REJECTED')}
                        style={{
                          minHeight: 38,
                          background: 'var(--error-bg, rgba(239, 68, 68, 0.1))',
                          color: 'var(--error)',
                          border: '1px solid var(--error)',
                          borderRadius: 'var(--radius-md)',
                          padding: '0 12px',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Dynamic UPI QR Code & Direct UPI Intent Deep Links Modal */}
      <UpiPaymentModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        payeeName={selectedSettlement?.creditorName || 'Roommate'}
        payeeUpiId={selectedSettlement?.creditorUpi}
        amount={selectedSettlement?.amount || 0}
        transactionNote={`${family?.name || 'Sri Raam Nilaya'} Settlement`}
        onPaymentSuccess={() => {
          setShowProofModal(true);
        }}
      />

      {/* Upload Payment Proof Modal */}
      <BottomSheet
        isOpen={showProofModal}
        onClose={() => { if (!isSubmitting) { setReceiptImage(''); setUtrRef(''); setNotes(''); setShowProofModal(false); } }}
        title="Upload Payment Proof"
        subtitle={`Submitting proof for ₹${selectedSettlement?.amount?.toFixed(2)} to ${selectedSettlement?.creditorName}`}
      >
        <form onSubmit={handleRecordSettlement} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Settlement Date */}
          <div className="input-group">
            <label className="input-label">Date Settled</label>
            <input
              type="date"
              className="input-control"
              value={settlementDate}
              onChange={(e) => setSettlementDate(e.target.value)}
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Payment Screenshot Proof</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleFileUpload(e, 'proof')}
              className="input-control"
              disabled={isSubmitting}
              required={!receiptImage}
            />
          </div>

          {receiptImage && (
            <div style={{ textAlign: 'center', background: 'var(--bg-app)', padding: 10, borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
              <img src={receiptImage} alt="Receipt preview" style={{ maxHeight: 160, borderRadius: 8 }} />
            </div>
          )}

          <div className="input-group">
            <label className="input-label">UPI Reference / UTR Number (12 Digits)</label>
            <input
              type="text"
              className="input-control"
              value={utrRef}
              onChange={(e) => setUtrRef(e.target.value)}
              placeholder="e.g. 432109876543"
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Notes (Optional)</label>
            <input
              type="text"
              className="input-control"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Paid via PhonePe"
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
            style={{ width: '100%', marginTop: 8 }}
          >
            {isSubmitting ? <BusyLabel>Submitting…</BusyLabel> : 'Submit Proof for Confirmation'}
          </button>
        </form>
      </BottomSheet>

      {/* Manual Record Settlement Modal (For recording past settlements or custom payments) */}
      <BottomSheet
        isOpen={showRecordModal}
        onClose={() => setShowRecordModal(false)}
        title="Record Settlement Payment"
        subtitle="Record a payment made to a roommate for household expenses"
      >
        <form onSubmit={handleManualRecordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group">
            <label className="input-label">Payable To (Recipient)</label>
            <select
              className="input-control"
              value={recordRecipientId}
              onChange={(e) => setRecordRecipientId(e.target.value)}
              required
            >
              <option value="">Select Roommate...</option>
              {userRows
                .filter((u: any) => u.userId !== user?.id)
                .map((u: any) => (
                  <option key={u.userId} value={u.userId}>
                    {u.userName} ({u.upiId || u.phoneNumber || 'Roommate'})
                  </option>
                ))}
            </select>
          </div>

          <div className="input-group">
            <label className="input-label">Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              min="1"
              className="input-control"
              value={recordAmount}
              onChange={(e) => setRecordAmount(e.target.value)}
              placeholder="0.00"
              required
            />
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <div className="input-group" style={{ flex: 1 }}>
              <label className="input-label">Date Settled</label>
              <input
                type="date"
                className="input-control"
                value={recordDate}
                onChange={(e) => setRecordDate(e.target.value)}
                required
              />
            </div>
            <div className="input-group" style={{ flex: 1 }}>
              <label className="input-label">Payment Mode</label>
              <select
                className="input-control"
                value={recordPaymentMode}
                onChange={(e) => setRecordPaymentMode(e.target.value)}
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">UPI Reference / UTR Number (Optional)</label>
            <input
              type="text"
              className="input-control"
              value={recordUtr}
              onChange={(e) => setRecordUtr(e.target.value)}
              placeholder="e.g. 432109876543"
            />
          </div>

          <div className="input-group">
            <label className="input-label">Payment Screenshot Proof (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleFileUpload(e, 'record')}
              className="input-control"
            />
          </div>

          {recordReceiptImage && (
            <div style={{ textAlign: 'center', background: 'var(--bg-app)', padding: 10, borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
              <img src={recordReceiptImage} alt="Receipt preview" style={{ maxHeight: 150, borderRadius: 8 }} />
            </div>
          )}

          <div className="input-group">
            <label className="input-label">Notes (Optional)</label>
            <input
              type="text"
              className="input-control"
              value={recordNotes}
              onChange={(e) => setRecordNotes(e.target.value)}
              placeholder="e.g. October bill settlement"
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
            style={{ width: '100%', marginTop: 8 }}
          >
            {isSubmitting ? <BusyLabel>Recording…</BusyLabel> : 'Record Payment'}
          </button>
        </form>
      </BottomSheet>

      {/* Screenshot Inspector Modal */}
      <BottomSheet
        isOpen={!!inspectedReceipt}
        onClose={() => setInspectedReceipt(null)}
        title="Payment Proof Screenshot"
        subtitle="Verification receipt uploaded for this settlement"
      >
        {inspectedReceipt && (
          <div style={{ textAlign: 'center', padding: 8 }}>
            <img
              src={inspectedReceipt}
              alt="Proof"
              style={{ width: '100%', maxHeight: '65vh', objectFit: 'contain', borderRadius: 12 }}
            />
          </div>
        )}
      </BottomSheet>
      {/* Share Image Card Modal (WhatsApp / Download / Copy) */}
      <ShareImageModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        canvas={shareCanvas}
        {...shareModalConfig}
      />
    </div>
  );
};
