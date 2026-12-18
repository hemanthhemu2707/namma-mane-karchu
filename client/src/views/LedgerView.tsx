import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import { Search, Filter, Download, FileSpreadsheet, Trash2, Share2, Edit3, AlertTriangle, ShieldCheck, Lock, X, RotateCw } from 'lucide-react';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { ReceiptShareModal } from '../components/ReceiptShareModal';
import { EditExpenseModal } from '../components/EditExpenseModal';
import { SuccessAnimationModal } from '../components/SuccessAnimationModal';
import { CategoryIconBadge } from '../utils/categoryIcons';
import { ReachableSelect, ReachableOption } from '../components/ReachableSelect';
import { createXlsxBlob } from '../utils/xlsxGenerator';
import { AppLoader } from '../components/AppLoader';

export const LedgerView: React.FC<{initialDay?:string}> = ({initialDay = ''}) => {
  const { user, family, members } = useAuth();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState(initialDay);
  const [endDate, setEndDate] = useState(initialDay);
  const [categoryId, setCategoryId] = useState('');
  const [userId, setUserId] = useState('');
  const [forUserId, setForUserId] = useState('');
  const [showFilterSheet, setShowFilterSheet] = useState(false);

  // Modals & Sheets States
  const [inspectedExpense, setInspectedExpense] = useState<any>(null);
  const [sharedExpense, setSharedExpense] = useState<any>(null);
  const [expenseToEdit, setExpenseToEdit] = useState<any>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // PhonePe-style Animated Feedback State
  const [successAnimation, setSuccessAnimation] = useState<{
    isOpen: boolean;
    type: 'SUCCESS' | 'DELETE' | 'UPDATE';
    title: string;
    subtitle?: string;
    amount?: number;
    referenceId?: number | string;
  }>({
    isOpen: false,
    type: 'SUCCESS',
    title: ''
  });

  const [resetVersion, resetSearch] = React.useReducer(n => n + 1, 0);
  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const res = await api.getExpenses({
        search: search.trim() || undefined,
        startDate: initialDay && startDate === initialDay ? startDate + 'T00:00:00+05:30' : startDate || undefined,
        endDate: initialDay && endDate === initialDay ? endDate + 'T23:59:59.999+05:30' : endDate || undefined,
        categoryId: categoryId || undefined,
        userId: userId || undefined,
        forUserId: forUserId || undefined,
        limit: 100
      });

      if (res.success) {
        setExpenses(res.expenses || []);
        setTotalCount(res.pagination?.total || 0);
        setTotalAmount(res.pagination?.totalAmount || 0);
      }
    } catch (err) {
      console.error('Failed to fetch expenses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.getCategories().then((res) => setCategories(res.categories || [])).catch(console.error);
  }, []);
  useEffect(() => { void fetchExpenses(); }, [resetVersion]);

  // Options for reachable filter pickers
  const payerFilterOptions: ReachableOption[] = useMemo(() => [
    { value: '', label: 'All Roommates' },
    ...members.map((m) => ({
      value: String(m.id),
      label: `${m.name} ${m.id === user?.id ? '(You)' : ''}`,
      subtitle: m.phoneNumber && m.phoneNumber !== 'NA' ? m.phoneNumber : m.email,
      icon: (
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
          {m.name.charAt(0).toUpperCase()}
        </div>
      )
    }))
  ], [members, user]);

  const participantFilterOptions: ReachableOption[] = useMemo(() => [
    { value: '', label: 'Any Split (All Roommates)' },
    ...members.map((m) => ({
      value: String(m.id),
      label: `${m.name} ${m.id === user?.id ? '(You)' : ''}`,
      subtitle: m.phoneNumber && m.phoneNumber !== 'NA' ? m.phoneNumber : m.email,
      icon: (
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
          {m.name.charAt(0).toUpperCase()}
        </div>
      )
    }))
  ], [members, user]);

  const categoryFilterOptions: ReachableOption[] = useMemo(() => [
    { value: '', label: 'All Categories' },
    ...categories.map((c) => ({
      value: String(c.id),
      label: c.name,
      icon: <CategoryIconBadge categoryName={c.name} size={16} />
    }))
  ], [categories]);

  const handleApplyFilters = () => {
    setShowFilterSheet(false);
    fetchExpenses();
  };

  const handleResetFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setCategoryId('');
    setUserId('');
    setForUserId('');
    setShowFilterSheet(false);
    resetSearch();
  };

  // Quick Date Presets
  const applyPreset = (preset: 'THIS_MONTH' | 'LAST_MONTH' | 'ALL_TIME') => {
    const now = new Date();
    if (preset === 'THIS_MONTH') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
      setStartDate(firstDay);
      setEndDate(lastDay);
    } else if (preset === 'LAST_MONTH') {
      const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
      const lastDay = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0];
      setStartDate(firstDay);
      setEndDate(lastDay);
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  const handleDeleteExpense = async () => {
    if (!expenseToDelete) return;
    try {
      setIsDeleting(true);
      const res = await api.deleteExpense(expenseToDelete.id);
      if (res.success) {
        const deletedSnapshot = {
          name: expenseToDelete.name,
          price: parseFloat(expenseToDelete.price),
          id: expenseToDelete.id
        };
        setExpenseToDelete(null);
        setInspectedExpense(null);

        // Show animated PhonePe delete confirmation
        setSuccessAnimation({
          isOpen: true,
          type: 'DELETE',
          title: 'Expense Deleted',
          subtitle: `Removed "${deletedSnapshot.name}" from household records`,
          amount: deletedSnapshot.price,
          referenceId: deletedSnapshot.id
        });

        fetchExpenses();
      }
    } catch (err) {
      console.error('Failed to delete expense:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExpenseUpdated = (data: { amount: number; title: string; id: number }) => {
    setInspectedExpense(null);
    setExpenseToEdit(null);

    // Show animated PhonePe update confirmation
    setSuccessAnimation({
      isOpen: true,
      type: 'UPDATE',
      title: 'Expense Updated',
      subtitle: `Changes saved for "${data.title}"`,
      amount: data.amount,
      referenceId: data.id
    });

    fetchExpenses();
  };

  const getFilteredExpensesForExport = async () => {
    const filters = {
      search: search.trim() || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      categoryId: categoryId || undefined,
      userId: userId || undefined,
      forUserId: forUserId || undefined,
      limit: 200
    };
    const first = await api.getExpenses({ ...filters, page: 1 });
    const all = [...(first.expenses || [])];
    for (let page = 2; page <= (first.pagination?.pages || 1); page++) {
      const next = await api.getExpenses({ ...filters, page });
      all.push(...(next.expenses || []));
    }
    return all;
  };

  const exportToCSV = async () => {
    if (expenses.length === 0) return;
    const headers = ['ID', 'Date', 'Expense Title', 'Category', 'Paid By', 'Amount (INR)', 'Splits'];
    const rows = (await getFilteredExpensesForExport()).map(e => [
      e.id,
      new Date(e.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      e.name,
      e.categoryName || '',
      e.userName || '',
      Number(e.price).toFixed(2),
      (e.splits || []).map((s: any) => `${s.userName}: ₹${s.amount}`).join('; ')
    ]);
    const csvCell = (value: unknown) => {
      let text = String(value ?? '');
      if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const blob = new Blob(['\uFEFF', [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const encodedUri = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `NMK_Expense_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(encodedUri), 1000);
  };

  const exportToXlsx = async () => {
    if (expenses.length === 0) return;
    const headers = ['Expense ID', 'Date', 'Title', 'Category', 'Amount (INR)', 'Paid By', 'Split Details'];
    const rows = (await getFilteredExpensesForExport()).map(e => [
      e.id,
      new Date(e.date).toLocaleDateString('en-GB'),
      e.name,
      e.categoryName || '',
      Number(e.price),
      e.userName || '',
      (e.splits || []).map((s: any) => `${s.userName}: ₹${s.amount}`).join('; ')
    ]);
    const blob = createXlsxBlob(headers, rows);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NMK_Expense_Ledger_${new Date().toISOString().split('T')[0]}.xlsx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const activeFilterCount = [startDate, endDate, categoryId, userId, forUserId].filter(Boolean).length;

  const canModify = Boolean(
    inspectedExpense && (
      // 1. Current user is the payer
      inspectedExpense.userId === user?.id ||
      // 2. Current user is the creator (the one who entered the expense)
      inspectedExpense.createdByUserId === user?.id ||
      // 3. Current user is the specific recipient if added on someone's behalf
      inspectedExpense.forUserId === user?.id ||
      (Array.isArray(inspectedExpense.splits) && inspectedExpense.splits.length === 1 && inspectedExpense.splits[0].userId === user?.id)
    )
  );

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header & Export */}
      <div className="ledger-title">
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.3px', margin: 0 }}>
            Expense Ledger
          </h2>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {totalCount} {totalCount === 1 ? 'transaction' : 'transactions'} • Total: <strong>{formatCurrencyINR(totalAmount)}</strong>
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { void exportToCSV().catch(error => { console.error('CSV export failed:', error); window.alert('Could not export the filtered ledger. Please try again.'); }); }} className="btn-secondary" style={{ minHeight: 38, padding: '0 12px', fontSize: 13 }}>
            <Download size={15} /><span>CSV</span>
          </button>
          <button onClick={() => { void exportToXlsx().catch(error => { console.error('XLSX export failed:', error); window.alert('Could not export the filtered ledger. Please try again.'); }); }} className="btn-secondary" style={{ minHeight: 38, padding: '0 12px', fontSize: 13 }}>
            <FileSpreadsheet size={15} /><span>XLSX</span>
          </button>
        </div>
      </div>

      {/* Search Bar & Filter Button */}
      <div className="ledger-tools">
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
          <input
            type="text"
            className="input-control"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !loading && fetchExpenses()}
            placeholder="Search items, rent, groceries..."
            style={{ paddingLeft: 38, paddingRight: search ? 36 : 14 }}
          />
          {search && (
            <button
              onClick={() => {
                setSearch('');
                resetSearch();
              }}
              style={{
                position: 'absolute',
                right: 12,
                top: 15,
                background: 'none',
                border: 'none',
                color: 'var(--text-tertiary)',
                cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          onClick={fetchExpenses}
          className="btn-primary"
          style={{
            minHeight: 48,
            padding: '0 14px',
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexShrink: 0
          }}
          disabled={loading}
          aria-label="Search Expenses"
        >
          {loading ? (
            <>
              <RotateCw size={15} className="spin" />
              <span>Searching...</span>
            </>
          ) : (
            <>
              <Search size={15} />
              <span>Search</span>
            </>
          )}
        </button>

        <button
          disabled={loading} onClick={() => setShowFilterSheet(true)}
          style={{
            minHeight: 48,
            background: activeFilterCount > 0 ? 'var(--primary)' : 'var(--bg-card)',
            color: activeFilterCount > 0 ? '#FFFFFF' : 'var(--text-primary)',
            border: `1.5px solid ${activeFilterCount > 0 ? 'var(--primary)' : 'var(--border-subtle)'}`,
            borderRadius: 'var(--radius-md)',
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: 13,
            transition: 'all var(--transition-fast)'
          }}
        >
          <Filter size={16} />
          <span>Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
        </button>
      </div>

      {/* Expense Cards List */}
      {loading ? (
        <AppLoader message="Fetching transaction ledger..." compact />
      ) : expenses.length === 0 ? (
        <div className="fintech-card" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--text-secondary)' }}>
          <p style={{ fontSize: 14 }}>No transactions match your search or filters.</p>
          <button
            onClick={handleResetFilters}
            style={{
              marginTop: 12,
              color: 'var(--primary)',
              fontWeight: 600,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 13
            }}
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {expenses.map((exp) => (
            <div
              key={exp.id}
              className="expense-list-item"
              onClick={() => setInspectedExpense(exp)}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-lg)',
                padding: '12px 16px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                boxShadow: 'var(--shadow-sm)',
                transition: 'transform var(--transition-fast)'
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
                    <strong>{exp.userName}</strong> • {new Date(exp.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} • {exp.categoryName}
                    {exp.tripTitle && (
                      <span style={{ marginLeft: 4, padding: '1px 6px', borderRadius: 6, fontSize: 10, background: 'rgba(236, 72, 153, 0.15)', color: '#EC4899', fontWeight: 600 }}>
                        ✈️ {exp.tripTitle}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {formatCurrencyINR(parseFloat(exp.price))}
                </div>
                <div style={{ fontSize: 11, color: 'var(--primary)', fontWeight: 600, marginTop: 2 }}>
                  Details ›
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Slice-and-Dice Filter Bottom Sheet with Mobile-Optimized Date Grid */}
      <BottomSheet
        isOpen={showFilterSheet}
        onClose={() => setShowFilterSheet(false)}
        title="Filter Transactions"
        subtitle="Narrow by date range, payer, split participants, or category"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Quick Date Presets */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => applyPreset('THIS_MONTH')}
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 600,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-app)',
                color: 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => applyPreset('LAST_MONTH')}
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 600,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-app)',
                color: 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              Last Month
            </button>
            <button
              type="button"
              onClick={() => applyPreset('ALL_TIME')}
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 600,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-app)',
                color: 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              All Time
            </button>
          </div>

          {/* Date Range with Standardized Date Grid */}
          <div>
            <label className="input-label" style={{ display: 'block', marginBottom: 6 }}>
              Custom Date Range
            </label>
            <div className="date-field-grid">
              <input
                type="date"
                className="input-control"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                placeholder="Start date"
              />
              <input
                type="date"
                className="input-control"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                placeholder="End date"
              />
            </div>
          </div>

          {/* Reachable Filters */}
          <ReachableSelect
            label="Paid by Roommate"
            title="Filter by Payer"
            value={userId}
            onChange={(val) => setUserId(val)}
            options={payerFilterOptions}
            placeholder="All Roommates"
          />

          <ReachableSelect
            label="Split with Roommate"
            title="Filter by Split Participant"
            value={forUserId}
            onChange={(val) => setForUserId(val)}
            options={participantFilterOptions}
            placeholder="Any Split"
          />

          <ReachableSelect
            label="Category"
            title="Filter by Category"
            value={categoryId}
            onChange={(val) => setCategoryId(val)}
            options={categoryFilterOptions}
            placeholder="All Categories"
            searchable
          />

          {/* Action Buttons */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 8 }}>
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn-secondary"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleApplyFilters}
              className="btn-primary"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Transaction Inspector Bottom Sheet */}
      <BottomSheet
        isOpen={!!inspectedExpense}
        onClose={() => setInspectedExpense(null)}
        title="Transaction Details"
        subtitle={`Transaction #${inspectedExpense?.id}`}
      >
        {inspectedExpense && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Amount Card */}
            <div style={{ background: 'var(--bg-app)', padding: 18, borderRadius: 'var(--radius-xl)', textAlign: 'center', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
                <CategoryIconBadge categoryName={inspectedExpense.categoryName} size={24} badgeSize={50} />
              </div>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--primary)', letterSpacing: '-0.5px' }}>
                {formatCurrencyINR(parseFloat(inspectedExpense.price))}
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
                {inspectedExpense.name}
              </div>
            </div>

            {/* Meta Table */}
            <div style={{ background: 'var(--bg-card)', borderRadius: 14, border: '1px solid var(--border-subtle)', padding: 14, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ color: 'var(--text-secondary)' }}>Paid By</span>
                <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {(() => {
                    const payer = members.find((m) => m.id === inspectedExpense.userId);
                    return payer?.photo ? (
                      <img
                        src={payer.photo}
                        alt={inspectedExpense.userName}
                        style={{ width: 18, height: 18, borderRadius: '50%', objectFit: 'cover' }}
                      />
                    ) : null;
                  })()}
                  {inspectedExpense.userName} {inspectedExpense.userId === user?.id ? '(You)' : ''}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ color: 'var(--text-secondary)' }}>Category</span>
                <span style={{ fontWeight: 600 }}>{inspectedExpense.categoryName}</span>
              </div>
              {inspectedExpense.tripTitle && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Trip / Event</span>
                  <span style={{ fontWeight: 600, color: '#EC4899' }}>✈️ {inspectedExpense.tripTitle}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: inspectedExpense.description ? 8 : 0 }}>
                <span style={{ color: 'var(--text-secondary)' }}>Date</span>
                <span style={{ fontWeight: 600 }}>{new Date(inspectedExpense.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
              </div>
              {inspectedExpense.description && (
                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8, marginTop: 4 }}>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: 2 }}>Notes</span>
                  <span>{inspectedExpense.description}</span>
                </div>
              )}
            </div>

            {/* Roommate Splits */}
            <div>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: 8 }}>
                Split Breakdown
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(inspectedExpense.splits || []).map((s: any) => (
                  <div
                    key={s.id || s.userId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      background: 'var(--bg-app)',
                      borderRadius: 10,
                      fontSize: 13,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          overflow: 'hidden',
                          background: 'var(--primary-subtle)',
                          color: 'var(--primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 11,
                          fontWeight: 700
                        }}
                      >
                        {(() => {
                          const participant = members.find((m) => m.id === s.userId);
                          return participant?.photo ? (
                            <img src={participant.photo} alt={s.userName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            s.userName ? s.userName.charAt(0).toUpperCase() : 'U'
                          );
                        })()}
                      </div>
                      <span style={{ fontWeight: 500 }}>{s.userName}</span>
                    </div>
                    <span style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {formatCurrencyINR(parseFloat(s.amount))}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Creator / Permission Badge if cannot modify */}
            {!canModify && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 14px',
                  background: 'var(--bg-app)',
                  borderRadius: 12,
                  border: '1px solid var(--border-subtle)',
                  fontSize: 12,
                  color: 'var(--text-secondary)'
                }}
              >
                <Lock size={15} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                <span>
                  Recorded by <strong>{inspectedExpense.userName}</strong>. Only the creator or the member it was added for can edit or delete this expense.
                </span>
              </div>
            )}

            {/* Action Buttons: Share Receipt, Edit (Creator only), Delete (Creator only) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                onClick={() => setSharedExpense(inspectedExpense)}
                className="btn-primary"
                style={{ minHeight: 46 }}
              >
                <Share2 size={16} />
                <span>Share Receipt (Image)</span>
              </button>

              {canModify && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    onClick={() => {
                      setExpenseToEdit(inspectedExpense);
                    }}
                    className="btn-secondary"
                    style={{ minHeight: 44, color: 'var(--primary)', borderColor: 'var(--primary)' }}
                  >
                    <Edit3 size={15} />
                    <span>Edit Expense</span>
                  </button>

                  <button
                    onClick={() => setExpenseToDelete(inspectedExpense)}
                    style={{
                      minHeight: 44,
                      background: 'var(--error-bg)',
                      color: 'var(--error-text)',
                      border: '1.5px solid var(--error-border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '0 16px',
                      fontWeight: 600,
                      fontSize: 13,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      cursor: 'pointer'
                    }}
                  >
                    <Trash2 size={15} />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Delete Expense Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(expenseToDelete)}
        onClose={() => setExpenseToDelete(null)}
        onConfirm={handleDeleteExpense}
        title="Delete Expense?"
        message={
          expenseToDelete
            ? `Are you sure you want to continue? Delete "${expenseToDelete.name}" (${formatCurrencyINR(parseFloat(expenseToDelete.price || 0))})? All roommate splits linked to this transaction will be reversed and net balances recalculated.`
            : ''
        }
        confirmText="Yes, Delete"
        cancelText="Cancel"
        type="danger"
        isLoading={isDeleting}
      />

      {/* Edit Expense Modal */}
      <EditExpenseModal
        isOpen={!!expenseToEdit}
        onClose={() => setExpenseToEdit(null)}
        expense={expenseToEdit}
        onExpenseUpdated={handleExpenseUpdated}
      />

      {/* Strictly Image-Format Share Modal */}
      <ReceiptShareModal
        isOpen={!!sharedExpense}
        onClose={() => setSharedExpense(null)}
        expense={sharedExpense}
        familyName={family?.name}
      />

      {/* PhonePe-Style Animated Confirmation Modal */}
      <SuccessAnimationModal
        isOpen={successAnimation.isOpen}
        onClose={() => setSuccessAnimation((prev) => ({ ...prev, isOpen: false }))}
        type={successAnimation.type}
        title={successAnimation.title}
        subtitle={successAnimation.subtitle}
        amount={successAnimation.amount}
        referenceId={successAnimation.referenceId}
      />
    </div>
  );
};
