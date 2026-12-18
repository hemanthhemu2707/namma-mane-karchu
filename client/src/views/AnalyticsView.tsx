import { BusyLabel } from '../components/Progress';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import {
  BarChart3,
  PieChart,
  TrendingUp,
  TrendingDown,
  Calendar,
  Users,
  Flame,
  Zap,
  ArrowRight,
  Share2,
  Sparkles,
  CheckCircle2,
  Clock,
  ChevronRight,
  Crown,
  FileText,
  Filter,
  X,
  RotateCw,
  Search,
  AlertCircle
} from 'lucide-react';
import { CategoryIconBadge } from '../utils/categoryIcons';
import { AppLoader } from '../components/AppLoader';
import { BottomSheet } from '../components/BottomSheet';
import { AnalyticsShareModal } from '../components/AnalyticsShareModal';

interface AnalyticsViewProps {
  initialWeek?: string;
  onOpenBillGenerator?: () => void;
}

type TimeframeMode = 'ACTIVE_CYCLE' | 'PREV_CYCLE' | 'LAST_90_DAYS' | 'YEAR_2026' | 'CUSTOM';

const CATEGORY_COLORS = [
  '#7C3AED',
  '#10B981',
  '#F59E0B',
  '#3B82F6',
  '#EC4899',
  '#8B5CF6',
  '#14B8A6',
  '#F97316'
];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ onOpenBillGenerator, initialWeek = '' }) => {
  const { user, family, members } = useAuth();

  // Metrics State
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeBarIndex, setActiveBarIndex] = useState<number | null>(null);

  // Feature 1: Timeframe Selection State
  const [timeframe, setTimeframe] = useState<TimeframeMode>('ACTIVE_CYCLE');
  const [customStart, setCustomStart] = useState<string>(initialWeek);
  const [customEnd, setCustomEnd] = useState<string>(() => initialWeek ? new Date(Date.parse(initialWeek)+6*86400000).toISOString().slice(0,10) : '');
  const [showCustomRangeInput, setShowCustomRangeInput] = useState<boolean>(false);

  // Feature 4: Interactive Category Donut Filter
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Feature 5: Daily Calendar Heatmap Drilldown
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);
  const [dayExpenses, setDayExpenses] = useState<any[]>([]);
  const [dayExpensesLoading, setDayExpensesLoading] = useState<boolean>(false);

  // Feature 6: WhatsApp Share Modal State
  const [showShareModal, setShowShareModal] = useState<boolean>(false);

  // Calculate Dates for Timeframes
  const computeTimeframeDates = (mode: TimeframeMode): { startDate?: string; endDate?: string } | null => {
    const now = new Date();
    const startDay = family?.billCycleStartDay || 1;

    if (mode === 'ACTIVE_CYCLE') {
      return null; // backend defaults to active cycle
    }

    if (mode === 'PREV_CYCLE') {
      let start: Date;
      let end: Date;
      if (now.getDate() >= startDay) {
        start = new Date(now.getFullYear(), now.getMonth() - 1, startDay);
        end = new Date(now.getFullYear(), now.getMonth(), startDay - 1, 23, 59, 59);
      } else {
        start = new Date(now.getFullYear(), now.getMonth() - 2, startDay);
        end = new Date(now.getFullYear(), now.getMonth() - 1, startDay - 1, 23, 59, 59);
      }
      return {
        startDate: start.toISOString().split('T')[0],
        endDate: end.toISOString().split('T')[0]
      };
    }

    if (mode === 'LAST_90_DAYS') {
      const start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      return {
        startDate: start.toISOString().split('T')[0],
        endDate: now.toISOString().split('T')[0]
      };
    }

    if (mode === 'YEAR_2026') {
      return {
        startDate: `${now.getFullYear()}-01-01`,
        endDate: `${now.getFullYear()}-12-31`
      };
    }

    if (mode === 'CUSTOM') {
      if (customStart && customEnd) {
        return { startDate: customStart, endDate: customEnd, ...(initialWeek ? {indiaDays:true} : {}) };
      }
      return null;
    }

    return null;
  };

  const [error, setError] = useState('');
  const [appliedRange,setAppliedRange] = useState('');
  const loadMetrics = async (mode: TimeframeMode) => {
    setError('');
    try {
      setLoading(true);
      const params = computeTimeframeDates(mode);
      const res = await api.getMetrics(params || undefined);
      if (!res.success || !res.metrics) throw new Error('Analytics unavailable');
      setTimeframe(mode);
      if (mode === 'CUSTOM') setAppliedRange(customStart + ' – ' + customEnd);
      setMetrics(res.metrics);
    } catch (err) {
      setError('Could not load analytics. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMetrics(initialWeek ? 'CUSTOM' : 'ACTIVE_CYCLE');
  }, []);

  // Load expenses for selected calendar heatmap day
  const handleSelectHeatmapDay = async (dateStr: string) => {
    setSelectedDayDate(dateStr);
    try {
      setDayExpensesLoading(true);
      const res = await api.getExpenses(initialWeek && timeframe === 'CUSTOM'
        ? {startDate:dateStr+'T00:00:00+05:30',endDate:dateStr+'T23:59:59.999+05:30'}
        : {startDate:dateStr,endDate:dateStr});
      if (res.success && res.expenses) {
        setDayExpenses(res.expenses);
      } else {
        setDayExpenses([]);
      }
    } catch (err) {
      console.error('Failed to load day expenses:', err);
      setDayExpenses([]);
    } finally {
      setDayExpensesLoading(false);
    }
  };

  const totalHousehold = metrics?.familySpentThisMonth || 0;
  const personalSpent = metrics?.personalSpentThisMonth || 0;
  const personalSharePercent = totalHousehold > 0 ? Math.round((personalSpent / totalHousehold) * 100) : 0;
  const monthlyData = metrics?.monthlyExpenses || [];
  const categories = metrics?.categoryDistribution || [];
  const memberContributions = metrics?.memberContributions || [];
  const dayOfWeekTrends = metrics?.dayOfWeekTrends || [];
  const largestExpenses = metrics?.largestExpenses || [];
  const cycleStats = metrics?.cycleStats || {};
  const comparison = metrics?.comparison;
  const dailySpending = metrics?.dailySpending || {};

  // Formatted Timeframe Label
  const timeframeLabel = useMemo(() => {
    if (timeframe === 'ACTIVE_CYCLE') return `Active Cycle (${cycleStats.cycleStart || ''} – ${cycleStats.cycleEnd || ''})`;
    if (timeframe === 'PREV_CYCLE') return `Previous Cycle (${comparison?.prevCycleStart || ''} – ${comparison?.prevCycleEnd || ''})`;
    if (timeframe === 'LAST_90_DAYS') return 'Past 90 Days';
    if (timeframe === 'YEAR_2026') return 'Year 2026';
    if (timeframe === 'CUSTOM') return appliedRange;
    return 'Active Billing Cycle';
  }, [timeframe, cycleStats, comparison, appliedRange]);

  // Month name formatter: '2026-11' -> 'Nov'
  const getMonthName = (monthStr: string) => {
    if (!monthStr) return '';
    const parts = monthStr.split('-');
    const mIndex = parts.length > 1 ? parseInt(parts[1], 10) - 1 : parseInt(parts[0], 10) - 1;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return monthNames[mIndex] || monthStr;
  };

  const maxSpend = Math.max(...monthlyData.map((m: any) => parseFloat(m.family || 0)), 100);
  const maxDowSpend = Math.max(...dayOfWeekTrends.map((d: any) => d.total), 50);
  const maxMemberSpend = Math.max(...memberContributions.map((m: any) => Math.max(m.paidAmount, m.owedAmount)), 100);

  // Feature 3: Smart Automated Insights
  const smartInsights = useMemo(() => {
    if (!metrics) return [];
    const list: any[] = [];

    // 1. Top Payer
    const sortedMembers = [...(memberContributions || [])].sort((a: any, b: any) => b.paidAmount - a.paidAmount);
    if (sortedMembers.length > 0 && sortedMembers[0].paidAmount > 0) {
      const top = sortedMembers[0];
      const topPct = totalHousehold > 0 ? Math.round((top.paidAmount / totalHousehold) * 100) : 0;
      list.push({
        id: 'top_contributor',
        title: 'Top Household Contributor',
        desc: `${top.userName} paid the highest share (${formatCurrencyINR(top.paidAmount)} • ${topPct}% of all bills).`,
        icon: Crown,
        color: '#F59E0B',
        bg: 'rgba(245, 158, 11, 0.15)'
      });
    }

    // 2. Peak Spending Day
    const sortedDow = [...(dayOfWeekTrends || [])].sort((a: any, b: any) => b.total - a.total);
    if (sortedDow.length > 0 && sortedDow[0].total > 0) {
      const peak = sortedDow[0];
      const dowTotal = sortedDow.reduce((acc: number, d: any) => acc + d.total, 0);
      const dowPct = dowTotal > 0 ? Math.round((peak.total / dowTotal) * 100) : 0;
      list.push({
        id: 'peak_dow',
        title: 'Peak Spending Day',
        desc: `${peak.day}days represent your highest expenses (${formatCurrencyINR(peak.total)} • ${dowPct}% of weekly spend).`,
        icon: Flame,
        color: '#EF4444',
        bg: 'rgba(239, 68, 68, 0.15)'
      });
    }

    // 3. Dominant Category
    if (categories.length > 0) {
      const topCat = categories[0];
      list.push({
        id: 'top_cat',
        title: 'Dominant Category',
        desc: `${topCat.categoryName} is your largest expense category (${formatCurrencyINR(topCat.totalAmount)} • ${topCat.percentage}% of spend).`,
        icon: PieChart,
        color: '#8B5CF6',
        bg: 'rgba(139, 92, 246, 0.15)'
      });
    }

    // 4. MoM Growth Velocity
    if (comparison && comparison.familyGrowthPct !== undefined && comparison.prevFamilySpent > 0) {
      const isDown = comparison.familyGrowthPct < 0;
      list.push({
        id: 'mom_trend',
        title: isDown ? 'Spending Lower than Previous' : 'Spending Increased',
        desc: isDown
          ? `Household expenses are down by ${Math.abs(comparison.familyGrowthPct)}% compared to the prior period (${formatCurrencyINR(comparison.prevFamilySpent)} previously).`
          : `Household expenses increased by ${Math.abs(comparison.familyGrowthPct)}% compared to the prior period (${formatCurrencyINR(comparison.prevFamilySpent)} previously).`,
        icon: isDown ? TrendingDown : TrendingUp,
        color: isDown ? '#10B981' : '#F59E0B',
        bg: isDown ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)'
      });
    }

    return list;
  }, [metrics, totalHousehold, categories, memberContributions, dayOfWeekTrends, comparison]);

  // Feature 5: Generate Cycle Calendar Days
  const cycleCalendarDays = useMemo(() => {
    if (!cycleStats.cycleStart || !cycleStats.cycleEnd) return [];
    const days: any[] = [];
    const start = new Date(cycleStats.cycleStart);
    const end = new Date(cycleStats.cycleEnd);
    const cur = new Date(start);

    while (cur <= end) {
      const dateStr = cur.toISOString().split('T')[0];
      const dayNum = cur.getDate();
      const dayName = cur.toLocaleDateString('en-US', { weekday: 'short' });
      const record = dailySpending[dateStr] || { total: 0, count: 0 };
      days.push({
        dateStr,
        dayNum,
        dayName,
        total: record.total,
        count: record.count
      });
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  }, [cycleStats, dailySpending]);

  // Filtered Largest Expenses based on Feature 4 Donut Selection
  const filteredLargestExpenses = useMemo(() => {
    if (!selectedCategory) return largestExpenses;
    return largestExpenses.filter((e: any) =>
      e.categoryName?.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [largestExpenses, selectedCategory]);

  if (loading && !metrics) {
    return <AppLoader message="Crunching spending analytics & insights..." compact />;
  }

  return (
    <div style={{ padding: '16px 16px 100px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 1. Header with Share Infographic Button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.3px', margin: 0 }}>
            Expense Analytics & Velocity
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2, margin: 0 }}>
            Financial trends, category shares & roommate breakdown
          </p>
        </div>

        {/* Feature 6: WhatsApp Share Button */}
        <button
          type="button"
          onClick={() => setShowShareModal(true)}
          className="btn-primary"
          style={{
            minHeight: 38,
            padding: '0 14px',
            fontSize: 12,
            fontWeight: 700,
            gap: 6,
            borderRadius: 12,
            whiteSpace: 'nowrap',
            flexShrink: 0
          }}
        >
          <Share2 size={14} />
          <span>Share Report</span>
        </button>
      </div>

      {/* Feature 1: Interactive Timeframe Selector Pills */}
      <div
        className="fintech-card period-picker"
        style={{
          padding: '8px 10px',
          borderRadius: 16,
          display: 'flex',
          gap: 6,
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'none'
        }}
      >
        <button
          type="button"
          disabled={loading} onClick={() => { void loadMetrics('ACTIVE_CYCLE'); setShowCustomRangeInput(false); }}
          style={{
            padding: '6px 14px',
            borderRadius: 10,
            border: 'none',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            background: timeframe === 'ACTIVE_CYCLE' ? 'var(--primary)' : 'var(--bg-app)',
            color: timeframe === 'ACTIVE_CYCLE' ? '#FFFFFF' : 'var(--text-secondary)'
          }}
        >
          Active Cycle
        </button>

        <button
          type="button"
          disabled={loading} onClick={() => { void loadMetrics('PREV_CYCLE'); setShowCustomRangeInput(false); }}
          style={{
            padding: '6px 14px',
            borderRadius: 10,
            border: 'none',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            background: timeframe === 'PREV_CYCLE' ? 'var(--primary)' : 'var(--bg-app)',
            color: timeframe === 'PREV_CYCLE' ? '#FFFFFF' : 'var(--text-secondary)'
          }}
        >
          Previous Cycle
        </button>

        <button
          type="button"
          disabled={loading} onClick={() => { void loadMetrics('LAST_90_DAYS'); setShowCustomRangeInput(false); }}
          style={{
            padding: '6px 14px',
            borderRadius: 10,
            border: 'none',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            background: timeframe === 'LAST_90_DAYS' ? 'var(--primary)' : 'var(--bg-app)',
            color: timeframe === 'LAST_90_DAYS' ? '#FFFFFF' : 'var(--text-secondary)'
          }}
        >
          Last 90 Days
        </button>

        <button
          type="button"
          disabled={loading} onClick={() => { void loadMetrics('YEAR_2026'); setShowCustomRangeInput(false); }}
          style={{
            padding: '6px 14px',
            borderRadius: 10,
            border: 'none',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            background: timeframe === 'YEAR_2026' ? 'var(--primary)' : 'var(--bg-app)',
            color: timeframe === 'YEAR_2026' ? '#FFFFFF' : 'var(--text-secondary)'
          }}
        >
          Year 2026
        </button>

        <button
          type="button"
          onClick={() => setShowCustomRangeInput(!showCustomRangeInput)}
          style={{
            padding: '6px 14px',
            borderRadius: 10,
            border: 'none',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            background: timeframe === 'CUSTOM' ? 'var(--primary)' : 'var(--bg-app)',
            color: timeframe === 'CUSTOM' ? '#FFFFFF' : 'var(--text-secondary)'
          }}
        >
          Custom Date ▾
        </button>
      </div>

      {showCustomRangeInput && (
        <div className="fintech-card analytics-dates">
          <label>From<input type="date" disabled={loading} value={customStart} onChange={e => setCustomStart(e.target.value)} className="input-control" /></label>
          <label>To<input type="date" disabled={loading} value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="input-control" /></label>
          <button type="button" className="btn-primary" disabled={loading} aria-busy={loading}
            onClick={() => {
              if (!customStart || !customEnd || customStart > customEnd) {
                setError('Choose a valid start and end date.');
                return;
              }
              void loadMetrics('CUSTOM');
            }}>
            {loading ? <BusyLabel>Applying…</BusyLabel> : 'Apply'}
          </button>
        </div>
      )}
      {error && <p role="alert" className="range-error">{error}</p>}
      {loading && !showCustomRangeInput && <BusyLabel>Updating analytics…</BusyLabel>}

      {/* Feature 2: 4-Item Velocity KPI Grid with Cycle-over-Cycle MoM Growth Badges */}
      <div className="metric-grid">
        {/* Household Spend */}
        <div className="fintech-card" style={{ padding: '16px 16px 14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
              Household Spend
            </span>
            {comparison && comparison.familyGrowthPct !== undefined && comparison.prevFamilySpent > 0 && (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: 6,
                  background: comparison.familyGrowthPct <= 0 ? 'var(--success-bg)' : 'var(--warning-bg)',
                  color: comparison.familyGrowthPct <= 0 ? 'var(--success-text)' : 'var(--warning-text)'
                }}
              >
                {comparison.familyGrowthPct <= 0 ? '↓' : '↑'} {Math.abs(comparison.familyGrowthPct)}%
              </span>
            )}
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4, letterSpacing: '-0.3px' }}>
            {formatCurrencyINR(totalHousehold)}
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>
            {timeframeLabel}
          </span>
        </div>

        {/* Your Contribution */}
        <div className="fintech-card" style={{ padding: '16px 16px 14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
              Your Contribution
            </span>
            {comparison && comparison.personalGrowthPct !== undefined && comparison.prevPersonalSpent > 0 && (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: 6,
                  background: comparison.personalGrowthPct <= 0 ? 'var(--success-bg)' : 'var(--warning-bg)',
                  color: comparison.personalGrowthPct <= 0 ? 'var(--success-text)' : 'var(--warning-text)'
                }}
              >
                {comparison.personalGrowthPct <= 0 ? '↓' : '↑'} {Math.abs(comparison.personalGrowthPct)}%
              </span>
            )}
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--primary)', marginTop: 4, letterSpacing: '-0.3px' }}>
            {formatCurrencyINR(personalSpent)}
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>
            {personalSharePercent}% of household total
          </span>
        </div>

        {/* Daily Velocity */}
        <div className="fintech-card" style={{ padding: '16px 16px 14px 16px' }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Daily Velocity
          </span>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#D97706', marginTop: 4, letterSpacing: '-0.3px' }}>
            {formatCurrencyINR(cycleStats.dailyAverage || 0)}
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>
            Average spend per day
          </span>
        </div>

        {/* Projected Total */}
        <div className="fintech-card" style={{ padding: '16px 16px 14px 16px' }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Projected Total
          </span>
          <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4, letterSpacing: '-0.3px' }}>
            {formatCurrencyINR(cycleStats.projectedCycleSpend || 0)}
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>
            Estimated cycle total
          </span>
        </div>
      </div>

      {/* Feature 3: Smart Household Spending Insights Cards */}
      {smartInsights.length > 0 && (
        <div className="fintech-card" style={{ padding: '16px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                background: 'var(--primary-subtle)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Sparkles size={18} strokeWidth={2.4} />
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Automated Spending Insights
              </h3>
              <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                Data observations for {family?.name || 'Sri Raam Nilaya'}
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
            {smartInsights.map((ins: any) => {
              const IconComp = ins.icon;
              return (
                <div
                  key={ins.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'var(--bg-app)',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      background: ins.bg,
                      color: ins.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: 2
                    }}
                  >
                    <IconComp size={15} strokeWidth={2.4} />
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {ins.title}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.4 }}>
                      {ins.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Feature 4: Interactive Category Donut Chart with 1-Tap Drilldown */}
      <div className="fintech-card" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                background: 'var(--success-bg)',
                color: 'var(--success-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <PieChart size={18} strokeWidth={2.5} />
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Category Breakdown & Donut
              </h3>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Tap any category to filter expenses below
              </span>
            </div>
          </div>

          {selectedCategory && (
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              style={{
                background: 'var(--bg-app)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 12,
                padding: '4px 8px',
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              <span>Clear Filter</span>
              <X size={12} />
            </button>
          )}
        </div>

        {categories.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-secondary)', fontSize: 13 }}>
            No expenses categorized in this bill cycle yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Donut Chart Visual & Legend Row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, flexWrap: 'wrap' }}>
              {/* SVG Donut */}
              <div style={{ position: 'relative', width: 160, height: 160, flexShrink: 0 }}>
                <svg width="160" height="160" viewBox="0 0 160 160" style={{ transform: 'rotate(-90deg)' }}>
                  {(() => {
                    const radius = 55;
                    const circ = 2 * Math.PI * radius;
                    let accum = 0;

                    return categories.map((cat: any, idx: number) => {
                      const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                      const strokeLength = (cat.percentage / 100) * circ;
                      const offset = (accum / 100) * circ;
                      accum += cat.percentage;
                      const isCatSelected = selectedCategory === cat.categoryName;

                      return (
                        <circle
                          key={cat.categoryId}
                          cx="80"
                          cy="80"
                          r={radius}
                          fill="transparent"
                          stroke={color}
                          strokeWidth={isCatSelected ? 22 : 16}
                          strokeDasharray={`${strokeLength} ${circ}`}
                          strokeDashoffset={-offset}
                          style={{
                            cursor: 'pointer',
                            transition: 'stroke-width 0.2s ease',
                            opacity: selectedCategory && !isCatSelected ? 0.35 : 1
                          }}
                          onClick={() => setSelectedCategory(isCatSelected ? null : cat.categoryName)}
                        />
                      );
                    });
                  })()}
                </svg>

                {/* Donut Center Label */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none'
                  }}
                >
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 600 }}>
                    {selectedCategory || 'TOTAL'}
                  </span>
                  <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1 }}>
                    {selectedCategory
                      ? formatCurrencyINR(categories.find((c: any) => c.categoryName === selectedCategory)?.totalAmount || 0)
                      : formatCurrencyINR(totalHousehold)}
                  </span>
                </div>
              </div>

              {/* Interactive Legend Chips */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 160 }}>
                {categories.slice(0, 5).map((cat: any, idx: number) => {
                  const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                  const isCatSelected = selectedCategory === cat.categoryName;

                  return (
                    <div
                      key={cat.categoryId}
                      onClick={() => setSelectedCategory(isCatSelected ? null : cat.categoryName)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 10px',
                        borderRadius: 10,
                        background: isCatSelected ? 'var(--primary-subtle)' : 'var(--bg-app)',
                        border: isCatSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-subtle)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
                        <span style={{ fontSize: 12, fontWeight: isCatSelected ? 700 : 500, color: 'var(--text-primary)' }}>
                          {cat.categoryName}
                        </span>
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {formatCurrencyINR(cat.totalAmount)} ({cat.percentage}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Feature 5: Daily Spending Calendar Heatmap (Cycle Day-by-Day Grid) */}
      {cycleCalendarDays.length > 0 && (
        <div className="fintech-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  background: 'rgba(59, 130, 246, 0.15)',
                  color: '#3B82F6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Calendar size={18} strokeWidth={2.4} />
              </div>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Daily Spending Calendar Heatmap
                </h3>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Tap any day to inspect receipts logged
                </span>
              </div>
            </div>
          </div>

          {/* Heatmap 7-Col Day Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 6,
              textAlign: 'center'
            }}
          >
            {cycleCalendarDays.map((d: any) => {
              const hasSpend = d.total > 0;
              const isHeavy = d.total >= 2000;
              const isMedium = d.total >= 500 && d.total < 2000;

              return (
                <div
                  key={d.dateStr}
                  onClick={() => handleSelectHeatmapDay(d.dateStr)}
                  style={{
                    padding: '8px 2px',
                    borderRadius: 10,
                    cursor: 'pointer',
                    border: hasSpend ? '1.5px solid rgba(139, 92, 246, 0.4)' : '1px solid var(--border-subtle)',
                    background: isHeavy
                      ? 'var(--action-fill)'
                      : isMedium
                      ? 'rgba(139, 92, 246, 0.4)'
                      : hasSpend
                      ? 'rgba(139, 92, 246, 0.18)'
                      : 'var(--bg-app)',
                    color: isHeavy ? '#FFFFFF' : 'var(--text-primary)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2,
                    transition: 'transform var(--transition-fast)'
                  }}
                  title={`${d.dateStr}: ${d.total > 0 ? formatCurrencyINR(d.total) : 'No spend'}`}
                >
                  <span style={{ fontSize: 11, fontWeight: 700 }}>
                    {d.dayNum}
                  </span>
                  <span
                    style={{
                      fontSize: 8.5,
                      fontWeight: 600,
                      opacity: isHeavy ? 0.9 : 0.7,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {d.total > 0 ? (d.total >= 1000 ? `₹${(d.total / 1000).toFixed(1)}k` : `₹${Math.round(d.total)}`) : '—'}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Heatmap Legend */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 12, fontSize: 11, color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }} />
              <span>₹0</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(139, 92, 246, 0.18)' }} />
              <span>&lt; ₹500</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(139, 92, 246, 0.4)' }} />
              <span>₹500 - ₹2k</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#7C3AED' }} />
              <span>&gt; ₹2k</span>
            </div>
          </div>
        </div>
      )}

      {/* Chart 1: Monthly Spending Velocity Bar Chart */}
      <div className="fintech-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                background: 'var(--primary-subtle)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <BarChart3 size={18} strokeWidth={2.5} />
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Monthly Spending Velocity
              </h3>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Household vs Personal (Past 6 Months)
              </span>
            </div>
          </div>
        </div>

        {/* Responsive Bar Chart Container */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            height: 180,
            paddingTop: 24,
            paddingBottom: 8,
            borderBottom: '1px solid var(--border-subtle)',
            gap: 8
          }}
        >
          {monthlyData.length === 0 ? (
            <div style={{ textAlign: 'center', width: '100%', color: 'var(--text-secondary)', fontSize: 13, alignSelf: 'center' }}>
              No historical monthly data recorded yet.
            </div>
          ) : (
            monthlyData.map((m: any, idx: number) => {
              const famAmount = parseFloat(m.family || 0);
              const perAmount = parseFloat(m.personal || 0);
              const heightPercent = Math.max(Math.min((famAmount / maxSpend) * 100, 100), 8);
              const personalPercent = famAmount > 0 ? Math.min((perAmount / famAmount) * 100, 100) : 0;
              const isHovered = activeBarIndex === idx;

              return (
                <div
                  key={m.month}
                  onClick={() => setActiveBarIndex(isHovered ? null : idx)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    flex: 1,
                    height: '100%',
                    cursor: 'pointer',
                    position: 'relative'
                  }}
                >
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: isHovered ? 'var(--primary)' : 'var(--text-secondary)',
                      marginBottom: 6,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {famAmount >= 1000 ? `₹${(famAmount / 1000).toFixed(1)}k` : `₹${Math.round(famAmount)}`}
                  </span>

                  <div
                    style={{
                      width: '100%',
                      maxWidth: 28,
                      height: `${heightPercent}%`,
                      minHeight: 14,
                      background: 'var(--primary-subtle)',
                      borderRadius: 6,
                      position: 'relative',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'flex-end',
                      border: `1.5px solid ${isHovered ? 'var(--primary)' : 'transparent'}`,
                      transition: 'all var(--transition-fast)'
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: `${personalPercent}%`,
                        background: 'linear-gradient(180deg, var(--primary-light) 0%, var(--primary) 100%)',
                        borderRadius: personalPercent > 90 ? 6 : '0 0 6px 6px',
                        transition: 'height 0.3s ease-out'
                      }}
                    />
                  </div>

                  <span
                    style={{
                      fontSize: 11,
                      color: isHovered ? 'var(--primary)' : 'var(--text-secondary)',
                      fontWeight: isHovered ? 700 : 600,
                      marginTop: 8
                    }}
                  >
                    {getMonthName(m.month)}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginTop: 14, fontSize: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--primary-subtle)', border: '1.5px solid var(--border-subtle)' }} />
            <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>Household Total</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--primary)' }} />
            <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>You Paid</span>
          </div>
        </div>
      </div>

      {/* Chart 2: Roommate Contributions Comparison */}
      <div className="fintech-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              background: '#EDE9FE',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Users size={18} strokeWidth={2.5} />
          </div>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Roommate Contributions & Share
            </h3>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Paid vs Fair Share in {timeframeLabel}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {memberContributions.map((m: any) => {
            const paidPercent = Math.min((m.paidAmount / (maxMemberSpend || 1)) * 100, 100);
            const owedPercent = Math.min((m.owedAmount / (maxMemberSpend || 1)) * 100, 100);
            const isPos = m.netBalance >= 0;

            return (
              <div
                key={m.userId}
                style={{
                  background: 'var(--bg-app)',
                  padding: '12px 14px',
                  borderRadius: 14,
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: 'var(--primary-subtle)',
                        color: 'var(--primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: 12
                      }}
                    >
                      {m.userName.charAt(0).toUpperCase()}
                    </div>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {m.userName} {m.userId === user?.id ? '(You)' : ''}
                    </span>
                  </div>

                  <span
                    className={isPos ? 'badge badge-success' : 'badge badge-error'}
                    style={{ fontSize: 11, padding: '3px 8px' }}
                  >
                    {isPos ? `+${formatCurrencyINR(m.netBalance)} (Receives)` : `${formatCurrencyINR(m.netBalance)} (Owes)`}
                  </span>
                </div>

                {/* Paid Bar */}
                <div style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 2 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Paid</span>
                    <strong style={{ color: 'var(--text-primary)' }}>{formatCurrencyINR(m.paidAmount)}</strong>
                  </div>
                  <div style={{ width: '100%', height: 6, background: 'var(--bg-card)', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ width: `${paidPercent}%`, height: '100%', background: 'var(--primary)', borderRadius: 99 }} />
                  </div>
                </div>

                {/* Fair Share Bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 2 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Fair Share</span>
                    <strong style={{ color: 'var(--text-primary)' }}>{formatCurrencyINR(m.owedAmount)}</strong>
                  </div>
                  <div style={{ width: '100%', height: 6, background: 'var(--bg-card)', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ width: `${owedPercent}%`, height: '100%', background: '#64748B', borderRadius: 99 }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chart 3: Day-of-Week Spending Heatmap */}
      <div className="fintech-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              background: '#FEF3C7',
              color: '#D97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Flame size={18} strokeWidth={2.5} />
          </div>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Day-of-Week Spending Heatmap
            </h3>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Total Household Expenditure by Day
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            height: 120,
            paddingTop: 16,
            paddingBottom: 8,
            borderBottom: '1px solid var(--border-subtle)',
            gap: 8
          }}
        >
          {dayOfWeekTrends.map((d: any) => {
            const heightPercent = Math.max(Math.min((d.total / maxDowSpend) * 100, 100), 10);
            return (
              <div
                key={d.day}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  flex: 1,
                  height: '100%'
                }}
              >
                <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 4 }}>
                  {d.total >= 1000 ? `₹${(d.total / 1000).toFixed(1)}k` : `₹${Math.round(d.total)}`}
                </span>
                <div
                  style={{
                    width: '100%',
                    maxWidth: 24,
                    height: `${heightPercent}%`,
                    background: 'linear-gradient(180deg, #F59E0B 0%, #D97706 100%)',
                    borderRadius: 6
                  }}
                />
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', marginTop: 6 }}>
                  {d.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chart 5: Top Largest Expenses (Filtered by Category if selected) */}
      {filteredLargestExpenses.length > 0 && (
        <div className="fintech-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {selectedCategory ? `Top Expenses in ${selectedCategory}` : 'Top High-Ticket Expenses'}
            </h3>
            {selectedCategory && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--primary)',
                  background: 'var(--primary-subtle)',
                  padding: '2px 8px',
                  borderRadius: 8
                }}
              >
                {filteredLargestExpenses.length} found
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredLargestExpenses.map((exp: any, idx: number) => (
              <div
                key={exp.id}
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
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: idx === 0 ? 'var(--primary)' : 'var(--bg-card)',
                      color: idx === 0 ? '#FFFFFF' : 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 11,
                      fontWeight: 700
                    }}
                  >
                    {idx + 1}
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {exp.name}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 1 }}>
                      {new Date(exp.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} • Paid by {exp.userName}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--primary)' }}>
                  {formatCurrencyINR(exp.price)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Standalone Bill Generator Shortcut Banner */}
      <div
        className="fintech-card"
        onClick={onOpenBillGenerator}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 18px',
          background: 'linear-gradient(135deg, rgba(213, 72, 16, 0.08) 0%, rgba(213, 72, 16, 0.16) 100%)',
          border: '1.5px solid var(--border-subtle)',
          cursor: 'pointer',
          borderRadius: 18,
          transition: 'transform var(--transition-fast)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: 'var(--action-fill)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(213, 72, 16, 0.25)'
            }}
          >
            <FileText size={22} strokeWidth={2.4} />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
              Open Bill Statement Generator
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Generate custom date-range bills, member dues breakdown & PDF invoices
            </div>
          </div>
        </div>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: '50%',
            background: 'var(--bg-card)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--primary)',
            boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
          }}
        >
          <ArrowRight size={18} strokeWidth={2.5} />
        </div>
      </div>

      {/* Feature 5: BottomSheet for Day Expenses Drilldown */}
      <BottomSheet
        isOpen={Boolean(selectedDayDate)}
        onClose={() => setSelectedDayDate(null)}
        title={selectedDayDate ? (() => {
          const parts = selectedDayDate.split('-');
          const d = parts.length === 3 ? new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])) : new Date(selectedDayDate);
          return `Expenses on ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
        })() : ''}
        subtitle="Household expenditures logged on this day"
      >
        {dayExpensesLoading ? (
          <div style={{ padding: '24px 0', textAlign: 'center' }}>
            <AppLoader message="Loading receipts for this day..." compact />
          </div>
        ) : dayExpenses.length === 0 ? (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>
            No expenses recorded on this specific day.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 0 16px 0' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 14px',
                background: 'var(--primary-subtle)',
                borderRadius: 12,
                color: 'var(--primary)',
                fontWeight: 700,
                fontSize: 13
              }}
            >
              <span>Total for Day</span>
              <span>
                {formatCurrencyINR(dayExpenses.reduce((sum: number, e: any) => sum + parseFloat(e.price || 0), 0))} ({dayExpenses.length} txns)
              </span>
            </div>

            {dayExpenses.map((exp: any) => (
              <div
                key={exp.id}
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <CategoryIconBadge categoryName={exp.categoryName} size={18} badgeSize={38} />
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {exp.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                      Paid by <strong>{exp.userName}</strong>
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>
                  {formatCurrencyINR(parseFloat(exp.price))}
                </div>
              </div>
            ))}
          </div>
        )}
      </BottomSheet>

      {/* Feature 6: Household Spending Report Card Share Modal */}
      <AnalyticsShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        metrics={metrics}
        familyName={family?.name}
        userName={user?.name}
        timeframeLabel={timeframeLabel}
      />
    </div>
  );
};
