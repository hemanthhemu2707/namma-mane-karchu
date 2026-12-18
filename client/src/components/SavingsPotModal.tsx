import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import { BottomSheet } from './BottomSheet';
import { AppLoader } from './AppLoader';
import {
  Coins,
  Plus,
  Trophy,
  ArrowRight,
  Sparkles,
  Users,
  CheckCircle2,
  Trash2
} from 'lucide-react';

export interface SavingsPotModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SavingsPotModal: React.FC<SavingsPotModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const [pots, setPots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ msg: string; isError?: boolean } | null>(null);

  // Forms
  const [showAddPot, setShowAddPot] = useState(false);
  const [newPotName, setNewPotName] = useState('');
  const [newTargetAmount, setNewTargetAmount] = useState('');
  const [newPotDesc, setNewPotDesc] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Contribute state
  const [contributePot, setContributePot] = useState<any | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribNotes, setContribNotes] = useState('');
  const [isContributing, setIsContributing] = useState(false);

  const showToast = (msg: string, isError = false) => {
    setNotification({ msg, isError });
    setTimeout(() => setNotification(null), 3500);
  };

  const loadPots = async () => {
    try {
      setLoading(true);
      const res = await api.getSavingsPots();
      if (res.success) {
        setPots(res.pots || []);
      }
    } catch (err) {
      console.error('Failed to load savings pots:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadPots();
    }
  }, [isOpen]);

  const handleCreatePot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPotName.trim() || !newTargetAmount) {
      showToast('Pot name and target amount are required.', true);
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await api.createSavingsPot({
        name: newPotName.trim(),
        targetAmount: parseFloat(newTargetAmount),
        description: newPotDesc.trim() || undefined
      });

      if (res.success) {
        showToast(res.message || 'Savings pot created!');
        setShowAddPot(false);
        setNewPotName('');
        setNewTargetAmount('');
        setNewPotDesc('');
        loadPots();
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to create pot.', true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributePot || !contribAmount) return;

    try {
      setIsContributing(true);
      const res = await api.contributeToSavingsPot(contributePot.id, {
        amount: parseFloat(contribAmount),
        notes: contribNotes.trim() || undefined
      });

      if (res.success) {
        showToast(res.message || 'Contribution added!');
        setContributePot(null);
        setContribAmount('');
        setContribNotes('');
        loadPots();
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to record contribution.', true);
    } finally {
      setIsContributing(false);
    }
  };

  const handleDeletePot = async (id: number) => {
    if (!window.confirm('Delete this savings pot?')) return;
    try {
      await api.deleteSavingsPot(id);
      showToast('Savings pot deleted.');
      loadPots();
    } catch (err) {
      showToast('Failed to delete.', true);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Household Gullak & Savings Pot"
      subtitle="Save collectively for security deposits, appliance purchases, or events"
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

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
            Household Pots ({pots.length})
          </span>
          <button
            type="button"
            onClick={() => setShowAddPot(!showAddPot)}
            className="btn-primary"
            style={{ minHeight: 34, padding: '0 12px', fontSize: 12, gap: 4 }}
          >
            <Plus size={14} />
            <span>{showAddPot ? 'Close' : '+ New Savings Pot'}</span>
          </button>
        </div>

        {/* Create Pot Form */}
        {showAddPot && (
          <form
            onSubmit={handleCreatePot}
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
              Create Collective Savings Goal
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Pot / Goal Name</label>
              <input
                type="text"
                className="input-control"
                value={newPotName}
                onChange={(e) => setNewPotName(e.target.value)}
                placeholder="e.g. Washing Machine Fund, Security Deposit Reserve"
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Target Amount (₹)</label>
              <input
                type="number"
                step="100"
                className="input-control"
                value={newTargetAmount}
                onChange={(e) => setNewTargetAmount(e.target.value)}
                placeholder="20000"
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Description / Purpose (Optional)</label>
              <input
                type="text"
                className="input-control"
                value={newPotDesc}
                onChange={(e) => setNewPotDesc(e.target.value)}
                placeholder="What will this collective pot be used for?"
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              aria-busy={isSubmitting} disabled={isSubmitting}
              style={{ width: '100%', minHeight: 40, marginTop: 4, fontSize: 13 }}
            >
              {isSubmitting ? 'Creating Pot...' : 'Create Savings Pot'}
            </button>
          </form>
        )}

        {/* Contribute Form Bottom Sheet / Sub-modal */}
        {contributePot && (
          <form
            onSubmit={handleContribute}
            style={{
              background: 'linear-gradient(135deg, rgba(213, 72, 16, 0.1) 0%, rgba(213, 72, 16, 0.1) 100%)',
              border: '1.5px solid var(--primary)',
              padding: 14,
              borderRadius: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                Contribute to "{contributePot.name}"
              </div>
              <button
                type="button"
                onClick={() => setContributePot(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 12 }}
              >
                Cancel
              </button>
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Contribution Amount (₹)</label>
              <input
                type="number"
                step="50"
                className="input-control"
                value={contribAmount}
                onChange={(e) => setContribAmount(e.target.value)}
                placeholder="e.g. 1000"
                required
                autoFocus
              />
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Note (Optional)</label>
              <input
                type="text"
                className="input-control"
                value={contribNotes}
                onChange={(e) => setContribNotes(e.target.value)}
                placeholder="e.g. Nov contribution"
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={isContributing}
              style={{ width: '100%', minHeight: 40, fontSize: 13 }}
            >
              {isContributing ? 'Saving...' : 'Add Contribution'}
            </button>
          </form>
        )}

        {/* Pots List */}
        {loading ? (
          <AppLoader message="Retrieving savings pots..." compact />
        ) : pots.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-secondary)' }}>
            <Coins size={36} color="var(--text-tertiary)" style={{ margin: '0 auto 8px auto' }} />
            <p style={{ fontSize: 13 }}>No savings pots created yet.</p>
            <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
              Create a Gullak to save collectively with your roommates for big purchases.
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {pots.map((pot) => {
              const isDone = pot.isAchieved;

              return (
                <div
                  key={pot.id}
                  style={{
                    background: 'var(--bg-app)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 16,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 18 }}>🐷</span>
                        <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                          {pot.name}
                        </h4>
                        {isDone && (
                          <span style={{ background: '#D1FAE5', color: '#059669', fontSize: 10, fontWeight: 800, padding: '2px 6px', borderRadius: 6 }}>
                            GOAL REACHED! 🎉
                          </span>
                        )}
                      </div>
                      {pot.description && (
                        <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
                          {pot.description}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeletePot(pot.id)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 4 }}
                      title="Delete pot"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  {/* Progress Bar & Amounts */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Collected: <strong style={{ color: 'var(--primary)', fontSize: 15 }}>{formatCurrencyINR(pot.collectedAmount)}</strong>
                      </span>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Target: <strong style={{ color: 'var(--text-primary)' }}>{formatCurrencyINR(pot.targetAmount)}</strong>
                      </span>
                    </div>

                    <div style={{ width: '100%', height: 8, background: 'var(--bg-card)', borderRadius: 4, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${pot.progressPercentage}%`,
                          height: '100%',
                          background: isDone
                            ? 'linear-gradient(90deg, #10B981 0%, #059669 100%)'
                            : 'linear-gradient(90deg, var(--primary) 0%, #A855F7 100%)',
                          borderRadius: 4
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
                      <span>{pot.progressPercentage}% completed</span>
                      <span>{formatCurrencyINR(pot.remainingAmount)} remaining</span>
                    </div>
                  </div>

                  {/* Actions & Recent Contributors */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {pot.contributionsCount} {pot.contributionsCount === 1 ? 'contribution' : 'contributions'}
                    </div>

                    <button
                      type="button"
                      onClick={() => setContributePot(pot)}
                      className="btn-primary"
                      style={{ minHeight: 32, padding: '0 12px', fontSize: 12, gap: 4 }}
                    >
                      <Coins size={13} />
                      <span>+ Add Money</span>
                    </button>
                  </div>

                  {/* Recent contributions pills */}
                  {pot.contributions && pot.contributions.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
                      {pot.contributions.slice(0, 4).map((c: any) => (
                        <div
                          key={c.id}
                          style={{
                            background: 'var(--bg-card)',
                            padding: '4px 8px',
                            borderRadius: 8,
                            fontSize: 10.5,
                            color: 'var(--text-secondary)',
                            whiteSpace: 'nowrap',
                            border: '1px solid var(--border-subtle)'
                          }}
                        >
                          <strong>{c.userName}</strong>: +₹{c.amount}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
