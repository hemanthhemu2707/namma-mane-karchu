import React, { useState, useEffect } from 'react';
import { Smartphone, Download, X, Zap } from 'lucide-react';
import { DownloadApkModal } from './DownloadApkModal';

export const InstallAppBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const [isDismissed, setIsDismissed] = useState(() => {
    return sessionStorage.getItem('nmk_hide_install_banner') === 'true';
  });
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Check if running in standalone mode (already installed as APK or PWA)
    const checkStandalone = () => {
      const isStandaloneMode =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone ||
        document.referrer.includes('android-app://');
      setIsStandalone(Boolean(isStandaloneMode));
    };

    checkStandalone();

    // Listen for Android Chrome beforeinstallprompt event
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // Listen for custom trigger from Header or Settings
    const handleOpenModal = () => setShowModal(true);
    window.addEventListener('open-install-apk-modal', handleOpenModal);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('open-install-apk-modal', handleOpenModal);
    };
  }, []);

  const handleNativeInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setShowModal(false);
        setIsDismissed(true);
      }
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    sessionStorage.setItem('nmk_hide_install_banner', 'true');
  };

  // If already running inside installed standalone app or dismissed, don't show the banner (modal can still be opened via header)
  return (
    <>
      {!isStandalone && !isDismissed && (
        <aside
          aria-label="Download and install Android app"
          style={{
            background: 'linear-gradient(90deg, #5F259F 0%, #3B1270 50%, #10B981 100%)',
            color: '#FFFFFF',
            padding: 'calc(10px + env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 16px)) 10px max(16px, env(safe-area-inset-left, 16px))',
            position: 'relative',
            zIndex: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)',
            fontSize: '13px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Smartphone size={18} />
            </div>
            <div style={{ minWidth: 0, overflow: 'hidden' }}>
              <div style={{ fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Namma Mane Android App
              </div>
              <div
                style={{
                  fontSize: '11px',
                  opacity: 0.9,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                Fast, full-screen app with direct APK download
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              style={{
                padding: '6px 14px',
                backgroundColor: '#FFFFFF',
                color: '#5F259F',
                fontWeight: 800,
                fontSize: '12px',
                borderRadius: '20px',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)'
              }}
            >
              <Download size={13} />
              Install / APK
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close install banner"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#FFFFFF',
                opacity: 0.75,
                padding: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={16} />
            </button>
          </div>
        </aside>
      )}

      {/* Full Modal */}
      <DownloadApkModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        deferredPrompt={deferredPrompt}
        onNativeInstall={handleNativeInstall}
      />
    </>
  );
};
