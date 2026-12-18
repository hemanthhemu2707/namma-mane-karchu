import { RequestProgress } from './components/Progress';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MainAppContent } from './App';
import { clearApiCache } from './api/client';
import '@fontsource-variable/plus-jakarta-sans';
import './index.css';
import './family.css';
import { Updates } from './Updates';

if (window.ReactNativeWebView) document.documentElement.dataset.native = 'true';
// Global helper to purge all caches and reload application cleanly
declare global {
  interface Window {
    purgeAppCacheAndReload: () => Promise<void>;
  }
}

window.purgeAppCacheAndReload = async () => {
  clearApiCache();
  const sw = navigator.serviceWorker;
  if (import.meta.env.PROD && sw && !(window as any).ReactNativeWebView) {
    const registration = await sw.getRegistration('/');
    await registration?.update().catch(() => {});
    if (registration?.waiting) {
      window.dispatchEvent(new Event('nmk-update'));
      return;
    }
  }
  location.reload();
};

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <RequestProgress/>
        <Updates/>
        <AuthProvider>
          <MainAppContent />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
