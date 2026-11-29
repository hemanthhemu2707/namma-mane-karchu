import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Check, Trash2, ArrowRight } from 'lucide-react';
import { formatCurrencyINR } from '@family-expense-tracker/shared';

interface SuccessAnimationModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  amount?: number;
  type?: 'SUCCESS' | 'DELETE' | 'UPDATE';
  referenceId?: number | string;
}

export const SuccessAnimationModal: React.FC<SuccessAnimationModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  amount,
  type = 'SUCCESS',
  referenceId
}) => {
  useEffect(() => {
    if (isOpen) {
      if (type === 'SUCCESS' || type === 'UPDATE') {
        try {
          confetti({
            particleCount: 60,
            spread: 70,
            origin: { y: 0.65 },
            colors: ['#10B981', '#5F259F', '#F59E0B', '#3B82F6']
          });
        } catch (e) {}
      }

      // Auto dismiss after 3.5 seconds if user doesn't click Done
      const timer = setTimeout(() => {
        onClose();
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isDelete = type === 'DELETE';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'rgba(17, 24, 39, 0.7)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        animation: 'overlayFadeIn 0.2s ease-out forwards'
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--bg-card)',
          borderRadius: 24,
          padding: '28px 24px',
          width: '100%',
          maxWidth: 380,
          textAlign: 'center',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25)',
          border: '1px solid var(--border-subtle)',
          animation: 'scaleUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}
      >
        {/* Animated PhonePe Concentric Waves & Checkmark */}
        <div style={{ position: 'relative', width: 90, height: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
          {/* Outer Pulsing Wave Ring */}
          <div
            style={{
              position: 'absolute',
              width: 86,
              height: 86,
              borderRadius: '50%',
              background: isDelete ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)',
              animation: 'rippleWave 1.8s infinite cubic-bezier(0.4, 0, 0.2, 1)'
            }}
          />

          {/* Middle Wave Ring */}
          <div
            style={{
              position: 'absolute',
              width: 76,
              height: 76,
              borderRadius: '50%',
              background: isDelete ? 'rgba(239, 68, 68, 0.35)' : 'rgba(16, 185, 129, 0.35)',
              animation: 'rippleWave 1.8s infinite 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
            }}
          />

          {/* Core Circle */}
          <div
            style={{
              position: 'relative',
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: isDelete
                ? 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)'
                : 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: isDelete
                ? '0 8px 24px rgba(239, 68, 68, 0.4)'
                : '0 8px 24px rgba(16, 185, 129, 0.4)',
              animation: 'bounceIn 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
            }}
          >
            {isDelete ? (
              <Trash2 size={30} strokeWidth={2.5} />
            ) : (
              <Check size={36} strokeWidth={3} />
            )}
          </div>
        </div>

        {/* Amount Display */}
        {amount !== undefined && (
          <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.5px', marginBottom: 4 }}>
            {formatCurrencyINR(amount)}
          </div>
        )}

        {/* Title */}
        <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
          {title}
        </h3>

        {/* Subtitle */}
        {subtitle && (
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.4, marginBottom: 16 }}>
            {subtitle}
          </p>
        )}

        {/* Reference Code Badge */}
        {referenceId && (
          <div style={{ background: 'var(--bg-app)', padding: '6px 12px', borderRadius: 20, fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 18, border: '1px solid var(--border-subtle)' }}>
            Txn ID #{referenceId} • Verified Record
          </div>
        )}

        {/* Done Button */}
        <button
          onClick={onClose}
          className="btn-primary"
          style={{
            width: '100%',
            minHeight: 46,
            background: isDelete ? 'var(--error)' : 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
            boxShadow: isDelete ? '0 4px 14px rgba(239, 68, 68, 0.3)' : '0 4px 14px rgba(16, 185, 129, 0.3)'
          }}
        >
          <span>Done</span>
          <ArrowRight size={16} />
        </button>
      </div>

      <style>{`
        @keyframes rippleWave {
          0% { transform: scale(0.85); opacity: 0.8; }
          100% { transform: scale(1.35); opacity: 0; }
        }
        @keyframes scaleUp {
          from { transform: scale(0.92); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        @keyframes bounceIn {
          0% { transform: scale(0.4); opacity: 0; }
          70% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
};
