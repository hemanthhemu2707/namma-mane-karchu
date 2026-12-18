import React, { useState, useEffect } from 'react';
import { BottomSheet } from './BottomSheet';
import { DownloadApkModal } from './DownloadApkModal';

export const InstallAppBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const prompt = (e: Event) => { e.preventDefault(); setDeferredPrompt(e); };
    const show = () => setShowModal(true);
    const installed = () => {setDeferredPrompt(null);setShowModal(false);};
    window.addEventListener('beforeinstallprompt', prompt);
    window.addEventListener('open-install-apk-modal', show);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('beforeinstallprompt', prompt);
      window.removeEventListener('open-install-apk-modal', show);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;
  const [android,setAndroid] = useState(false);
  if (android) return <DownloadApkModal isOpen onClose={() => setAndroid(false)}/>;
  return <BottomSheet isOpen={showModal} onClose={() => setShowModal(false)} title="Install Namma Mane">
    <div className="install-help">
      {standalone ? <p>This app is installed. Updates appear in the app automatically when online.</p> :
       ios ? <p>In Safari, tap Share, then Add to Home Screen. Keep Open as Web App enabled if shown and tap Add. Open the new icon to enable notifications in Profile on iOS 16.4 or later.</p> :
       deferredPrompt ? <button className="btn-primary" onClick={async () => {
         await deferredPrompt.prompt(); await deferredPrompt.userChoice; setDeferredPrompt(null);setShowModal(false);
       }}>Install on this device</button> :
       <p>Open your browser menu and choose Install app or Add to Home Screen. On iPhone, use Safari’s Share menu.</p>}
      {!ios && <button className="btn-secondary" onClick={() => {setShowModal(false);setAndroid(true)}}>Android APK & sharing</button>}
    </div>
  </BottomSheet>;
};
