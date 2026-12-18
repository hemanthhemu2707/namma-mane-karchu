import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import { BottomSheet } from './BottomSheet';
import { AppLoader } from './AppLoader';
import {
  Compass,
  Plus,
  Calendar,
  MapPin,
  CheckCircle2,
  Trash2,
  Receipt,
  ArrowRight
} from 'lucide-react';

export interface TripsEventsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTripFilter?: (tripId: number, tripTitle: string) => void;
}

export const TripsEventsModal: React.FC<TripsEventsModalProps> = ({
  isOpen,
  onClose,
  onSelectTripFilter
}) => {
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ msg: string; isError?: boolean } | null>(null);

  // Create form
  const [showAddTrip, setShowAddTrip] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDestination, setNewDestination] = useState('');
  const [newStartDate, setNewStartDate] = useState('');
  const [newEndDate, setNewEndDate] = useState('');
  const [newBudget, setNewBudget] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Inspected trip details
  const [inspectedTrip, setInspectedTrip] = useState<any | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const showToast = (msg: string, isError = false) => {
    setNotification({ msg, isError });
    setTimeout(() => setNotification(null), 3500);
  };

  const loadTrips = async () => {
    try {
      setLoading(true);
      const res = await api.getTrips();
      if (res.success) {
        setTrips(res.trips || []);
      }
    } catch (err) {
      console.error('Failed to load trips:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadTrips();
    }
  }, [isOpen]);

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      showToast('Trip / Event title is required.', true);
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await api.createTrip({
        title: newTitle.trim(),
        destination: newDestination.trim() || undefined,
        startDate: newStartDate || undefined,
        endDate: newEndDate || undefined,
        budget: parseFloat(newBudget) || undefined
      });

      if (res.success) {
        showToast(res.message || 'Trip created!');
        setShowAddTrip(false);
        setNewTitle('');
        setNewDestination('');
        setNewStartDate('');
        setNewEndDate('');
        setNewBudget('');
        loadTrips();
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to create trip.', true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewDetails = async (tripId: number) => {
    try {
      setDetailsLoading(true);
      const res = await api.getTripDetails(tripId);
      if (res.success && res.trip) {
        setInspectedTrip(res.trip);
      }
    } catch (err) {
      showToast('Failed to load trip details.', true);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleSettleTrip = async (tripId: number) => {
    try {
      const res = await api.settleTrip(tripId);
      if (res.success) {
        showToast('Trip marked as fully settled!');
        if (inspectedTrip && inspectedTrip.id === tripId) {
          setInspectedTrip({ ...inspectedTrip, isSettled: true });
        }
        loadTrips();
      }
    } catch (err) {
      showToast('Failed to settle trip.', true);
    }
  };

  const handleDeleteTrip = async (tripId: number) => {
    if (!window.confirm('Delete this trip? Expenses will remain in the household ledger.')) return;
    try {
      await api.deleteTrip(tripId);
      showToast('Trip removed.');
      if (inspectedTrip && inspectedTrip.id === tripId) {
        setInspectedTrip(null);
      }
      loadTrips();
    } catch (err) {
      showToast('Failed to delete.', true);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Trips & Events Sub-Ledger"
      subtitle="Keep weekend outings, vacations & festival expenses separated from home rent"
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
            Household Trips & Events ({trips.length})
          </span>
          <button
            type="button"
            onClick={() => setShowAddTrip(!showAddTrip)}
            className="btn-primary"
            style={{ minHeight: 34, padding: '0 12px', fontSize: 12, gap: 4 }}
          >
            <Plus size={14} />
            <span>{showAddTrip ? 'Close' : '+ New Trip / Event'}</span>
          </button>
        </div>

        {/* Create Trip Form */}
        {showAddTrip && (
          <form
            onSubmit={handleCreateTrip}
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
              Create Trip / Event Sub-Ledger
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Trip / Event Title</label>
              <input
                type="text"
                className="input-control"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Coorg Weekend Trip, Diwali Feast 2026"
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Destination / Venue (Optional)</label>
              <input
                type="text"
                className="input-control"
                value={newDestination}
                onChange={(e) => setNewDestination(e.target.value)}
                placeholder="e.g. Madikeri, Home Terrace"
              />
            </div>

            <div className="date-field-grid">
              <div className="input-group">
                <label className="input-label" style={{ fontSize: 11 }}>Start Date</label>
                <input
                  type="date"
                  className="input-control"
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                />
              </div>

              <div className="input-group">
                <label className="input-label" style={{ fontSize: 11 }}>End Date</label>
                <input
                  type="date"
                  className="input-control"
                  value={newEndDate}
                  onChange={(e) => setNewEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Budget Target (₹) (Optional)</label>
              <input
                type="number"
                step="500"
                className="input-control"
                value={newBudget}
                onChange={(e) => setNewBudget(e.target.value)}
                placeholder="e.g. 15000"
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              aria-busy={isSubmitting} disabled={isSubmitting}
              style={{ width: '100%', minHeight: 40, marginTop: 4, fontSize: 13 }}
            >
              {isSubmitting ? 'Creating Trip...' : 'Create Sub-Ledger'}
            </button>
          </form>
        )}

        {/* Inspected Trip Details Overlay */}
        {inspectedTrip && (
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(213, 72, 16, 0.1) 0%, rgba(59, 130, 246, 0.1) 100%)',
              border: '1.5px solid var(--primary)',
              padding: 16,
              borderRadius: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase' }}>
                  Trip Sub-Ledger Details
                </span>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', margin: '2px 0 0 0' }}>
                  {inspectedTrip.title}
                </h3>
                {inspectedTrip.destination && (
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <MapPin size={12} /> {inspectedTrip.destination}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setInspectedTrip(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}
              >
                Close ✕
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', background: 'var(--bg-card)', padding: '10px 14px', borderRadius: 12 }}>
              <div>
                <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Total Spent</span>
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>
                  {formatCurrencyINR(inspectedTrip.totalSpent)}
                </div>
              </div>

              {inspectedTrip.budget > 0 && (
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Budget</span>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {formatCurrencyINR(inspectedTrip.budget)}
                  </div>
                </div>
              )}
            </div>

            {/* Expenses Tagged to Trip */}
            <div>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                Expenses in this Trip ({inspectedTrip.expenses?.length || 0})
              </span>

              {inspectedTrip.expenses && inspectedTrip.expenses.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 180, overflowY: 'auto' }}>
                  {inspectedTrip.expenses.map((e: any) => (
                    <div
                      key={e.id}
                      style={{
                        background: 'var(--bg-app)',
                        padding: '8px 10px',
                        borderRadius: 8,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--text-primary)' }}>{e.name}</strong>
                        <span style={{ display: 'block', fontSize: 10, color: 'var(--text-tertiary)' }}>
                          Paid by {e.paidByName} • {new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        </span>
                      </div>
                      <strong style={{ color: 'var(--text-primary)', fontSize: 13 }}>
                        {formatCurrencyINR(e.price)}
                      </strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: 12, textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)', background: 'var(--bg-card)', borderRadius: 10 }}>
                  No expenses tagged to this trip yet. Tag expenses when using "+ Add Expense".
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
              {!inspectedTrip.isSettled && (
                <button
                  type="button"
                  onClick={() => handleSettleTrip(inspectedTrip.id)}
                  className="btn-primary"
                  style={{ flex: 1, minHeight: 36, fontSize: 12 }}
                >
                  <CheckCircle2 size={14} />
                  <span>Mark Trip as Settled</span>
                </button>
              )}

              {onSelectTripFilter && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectTripFilter(inspectedTrip.id, inspectedTrip.title);
                    onClose();
                  }}
                  className="btn-secondary"
                  style={{ flex: 1, minHeight: 36, fontSize: 12 }}
                >
                  <Receipt size={14} />
                  <span>View in Ledger</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Trips List */}
        {loading ? (
          <AppLoader message="Retrieving trips & events..." compact />
        ) : trips.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-secondary)' }}>
            <Compass size={36} color="var(--text-tertiary)" style={{ margin: '0 auto 8px auto' }} />
            <p style={{ fontSize: 13 }}>No trips or events created yet.</p>
            <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
              Create an event for your next trip, outing, or party to track split costs separately.
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {trips.map((t) => (
              <div
                key={t.id}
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 18 }}>🏖️</span>
                      <strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>{t.title}</strong>
                      {t.isSettled && (
                        <span style={{ background: '#D1FAE5', color: '#059669', fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 6 }}>
                          Settled
                        </span>
                      )}
                    </div>

                    {t.destination && (
                      <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                        <MapPin size={11} /> {t.destination}
                      </span>
                    )}

                    {(t.startDate || t.endDate) && (
                      <span style={{ fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                        <Calendar size={11} />
                        {t.startDate ? new Date(t.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : ''}
                        {t.endDate ? ` – ${new Date(t.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}` : ''}
                      </span>
                    )}
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--primary)' }}>
                      {formatCurrencyINR(t.totalSpent)}
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {t.expenseCount} {t.expenseCount === 1 ? 'expense' : 'expenses'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                  <button
                    type="button"
                    onClick={() => handleViewDetails(t.id)}
                    style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 700, fontSize: 12, cursor: 'pointer', padding: 0 }}
                  >
                    View Details & Balances ›
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteTrip(t.id)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 4 }}
                    title="Delete trip"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
