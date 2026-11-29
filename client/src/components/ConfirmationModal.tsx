import React from 'react';
import { AlertTriangle, Trash2, RefreshCw, CheckCircle2, X } from 'lucide-react';

export interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info' | 'primary';
  isLoading?: boolean;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'danger',
  isLoading = false
}) => {
  if (!isOpen) return null;

  const getIcon = () => {
    switch (type) {
      case 'danger':
        return <Trash2 size={24} color="#FA3E54" />;
      case 'warning':
        return <AlertTriangle size={24} color="#FF9800" />;
      case 'info':
      case 'primary':
      default:
        return <RefreshCw size={24} color="var(--primary)" />;
    }
  };

  const getIconBg = () => {
    switch (type) {
      case 'danger':
        return 'rgba(250, 62, 84, 0.15)';
      case 'warning':
        return 'rgba(255, 152, 0, 0.15)';
      case 'info':
      case 'primary':
      default:
        return 'var(--primary-subtle)';
    }
  };

  const getConfirmBtnStyle = (): React.CSSProperties => {
    if (type === 'danger') {
      return {
        background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
        color: '#FFFFFF',
        boxShadow: '0 4px 14px rgba(239, 68, 68, 0.3)'
      };
    }
    return {};
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(11, 7, 26, 0.72)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'overlayFadeIn 0.2s ease-out forwards'
      }}
      onClick={onClose}
    >
      <div
        className="fintech-card"
        style={{
          width: '100%',
          maxWidth: 400,
          background: 'var(--bg-card)',
          borderRadius: 24,
          border: '1px solid var(--border-subtle)',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          boxShadow: '0 20px 48px rgba(0, 0, 0, 0.45)',
          animation: 'cardSlideUpFade 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glowing Icon Squircle */}
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 18,
            background: getIconBg(),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16
          }}
        >
          {getIcon()}
        </div>

        {/* Title */}
        <h3
          style={{
            fontSize: 18,
            fontWeight: 700,
            color: 'var(--text-primary)',
            margin: '0 0 8px 0',
            letterSpacing: '-0.3px'
          }}
        >
          {title}
        </h3>

        {/* Message */}
        <p
          style={{
            fontSize: 13.5,
            color: 'var(--text-secondary)',
            margin: '0 0 24px 0',
            lineHeight: 1.5
          }}
        >
          {message}
        </p>

        {/* Action Buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: '100%' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
            disabled={isLoading}
            style={{ minHeight: 46, borderRadius: 14, fontWeight: 600, fontSize: 14 }}
          >
            {cancelText}
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={onConfirm}
            disabled={isLoading}
            style={{
              minHeight: 46,
              borderRadius: 14,
              fontWeight: 700,
              fontSize: 14,
              ...getConfirmBtnStyle()
            }}
          >
            {isLoading ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <RefreshCw size={15} className="spin-animation" /> Processing...
              </span>
            ) : (
              confirmText
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
