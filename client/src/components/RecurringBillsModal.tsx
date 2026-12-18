import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import { BottomSheet } from './BottomSheet';
import { AppLoader } from './AppLoader';
import {
  CalendarClock,
  Plus,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  Zap,
  ArrowRight,
  Sparkles,
  Send
} from 'lucide-react';
import { CategoryIconBadge } from '../utils/categoryIcons';
import { ReachableSelect, ReachableOption } from './ReachableSelect';

export interface RecurringBillsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExpenseCreated?: () => void;
}

export const RecurringBillsModal: React.FC<RecurringBillsModalProps> = ({
  isOpen,
  onClose,
  onExpenseCreated
}) => {
  const { user, members } = useAuth();
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonthStr, setCurrentMonthStr] = useState('');
  const [postingId, setPostingId] = useState<number | null>(null);
  const [notification, setNotification] = useState<{ msg: string; isError?: boolean } | null>(null);

  // Add bill form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDay, setNewDay] = useState('1');
  const [newPayerId, setNewPayerId] = useState<string>(String(user?.id || ''));
  const [newCategoryId, setNewCategoryId] = useState('1');
  const [categories, setCategories] = useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const showToast = (msg: string, isError = false) => {
    setNotification({ msg, isError });
    setTimeout(() => setNotification(null), 3500);
  };

  const loadBills = async () => {
    try {
      setLoading(true);
      const res = await api.getRecurringBills();
      if (res.success) {
        setBills(res.bills || []);
        setCurrentMonthStr(res.currentMonthStr || '');
      }
    } catch (err) {
      console.error('Failed to load recurring bills:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const res = await api.getCategories();
      if (res.success && res.categories) {
        setCategories(res.categories);
      }
    } catch (e) {}
  };

  useEffect(() => {
    if (isOpen) {
      loadBills();
      loadCategories();
    }
  }, [isOpen]);

  const handlePostNow = async (bill: any) => {
    try {
      setPostingId(bill.id);
      const res = await api.postRecurringBillNow(bill.id);
      if (res.success) {
        showToast(res.message || `Posted "${bill.title}" to ledger!`);
        loadBills();
        if (onExpenseCreated) onExpenseCreated();
      } else {
        showToast(res.message || 'Failed to post bill.', true);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to post bill.', true);
    } finally {
      setPostingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this recurring bill?')) return;
    try {
      await api.deleteRecurringBill(id);
      showToast('Recurring bill deleted.');
      loadBills();
    } catch (err: any) {
      showToast('Failed to delete.', true);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAmount) {
      showToast('Title and amount are required.', true);
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await api.createRecurringBill({
        title: newTitle.trim(),
        amount: parseFloat(newAmount),
        dayOfMonth: parseInt(newDay, 10) || 1,
        paidByUserId: parseInt(newPayerId, 10) || user?.id,
        categoryId: parseInt(newCategoryId, 10) || undefined
      });

      if (res.success) {
        showToast('Recurring bill created!');
        setShowAddForm(false);
        setNewTitle('');
        setNewAmount('');
        setNewDay('1');
        loadBills();
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to create bill.', true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const memberOptions: ReachableOption[] = (members || []).map((m: any) => ({
    value: String(m.id),
    label: `${m.name} ${m.id === user?.id ? '(You)' : ''}`
  }));

  const categoryOptions: ReachableOption[] = categories.map((c: any) => ({
    value: String(c.id),
    label: c.name
  }));

  const dayOptions: ReachableOption[] = Array.from({ length: 31 }, (_, i) => ({
    value: String(i + 1),
    label: `${i + 1}${getOrdinalSuffix(i + 1)} of every month`
  }));

  function getOrdinalSuffix(n: number) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Recurring Bills & Rent Radar"
      subtitle="Standing monthly rent, cook, Wi-Fi & subscriptions auto-scheduler"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {notification && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: notification.isError ? 'var(--error-bg)' : 'var(--success-bg)',
              color: notification.isError ? 'var(--error-text)' : 'var(--success-text)',
              fontSize: 13,
              fontWeight: 600
            }}
          >
            {notification.msg}
          </div>
        )}

        {/* Header Action Button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
            Active Standing Bills ({bills.length})
          </span>
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="btn-primary"
            style={{ minHeight: 34, padding: '0 12px', fontSize: 12, gap: 4 }}
          >
            <Plus size={14} />
            <span>{showAddForm ? 'Close Form' : '+ Add Standing Bill'}</span>
          </button>
        </div>

        {/* Create Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreate}
            style={{
              background: 'var(--bg-app)',
              padding: 14,
              borderRadius: 14,
              border: '1.5px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              Add Monthly Recurring Bill
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Bill Title</label>
              <input
                type="text"
                className="input-control"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. House Rent 2nd Floor, Cook Salary, ACT Fibernet"
                required
              />
            </div>

            <div className="date-field-grid">
              <div className="input-group">
                <label className="input-label" style={{ fontSize: 11 }}>Monthly Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input-control"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  placeholder="24000"
                  required
                />
              </div>

              <div className="input-group">
                <ReachableSelect
                  label="Day of Month"
                  title="Select Bill Due Day"
                  value={newDay}
                  onChange={(val) => setNewDay(val)}
                  options={dayOptions}
                  placeholder="1st of month"
                />
              </div>
            </div>

            <div className="date-field-grid">
              <div className="input-group">
                <ReachableSelect
                  label="Default Payer"
                  title="Who usually pays this bill?"
                  value={newPayerId}
                  onChange={(val) => setNewPayerId(val)}
                  options={memberOptions}
                  placeholder="Select payer"
                />
              </div>

              <div className="input-group">
                <ReachableSelect
                  label="Category"
                  title="Bill Category"
                  value={newCategoryId}
                  onChange={(val) => setNewCategoryId(val)}
                  options={categoryOptions}
                  placeholder="Select category"
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary"
              aria-busy={isSubmitting} disabled={isSubmitting}
              style={{ width: '100%', minHeight: 40, marginTop: 4, fontSize: 13 }}
            >
              {isSubmitting ? 'Saving...' : 'Save Standing Bill'}
            </button>
          </form>
        )}

        {/* Bills List */}
        {loading ? (
          <AppLoader message="Retrieving standing bills..." compact />
        ) : bills.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-secondary)' }}>
            <CalendarClock size={36} color="var(--text-tertiary)" style={{ margin: '0 auto 8px auto' }} />
            <p style={{ fontSize: 13 }}>No recurring bills added yet.</p>
            <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
              Set up monthly rent, Wi-Fi, or cook salaries to auto-post them each month.
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {bills.map((bill) => {
              const isPosted = bill.isPostedThisMonth;
              const isDueToday = bill.status === 'DUE_TODAY';
              const isOverdue = bill.status === 'OVERDUE';
              const isPosting = postingId === bill.id;

              return (
                <div
                  key={bill.id}
                  style={{
                    background: 'var(--bg-app)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 14,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <CategoryIconBadge categoryName={bill.categoryName || 'Household'} size={18} badgeSize={38} />
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {bill.title}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                          Due on {bill.dayOfMonth}{getOrdinalSuffix(bill.dayOfMonth)} of month • Paid by {bill.paidByUserName || 'Member'}
                        </div>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>
                        {formatCurrencyINR(bill.amount)}
                      </div>
                      <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>/ month</span>
                    </div>
                  </div>

                  {/* Status Banner & 1-Tap Post Action */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {isPosted ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#D1FAE5', color: '#059669', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 8 }}>
                          <CheckCircle2 size={12} />
                          <span>Posted for {currentMonthStr}</span>
                        </span>
                      ) : isDueToday ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#FEF3C7', color: '#D97706', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 8 }}>
                          <Zap size={12} />
                          <span>Due Today!</span>
                        </span>
                      ) : isOverdue ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#FEE2E2', color: '#EF4444', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 8 }}>
                          <AlertCircle size={12} />
                          <span>Unposted for this month</span>
                        </span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'var(--primary-subtle)', color: 'var(--primary)', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 8 }}>
                          <Clock size={12} />
                          <span>Due in {bill.daysUntilDue} days</span>
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {!isPosted && (
                        <button
                          type="button"
                          onClick={() => handlePostNow(bill)}
                          disabled={isPosting}
                          className="btn-primary"
                          style={{ minHeight: 32, padding: '0 10px', fontSize: 11.5, gap: 4 }}
                        >
                          <Send size={11} />
                          <span>{isPosting ? 'Posting...' : 'Post to Ledger'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(bill.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-tertiary)',
                          cursor: 'pointer',
                          padding: 6
                        }}
                        title="Delete bill"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
