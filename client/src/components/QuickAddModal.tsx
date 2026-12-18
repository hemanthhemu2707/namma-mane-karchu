import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { BottomSheet } from './BottomSheet';
import { calculateEqualSplits } from '@family-expense-tracker/shared';
import { Check, Sparkles, AlertCircle, Calendar, User } from 'lucide-react';
import { SuccessAnimationModal } from './SuccessAnimationModal';
import { getCategoryConfig, CategoryIconBadge } from '../utils/categoryIcons';
import { ReachableSelect, ReachableOption } from './ReachableSelect';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExpenseAdded: () => void;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  isOpen,
  onClose,
  onExpenseAdded
}) => {
  const { user, members } = useAuth();
  // Only active, approved members are eligible for splits & expense operations
  const activeMembers = useMemo(() => {
    return members.filter((m) => m.isActive !== false && (m.isActive as any) !== 0);
  }, [members]);

  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [amount, setAmount] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paidByUserId, setPaidByUserId] = useState<number>(user?.id || 0);
  const [splitMode, setSplitMode] = useState<'EQUAL' | 'CUSTOM'>('EQUAL');
  const [customSplits, setCustomSplits] = useState<Record<number, { selected: boolean; amount: string }>>({});
  const [trips, setTrips] = useState<any[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{ amount: number; title: string; refId: number | string } | null>(null);

  // Load categories
  useEffect(() => {
    if (isOpen) {
      api.getCategories()
        .then((res) => {
          if (res.categories && res.categories.length > 0) {
            setCategories(res.categories);
            if (!categoryId) setCategoryId(res.categories[0].id);
          }
        })
        .catch(console.error);

      api.getTrips()
        .then((res) => {
          if (res.trips) setTrips(res.trips.filter((t: any) => !t.isSettled));
        })
        .catch(() => {});

      if (user?.id) setPaidByUserId(user.id);

      const initialSplits: Record<number, { selected: boolean; amount: string }> = {};
      activeMembers.forEach((m) => {
        initialSplits[m.id] = { selected: true, amount: '' };
      });
      setCustomSplits(initialSplits);
    }
  }, [isOpen, user, activeMembers]);

  // Recalculate equal shares when amount or member selection changes in EQUAL mode
  useEffect(() => {
    const parsedAmount = parseFloat(amount);
    if (!isNaN(parsedAmount) && parsedAmount > 0 && splitMode === 'EQUAL') {
      const activeIds = Object.entries(customSplits)
        .filter(([_, item]) => item.selected)
        .map(([uid]) => Number(uid));

      if (activeIds.length > 0) {
        const calculated = calculateEqualSplits(parsedAmount, activeIds);
        const updated: Record<number, { selected: boolean; amount: string }> = { ...customSplits };
        calculated.forEach((c) => {
          if (updated[c.userId]) {
            updated[c.userId] = { selected: true, amount: c.amount.toFixed(2) };
          }
        });
        setCustomSplits(updated);
      }
    }
  }, [amount, splitMode]);

  const toggleMemberSelection = (memberId: number) => {
    const updated = { ...customSplits };
    const curr = updated[memberId] || { selected: false, amount: '' };
    updated[memberId] = { ...curr, selected: !curr.selected };

    if (splitMode === 'EQUAL') {
      const activeIds = Object.entries(updated)
        .filter(([_, item]) => item.selected)
        .map(([uid]) => Number(uid));

      const parsedAmount = parseFloat(amount) || 0;
      if (activeIds.length > 0 && parsedAmount > 0) {
        const calculated = calculateEqualSplits(parsedAmount, activeIds);
        calculated.forEach((c) => {
          if (updated[c.userId]) {
            updated[c.userId].amount = c.amount.toFixed(2);
          }
        });
      }
    }

    setCustomSplits(updated);
  };

  // Numerical-only input handlers (Mobile numerical keypad support)
  const handleAmountChange = (val: string) => {
    let cleaned = val.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      cleaned = parts[0] + '.' + parts.slice(1).join('');
    }
    if (parts[1] && parts[1].length > 2) {
      cleaned = parts[0] + '.' + parts[1].slice(0, 2);
    }
    setAmount(cleaned);
  };

  const handleAmountKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) {
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      return;
    }
    if (e.key === '.' && !amount.includes('.')) {
      return;
    }
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleCustomAmountChange = (memberId: number, val: string) => {
    let cleaned = val.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      cleaned = parts[0] + '.' + parts.slice(1).join('');
    }
    if (parts[1] && parts[1].length > 2) {
      cleaned = parts[0] + '.' + parts[1].slice(0, 2);
    }
    setCustomSplits((prev) => ({
      ...prev,
      [memberId]: {
        selected: true,
        amount: cleaned
      }
    }));
  };

  // Options for reachable dropdowns
  const categoryOptions: ReachableOption[] = useMemo(() => {
    return categories.map((c) => ({
      value: c.id,
      label: c.name,
      icon: <CategoryIconBadge categoryName={c.name} size={18} />
    }));
  }, [categories]);

  const memberOptions: ReachableOption[] = useMemo(() => {
    return activeMembers.map((m) => ({
      value: m.id,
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
    }));
  }, [members, user]);

  const quickChips = ['Groceries', 'Curd / Dairy', 'Vegetables', 'Milk', 'Supermarket', 'Rent', 'Water Can'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Please enter a valid expense amount.');
      return;
    }
    if (!name.trim()) {
      setErrorMsg('Please enter an expense title or description.');
      return;
    }
    if (!categoryId) {
      setErrorMsg('Please select a category.');
      return;
    }

    try {
      setIsSubmitting(true);

      let finalSplits: { userId: number; amount: number }[] = [];
      const selectedMembers = Object.entries(customSplits).filter(([_, item]) => item.selected);

      if (selectedMembers.length === 0) {
        setErrorMsg('At least one roommate must be included in the split.');
        setIsSubmitting(false);
        return;
      }

      if (splitMode === 'CUSTOM') {
        finalSplits = selectedMembers.map(([uid, item]) => ({
          userId: Number(uid),
          amount: parseFloat(item.amount) || 0
        }));

        const totalSplitAmount = finalSplits.reduce((acc, curr) => acc + curr.amount, 0);
        if (Math.round(totalSplitAmount * 100) !== Math.round(parsedAmount * 100)) {
          setErrorMsg(`Sum of custom splits (₹${totalSplitAmount.toFixed(2)}) must equal total amount (₹${parsedAmount.toFixed(2)}).`);
          setIsSubmitting(false);
          return;
        }
      } else {
        const activeIds = selectedMembers.map(([uid]) => Number(uid));
        finalSplits = calculateEqualSplits(parsedAmount, activeIds);
      }

      const res = await api.createExpense({
        amount: parsedAmount,
        name: name.trim(),
        categoryId,
        date,
        paidByUserId,
        splits: finalSplits,
        tripId: selectedTripId ? Number(selectedTripId) : undefined
      });

      if (res.success) {
        setSuccessData({
          amount: parsedAmount,
          title: `Recorded "${name.trim()}"`,
          refId: res.expenseId
        });
        setAmount('');
        setName('');
      } else {
        setErrorMsg(res.message || 'Failed to record expense.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to record expense.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Add New Expense"
      subtitle="Record payment and distribute splits among household members"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {errorMsg && (
          <div style={{ background: 'var(--error-bg)', color: 'var(--error-text)', padding: 12, borderRadius: 12, fontSize: 13, border: '1px solid var(--error-border)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Big Currency Display (Numerical Keyboard Only) */}
        <div style={{ background: 'var(--bg-app)', padding: '20px 16px', borderRadius: 'var(--radius-xl)', border: '1.5px solid var(--border-subtle)', textAlign: 'center' }}>
          <label style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600, display: 'block', marginBottom: 4 }}>
            Expense Amount (INR)
          </label>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontSize: 34, fontWeight: 700, color: 'var(--primary)', marginRight: 4 }}>₹</span>
            <input
              type="text"
              inputMode="decimal"
              pattern="[0-9]*[.]?[0-9]*"
              autoComplete="off"
              value={amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              onKeyDown={handleAmountKeyDown}
              aria-label="Expense amount"
              placeholder="0.00"
              autoFocus
              style={{
                fontSize: 36,
                fontWeight: 800,
                border: 'none',
                background: 'transparent',
                outline: 'none',
                width: '200px',
                textAlign: 'center',
                color: 'var(--text-primary)',
                fontFamily: 'inherit'
              }}
            />
          </div>
        </div>

        {/* Expense Name & Fast Title Chips */}
        <div className="input-group">
          <label className="input-label">Expense Title / Item</label>
          <input
            type="text"
            className="input-control"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Milk & Curd, Grocery essentials"
            required
          />

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setName(chip)}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 20,
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'all 0.15s'
                }}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Reachable Category Dropdown & Quick Selection Pills */}
        <div className="input-group">
          <ReachableSelect
            label="Category"
            title="Select Category"
            value={categoryId}
            onChange={(val) => setCategoryId(Number(val))}
            options={categoryOptions}
            placeholder="Select expense category"
            searchable
          />

          {/* Quick Category Chips for 1-tap rapid picking */}
          <div className="mobile-scroll-row" style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '6px 0 2px 0' }}>
            {categories.map((c) => {
              const cfg = getCategoryConfig(c.name, 14);
              const isSelected = categoryId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryId(c.id)}
                  className={`filter-pill ${isSelected ? 'active' : ''}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '0 12px',
                    minHeight: 34,
                    fontSize: 12
                  }}
                >
                  <span style={{ color: isSelected ? '#FFFFFF' : cfg.color, display: 'flex' }}>
                    {cfg.icon}
                  </span>
                  <span>{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Date and Reachable Paid By Dropdown */}
        <div className="date-field-grid">
          <div className="input-group">
            <label className="input-label">Expense Date</label>
            <input
              type="date"
              className="input-control"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <ReachableSelect
            label="Paid By"
            title="Who Paid For This?"
            value={paidByUserId}
            onChange={(val) => setPaidByUserId(Number(val))}
            options={memberOptions}
            placeholder="Select payer"
          />
        </div>

        {/* Optional Trip / Event Tag */}
        {trips && trips.length > 0 && (
          <div className="input-group">
            <ReachableSelect
              label="Tag to Trip / Event (Optional)"
              title="Assign to Active Trip or Event"
              value={selectedTripId}
              onChange={(val) => setSelectedTripId(String(val))}
              options={[
                { value: '', label: 'None (Regular Household Expense)' },
                ...trips.map((t) => ({
                  value: String(t.id),
                  label: `🏖️ ${t.title}`,
                  subtitle: t.destination || undefined
                }))
              ]}
              placeholder="None (Regular Household Expense)"
            />
          </div>
        )}

        {/* Split Options with iOS Segmented Control */}
        <div style={{ background: 'var(--bg-card)', padding: 14, borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              Split Distribution
            </span>
            <div className="segmented-control" style={{ width: 170 }}>
              <button
                type="button"
                onClick={() => setSplitMode('EQUAL')}
                className={`segmented-option ${splitMode === 'EQUAL' ? 'active' : ''}`}
              >
                Equally
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('CUSTOM')}
                className={`segmented-option ${splitMode === 'CUSTOM' ? 'active' : ''}`}
              >
                Custom
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeMembers.map((m) => {
              const item = customSplits[m.id] || { selected: false, amount: '' };

              return (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-md)',
                    background: item.selected ? 'var(--bg-app)' : 'transparent',
                    border: '1px solid var(--border-subtle)',
                    transition: 'all 0.15s'
                  }}
                >
                  <div
                    onClick={() => toggleMemberSelection(m.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', flex: 1 }}
                  >
                    <div
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 6,
                        border: `2px solid ${item.selected ? 'var(--primary)' : 'var(--border-subtle)'}`,
                        background: item.selected ? 'var(--primary)' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#FFFFFF'
                      }}
                    >
                      {item.selected && <Check size={14} strokeWidth={3} />}
                    </div>
                    <div>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {m.name}
                      </span>
                      {m.id === user?.id && (
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 4 }}>
                          (You)
                        </span>
                      )}
                    </div>
                  </div>

                  {splitMode === 'CUSTOM' ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>₹</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        pattern="[0-9]*[.]?[0-9]*"
                        autoComplete="off"
                        disabled={!item.selected}
                        value={item.amount}
                        onChange={(e) => handleCustomAmountChange(m.id, e.target.value)}
                        placeholder="0.00"
                        style={{
                          width: 80,
                          height: 32,
                          borderRadius: 8,
                          border: '1px solid var(--border-subtle)',
                          padding: '0 8px',
                          fontSize: 13,
                          fontWeight: 700,
                          textAlign: 'right',
                          background: item.selected ? 'var(--bg-card)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                          outline: 'none'
                        }}
                      />
                    </div>
                  ) : (
                    <div style={{ fontSize: 13, fontWeight: 700, color: item.selected ? 'var(--primary)' : 'var(--text-tertiary)' }}>
                      ₹{parseFloat(item.amount || '0').toFixed(2)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="btn-primary"
          aria-busy={isSubmitting} disabled={isSubmitting}
          style={{ width: '100%', marginTop: 4 }}
        >
          {isSubmitting ? 'Recording Expense...' : 'Record Expense'}
        </button>
      </form>

      {/* PhonePe Ripple Success Animation Modal */}
      {successData && (
        <SuccessAnimationModal
          isOpen={true}
          onClose={() => {
            setSuccessData(null);
            onClose();
            onExpenseAdded();
          }}
          amount={successData.amount}
          title={successData.title}
          referenceId={successData.refId}
          type="SUCCESS"
        />
      )}
    </BottomSheet>
  );
};
