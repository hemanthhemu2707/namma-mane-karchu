import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { BottomSheet } from './BottomSheet';
import { calculateEqualSplits } from '@family-expense-tracker/shared';
import { AlertCircle, Check, Users } from 'lucide-react';
import { ReachableSelect, ReachableOption } from './ReachableSelect';
import { CategoryIconBadge } from '../utils/categoryIcons';

interface EditExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  expense: any;
  onExpenseUpdated: (data: { amount: number; title: string; id: number }) => void;
}

export const EditExpenseModal: React.FC<EditExpenseModalProps> = ({
  isOpen,
  onClose,
  expense,
  onExpenseUpdated
}) => {
  const { user, members } = useAuth();
  // Available members: all active members + historic participants if already in this expense
  const availableMembers = useMemo(() => {
    const existingSplitIds = new Set((expense?.splits || []).map((s: any) => s.userId));
    if (expense?.userId) existingSplitIds.add(expense.userId);
    return members.filter((m) => (m.isActive !== false && (m.isActive as any) !== 0) || existingSplitIds.has(m.id));
  }, [members, expense]);

  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [amount, setAmount] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [date, setDate] = useState<string>('');
  const [paidByUserId, setPaidByUserId] = useState<number>(0);
  const [splitMode, setSplitMode] = useState<'EQUAL' | 'CUSTOM'>('EQUAL');
  const [customSplits, setCustomSplits] = useState<Record<number, { selected: boolean; amount: string }>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load categories
  useEffect(() => {
    api.getCategories()
      .then((res) => {
        if (res.categories && res.categories.length > 0) {
          setCategories(res.categories);
        }
      })
      .catch(console.error);
  }, []);

  // Pre-fill form from inspected expense
  useEffect(() => {
    if (isOpen && expense) {
      setAmount(parseFloat(expense.price || 0).toString());
      setName(expense.name || '');
      setCategoryId(expense.categoryId || null);
      setDate(
        expense.date
          ? new Date(expense.date).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0]
      );
      setPaidByUserId(expense.userId || user?.id || 0);

      // Pre-fill splits
      const splitMap: Record<number, { selected: boolean; amount: string }> = {};
      const existingSplits = expense.splits || [];
      
      members.forEach((m) => {
        const found = existingSplits.find((s: any) => s.userId === m.id);
        if (found) {
          splitMap[m.id] = { selected: true, amount: parseFloat(found.amount).toFixed(2) };
        } else {
          splitMap[m.id] = { selected: false, amount: '' };
        }
      });

      setCustomSplits(splitMap);
      setErrorMsg(null);
    }
  }, [isOpen, expense, members, user]);

  // Recalculate equal shares when amount or split selection changes in EQUAL mode
  useEffect(() => {
    const parsedAmount = parseFloat(amount);
    if (!isNaN(parsedAmount) && parsedAmount > 0 && splitMode === 'EQUAL') {
      const activeIds = Object.entries(customSplits)
        .filter(([_, item]) => item.selected)
        .map(([uid]) => Number(uid));

      if (activeIds.length > 0) {
        const calculated = calculateEqualSplits(parsedAmount, activeIds);
        const updated = { ...customSplits };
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
    const targetMember = members.find((m) => m.id === memberId);
    const curr = customSplits[memberId] || { selected: false, amount: '' };
    // Prevent selecting inactive members if not already part of this historic expense
    const originalSplitIds = new Set((expense?.splits || []).map((s: any) => s.userId));
    if (!curr.selected && targetMember && targetMember.isActive === false && !originalSplitIds.has(memberId)) {
      setErrorMsg('Cannot add inactive members to expense splits.');
      return;
    }

    const updated = { ...customSplits };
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

  // Numerical-only keyboard & sanitization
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
    return availableMembers.map((m) => ({
      value: m.id,
      label: `${m.name} ${m.id === user?.id ? '(You)' : ''} ${m.isActive === false ? '(Inactive)' : ''}`.trim(),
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Please enter a valid expense amount.');
      return;
    }
    if (!name.trim()) {
      setErrorMsg('Please enter an expense title.');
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
        if (Math.abs(totalSplitAmount - parsedAmount) > 0.05) {
          setErrorMsg(
            `Sum of custom splits (₹${totalSplitAmount.toFixed(2)}) must equal total amount (₹${parsedAmount.toFixed(2)}).`
          );
          setIsSubmitting(false);
          return;
        }
      } else {
        const activeIds = selectedMembers.map(([uid]) => Number(uid));
        finalSplits = calculateEqualSplits(parsedAmount, activeIds);
      }

      const res = await api.updateExpense(expense.id, {
        amount: parsedAmount,
        name: name.trim(),
        categoryId,
        date,
        paidByUserId,
        splits: finalSplits
      });

      if (res.success) {
        onExpenseUpdated({
          amount: parsedAmount,
          title: name.trim(),
          id: expense.id
        });
        onClose();
      } else {
        setErrorMsg(res.message || 'Failed to update expense.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update expense.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Expense"
      subtitle={`Editing transaction #${expense?.id} • Only creator/admin`}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {errorMsg && (
          <div
            style={{
              background: 'var(--error-bg)',
              color: 'var(--error-text)',
              padding: 12,
              borderRadius: 12,
              fontSize: 13,
              border: '1px solid var(--error-border)',
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Big Currency Display (Numerical Keyboard Only) */}
        <div
          style={{
            background: 'var(--bg-app)',
            borderRadius: 'var(--radius-xl)',
            padding: '18px 20px',
            textAlign: 'center',
            border: '1.5px solid var(--border-subtle)'
          }}
        >
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
            Expense Amount (INR)
          </span>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4 }}>
            <span style={{ fontSize: 32, fontWeight: 700, color: 'var(--primary)' }}>₹</span>
            <input
              type="text"
              inputMode="decimal"
              pattern="[0-9]*[.]?[0-9]*"
              autoComplete="off"
              value={amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              onKeyDown={handleAmountKeyDown}
              placeholder="0.00"
              style={{
                fontSize: 34,
                fontWeight: 800,
                color: 'var(--text-primary)',
                border: 'none',
                background: 'transparent',
                outline: 'none',
                width: '180px',
                textAlign: 'left'
              }}
              autoFocus
            />
          </div>
        </div>

        {/* Expense Title */}
        <div className="input-group">
          <label className="input-label">Expense Title / Description</label>
          <input
            type="text"
            className="input-control"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Weekly Groceries at DMart"
            required
          />
        </div>

        {/* Reachable Category & Expense Date */}
        <div className="date-field-grid">
          <ReachableSelect
            label="Category"
            title="Select Category"
            value={categoryId}
            onChange={(val) => setCategoryId(Number(val))}
            options={categoryOptions}
            placeholder="Select category"
            searchable
          />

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
        </div>

        {/* Reachable Paid By Dropdown */}
        <ReachableSelect
          label="Who Paid?"
          title="Select Payer"
          value={paidByUserId}
          onChange={(val) => setPaidByUserId(Number(val))}
          options={memberOptions}
          placeholder="Select who paid"
        />

        {/* Split Distribution Mode with iOS Segmented Control */}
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

          {/* Members Split List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {availableMembers.map((m) => {
              const item = customSplits[m.id] || { selected: false, amount: '' };
              const isInactive = m.isActive === false;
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
                    opacity: isInactive && !item.selected ? 0.6 : 1,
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {m.name}
                      </span>
                      {m.id === user?.id && (
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          (You)
                        </span>
                      )}
                      {isInactive && (
                        <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, background: 'rgba(239, 68, 68, 0.15)', color: '#EF4444', fontWeight: 600 }}>
                          Inactive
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
                          padding: '0 8px',
                          borderRadius: 8,
                          border: '1px solid var(--border-subtle)',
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

        {/* Buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10, marginTop: 4 }}>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Saving Changes...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
