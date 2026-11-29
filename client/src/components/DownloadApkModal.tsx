import React, { useState } from 'react';
import {
  X,
  Download,
  Smartphone,
  Zap,
  CheckCircle2,
  Share2,
  Copy,
  ExternalLink,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';

interface DownloadApkModalProps {
  isOpen: boolean;
  onClose: () => void;
  deferredPrompt?: any;
  onNativeInstall?: () => void;
}

export const DownloadApkModal: React.FC<DownloadApkModalProps> = ({
  isOpen,
  onClose,
  deferredPrompt,
  onNativeInstall
}) => {
  const [copied, setCopied] = useState(false);
  const [downloadStarted, setDownloadStarted] = useState(false);

  if (!isOpen) return null;

  const appUrl = window.location.origin;
  const apkDownloadUrl = '/download/namma-mane-karchu.apk';

  const handleCopyLink = () => {
    navigator.clipboard.writeText(appUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShareWhatsApp = () => {
    const text = `📲 Download Namma Mane Karchu Android App!\nSmart household expense tracker with instant PhonePe UPI settlements.\n${appUrl}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleDownloadClick = () => {
    setDownloadStarted(true);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'fadeIn 0.2s ease-out'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '480px',
          maxHeight: '90vh',
          overflowY: 'auto',
          backgroundColor: 'var(--color-bg-card, #1A1333)',
          border: '1px solid var(--color-border, rgba(255, 255, 255, 0.12))',
          borderRadius: '24px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6), 0 0 40px rgba(95, 37, 159, 0.3)',
          color: 'var(--color-text-main, #FFFFFF)',
          position: 'relative',
          padding: '24px'
        }}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            backgroundColor: 'rgba(255, 255, 255, 0.08)',
            border: 'none',
            color: 'inherit',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'background 0.2s'
          }}
        >
          <X size={20} />
        </button>

        {/* Header Branding */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              backgroundColor: '#5F259F',
              backgroundImage: 'linear-gradient(135deg, #5F259F 0%, #431873 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 20px rgba(95, 37, 159, 0.4)',
              flexShrink: 0
            }}
          >
            <Smartphone size={30} color="#FFFFFF" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800, margin: 0 }}>Namma Mane App</h2>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  backgroundColor: 'rgba(16, 185, 129, 0.2)',
                  color: '#10B981',
                  padding: '2px 8px',
                  borderRadius: '10px',
                  border: '1px solid rgba(16, 185, 129, 0.4)'
                }}
              >
                ANDROID
              </span>
            </div>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--color-text-muted, #A09BAE)' }}>
              Standalone high-speed app experience
            </p>
          </div>
        </div>

        {/* 1-Tap Native Install (If supported in browser) */}
        {deferredPrompt && (
          <div
            style={{
              backgroundColor: 'rgba(95, 37, 159, 0.15)',
              border: '1px solid rgba(95, 37, 159, 0.4)',
              borderRadius: '18px',
              padding: '16px',
              marginBottom: '18px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Zap size={18} color="#A78BFA" />
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#C4B5FD' }}>
                Instant 1-Tap Install (WebAPK)
              </span>
            </div>
            <p style={{ fontSize: '12px', margin: '0 0 12px 0', color: 'var(--color-text-muted, #A09BAE)' }}>
              Adds directly to your Android home screen & app drawer without sideloading warning.
            </p>
            <button
              type="button"
              onClick={() => {
                if (onNativeInstall) onNativeInstall();
              }}
              style={{
                width: '100%',
                padding: '12px 18px',
                borderRadius: '14px',
                border: 'none',
                background: 'linear-gradient(135deg, #7C3AED 0%, #5F259F 100%)',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(124, 58, 237, 0.4)'
              }}
            >
              <Zap size={16} /> 1-Tap Install Now
            </button>
          </div>
        )}

        {/* Primary Download APK Option */}
        <div
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid var(--color-border, rgba(255, 255, 255, 0.1))',
            borderRadius: '20px',
            padding: '18px',
            marginBottom: '18px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '15px', fontWeight: 800 }}>📦 Standalone APK Package</span>
            <span style={{ fontSize: '11px', color: '#10B981', fontWeight: 600 }}>v1.0.0 (Release)</span>
          </div>

          <p style={{ fontSize: '12px', margin: '0 0 14px 0', color: 'var(--color-text-muted, #A09BAE)', lineHeight: 1.4 }}>
            Direct Android Package (.apk). Install on any Android phone (Samsung, OnePlus, Xiaomi, Vivo, Realme, Pixel).
          </p>

          <a
            href={apkDownloadUrl}
            download="namma-mane-karchu.apk"
            onClick={handleDownloadClick}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              width: '100%',
              padding: '14px 20px',
              backgroundColor: '#10B981',
              backgroundImage: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: '15px',
              borderRadius: '14px',
              textDecoration: 'none',
              boxShadow: '0 6px 18px rgba(16, 185, 129, 0.4)',
              transition: 'transform 0.15s ease',
              boxSizing: 'border-box'
            }}
          >
            <Download size={20} />
            Download APK File
          </a>

          {downloadStarted && (
            <div
              style={{
                marginTop: '12px',
                padding: '10px 14px',
                borderRadius: '12px',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12px',
                color: '#34D399'
              }}
            >
              <CheckCircle2 size={16} />
              <span>Download started! Check your phone's notification bar.</span>
            </div>
          )}
        </div>

        {/* Step-by-Step Installation Instructions */}
        <div style={{ marginBottom: '20px' }}>
          <h4
            style={{
              fontSize: '13px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'var(--color-text-muted, #A09BAE)',
              margin: '0 0 12px 0'
            }}
          >
            How to Install on Android:
          </h4>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(95, 37, 159, 0.3)',
                  color: '#A78BFA',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                1
              </div>
              <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.4 }}>
                Tap <strong>Download APK File</strong> above.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(95, 37, 159, 0.3)',
                  color: '#A78BFA',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                2
              </div>
              <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.4 }}>
                If Chrome warns <em>"File might be harmful"</em>, tap <strong>Download anyway</strong> (this is standard for APKs downloaded outside Play Store).
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(95, 37, 159, 0.3)',
                  color: '#A78BFA',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                3
              </div>
              <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.4 }}>
                Open the downloaded <strong>namma-mane-karchu.apk</strong> file from your phone's notification shade or <strong>Files / Downloads</strong> app.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(95, 37, 159, 0.3)',
                  color: '#A78BFA',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                4
              </div>
              <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.4 }}>
                Tap <strong>Install</strong>. (If asked, toggle <em>"Allow unknown apps from this source"</em>).
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons: WhatsApp & Copy Link */}
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            onClick={handleShareWhatsApp}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '12px',
              backgroundColor: 'rgba(37, 211, 102, 0.15)',
              border: '1px solid rgba(37, 211, 102, 0.3)',
              color: '#25D366',
              fontWeight: 700,
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer'
            }}
          >
            <Share2 size={16} /> Share on WhatsApp
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '12px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: 'inherit',
              fontWeight: 700,
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer'
            }}
          >
            {copied ? <CheckCircle2 size={16} color="#10B981" /> : <Copy size={16} />}
            {copied ? 'Link Copied!' : 'Copy Link'}
          </button>
        </div>
      </div>
    </div>
  );
};
