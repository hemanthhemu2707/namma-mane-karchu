import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import {
  Plus,
  ArrowLeftRight,
  FolderLock,
  BarChart3,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Wallet,
  Calendar,
  Home,
  MapPin,
  ExternalLink,
  Navigation,
  Copy,
  Check,
  Phone,
  MessageCircle,
  FileText,
  Zap,
  UserCheck,
  Layers,
  Share2,
  Wifi,
  Droplet,
  Flame,
  Key,
  AlertCircle,
  RotateCw,
  RefreshCw,
  Sliders,
  ShoppingBag,
  CalendarClock,
  Coins,
  Compass
} from 'lucide-react';
import { ReceiptShareModal } from '../components/ReceiptShareModal';
import { CategoryIconBadge } from '../utils/categoryIcons';
import { AppLoader } from '../components/AppLoader';
import { RecurringBillsModal } from '../components/RecurringBillsModal';
import { SavingsPotModal } from '../components/SavingsPotModal';
import { TripsEventsModal } from '../components/TripsEventsModal';

interface DashboardViewProps {
  onOpenAddExpense: () => void;
  setCurrentTab: (tab: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenAddExpense,
  setCurrentTab
}) => {
  const { user, family, members } = useAuth();
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);

  // Expandable Home Details Card State
  const [isHomeExpanded, setIsHomeExpanded] = useState<boolean>(() => {
    return localStorage.getItem('nmk_home_card_expanded') !== 'false';
  });

  // Copy feedback states
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Customizable Household Details / Utilities State
  const [householdInfoItems, setHouseholdInfoItems] = useState<any[]>([]);

  // Household Pantry Items Preview State
  const [pantryItems, setPantryItems] = useState<any[]>([]);

  // Expense Comparison Trends State
  const currentYear = new Date().getFullYear();
  const [trendYear, setTrendYear] = useState<number>(currentYear);
  const [trendGranularity, setTrendGranularity] = useState<'MONTHLY' | 'QUARTERLY'>('MONTHLY');
  const [trendsData, setTrendsData] = useState<any>(null);
  const [trendsLoading, setTrendsLoading] = useState<boolean>(false);

  // Smart Household Hub Modals
  const [showRecurringModal, setShowRecurringModal] = useState<boolean>(false);
  const [showSavingsModal, setShowSavingsModal] = useState<boolean>(false);
  const [showTripsModal, setShowTripsModal] = useState<boolean>(false);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);

  const toggleHomeExpanded = () => {
    setIsHomeExpanded((prev) => {
      const next = !prev;
      localStorage.setItem('nmk_home_card_expanded', String(next));
      return next;
    });
  };

  const [loadError, setLoadError] = useState<string | null>(null);

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2500);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const [metRes, infoRes, groceryRes] = await Promise.all([
        api.getMetrics(),
        api.getHouseholdInfo(true),
        api.getGroceryItems().catch(() => ({ success: false, items: [] }))
      ]);
      if (metRes.success && metRes.metrics) {
        setMetrics(metRes.metrics);
      } else {
        setLoadError(metRes.message || 'Unable to load household metrics.');
      }
      if (infoRes.success) {
        setHouseholdInfoItems(infoRes.items || []);
      }
      if (groceryRes && groceryRes.success) {
        setPantryItems(groceryRes.items || []);
      }
    } catch (err: any) {
      console.error('Failed to load dashboard metrics or household info:', err);
      setLoadError(err?.message || 'Database connection error. Unable to load household metrics.');
    } finally {
      setLoading(false);
    }
  };

  const loadTrends = async (yr: number) => {
    try {
      setTrendsLoading(true);
      const res = await api.getExpenseTrends(yr);
      if (res.success) {
        setTrendsData(res);
      }
    } catch (err) {
      console.error('Failed to load expense trends:', err);
    } finally {
      setTrendsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadTrends(trendYear);
  }, [trendYear]);

  if (loading && !metrics) {
    return <AppLoader message="Loading dashboard & spending metrics..." compact />;
  }

  if (!metrics && !loading && loadError) {
    return (
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          className="fintech-card"
          style={{
            background: 'var(--error-bg)',
            border: '1.5px solid var(--error-border)',
            padding: 24,
            textAlign: 'center',
            borderRadius: 18,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              background: 'rgba(239, 68, 68, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--error)'
            }}
          >
            <AlertCircle size={28} />
          </div>
          <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--error-text)', margin: 0 }}>
            Unable to Load Household Data
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0, maxWidth: 360, lineHeight: 1.5 }}>
            {loadError}
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <button
              type="button"
              onClick={loadData}
              className="btn-primary"
              style={{ minHeight: 42, padding: '0 20px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              <RotateCw size={15} />
              <span>Retry Load</span>
            </button>
            <button
              type="button"
              onClick={() => window.purgeAppCacheAndReload()}
              className="btn-secondary"
              style={{ minHeight: 42, padding: '0 18px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              <RefreshCw size={15} />
              <span>Refresh App</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const netBal = metrics?.personalNetBalance || 0;
  const isSettled = Math.abs(netBal) < 0.01;
  const isNetPositive = netBal > 0;
  const startDay = family?.billCycleStartDay || 1;
  const cycleWindow = startDay === 1 ? '1st – 30th of month' : `${startDay}th – ${startDay - 1}th of month`;
  const categories = metrics?.categoryDistribution || [];

  // Home details resolution
  const homeName = family?.homeName || family?.name || 'Sri Raam Nilaya';
  const homeLocation = family?.homeLocation || 'https://maps.app.goo.gl/C9awjagKytZQxiRc6?g_st=com.google.maps.preview.copy';
  const doorNo = family?.doorNo || 160;
  const floorNo = family?.floorNo || 2;
  const electricBillNumber = family?.electricBillNumber || 696897;
  const ownerName = family?.ownerName || 'Jayalaxmi';
  const ownerMobile = family?.ownerMobile || '';
  const refKey = family?.refKey || 'CV0GE';

  const locationUrl = homeLocation.startsWith('http')
    ? homeLocation
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(homeLocation || homeName)}`;

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    homeLocation.startsWith('http') ? 'Sri Raam Nilaya, Bengaluru' : homeLocation
  )}`;

  const embedMapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
    homeLocation.startsWith('http') ? 'Sri Raam Nilaya, Bengaluru, Karnataka' : homeLocation
  )}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

  const openGoogleMaps = () => {
    window.open(locationUrl, '_blank', 'noopener,noreferrer');
  };

  const openDirections = () => {
    window.open(directionsUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShareLocation = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: homeName,
          text: `Location coordinates and directions for ${homeName}:`,
          url: locationUrl
        });
      } else {
        copyToClipboard(locationUrl, 'map_link');
      }
    } catch {
      copyToClipboard(locationUrl, 'map_link');
    }
  };

  const renderInfoIcon = (iconType: string) => {
    switch (iconType?.toLowerCase()) {
      case 'zap': return <Zap size={15} color="#F59E0B" />;
      case 'wifi': return <Wifi size={15} color="#3B82F6" />;
      case 'phone': return <Phone size={15} color="#10B981" />;
      case 'droplet': return <Droplet size={15} color="#06B6D4" />;
      case 'flame': return <Flame size={15} color="#EF4444" />;
      case 'key': return <Key size={15} color="var(--primary)" />;
      case 'home': return <Home size={15} color="var(--primary)" />;
      case 'file-text': return <FileText size={15} color="#8B5CF6" />;
      default: return <Zap size={15} color="#F59E0B" />;
    }
  };

  // Trends chart calculations
  const availableYears = trendsData?.availableYears || [currentYear, currentYear - 1];
  const chartItems = trendGranularity === 'MONTHLY'
    ? (trendsData?.monthlyTrends || [])
    : (trendsData?.quarterlyTrends || []);

  const maxVal = Math.max(
    ...chartItems.map((item: any) => Math.max(item.family || 0, item.personal || 0)),
    1000
  );

  return (
    <div style={{ padding: '16px 16px 100px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* DB Connection / Sync Warning Banner */}
      {loadError && (
        <div
          className="fintech-card"
          style={{
            background: 'var(--error-bg)',
            border: '1px solid var(--error-border)',
            padding: '12px 16px',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <AlertCircle size={18} color="var(--error)" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: 12.5, color: 'var(--error-text)', fontWeight: 600 }}>
              {loadError}
            </div>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="btn-primary"
            style={{ minHeight: 32, padding: '0 12px', fontSize: 12, gap: 6, whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            <RotateCw size={13} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 1-Tap Animated Catch-Up Bar: Recent 5 Transactions & Settlements */}
      <div
        onClick={() => window.dispatchEvent(new CustomEvent('nmk-open-recent-activity'))}
        className="admin-reminder-glow-card"
        style={{
          cursor: 'pointer',
          padding: '10px 14px',
          borderRadius: 16,
          background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.16) 0%, rgba(236, 72, 153, 0.1) 100%)',
          border: '1.2px solid rgba(167, 139, 250, 0.35)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          transition: 'all 0.2s ease'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              background: '#7C3AED',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(124, 58, 237, 0.4)',
              flexShrink: 0
            }}
          >
            <Sparkles size={16} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                Activity Catch-Up
              </span>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: 6,
                  background: 'rgba(16, 185, 129, 0.2)',
                  color: '#10B981'
                }}
              >
                5 Recent
              </span>
            </div>
            <span style={{ fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
              Tap to see latest transactions & settlements
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#A78BFA', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
          <span>View</span>
          <ChevronRight size={14} />
        </div>
      </div>

      {/* 1. Household Summary & Bill Cycle Row (Theme Responsive) */}
      <div
        className="fintech-card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 14px',
          borderRadius: '18px',
          gap: 8,
          flexWrap: 'nowrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'var(--primary-subtle)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Calendar size={18} strokeWidth={2.3} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Cycle</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cycleWindow}</div>
          </div>
        </div>
        <div
          className="active-cycle-badge"
          style={{
            background: 'var(--primary-subtle)',
            color: 'var(--primary)',
            padding: '4px 10px',
            borderRadius: 16,
            fontWeight: 700,
            fontSize: 10.5,
            letterSpacing: '0.4px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            lineHeight: 1.2
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--primary)', display: 'inline-block', flexShrink: 0 }} />
          <span style={{ whiteSpace: 'nowrap' }}>ACTIVE CYCLE</span>
        </div>
      </div>

      {/* Smart Household Hub: Standing Bills / Rent Radar, Savings Pot (Gullak), Trips & Events */}
      <div className="fintech-card" style={{ padding: 14 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 10 }}>
          Smart Household Hub
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {/* Bill Radar */}
          <button
            type="button"
            onClick={() => setShowRecurringModal(true)}
            style={{
              background: 'var(--bg-app)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              padding: '12px 6px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
              textAlign: 'center'
            }}
          >
            <div style={{ width: 36, height: 36, borderRadius: 10, background: '#EDE9FE', color: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CalendarClock size={18} />
            </div>
            <strong style={{ fontSize: 12, color: 'var(--text-primary)' }}>Bill Radar</strong>
            <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>Rent & Standing</span>
          </button>

          {/* Gullak Pot */}
          <button
            type="button"
            onClick={() => setShowSavingsModal(true)}
            style={{
              background: 'var(--bg-app)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              padding: '12px 6px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
              textAlign: 'center'
            }}
          >
            <div style={{ width: 36, height: 36, borderRadius: 10, background: '#FEF3C7', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Coins size={18} />
            </div>
            <strong style={{ fontSize: 12, color: 'var(--text-primary)' }}>Gullak Pot</strong>
            <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>Shared Savings</span>
          </button>

          {/* Trips & Events */}
          <button
            type="button"
            onClick={() => setShowTripsModal(true)}
            style={{
              background: 'var(--bg-app)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              padding: '12px 6px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
              textAlign: 'center'
            }}
          >
            <div style={{ width: 36, height: 36, borderRadius: 10, background: '#E0F2FE', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Compass size={18} />
            </div>
            <strong style={{ fontSize: 12, color: 'var(--text-primary)' }}>Trips & Events</strong>
            <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>Outing Splits</span>
          </button>
        </div>
      </div>

      {/* 2. MONTHLY HOUSEHOLD BUDGETING PROGRESS BAR & OVERRUN ALERT CARD (PHASE 2) */}
      {metrics?.budgetInfo && (
        <div
          className="fintech-card"
          style={{
            padding: '16px 18px',
            borderRadius: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            border: metrics.budgetInfo.isOverBudget
              ? '1.5px solid var(--error-border)'
              : metrics.budgetInfo.budgetPercentage >= 85
              ? '1.5px solid var(--warning-border, #F59E0B)'
              : '1px solid var(--border-subtle)'
          }}
        >
          {/* Header Row: Title + Status Pill */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: metrics.budgetInfo.isOverBudget
                    ? 'var(--error-bg)'
                    : metrics.budgetInfo.budgetPercentage >= 85
                    ? 'var(--warning-bg)'
                    : 'var(--success-bg)',
                  color: metrics.budgetInfo.isOverBudget
                    ? 'var(--error)'
                    : metrics.budgetInfo.budgetPercentage >= 85
                    ? 'var(--warning-text)'
                    : 'var(--success-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Wallet size={19} strokeWidth={2.4} />
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  Monthly Household Budget
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  {formatCurrencyINR(metrics.budgetInfo.budgetSpent)} spent of {formatCurrencyINR(metrics.budgetInfo.monthlyBudget)} limit
                </div>
              </div>
            </div>

            {/* Status Alert Badge */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 20,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.3px',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                background: metrics.budgetInfo.isOverBudget
                  ? 'var(--error-bg)'
                  : metrics.budgetInfo.budgetPercentage >= 85
                  ? 'var(--warning-bg)'
                  : 'var(--success-bg)',
                color: metrics.budgetInfo.isOverBudget
                  ? 'var(--error)'
                  : metrics.budgetInfo.budgetPercentage >= 85
                  ? 'var(--warning-text)'
                  : 'var(--success-text)'
              }}
            >
              {metrics.budgetInfo.isOverBudget ? (
                <>
                  <AlertCircle size={13} strokeWidth={2.5} />
                  <span>OVER BUDGET (+{formatCurrencyINR(metrics.budgetInfo.overBudgetAmount)})</span>
                </>
              ) : metrics.budgetInfo.budgetPercentage >= 85 ? (
                <>
                  <TrendingUp size={13} strokeWidth={2.5} />
                  <span>NEAR LIMIT ({metrics.budgetInfo.budgetPercentage}%)</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={13} strokeWidth={2.5} />
                  <span>ON TRACK ({metrics.budgetInfo.budgetPercentage}%)</span>
                </>
              )}
            </div>
          </div>

          {/* Progress Bar Container */}
          <div
            style={{
              width: '100%',
              height: 10,
              borderRadius: 6,
              background: 'var(--bg-app)',
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <div
              style={{
                width: `${Math.min(metrics.budgetInfo.budgetPercentage, 100)}%`,
                height: '100%',
                borderRadius: 6,
                background: metrics.budgetInfo.isOverBudget
                  ? 'linear-gradient(90deg, #EF4444 0%, #DC2626 100%)'
                  : metrics.budgetInfo.budgetPercentage >= 85
                  ? 'linear-gradient(90deg, #F59E0B 0%, #D97706 100%)'
                  : 'linear-gradient(90deg, #10B981 0%, #059669 100%)',
                transition: 'width 0.6s cubic-bezier(0.4, 0, 0.2, 1)'
              }}
            />
          </div>

          {/* 3-Column Key Metrics Sub-strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
              paddingTop: 4,
              borderTop: '1px solid var(--border-subtle)',
              textAlign: 'center'
            }}
          >
            <div>
              <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', fontWeight: 600 }}>
                REMAINING
              </div>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  marginTop: 2,
                  color: metrics.budgetInfo.isOverBudget ? 'var(--error)' : 'var(--text-primary)'
                }}
              >
                {metrics.budgetInfo.isOverBudget
                  ? `-${formatCurrencyINR(metrics.budgetInfo.overBudgetAmount)}`
                  : formatCurrencyINR(metrics.budgetInfo.budgetRemaining)}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', fontWeight: 600 }}>
                DAILY ALLOWANCE
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2, color: 'var(--text-primary)' }}>
                {metrics.budgetInfo.isOverBudget
                  ? '₹0 / day'
                  : `${formatCurrencyINR(metrics.budgetInfo.dailyBudgetRemaining)}/d`}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', fontWeight: 600 }}>
                CYCLE DAYS
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2, color: 'var(--text-primary)' }}>
                {metrics.budgetInfo.daysRemaining} days left
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Bento Grid Financial Overview Cards (Theme Responsive) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {/* Personal Spent (You paid) */}
        <div
          className="fintech-card"
          style={{
            borderRadius: '20px',
            padding: '18px 18px 16px 18px',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
              You paid
            </span>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'var(--primary-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--primary)'
              }}
            >
              <TrendingUp size={18} strokeWidth={2.5} />
            </div>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.4px' }}>
            {formatCurrencyINR(metrics?.personalSpentThisMonth || 0)}
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 500, display: 'block', marginTop: 3 }}>
            Your contribution
          </span>
          {/* Purple accent indicator line */}
          <div style={{ width: 44, height: 3.5, borderRadius: 2, background: 'var(--primary)', marginTop: 12 }} />
        </div>

        {/* Household Total Spent */}
        <div
          className="fintech-card"
          style={{
            borderRadius: '20px',
            padding: '18px 18px 16px 18px',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
              Household total
            </span>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'var(--warning-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--warning-text)'
              }}
            >
              <BarChart3 size={18} strokeWidth={2.5} />
            </div>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.4px' }}>
            {formatCurrencyINR(metrics?.familySpentThisMonth || 0)}
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 500, display: 'block', marginTop: 3 }}>
            {homeName}
          </span>
          {/* Amber accent indicator line */}
          <div style={{ width: 44, height: 3.5, borderRadius: 2, background: 'var(--warning-text)', marginTop: 12 }} />
        </div>
      </div>

      {/* 4. Settlement Hero Card (Gradient with Settle Up Action) */}
      <div
        style={{
          background: isSettled
            ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
            : isNetPositive
            ? 'linear-gradient(135deg, #059669 0%, #10B981 100%)'
            : 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)',
          color: '#FFFFFF',
          padding: '22px 20px',
          borderRadius: '24px',
          boxShadow: isSettled
            ? '0 10px 28px rgba(16, 185, 129, 0.25)'
            : isNetPositive
            ? '0 10px 28px rgba(16, 185, 129, 0.28)'
            : '0 10px 28px rgba(220, 38, 38, 0.28)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <div style={{ position: 'absolute', top: -30, right: -30, width: 130, height: 130, borderRadius: '50%', background: 'rgba(255, 255, 255, 0.08)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: -40, right: 30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255, 255, 255, 0.05)', pointerEvents: 'none' }} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(255, 255, 255, 0.22)',
              padding: '4px 10px',
              borderRadius: 20,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.5px'
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#FFFFFF', display: 'inline-block' }} />
            <span>
              {isSettled
                ? 'ALL SETTLED UP'
                : isNetPositive
                ? 'YOU WILL RECEIVE'
                : 'YOU NEED TO PAY'}
            </span>
          </div>

          <button
            onClick={() => setCurrentTab('settlements')}
            style={{
              background: '#FFFFFF',
              color: isSettled ? '#059669' : isNetPositive ? '#059669' : '#DC2626',
              border: 'none',
              borderRadius: 24,
              padding: '8px 18px',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12)',
              transition: 'transform var(--transition-fast)'
            }}
          >
            <span>{isSettled ? 'View Balances' : 'Settle up'}</span>
            <ArrowRight size={14} strokeWidth={2.5} />
          </button>
        </div>

        <div style={{ fontSize: 34, fontWeight: 800, marginTop: 14, letterSpacing: '-0.5px' }}>
          {isSettled ? '₹0.00' : formatCurrencyINR(Math.abs(netBal))}
        </div>

        <p style={{ fontSize: 13, color: 'rgba(255, 255, 255, 0.95)', marginTop: 4, fontWeight: 500, margin: '4px 0 0 0' }}>
          {isSettled
            ? 'No pending dues with household roommates'
            : isNetPositive
            ? 'Roommates owe you for shared expenses this cycle'
            : 'Settle your share before the bill cycle ends'}
        </p>
      </div>

      {/* 5. QUICK ACTIONS 5-COLUMN GRID (Includes Direct Bill Generator Tab Shortcut) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, textAlign: 'center' }}>
        {/* 1. Add Expense */}
        <button
          onClick={onOpenAddExpense}
          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 0 }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: 'var(--primary-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--primary)',
              boxShadow: '0 2px 8px rgba(95, 37, 159, 0.12)'
            }}
          >
            <Plus size={22} strokeWidth={2.5} />
          </div>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
            Add
          </span>
        </button>

        {/* 2. Bill Generator (Standalone Menu Tab) */}
        <button
          onClick={() => setCurrentTab('bill')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 0 }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: 'rgba(139, 92, 246, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#8B5CF6',
              boxShadow: '0 2px 8px rgba(139, 92, 246, 0.12)'
            }}
          >
            <FileText size={20} strokeWidth={2.3} />
          </div>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
            Bills
          </span>
        </button>

        {/* 3. Settlements */}
        <button
          onClick={() => setCurrentTab('settlements')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 0 }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: 'var(--success-bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--success-text)',
              boxShadow: '0 2px 8px rgba(16, 185, 129, 0.12)'
            }}
          >
            <ArrowLeftRight size={19} strokeWidth={2.5} />
          </div>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
            Settle
          </span>
        </button>

        {/* 4. Home Vault */}
        <button
          onClick={() => setCurrentTab('vault')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 0 }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: 'var(--warning-bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--warning-text)',
              boxShadow: '0 2px 8px rgba(245, 158, 11, 0.12)'
            }}
          >
            <FolderLock size={19} strokeWidth={2.2} />
          </div>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
            Vault
          </span>
        </button>

        {/* 5. Analytics */}
        <button
          onClick={() => setCurrentTab('analytics')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 0 }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: 'var(--info-bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--info-text)',
              boxShadow: '0 2px 8px rgba(59, 130, 246, 0.12)'
            }}
          >
            <BarChart3 size={19} strokeWidth={2.2} />
          </div>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
            Analytics
          </span>
        </button>
      </div>

      {/* 6. PERSONAL VS FAMILY EXPENSE COMPARISON TREND CHART (YEAR & QUARTER/MONTH SELECTORS) */}
      <div className="fintech-card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Top Title & Selectors Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Expense Trends Comparison
              </h3>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Compare your spending against total household expenditure
              </span>
            </div>

            {/* Year & Granularity Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {/* Year Selector Dropdown */}
              <select
                value={trendYear}
                onChange={(e) => setTrendYear(Number(e.target.value))}
                style={{
                  padding: '6px 12px',
                  borderRadius: 12,
                  background: 'var(--bg-app)',
                  color: 'var(--text-primary)',
                  border: '1.5px solid var(--border-subtle)',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer'
                }}
              >
                {availableYears.map((yr: number) => (
                  <option key={yr} value={yr}>
                    Year {yr}
                  </option>
                ))}
              </select>

              {/* Month vs Quarter Granularity Switch */}
              <div
                style={{
                  display: 'flex',
                  background: 'var(--bg-app)',
                  padding: 3,
                  borderRadius: 12,
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <button
                  type="button"
                  onClick={() => setTrendGranularity('MONTHLY')}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 9,
                    border: 'none',
                    background: trendGranularity === 'MONTHLY' ? 'var(--primary)' : 'transparent',
                    color: trendGranularity === 'MONTHLY' ? '#FFFFFF' : 'var(--text-secondary)',
                    fontWeight: 700,
                    fontSize: 11,
                    cursor: 'pointer'
                  }}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setTrendGranularity('QUARTERLY')}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 9,
                    border: 'none',
                    background: trendGranularity === 'QUARTERLY' ? 'var(--primary)' : 'transparent',
                    color: trendGranularity === 'QUARTERLY' ? '#FFFFFF' : 'var(--text-secondary)',
                    fontWeight: 700,
                    fontSize: 11,
                    cursor: 'pointer'
                  }}
                >
                  Quarterly
                </button>
              </div>
            </div>
          </div>

          {/* Period Summary Totals Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 14,
              background: 'var(--bg-app)',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#7C3AED' }} />
                <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>You Paid</span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                {formatCurrencyINR(trendsData?.totals?.personal || 0)}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981' }} />
                <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Household</span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                {formatCurrencyINR(trendsData?.totals?.family || 0)}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Your Share</span>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--primary)', marginTop: 2 }}>
                {trendsData?.totals?.personalSharePercentage || 0}%
              </div>
            </div>
          </div>

          {/* Active Highlight Banner (when bar is hovered/tapped) */}
          {hoveredBarIndex !== null && chartItems[hoveredBarIndex] && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: 10,
                background: 'var(--primary-subtle)',
                border: '1px solid var(--border-subtle)',
                fontSize: 12
              }}
            >
              <strong style={{ color: 'var(--primary)' }}>
                {chartItems[hoveredBarIndex].name || chartItems[hoveredBarIndex].monthName} {trendYear}
              </strong>
              <div style={{ display: 'flex', gap: 12 }}>
                <span>You Paid: <strong style={{ color: '#7C3AED' }}>{formatCurrencyINR(chartItems[hoveredBarIndex].personal)}</strong></span>
                <span>Household: <strong style={{ color: '#10B981' }}>{formatCurrencyINR(chartItems[hoveredBarIndex].family)}</strong></span>
              </div>
            </div>
          )}

          {/* Responsive SVG Comparative Bar Chart with breathable spacing */}
          <div
            style={{
              width: '100%',
              overflowX: 'auto',
              WebkitOverflowScrolling: 'touch',
              paddingBottom: 6,
              marginTop: 6
            }}
          >
            <div
              style={{
                width: trendGranularity === 'MONTHLY' ? `${Math.max(chartItems.length * 56, 320)}px` : '100%',
                minWidth: trendGranularity === 'MONTHLY' ? `${Math.max(chartItems.length * 56, 320)}px` : '100%',
                height: 185,
                position: 'relative'
              }}
            >
              <svg
                viewBox={`0 0 ${chartItems.length * 56} 180`}
                style={{ width: '100%', height: '100%', overflow: 'visible' }}
              >
                {/* Background gridlines */}
                <line x1="0" y1="30" x2={chartItems.length * 56} y2="30" stroke="var(--border-subtle)" strokeDasharray="3 3" opacity="0.6" />
                <line x1="0" y1="80" x2={chartItems.length * 56} y2="80" stroke="var(--border-subtle)" strokeDasharray="3 3" opacity="0.6" />
                <line x1="0" y1="130" x2={chartItems.length * 56} y2="130" stroke="var(--border-subtle)" strokeDasharray="3 3" opacity="0.6" />
                <line x1="0" y1="150" x2={chartItems.length * 56} y2="150" stroke="var(--border-subtle)" strokeWidth="1.5" />

                {/* Paired Bars for each period */}
                {chartItems.map((item: any, idx: number) => {
                  const colCenter = idx * 56 + 28;
                  const barWidth = trendGranularity === 'MONTHLY' ? 10 : 16;
                  const gap = 3;

                  // Max bar height = 120px
                  const pHeight = Math.max(Math.round(((item.personal || 0) / maxVal) * 120), item.personal > 0 ? 6 : 0);
                  const fHeight = Math.max(Math.round(((item.family || 0) / maxVal) * 120), item.family > 0 ? 6 : 0);

                  const isHovered = hoveredBarIndex === idx;

                  return (
                    <g
                      key={idx}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredBarIndex(idx)}
                      onMouseLeave={() => setHoveredBarIndex(null)}
                      onClick={() => setHoveredBarIndex(idx)}
                    >
                      {/* Hover column backdrop highlight */}
                      {isHovered && (
                        <rect
                          x={idx * 56 + 2}
                          y={10}
                          width={52}
                          height={140}
                          rx={8}
                          fill="var(--primary)"
                          opacity={0.08}
                        />
                      )}

                      {/* Household Bar (Green/Emerald) */}
                      <rect
                        x={colCenter}
                        y={150 - fHeight}
                        width={barWidth}
                        height={fHeight}
                        rx={3}
                        fill="#10B981"
                        opacity={isHovered ? 1 : 0.85}
                      />

                      {/* Personal Bar (Purple #7C3AED) */}
                      <rect
                        x={colCenter - barWidth - gap}
                        y={150 - pHeight}
                        width={barWidth}
                        height={pHeight}
                        rx={3}
                        fill="#7C3AED"
                        opacity={isHovered ? 1 : 0.9}
                      />

                      {/* X-Axis Label */}
                      <text
                        x={colCenter - gap / 2}
                        y={168}
                        textAnchor="middle"
                        fill={isHovered ? 'var(--primary)' : 'var(--text-secondary)'}
                        fontSize={11}
                        fontWeight={isHovered ? 700 : 600}
                        letterSpacing="0.2px"
                      >
                        {item.monthName || item.quarter}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
          {trendGranularity === 'MONTHLY' && chartItems.length > 6 && (
            <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
              ‹ Swipe horizontally to view all {chartItems.length} months ›
            </div>
          )}

          {/* Chart Legend */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, paddingTop: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#7C3AED', display: 'inline-block' }} />
              <span>You Paid (Personal)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#10B981', display: 'inline-block' }} />
              <span>Household Total</span>
            </div>
          </div>
        </div>
      </div>

      {/* 7. Category Spending Insights Card */}
      {categories.length > 0 && (
        <div className="fintech-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
              Category Insights
            </h3>
            <button
              onClick={() => setCurrentTab('analytics')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--primary)',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 2
              }}
            >
              <span>Detailed</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {categories.slice(0, 4).map((c: any) => (
              <div key={c.categoryId} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CategoryIconBadge categoryName={c.categoryName} size={15} badgeSize={26} />
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.categoryName}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {c.isOverspent && (
                      <span style={{ fontSize: 10, background: '#FEE2E2', color: '#EF4444', padding: '1px 5px', borderRadius: 4, fontWeight: 700 }}>
                        Over by {formatCurrencyINR(c.overspentAmount)}
                      </span>
                    )}
                    <span style={{ fontWeight: 700, color: c.isOverspent ? '#EF4444' : 'var(--text-primary)' }}>
                      {formatCurrencyINR(c.totalAmount || c.amount)}
                      {c.budgetCeiling > 0 ? ` / ${formatCurrencyINR(c.budgetCeiling)}` : ` (${c.percentage}%)`}
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: 6,
                    background: 'var(--bg-app)',
                    borderRadius: 3,
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(c.budgetCeiling > 0 ? c.budgetPercentage : c.percentage, 100)}%`,
                      height: '100%',
                      background: c.isOverspent
                        ? 'linear-gradient(90deg, #EF4444 0%, #DC2626 100%)'
                        : c.budgetCeiling > 0 && c.budgetPercentage > 75
                        ? 'linear-gradient(90deg, #F59E0B 0%, #D97706 100%)'
                        : 'linear-gradient(90deg, var(--primary) 0%, var(--primary-light, #7C3AED) 100%)',
                      borderRadius: 3
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. Household Roommates Strip with Profile Avatars */}
      {members && members.length > 0 && (
        <div className="fintech-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Household Roommates ({members.length})
            </h3>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {members.filter((m) => m.isActive).length} Active
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              overflowX: 'auto',
              paddingBottom: 4,
              WebkitOverflowScrolling: 'touch',
              scrollbarWidth: 'none'
            }}
          >
            {members.map((m) => {
              const isSelf = m.id === user?.id;
              return (
                <div
                  key={m.id}
                  onClick={() => (isSelf ? setCurrentTab('profile') : undefined)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    cursor: isSelf ? 'pointer' : 'default',
                    minWidth: 64,
                    textAlign: 'center'
                  }}
                >
                  <div style={{ position: 'relative' }}>
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: '50%',
                        overflow: 'hidden',
                        background: m.isActive ? 'var(--primary-subtle)' : 'var(--bg-app)',
                        color: m.isActive ? 'var(--primary)' : 'var(--text-tertiary)',
                        border: isSelf ? '2.5px solid var(--primary)' : '1.5px solid var(--border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: 16,
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)'
                      }}
                    >
                      {m.photo ? (
                        <img
                          src={m.photo}
                          alt={m.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        m.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    {/* Active/Inactive Status Dot */}
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        right: 0,
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: m.isActive ? 'var(--success)' : 'var(--text-tertiary)',
                        border: '2px solid var(--bg-card)'
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: isSelf ? 700 : 500,
                      color: isSelf ? 'var(--primary)' : 'var(--text-primary)',
                      maxWidth: 68,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {isSelf ? 'You' : m.name}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 9. Recent Expenses Ledger Strip */}
      <div className="fintech-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
            Recent Expenses
          </h3>
          <button
            onClick={() => setCurrentTab('ledger')}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--primary)',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 2
            }}
          >
            <span>View Ledger</span>
            <ArrowRight size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {(!metrics?.recentExpenses || metrics.recentExpenses.length === 0) ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-secondary)', fontSize: 13 }}>
              No expenses recorded in this cycle yet.
            </div>
          ) : (
            metrics.recentExpenses.map((exp: any) => (
              <div
                key={exp.id}
                onClick={() => setSelectedReceipt(exp)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  background: 'var(--bg-app)',
                  borderRadius: 14,
                  cursor: 'pointer',
                  border: '1px solid var(--border-subtle)',
                  transition: 'background var(--transition-fast)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <CategoryIconBadge categoryName={exp.categoryName} size={20} badgeSize={42} />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {exp.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
                      {(() => {
                        const payer = members.find((m) => m.id === exp.userId);
                        return payer?.photo ? (
                          <img
                            src={payer.photo}
                            alt={exp.userName}
                            style={{ width: 16, height: 16, borderRadius: '50%', objectFit: 'cover' }}
                          />
                        ) : null;
                      })()}
                      <strong>{exp.userName}</strong> • {new Date(exp.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {formatCurrencyINR(parseFloat(exp.price))}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--primary)', fontWeight: 600, marginTop: 2 }}>
                    Receipt ›
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 8. SHARED HOUSEHOLD GROCERY & PANTRY CHECKLIST TEASER (PHASE 2) */}
      <div
        className="fintech-card"
        style={{
          padding: '16px 18px',
          borderRadius: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #8B5CF6 0%, #7C3AED 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(139, 92, 246, 0.25)',
                flexShrink: 0
              }}
            >
              <ShoppingBag size={20} strokeWidth={2.3} />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                Household Pantry & Groceries
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 1 }}>
                {pantryItems.filter((i) => !i.isPurchased).length} pending items to purchase
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCurrentTab('pantry')}
            className="btn-primary"
            style={{
              minHeight: 34,
              padding: '0 14px',
              fontSize: 12,
              fontWeight: 700,
              gap: 6,
              borderRadius: 12,
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}
          >
            <span>Open List</span>
            <ArrowRight size={13} strokeWidth={2.5} />
          </button>
        </div>

        {/* Quick horizontal preview of pending items */}
        {pantryItems.filter((i) => !i.isPurchased).length > 0 ? (
          <div
            style={{
              display: 'flex',
              gap: 8,
              overflowX: 'auto',
              paddingBottom: 2,
              WebkitOverflowScrolling: 'touch',
              scrollbarWidth: 'none'
            }}
          >
            {pantryItems
              .filter((i) => !i.isPurchased)
              .slice(0, 6)
              .map((item) => (
                <div
                  key={item.id}
                  onClick={() => setCurrentTab('pantry')}
                  style={{
                    background: 'var(--bg-app)',
                    border: '1px solid var(--border-subtle)',
                    padding: '8px 12px',
                    borderRadius: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#8B5CF6' }} />
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                    {item.name}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                    ({item.quantity})
                  </span>
                </div>
              ))}
          </div>
        ) : (
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 0' }}>
            All essentials are stocked! Tap "Open List" to add items or review purchases.
          </div>
        )}
      </div>

      {/* 9. ADVANCED EXPANDABLE HOUSEHOLD & HOME DETAILS CARD (AT END OF HOME PAGE) (WITH MAP & CUSTOMIZABLE UTILITIES) */}
      <div
        className="fintech-card"
        style={{
          padding: 0,
          overflow: 'hidden',
          border: '1.5px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-card)'
        }}
      >
        {/* Header Ribbon (Always Visible) */}
        <div
          onClick={toggleHomeExpanded}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 18px',
            cursor: 'pointer',
            background: 'var(--bg-card)',
            transition: 'background var(--transition-fast)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-light, #7C3AED) 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(95, 37, 159, 0.25)'
              }}
            >
              <Home size={22} strokeWidth={2.3} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  {homeName}
                </h3>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 12,
                    background: 'var(--primary-subtle)',
                    color: 'var(--primary)'
                  }}
                >
                  Door #{doorNo} · Floor #{floorNo}
                </span>
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, display: 'block' }}>
                Google Maps Navigation & Household Utilities
              </span>
            </div>
          </div>

          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              background: 'var(--bg-app)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              transform: isHomeExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
            }}
          >
            <ChevronDown size={18} strokeWidth={2.4} />
          </div>
        </div>

        {/* EXPANDABLE BODY: EMBEDDED MAP FIRST, THEN CUSTOMIZABLE FAMILY DETAILS */}
        <div
          style={{
            maxHeight: isHomeExpanded ? '2000px' : 0,
            opacity: isHomeExpanded ? 1 : 0,
            overflow: 'hidden',
            transition: 'max-height 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease',
            padding: isHomeExpanded ? '14px 18px 18px 18px' : '0 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14
          }}
        >
          {/* SECTION 1: GOOGLE MAP EMBEDDED DIRECTLY WITH FULL NAVIGATION & SHARING TOOLBAR */}
          <div
            style={{
              background: 'var(--bg-app)',
              borderRadius: 16,
              border: '1.5px solid var(--border-subtle)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Live Interactive Map Iframe */}
            <div style={{ position: 'relative', width: '100%', height: 180, background: '#1E173D' }}>
              <iframe
                title="Home Location Google Map"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
                src={embedMapUrl}
              />
            </div>

            {/* Google Map Action Controls Strip */}
            <div
              style={{
                padding: '10px 12px',
                background: 'var(--bg-card)',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              {/* Navigate / Directions */}
              <button
                type="button"
                onClick={openDirections}
                style={{
                  flex: 1,
                  minWidth: 110,
                  height: 36,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                  color: '#FFFFFF',
                  border: 'none',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  boxShadow: '0 2px 8px rgba(16, 185, 129, 0.3)'
                }}
              >
                <Navigation size={14} />
                <span>Directions</span>
              </button>

              {/* Share Location */}
              <button
                type="button"
                onClick={handleShareLocation}
                className="btn-secondary"
                style={{
                  flex: 1,
                  minWidth: 100,
                  height: 36,
                  fontSize: 12,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}
              >
                <Share2 size={14} />
                <span>Share</span>
              </button>

              {/* Copy Location Link */}
              <button
                type="button"
                onClick={() => copyToClipboard(locationUrl, 'map_link')}
                className="btn-secondary"
                style={{
                  height: 36,
                  padding: '0 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}
                title="Copy Location Link"
              >
                {copiedField === 'map_link' ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                <span>{copiedField === 'map_link' ? 'Copied' : 'Copy Link'}</span>
              </button>

              {/* Open in Google Maps App */}
              <button
                type="button"
                onClick={openGoogleMaps}
                className="btn-secondary"
                style={{
                  height: 36,
                  padding: '0 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4
                }}
                title="Open in Maps App"
              >
                <ExternalLink size={14} />
              </button>
            </div>
          </div>

          {/* SECTION 2: CUSTOMIZABLE HOUSEHOLD DETAILS & UTILITIES (MANAGED FROM ADMIN) */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                Household Utilities & Details
              </span>
              {user?.isAdmin && (
                <button
                  type="button"
                  onClick={() => setCurrentTab('admin')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary)',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <Sliders size={12} />
                  <span>Customize in Admin</span>
                </button>
              )}
            </div>

            {/* Dynamic Items Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              {householdInfoItems.length > 0 ? (
                householdInfoItems.map((item) => (
                  <div
                    key={item.itemId}
                    style={{
                      background: 'var(--bg-app)',
                      padding: '12px 14px',
                      borderRadius: 14,
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      minHeight: 108
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.title}
                        </span>
                        {renderInfoIcon(item.iconType)}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4, wordBreak: 'break-word', letterSpacing: '-0.2px' }}>
                        {item.itemValue}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      {/* Optional Copy Button */}
                      {item.hasCopyButton && (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(item.itemValue, `info_${item.itemId}`)}
                          style={{
                            flex: 1,
                            background: copiedField === `info_${item.itemId}` ? 'var(--success-bg)' : 'var(--bg-card)',
                            color: copiedField === `info_${item.itemId}` ? 'var(--success-text)' : 'var(--primary)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 8,
                            padding: '5px 8px',
                            fontSize: 11,
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 4,
                            cursor: 'pointer'
                          }}
                        >
                          {copiedField === `info_${item.itemId}` ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copiedField === `info_${item.itemId}` ? 'Copied' : `Copy`}</span>
                        </button>
                      )}

                      {/* Optional Quick Action: Call */}
                      {item.actionType === 'CALL' && item.actionValue && (
                        <a
                          href={`tel:${item.actionValue.replace(/[^0-9+]/g, '')}`}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            background: 'var(--success-bg)',
                            color: 'var(--success-text)',
                            border: '1px solid var(--success-border)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textDecoration: 'none'
                          }}
                          title="Call"
                        >
                          <Phone size={13} />
                        </a>
                      )}

                      {/* Optional Quick Action: WhatsApp */}
                      {item.actionType === 'WHATSAPP' && item.actionValue && (
                        <a
                          href={`https://wa.me/91${item.actionValue.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            background: '#25D366',
                            color: '#FFFFFF',
                            border: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textDecoration: 'none'
                          }}
                          title="WhatsApp"
                        >
                          <MessageCircle size={13} />
                        </a>
                      )}

                      {/* Optional Quick Action: Web Link */}
                      {item.actionType === 'LINK' && item.actionValue && (
                        <a
                          href={item.actionValue}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            background: 'var(--primary-subtle)',
                            color: 'var(--primary)',
                            border: '1px solid var(--border-subtle)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textDecoration: 'none'
                          }}
                          title="Open Link"
                        >
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                /* Fallback Built-in Items if custom items not yet loaded */
                <>
                  {/* Electric RR Meter */}
                  <div
                    style={{
                      background: 'var(--bg-app)',
                      padding: '12px 14px',
                      borderRadius: 14,
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Electric RR Meter</span>
                        <Zap size={15} color="#F59E0B" />
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                        #{electricBillNumber}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(String(electricBillNumber), 'meter')}
                      style={{
                        background: copiedField === 'meter' ? 'var(--success-bg)' : 'var(--bg-card)',
                        color: copiedField === 'meter' ? 'var(--success-text)' : 'var(--primary)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 8,
                        padding: '5px 8px',
                        fontSize: 11,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        cursor: 'pointer',
                        marginTop: 8
                      }}
                    >
                      {copiedField === 'meter' ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedField === 'meter' ? 'Copied' : 'Copy RR No'}</span>
                    </button>
                  </div>

                  {/* Referral Code */}
                  <div
                    style={{
                      background: 'var(--bg-app)',
                      padding: '12px 14px',
                      borderRadius: 14,
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Referral Code</span>
                        <Key size={15} color="var(--primary)" />
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--primary)', letterSpacing: '1px', marginTop: 4 }}>
                        {refKey}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(refKey, 'refKey')}
                      style={{
                        background: copiedField === 'refKey' ? 'var(--success-bg)' : 'var(--bg-card)',
                        color: copiedField === 'refKey' ? 'var(--success-text)' : 'var(--primary)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 8,
                        padding: '5px 8px',
                        fontSize: 11,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        cursor: 'pointer',
                        marginTop: 8
                      }}
                    >
                      {copiedField === 'refKey' ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedField === 'refKey' ? 'Copied' : 'Copy Code'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>


      {/* Share / Inspect Receipt Modal */}
      <ReceiptShareModal
        isOpen={!!selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
        expense={selectedReceipt}
        familyName={family?.name}
      />

      {/* 1. Recurring Standing Bills & Rent Auto-Scheduler Modal */}
      <RecurringBillsModal
        isOpen={showRecurringModal}
        onClose={() => setShowRecurringModal(false)}
        onExpenseCreated={() => loadData()}
      />

      {/* 2. Household Savings Pot (Gullak) Modal */}
      <SavingsPotModal
        isOpen={showSavingsModal}
        onClose={() => setShowSavingsModal(false)}
      />

      {/* 3. Trips & Events Sub-Ledger Modal */}
      <TripsEventsModal
        isOpen={showTripsModal}
        onClose={() => setShowTripsModal(false)}
        onSelectTripFilter={() => {
          setCurrentTab('ledger');
        }}
      />
    </div>
  );
};
