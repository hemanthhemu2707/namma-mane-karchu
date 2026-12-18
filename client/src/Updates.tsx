import { useEffect, useState } from 'react';

export function Updates() {
  const [update,setUpdate] = useState<ServiceWorker>();
  useEffect(() => {
    if (!import.meta.env.PROD || !navigator.serviceWorker || (window as any).ReactNativeWebView) return;
    const sw = navigator.serviceWorker;
    let applying = false;
    let registration: ServiceWorkerRegistration | undefined;
    const ready = () => { if (registration?.waiting && sw.controller) setUpdate(registration.waiting); };
    const check = () => {
      if (document.visibilityState === 'visible') registration?.update().catch(() => {});
    };
    const activate = () => { if (applying) location.reload(); };
    const accept = () => {
      if (registration?.waiting) {
        applying = true;
        registration.waiting.postMessage({ type:'UPDATE' });
      } else location.reload();
    };
    sw.register('/sw.js', {updateViaCache:'none'}).then(reg => {
      registration = reg;
      ready();
      reg.onupdatefound = () => {
        const worker = reg.installing;
        if (worker) worker.onstatechange = () => { if (worker.state === 'installed') ready(); };
      };
    }).catch(() => console.warn('Offline startup unavailable'));
    document.addEventListener('visibilitychange', check);
    sw.addEventListener('controllerchange', activate);
    window.addEventListener('nmk-update',accept);
    return () => {
      document.removeEventListener('visibilitychange',check);
      sw.removeEventListener('controllerchange',activate);
      window.removeEventListener('nmk-update',accept);
    };
  }, []);
  return update ? <aside className="release">New version available
    <button onClick={() => window.dispatchEvent(new Event('nmk-update'))}>Update now</button>
    <button onClick={() => setUpdate(undefined)}>Later</button>
  </aside> : null;
}
