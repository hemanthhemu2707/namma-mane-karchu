import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Sparkles,
  Bell,
  Clock,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  MessageCircle,
  Smartphone,
  Check,
  Send,
  AlertCircle,
  CheckCircle2,
  Users,
  ChevronRight,
  RefreshCw,
  Share2
} from 'lucide-react';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CategoryIconBadge } from '../utils/categoryIcons';
import { openWhatsAppReminder } from '../utils/whatsappReminder';
import { isValidUpi, isValidPhone } from '../utils/validation';
import { UpiPaymentModal } from './UpiPaymentModal';

export interface RecentActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPaymentReported: (creditorId:number) => void;
  onNavigateToTab?: (tab: string) => void;
}

export const RecentActivityModal: React.FC<RecentActivityModalProps> = ({
  isOpen,
  onClose,
  onPaymentReported,
  onNavigateToTab
}) => {
  const { user, family } = useAuth();
  const [activeTab, setActiveTab] = useState<'ALL' | 'TRANSACTIONS' | 'SETTLEMENTS'>('ALL');

  const [loading, setLoading] = useState<boolean>(true);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [settlementReport, setSettlementReport] = useState<any>(null);
  const [remindingDebtorId, setRemindingDebtorId] = useState<number | null>(null);
  const [remindedMap, setRemindedMap] = useState<Record<number, boolean>>({});

  // UPI payment state for 1-tap resolution
  const [selectedUpiPayment, setSelectedUpiPayment] = useState<any | null>(null);

  // Preference: Don't show again today
  const [dontShowToday, setDontShowToday] = useState<boolean>(false);

  // Fetch data whenever modal opens
  const fetchData = async () => {
    try {
      setLoading(true);
      const [expRes, settleRes] = await Promise.all([
        api.getExpenses({ page: 1, limit: 5, sortBy: 'created' }).catch(() => ({ success: false, expenses: [] })),
        api.getSettlementReport().catch(() => null)
      ]);

      if (expRes && expRes.success && Array.isArray(expRes.expenses)) {
        setExpenses(expRes.expenses.slice(0, 5));
      }

      if (settleRes) {
        setSettlementReport(settleRes.report || settleRes.data || settleRes);
      }
    } catch (err) {
      console.error('Failed to load recent activity modal data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchData();
    }
  }, [isOpen]);

  const pairwisePayments = useMemo<any[]>(() => {
    return settlementReport?.settlements || settlementReport?.pairwisePayments || [];
  }, [settlementReport]);

  // Group pairwise settlements by Debtor (Who needs to pay)
  const groupedSettlements = useMemo(() => {
    const map = new Map<number, {
      debtorId: number;
      debtorName: string;
      debtorPhone?: string;
      debtorWhatsApp?: string;
      debtorPhoto?: string;
      totalOwed: number;
      transfers: any[];
    }>();

    for (const p of pairwisePayments) {
      const dId = p.debtorId;
      if (!map.has(dId)) {
        map.set(dId, {
          debtorId: dId,
          debtorName: p.debtorName,
          debtorPhone: p.debtorPhone,
          debtorWhatsApp: p.debtorWhatsApp,
          debtorPhoto: p.debtorPhoto,
          totalOwed: 0,
          transfers: []
        });
      }
      const grp = map.get(dId)!;
      grp.totalOwed += Number(p.amount) || 0;
      grp.transfers.push(p);
    }

    return Array.from(map.values());
  }, [pairwisePayments]);

  // Total pending settlement amount across all members
  const totalPendingDebt = useMemo(() => {
    return pairwisePayments.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  }, [pairwisePayments]);

  // Debts involving the current user
  const userReceivables = useMemo(() => {
    if (!user) return [];
    return pairwisePayments.filter((p) => p.creditorId === user.id);
  }, [pairwisePayments, user]);

  const userPayables = useMemo(() => {
    if (!user) return [];
    return pairwisePayments.filter((p) => p.debtorId === user.id);
  }, [pairwisePayments, user]);

  const handleClose = () => {
    if (dontShowToday) {
      const today = new Date().toISOString().split('T')[0];
      localStorage.setItem('nmk_hide_activity_popup_date', today);
    }
    onClose();
  };

  // Trigger Admin Reminder via WhatsApp
  const handleAdminRemindWhatsApp = (debtorGroup: any) => {
    setRemindingDebtorId(debtorGroup.debtorId);

    // Build friendly prefilled reminder
    const firstTransfer = debtorGroup.transfers[0] || {};
    openWhatsAppReminder({
      memberName: debtorGroup.debtorName,
      memberPhone: debtorGroup.debtorWhatsApp || debtorGroup.debtorPhone,
      amount: debtorGroup.totalOwed,
      householdName: family?.name || 'Sri Raam Nilaya',
      payeeName: firstTransfer.creditorName || 'Roommate',
      payeeUpiId: firstTransfer.creditorUpi || user?.upiId
    });

    setTimeout(() => {
      setRemindedMap((prev) => ({ ...prev, [debtorGroup.debtorId]: true }));
      setRemindingDebtorId(null);
    }, 1200);
  };

  // Trigger Admin Reminder via Web Push / Email API
  const handleAdminSendPushReminder = async (debtorId: number) => {
    try {
      setRemindingDebtorId(debtorId);
      await api.sendSettlementReminder(debtorId);
      setRemindedMap((prev) => ({ ...prev, [debtorId]: true }));
    } catch (err) {
      console.error('Failed to send reminder alert:', err);
    } finally {
      setRemindingDebtorId(null);
    }
  };

  // Format relative date (Today, Yesterday, or 25 Nov)
  const formatRelativeDate = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    if (isToday) return 'Today';

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
      d.getDate() === yesterday.getDate() &&
      d.getMonth() === yesterday.getMonth() &&
      d.getFullYear() === yesterday.getFullYear();

    if (isYesterday) return 'Yesterday';

    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(8, 5, 20, 0.85)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="fintech-card"
        style={{
          width: '100%',
          maxWidth: 480,
          maxHeight: '88vh',
          borderRadius: 24,
          padding: 0,
          background: 'var(--bg-card, #130E26)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
          border: '1.5px solid var(--border-subtle, rgba(255, 255, 255, 0.12))',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative'
        }}
      >
        {/* Fixed Header */}
        <div
          style={{
            flexShrink: 0,
            zIndex: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            background: 'var(--bg-card, #130E26)',
            borderBottom: '1px solid var(--border-subtle, rgba(255, 255, 255, 0.1))',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'var(--action-fill)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 14px rgba(213, 72, 16, 0.35)',
                flexShrink: 0
              }}
            >
              <Sparkles size={20} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h3
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    margin: 0,
                    color: 'var(--text-primary, #0F172A)',
                    letterSpacing: '-0.2px'
                  }}
                >
                  Household Catch-Up
                </h3>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: 10,
                    background: 'rgba(16, 185, 129, 0.15)',
                    color: '#10B981',
                    border: '1px solid rgba(16, 185, 129, 0.3)'
                  }}
                >
                  <span className="live-pulse-badge-dot" />
                  LIVE
                </span>
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--text-secondary, #64748B)' }}>
                {family?.name || 'Sri Raam Nilaya'} · Recent activity & settlements
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              border: '1px solid var(--border-subtle, rgba(255, 255, 255, 0.12))',
              background: 'var(--bg-elevated, rgba(213, 72, 16, 0.08))',
              color: 'var(--text-primary, #0F172A)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease',
              flexShrink: 0
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body - Scrollable */}
        <div
          className="catchup-modal-scroll"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '16px 18px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16
          }}
        >
          {/* Segmented Filter Pills */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 6,
              background: 'var(--bg-elevated, rgba(213, 72, 16, 0.06))',
              padding: 4,
              borderRadius: 12,
              border: '1px solid var(--border-subtle, rgba(213, 72, 16, 0.12))'
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('ALL')}
              style={{
                border: 'none',
                borderRadius: 8,
                padding: '7px 8px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                background: activeTab === 'ALL' ? '#7C3AED' : 'transparent',
                color: activeTab === 'ALL' ? '#FFFFFF' : 'var(--text-secondary, #64748B)',
                boxShadow: activeTab === 'ALL' ? '0 2px 8px rgba(213, 72, 16, 0.35)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              All at Glance
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('TRANSACTIONS')}
              style={{
                border: 'none',
                borderRadius: 8,
                padding: '7px 8px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                background: activeTab === 'TRANSACTIONS' ? '#7C3AED' : 'transparent',
                color: activeTab === 'TRANSACTIONS' ? '#FFFFFF' : 'var(--text-secondary, #64748B)',
                boxShadow: activeTab === 'TRANSACTIONS' ? '0 2px 8px rgba(213, 72, 16, 0.35)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              Recent 5 ({expenses.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('SETTLEMENTS')}
              style={{
                border: 'none',
                borderRadius: 8,
                padding: '7px 8px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                background: activeTab === 'SETTLEMENTS' ? '#7C3AED' : 'transparent',
                color: activeTab === 'SETTLEMENTS' ? '#FFFFFF' : 'var(--text-secondary, #64748B)',
                boxShadow: activeTab === 'SETTLEMENTS' ? '0 2px 8px rgba(213, 72, 16, 0.35)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              Settlements ({groupedSettlements.length})
            </button>
          </div>

          {/* Missing UPI or WhatsApp Warning Banner for Current User */}
          {user && (!isValidUpi(user.upiId) || !isValidPhone(user.whatsAppNo || user.phoneNumber)) && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(245, 158, 11, 0.12) 100%)',
                border: '1.5px solid rgba(239, 68, 68, 0.35)',
                borderRadius: 14,
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: 'rgba(239, 68, 68, 0.18)',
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
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>
                    {!isValidUpi(user.upiId) && !isValidPhone(user.whatsAppNo || user.phoneNumber)
                      ? 'Missing UPI ID & WhatsApp Number'
                      : !isValidUpi(user.upiId)
                      ? 'Missing UPI ID (Cannot Receive Payments)'
                      : 'Missing WhatsApp Number'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary, #64748B)' }}>
                    {!isValidUpi(user.upiId)
                      ? 'Add your UPI ID so roommates can settle directly to your bank account.'
                      : 'Add your WhatsApp number to receive instant billing reminders.'}
                  </div>
                </div>
              </div>
              {onNavigateToTab && (
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onNavigateToTab('profile');
                  }}
                  style={{
                    border: 'none',
                    borderRadius: 8,
                    padding: '7px 12px',
                    background: 'var(--action-fill)',
                    color: '#FFFFFF',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    flexShrink: 0,
                    boxShadow: '0 2px 8px rgba(213, 72, 16, 0.35)'
                  }}
                >
                  <span>Update</span>
                  <ArrowRight size={12} />
                </button>
              )}
            </div>
          )}

          {/* SECTION 1: ANIMATED ADMIN REMINDER HERO (If user is Admin & pending debts exist) */}
          {user?.isAdmin && groupedSettlements.length > 0 && (
            <div
              className="admin-reminder-glow-card"
              style={{
                background: 'linear-gradient(135deg, rgba(213, 72, 16, 0.12) 0%, rgba(236, 72, 153, 0.08) 100%)',
                borderRadius: 18,
                padding: '16px 18px',
                border: '1.5px solid rgba(167, 139, 250, 0.4)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12
              }}
            >
              {/* Header with animated ringing bell */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: 'var(--action-fill)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 4px 12px rgba(213, 72, 16, 0.4)',
                      flexShrink: 0
                    }}
                  >
                    <Bell size={18} className="bell-ring-animated" />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>
                      Admin Settlement Reminders
                    </h4>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary, #64748B)' }}>
                      {pairwisePayments.length} pending debt{pairwisePayments.length === 1 ? '' : 's'} · Total {formatCurrencyINR(totalPendingDebt)}
                    </span>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: 10,
                    background: 'rgba(236, 72, 153, 0.15)',
                    color: '#DB2777',
                    border: '1px solid rgba(236, 72, 153, 0.35)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  ⚡ Action Required
                </span>
              </div>

              {/* Debtors List with 1-Tap Animated Remind Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                {groupedSettlements.map((grp) => {
                  const isDone = remindedMap[grp.debtorId];
                  const isReminding = remindingDebtorId === grp.debtorId;
                  const hasValidPhone = isValidPhone(grp.debtorWhatsApp || grp.debtorPhone);

                  return (
                    <div
                      key={grp.debtorId}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                        padding: '12px 14px',
                        background: 'var(--bg-card, #FFFFFF)',
                        borderRadius: 14,
                        border: '1px solid var(--border-subtle, rgba(213, 72, 16, 0.15))',
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                      }}
                    >
                      {/* Row 1: Debtor Name on Left, Owes Amount Badge on Right */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>
                          {grp.debtorName}
                        </span>
                        <span
                          style={{
                            fontSize: 11.5,
                            padding: '3px 8px',
                            borderRadius: 8,
                            background: 'rgba(239, 68, 68, 0.12)',
                            color: '#DC2626',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            flexShrink: 0
                          }}
                        >
                          Owes {formatCurrencyINR(grp.totalOwed)}
                        </span>
                      </div>

                      {/* Row 2: Roommates Count & Remind Action Button */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          flexWrap: 'wrap'
                        }}
                      >
                        <span style={{ fontSize: 11, color: 'var(--text-secondary, #64748B)' }}>
                          Split across {grp.transfers.length} roommate{grp.transfers.length === 1 ? '' : 's'}
                        </span>

                        {/* 1-Tap Animated Remind Action or Update Reminder */}
                        {!hasValidPhone ? (
                          <button
                            type="button"
                            onClick={() => {
                              handleClose();
                              onNavigateToTab?.('admin');
                            }}
                            style={{
                              border: '1.5px dashed rgba(239, 68, 68, 0.45)',
                              borderRadius: 10,
                              padding: '6px 12px',
                              background: 'rgba(239, 68, 68, 0.12)',
                              color: '#DC2626',
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              whiteSpace: 'nowrap',
                              flexShrink: 0
                            }}
                          >
                            <AlertCircle size={13} />
                            <span>Update WhatsApp ➔</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAdminRemindWhatsApp(grp)}
                            disabled={isReminding}
                            className={isDone ? '' : 'remind-shimmer-button'}
                            style={{
                              border: 'none',
                              borderRadius: 10,
                              padding: '7px 14px',
                              color: '#FFFFFF',
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                              background: isDone ? '#10B981' : undefined
                            }}
                          >
                            {isDone ? (
                              <>
                                <CheckCircle2 size={15} />
                                <span>Reminded ✓</span>
                              </>
                            ) : isReminding ? (
                              <>
                                <RefreshCw size={15} className="animate-spin" />
                                <span>Opening...</span>
                              </>
                            ) : (
                              <>
                                <MessageCircle size={15} />
                                <span>Remind on WhatsApp</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 2: RECENT 5 TRANSACTIONS */}
          {(activeTab === 'ALL' || activeTab === 'TRANSACTIONS') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Clock size={16} color="var(--primary, #7C3AED)" />
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>
                    Recent 5 Transactions
                  </span>
                </div>
                {onNavigateToTab && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onNavigateToTab('ledger');
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary, #7C3AED)',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <span>View All Ledger</span>
                    <ChevronRight size={13} />
                  </button>
                )}
              </div>

              {loading ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-secondary, #64748B)' }}>
                  <RefreshCw size={20} className="animate-spin" style={{ margin: '0 auto 8px', color: 'var(--primary, #7C3AED)' }} />
                  <span style={{ fontSize: 12 }}>Fetching latest transactions...</span>
                </div>
              ) : expenses.length === 0 ? (
                <div
                  style={{
                    padding: '20px',
                    borderRadius: 14,
                    background: 'var(--bg-elevated, #F8FAFC)',
                    border: '1px dashed var(--border-subtle, #E2E8F0)',
                    textAlign: 'center',
                    color: 'var(--text-secondary, #64748B)',
                    fontSize: 12
                  }}
                >
                  No expenses recorded yet in this cycle.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {expenses.map((exp, index) => {
                    const isCurrentUser = user && exp.userId === user.id;

                    return (
                      <div
                        key={exp.id || index}
                        className="stagger-slide-item"
                        style={{
                          animationDelay: `${index * 0.05}s`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          padding: '11px 14px',
                          borderRadius: 14,
                          background: 'var(--bg-elevated, #F8FAFC)',
                          border: '1px solid var(--border-subtle, #E2E8F0)',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                          <CategoryIconBadge
                            categoryName={exp.categoryName}
                            size={18}
                            badgeSize={38}
                          />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                fontSize: 13.5,
                                fontWeight: 700,
                                color: 'var(--text-primary, #0F172A)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                            >
                              {exp.name || exp.description || 'Household Expense'}
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                marginTop: 2,
                                fontSize: 11,
                                color: 'var(--text-secondary, #64748B)',
                                flexWrap: 'wrap'
                              }}
                            >
                              <span
                                style={{
                                  fontWeight: 600,
                                  color: isCurrentUser ? 'var(--primary, #7C3AED)' : 'inherit'
                                }}
                              >
                                {isCurrentUser ? 'Paid by You' : `Paid by ${exp.userName || 'Roommate'}`}
                              </span>
                              <span>•</span>
                              <span>{formatRelativeDate(exp.date)}</span>
                              {exp.splits && (
                                <>
                                  <span>•</span>
                                  <span style={{ color: 'var(--text-secondary, #64748B)' }}>
                                    {exp.splits.length} splits
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Amount */}
                        <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 10 }}>
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: 800,
                              color: 'var(--text-primary, #0F172A)',
                              letterSpacing: '-0.2px'
                            }}
                          >
                            {formatCurrencyINR(exp.price)}
                          </div>
                          <span
                            style={{
                              fontSize: 10.5,
                              color: 'var(--success, #059669)',
                              fontWeight: 600
                            }}
                          >
                            Cycle Active
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: GROUPED SETTLEMENTS (WITH FLOW ANIMATION) */}
          {(activeTab === 'ALL' || activeTab === 'SETTLEMENTS') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Users size={16} color="var(--primary, #7C3AED)" />
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>
                    Grouped Pairwise Settlements
                  </span>
                </div>
                {onNavigateToTab && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onNavigateToTab('settlements');
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary, #7C3AED)',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <span>Settlements View</span>
                    <ChevronRight size={13} />
                  </button>
                )}
              </div>

              {groupedSettlements.length === 0 ? (
                <div
                  style={{
                    padding: '24px 16px',
                    borderRadius: 16,
                    background: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <CheckCircle2 size={28} color="#10B981" />
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#10B981' }}>
                    All Clear! No Pending Settlements
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-secondary, #64748B)' }}>
                    All roommate contributions are balanced for this cycle.
                  </span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {groupedSettlements.map((grp) => {
                    const isCurrentDebtor = user && grp.debtorId === user.id;

                    return (
                      <div
                        key={grp.debtorId}
                        style={{
                          borderRadius: 16,
                          background: 'var(--bg-card, #FFFFFF)',
                          border: isCurrentDebtor
                            ? '1.5px solid rgba(239, 68, 68, 0.4)'
                            : '1px solid var(--border-subtle, #E2E8F0)',
                          padding: 14,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
                        }}
                      >
                        {/* Group Header: Debtor Summary */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: '50%',
                                background: isCurrentDebtor ? '#EF4444' : '#6366F1',
                                color: '#FFFFFF',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 13,
                                fontWeight: 700,
                                flexShrink: 0
                              }}
                            >
                              {grp.debtorName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>
                                {grp.debtorName} {isCurrentDebtor && '(You)'}
                              </div>
                              <span style={{ fontSize: 11, color: 'var(--text-secondary, #64748B)' }}>
                                Needs to pay {grp.transfers.length} roommate{grp.transfers.length === 1 ? '' : 's'}
                              </span>
                            </div>
                          </div>

                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: 14, fontWeight: 800, color: '#DC2626' }}>
                              -{formatCurrencyINR(grp.totalOwed)}
                            </div>
                            <span style={{ fontSize: 10, color: 'var(--text-secondary, #64748B)' }}>
                              Total Debt
                            </span>
                          </div>
                        </div>

                        {/* Individual Transfer Breakdown inside Group */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 4 }}>
                          {grp.transfers.map((t: any, tIdx: number) => {
                            const isUserCreditor = user && t.creditorId === user.id;

                            return (
                              <div
                                key={tIdx}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '8px 12px',
                                  flexWrap: 'wrap',
                                  padding: '9px 12px',
                                  borderRadius: 10,
                                  background: isUserCreditor
                                    ? 'rgba(16, 185, 129, 0.12)'
                                    : 'var(--bg-elevated, #F1F5F9)',
                                  border: isUserCreditor
                                    ? '1px solid rgba(16, 185, 129, 0.3)'
                                    : '1px solid var(--border-subtle, #E2E8F0)'
                                }}
                              >
                                {/* Flow: Debtor ➔ Creditor */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: 12, color: 'var(--text-secondary, #475569)' }}>
                                    {grp.debtorName}
                                  </span>
                                  <span className="flow-arrow-animated" style={{ color: 'var(--primary, #7C3AED)', fontSize: 12 }}>
                                    ➔
                                  </span>
                                  <strong
                                    style={{
                                      fontSize: 12,
                                      color: isUserCreditor ? 'var(--success, #059669)' : 'var(--text-primary, #0F172A)'
                                    }}
                                  >
                                    {t.creditorName} {isUserCreditor && '(You)'}
                                  </strong>
                                </div>

                                {/* Amount and 1-Tap Action */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, marginLeft: 'auto' }}>
                                  <strong style={{ fontSize: 13, color: isUserCreditor ? 'var(--success, #059669)' : 'var(--text-primary, #0F172A)' }}>
                                    {formatCurrencyINR(t.amount)}
                                  </strong>

                                  {/* Quick Action Button */}
                                  {isCurrentDebtor ? (
                                    !isValidUpi(t.creditorUpi) ? (
                                      <span
                                        style={{
                                          fontSize: 10,
                                          fontWeight: 700,
                                          color: '#DC2626',
                                          background: 'rgba(239, 68, 68, 0.12)',
                                          border: '1px solid rgba(239, 68, 68, 0.25)',
                                          padding: '3px 7px',
                                          borderRadius: 6
                                        }}
                                      >
                                        UPI Missing
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedUpiPayment(t)}
                                        style={{
                                          border: 'none',
                                          borderRadius: 8,
                                          padding: '4px 8px',
                                          background: '#10B981',
                                          color: '#FFFFFF',
                                          fontSize: 10.5,
                                          fontWeight: 700,
                                          cursor: 'pointer',
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: 4
                                        }}
                                      >
                                        <Smartphone size={12} />
                                        <span>Pay UPI</span>
                                      </button>
                                    )
                                  ) : isUserCreditor ? (
                                    !isValidUpi(t.creditorUpi || user?.upiId) ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleClose();
                                          onNavigateToTab?.('profile');
                                        }}
                                        style={{
                                          border: '1px solid rgba(245, 158, 11, 0.5)',
                                          borderRadius: 8,
                                          padding: '4px 8px',
                                          background: 'rgba(245, 158, 11, 0.15)',
                                          color: '#D97706',
                                          fontSize: 10.5,
                                          fontWeight: 700,
                                          cursor: 'pointer',
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: 4
                                        }}
                                      >
                                        <span>⚠️ Add UPI</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openWhatsAppReminder({
                                            memberName: grp.debtorName,
                                            memberPhone: grp.debtorWhatsApp || grp.debtorPhone,
                                            amount: t.amount,
                                            householdName: family?.name,
                                            payeeName: t.creditorName,
                                            payeeUpiId: t.creditorUpi || user?.upiId
                                          })
                                        }
                                        style={{
                                          border: 'none',
                                          borderRadius: 8,
                                          padding: '4px 8px',
                                          background: '#25D366',
                                          color: '#FFFFFF',
                                          fontSize: 10.5,
                                          fontWeight: 700,
                                          cursor: 'pointer',
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: 4
                                        }}
                                      >
                                        <MessageCircle size={12} />
                                        <span>Request</span>
                                      </button>
                                    )
                                  ) : null}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Fixed Footer */}
        <div
          style={{
            flexShrink: 0,
            padding: '14px 20px',
            background: 'var(--bg-card, #130E26)',
            borderTop: '1px solid var(--border-subtle, rgba(255, 255, 255, 0.1))',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)'
          }}
        >
          {/* Don't show again today checkbox */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 11.5,
              color: 'var(--text-secondary, #64748B)',
              cursor: 'pointer',
              userSelect: 'none'
            }}
          >
            <input
              type="checkbox"
              checked={dontShowToday}
              onChange={(e) => setDontShowToday(e.target.checked)}
              style={{
                accentColor: 'var(--primary)',
                width: 15,
                height: 15,
                borderRadius: 4,
                cursor: 'pointer'
              }}
            />
            <span>Don't auto-popup again today (can open anytime from top bar)</span>
          </label>

          <button
            type="button"
            onClick={handleClose}
            style={{
              width: '100%',
              padding: '12px 18px',
              borderRadius: 14,
              border: 'none',
              background: 'var(--action-fill)',
              color: '#FFFFFF',
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 16px rgba(213, 72, 16, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8
            }}
          >
            <span>Continue to App</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* UPI Payment Modal (if opened directly from settlements section) */}
      {selectedUpiPayment && (
        <UpiPaymentModal
          isOpen={Boolean(selectedUpiPayment)}
          onClose={() => setSelectedUpiPayment(null)}
          payeeName={selectedUpiPayment.creditorName}
          payeeUpiId={selectedUpiPayment.creditorUpi}
          payeePhone={selectedUpiPayment.creditorPhone}
          amount={selectedUpiPayment.amount}
          transactionNote={`Settlement to ${selectedUpiPayment.creditorName}`}
          onPaymentSuccess={() => {
            onPaymentReported(selectedUpiPayment.creditorId);
            setSelectedUpiPayment(null);
            handleClose();
          }}
        />
      )}
    </div>
  );
};
