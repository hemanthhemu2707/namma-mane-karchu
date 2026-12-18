import React, { useState, useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Copy,
  Check,
  Smartphone,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { formatCurrencyINR } from '@family-expense-tracker/shared';

export interface UpiPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  payeeName: string;
  payeeUpiId?: string;
  payeePhone?: string;
  amount: number;
  transactionNote?: string;
  onPaymentSuccess?: () => void;
}

export const UpiPaymentModal: React.FC<UpiPaymentModalProps> = ({
  isOpen,
  onClose,
  payeeName,
  payeeUpiId = '',
  payeePhone = '',
  amount,
  transactionNote = 'Namma Mane Settlement',
  onPaymentSuccess
}) => {
  const initialUpiId = useMemo(() => {
    if (payeeUpiId && payeeUpiId !== 'NA' && payeeUpiId.includes('@')) {
      return payeeUpiId.trim();
    }
    const cleanPhone = payeePhone.replace(/[^0-9]/g, '').slice(-10);
    if (cleanPhone.length === 10) {
      return `${cleanPhone}@ybl`;
    }
    return '';
  }, [payeeUpiId, payeePhone]);

  const [customUpiId, setCustomUpiId] = useState<string>(initialUpiId);
  const [copied, setCopied] = useState<boolean>(false);
  const [isEditingUpi, setIsEditingUpi] = useState<boolean>(!initialUpiId);

  // Sync initial upi when payee changes
  React.useEffect(() => {
    setCustomUpiId(initialUpiId);
    setIsEditingUpi(!initialUpiId);
  }, [initialUpiId]);

  if (!isOpen) return null;

  const activeUpiId = customUpiId.trim();

  // Generate dynamic standard UPI URI
  const upiUri = `upi://pay?pa=${encodeURIComponent(activeUpiId)}&pn=${encodeURIComponent(
    payeeName
  )}&am=${amount.toFixed(2)}&tn=${encodeURIComponent(transactionNote)}&cu=INR`;

  const phonepeUri = `phonepe://pay?pa=${encodeURIComponent(activeUpiId)}&pn=${encodeURIComponent(
    payeeName
  )}&am=${amount.toFixed(2)}&tn=${encodeURIComponent(transactionNote)}&cu=INR`;

  const gpayUri = `gpay://upi/pay?pa=${encodeURIComponent(activeUpiId)}&pn=${encodeURIComponent(
    payeeName
  )}&am=${amount.toFixed(2)}&tn=${encodeURIComponent(transactionNote)}&cu=INR`;

  const paytmUri = `paytmmp://pay?pa=${encodeURIComponent(activeUpiId)}&pn=${encodeURIComponent(
    payeeName
  )}&am=${amount.toFixed(2)}&tn=${encodeURIComponent(transactionNote)}&cu=INR`;

  const handleCopyUpi = () => {
    if (!activeUpiId) return;
    navigator.clipboard.writeText(activeUpiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleOpenApp = (uri: string) => {
    window.location.href = uri;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(11, 7, 26, 0.78)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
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
          maxWidth: 420,
          background: 'var(--bg-card)',
          borderRadius: 24,
          border: '1.5px solid var(--border-subtle)',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          boxShadow: '0 24px 56px rgba(0, 0, 0, 0.5)',
          animation: 'cardSlideUpFade 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
          maxHeight: '90vh',
          overflowY: 'auto'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                background: 'var(--primary-subtle)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Smartphone size={18} />
            </div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                Instant UPI Settle
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                Scan QR or tap to open UPI App
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              background: 'var(--bg-app)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Amount Header */}
        <div
          style={{
            background: 'var(--primary-subtle)',
            borderRadius: 16,
            padding: '12px 18px',
            width: '100%',
            marginBottom: 16,
            border: '1px solid var(--border-subtle)'
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
            Paying to <strong style={{ color: 'var(--text-primary)' }}>{payeeName}</strong>
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 800,
              color: 'var(--primary)',
              letterSpacing: '-0.5px',
              marginTop: 2
            }}
          >
            {formatCurrencyINR(amount)}
          </div>
        </div>

        {/* Dynamic High-Precision QR Code Card */}
        {activeUpiId ? (
          <div
            style={{
              background: '#FFFFFF',
              padding: 16,
              borderRadius: 20,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15)',
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 16
            }}
          >
            <QRCodeSVG
              value={upiUri}
              size={180}
              level="M"
              includeMargin={false}
            />
            <div
              style={{
                marginTop: 10,
                fontSize: 11,
                fontWeight: 700,
                color: '#4B5563',
                letterSpacing: '0.4px',
                display: 'flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              <ShieldCheck size={14} color="#10B981" />
              <span>BHIM UPI QR CODE</span>
            </div>
          </div>
        ) : (
          <div
            style={{
              background: 'var(--bg-app)',
              padding: '24px 16px',
              borderRadius: 16,
              border: '1px dashed var(--border-subtle)',
              width: '100%',
              marginBottom: 16,
              fontSize: 13,
              color: 'var(--text-secondary)'
            }}
          >
            Please provide a valid UPI ID for {payeeName} below to generate the QR code.
          </div>
        )}

        {/* Payee UPI ID Bar with 1-Tap Copy */}
        <div
          style={{
            width: '100%',
            background: 'var(--bg-app)',
            borderRadius: 14,
            border: '1px solid var(--border-subtle)',
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 16
          }}
        >
          {isEditingUpi ? (
            <div style={{ display: 'flex', width: '100%', gap: 6 }}>
              <input
                type="text"
                value={customUpiId}
                onChange={(e) => setCustomUpiId(e.target.value)}
                placeholder="e.g. mobile@ybl or id@oksbi"
                className="input-control"
                style={{ height: 36, fontSize: 13 }}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setIsEditingUpi(false)}
                className="btn-primary"
                style={{ minHeight: 36, padding: '0 12px', fontSize: 12, flexShrink: 0 }}
              >
                Save
              </button>
            </div>
          ) : (
            <>
              <div style={{ textAlign: 'left', minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
                  Receiver UPI ID
                </div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {activeUpiId || 'No UPI ID set'}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  style={{
                    background: copied ? 'var(--success-bg)' : 'var(--bg-card)',
                    border: `1px solid ${copied ? 'var(--success-border)' : 'var(--border-subtle)'}`,
                    color: copied ? 'var(--success)' : 'var(--text-primary)',
                    borderRadius: 10,
                    padding: '6px 10px',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    transition: 'all 0.15s ease'
                  }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingUpi(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary)',
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                >
                  Edit
                </button>
              </div>
            </>
          )}
        </div>

        {/* 1-Tap Direct UPI Apps Launch Row */}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => handleOpenApp(upiUri)}
            disabled={!activeUpiId}
            className="btn-primary"
            style={{
              width: '100%',
              minHeight: 46,
              fontSize: 14,
              fontWeight: 700,
              gap: 8,
              borderRadius: 14
            }}
          >
            <Smartphone size={17} />
            <span>Pay with Any UPI App</span>
            <ExternalLink size={14} />
          </button>

          {/* Quick Direct App Intent Shortcuts */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <button
              type="button"
              onClick={() => handleOpenApp(phonepeUri)}
              disabled={!activeUpiId}
              className="btn-secondary"
              style={{
                minHeight: 38,
                fontSize: 12,
                fontWeight: 600,
                borderRadius: 12,
                color: 'var(--primary)',
                borderColor: 'rgba(213, 72, 16, 0.3)'
              }}
            >
              PhonePe
            </button>
            <button
              type="button"
              onClick={() => handleOpenApp(gpayUri)}
              disabled={!activeUpiId}
              className="btn-secondary"
              style={{
                minHeight: 38,
                fontSize: 12,
                fontWeight: 600,
                borderRadius: 12,
                color: '#1A73E8',
                borderColor: 'rgba(26, 115, 232, 0.3)'
              }}
            >
              Google Pay
            </button>
            <button
              type="button"
              onClick={() => handleOpenApp(paytmUri)}
              disabled={!activeUpiId}
              className="btn-secondary"
              style={{
                minHeight: 38,
                fontSize: 12,
                fontWeight: 600,
                borderRadius: 12,
                color: '#00BAF2',
                borderColor: 'rgba(0, 186, 242, 0.3)'
              }}
            >
              Paytm
            </button>
          </div>
        </div>

        {/* Confirmation Button: I Have Made the Payment */}
        {onPaymentSuccess && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onPaymentSuccess();
            }}
            style={{
              width: '100%',
              minHeight: 42,
              background: 'var(--success-bg)',
              color: 'var(--success)',
              border: '1.5px solid var(--success-border)',
              borderRadius: 14,
              fontWeight: 700,
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <CheckCircle2 size={16} />
            <span>I Have Paid & Record Settlement</span>
          </button>
        )}
      </div>
    </div>
  );
};
