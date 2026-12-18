import { clearApiCache } from './api/client';
import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { AuthView } from './views/AuthView';
import { Header } from './components/Header';
import { NavigationDock } from './components/NavigationDock';
import { AdminNavigationDock, AdminFormTab } from './components/AdminNavigationDock';
import { DashboardView } from './views/DashboardView';
import { AnalyticsView } from './views/AnalyticsView';
import { LedgerView } from './views/LedgerView';
import { SettlementsView } from './views/SettlementsView';
import { VaultView } from './views/VaultView';
import { AdminConsoleView } from './views/AdminConsoleView';
import { ProfileView } from './views/ProfileView';
import { BillGeneratorView } from './views/BillGeneratorView';
import { PantryChecklistView } from './views/PantryChecklistView';
import { QuickAddModal } from './components/QuickAddModal';
import { RecentActivityModal } from './components/RecentActivityModal';
import { AppLoader } from './components/AppLoader';
import { InstallAppBanner } from './components/InstallAppBanner';
import { ScrollToTopButton } from './components/ScrollToTopButton';

export const MainAppContent: React.FC = () => {
  const { user, token, isLoading } = useAuth();
  
  const params = new URLSearchParams(location.search);
  const action = params.get('action');
  const requested = params.get('tab') || location.hash.slice(1) || action;
  const tabs = ['dashboard','ledger','analytics','settlements','profile','admin','vault','bill','pantry'];
  const initial = requested || localStorage.getItem('nmk_active_tab') || 'dashboard';
  const [currentTab, setCurrentTabState] = useState(tabs.includes(initial) ? initial : 'dashboard');
  const [visitedTabs, setVisitedTabs] = useState(() => new Set([currentTab,'dashboard']));
  const [offline,setOffline] = useState(!navigator.onLine);
  const [activeUser,setActiveUser] = useState<number>();
  const [activeAdminForm, setActiveAdminForm] = useState<AdminFormTab>('HOUSEHOLD');
  const [pendingMembersCount, setPendingMembersCount] = useState<number>(0);
  const [showAddExpense, setShowAddExpense] = useState(action === 'add');
  const [proofCreditor, setProofCreditor] = useState<number>();
  const [refreshKey, setRefreshKey] = useState<number>(0);

  // Recent Activity & Catch-up Popup Modal (Opens automatically on application launch)
  const [showRecentActivity, setShowRecentActivity] = useState<boolean>(() => {
    if (requested) return false;
    const today = new Date().toISOString().split('T')[0];
    const hiddenDate = localStorage.getItem('nmk_hide_activity_popup_date');
    if (hiddenDate === today) return false;
    const sessionSeen = sessionStorage.getItem('nmk_activity_modal_seen_session');
    if (sessionSeen === 'true') return false;
    return true;
  });

  // Smooth page loader transition for explicit operations
  const [isPageTransitioning, setIsPageTransitioning] = useState<boolean>(false);
  const [pageTransitionMsg, setPageTransitionMsg] = useState<string>('Getting things ready...');

  useEffect(() => {
    const handleOpenActivity = () => {
      setShowRecentActivity(true);
    };
    window.addEventListener('nmk-open-recent-activity', handleOpenActivity);
    return () => window.removeEventListener('nmk-open-recent-activity', handleOpenActivity);
  }, []);

  useEffect(() => {
    const handleTrigger = (e: any) => {
      setPageTransitionMsg(e.detail?.message || 'Getting things ready...');
      setIsPageTransitioning(true);
      if (e.detail?.duration) {
        setTimeout(() => setIsPageTransitioning(false), e.detail.duration);
      }
    };
    window.addEventListener('nmk-trigger-loader', handleTrigger);
    return () => window.removeEventListener('nmk-trigger-loader', handleTrigger);
  }, []);

  const setCurrentTab = (tab: string) => {
    if (!tabs.includes(tab)) return;
    window.scrollTo(0,0);
    if (requested) history.replaceState(null,'',location.pathname);
    if (tab === currentTab) return;
    setVisitedTabs(prev => {
      if (prev.has(tab)) return prev;
      const next = new Set(prev);
      next.add(tab);
      return next;
    });
    setCurrentTabState(tab);
    localStorage.setItem('nmk_active_tab', tab);
  };

  useEffect(() => {
    const online = () => { if (!user) location.reload(); else setOffline(false); };
    const disconnect = () => setOffline(true);
    window.addEventListener('online',online);
    window.addEventListener('offline',disconnect);
    return () => {
      window.removeEventListener('online',online);
      window.removeEventListener('offline',disconnect);
    };
  }, [user]);
  useEffect(() => {
    if (!user && activeUser) {
      setActiveUser(undefined);
      setProofCreditor(undefined);
      setCurrentTab('dashboard');
      setVisitedTabs(new Set(['dashboard']));
      setShowAddExpense(false);
      setActiveAdminForm('HOUSEHOLD');
    }
    if (user) {
      setActiveUser(user.id);
      if (currentTab === 'admin' && !user.isAdmin) setCurrentTab('dashboard');
    }
  }, [user,currentTab]);
  useEffect(() => {
    const open = (e: MessageEvent) => {
      if (e.data?.type !== 'OPEN') return;
      const tab = new URL(e.data.url,location.origin).searchParams.get('tab') || 'dashboard';
      if (!['dashboard','ledger','settlements','pantry','profile'].includes(tab)) return;
      setShowRecentActivity(false);
      clearApiCache();
      setCurrentTab(tab);
      if (!showAddExpense) setRefreshKey(x => x + 1);
    };
    navigator.serviceWorker?.addEventListener('message',open);
    window.addEventListener('nmk-native-open',open as EventListener);
    return () => {
      navigator.serviceWorker?.removeEventListener('message',open);
      window.removeEventListener('nmk-native-open',open as EventListener);
    };
  },[currentTab,showAddExpense]);
  if ((offline && !user) || (token && !user && !isLoading)) return (
    <div className="welcome"><div className="welcome-panel">
      <section className="journey welcome-art"><h1>Namma Mane Karchu</h1></section>
      <div className="welcome-form install-help"><h2>{offline ? 'You’re offline' : 'Unable to connect'}</h2>
        <p>Reconnect to load your private household information.</p>
        <button className="btn-primary" onClick={() => location.reload()}>Try again</button>
      </div></div></div>
  );
  if (isLoading) {
    return <AppLoader fullscreen message="Getting things ready..." showFooter />;
  }

  if (!token || !user) {
    return (
      <div className="app-viewport">
        <InstallAppBanner />
        <AuthView />
      </div>
    );
  }

  return (
    <div className="app-viewport">
      {/* Direct Android APK Download & 1-Tap App Install Banner */}
      <InstallAppBanner />

      {offline && <aside role="status" className="release">Offline · Reconnect before saving changes.</aside>}
      {/* Smooth Page-to-Page Branded Loader Transition */}
      {isPageTransitioning && (
        <AppLoader fullscreen message={pageTransitionMsg} showFooter={false} />
      )}

      {/* Sleek Compact Fintech Header */}
      <Header currentTab={currentTab} setCurrentTab={setCurrentTab} />

      {/* Lazy-Mounted Persistent Tab Views - Only active/visited tabs mount, never saturating network/DB */}
      <main style={{ flex: 1 }}>
        {visitedTabs.has('dashboard') && (
          <div style={{ display: currentTab === 'dashboard' ? 'block' : 'none' }}>
            <DashboardView
              key={`dash_${refreshKey}`}
              setCurrentTab={setCurrentTab}
            />
          </div>
        )}

        {visitedTabs.has('analytics') && (
          <div style={{ display: currentTab === 'analytics' ? 'block' : 'none' }}>
            <AnalyticsView
              key={`analytics_${refreshKey}`}
              onOpenBillGenerator={() => setCurrentTab('bill')}
            />
          </div>
        )}

        {visitedTabs.has('bill') && (
          <div style={{ display: currentTab === 'bill' ? 'block' : 'none' }}>
            <BillGeneratorView
              key={`bill_${refreshKey}`}
              onBackToDashboard={() => setCurrentTab('dashboard')}
            />
          </div>
        )}

        {visitedTabs.has('pantry') && (
          <div style={{ display: currentTab === 'pantry' ? 'block' : 'none' }}>
            <PantryChecklistView
              key={`pantry_${refreshKey}`}
              onBackToDashboard={() => setCurrentTab('dashboard')}
            />
          </div>
        )}

        {visitedTabs.has('ledger') && (
          <div style={{ display: currentTab === 'ledger' ? 'block' : 'none' }}>
            <LedgerView key={`ledger_${refreshKey}`} />
          </div>
        )}

        {visitedTabs.has('settlements') && (
          <div style={{ display: currentTab === 'settlements' ? 'block' : 'none' }}>
            <SettlementsView proofCreditor={proofCreditor} onProofOpened={() => setProofCreditor(undefined)} key={`settle_${refreshKey}`} onNavigateToTab={setCurrentTab} />
          </div>
        )}

        {visitedTabs.has('vault') && (
          <div style={{ display: currentTab === 'vault' ? 'block' : 'none' }}>
            <VaultView key={`vault_${refreshKey}`} />
          </div>
        )}

        {visitedTabs.has('profile') && (
          <div style={{ display: currentTab === 'profile' ? 'block' : 'none' }}>
            <ProfileView
              key={`profile_${refreshKey}`}
              onBack={() => setCurrentTab('dashboard')}
            />
          </div>
        )}

        {user?.isAdmin && visitedTabs.has('admin') && (
          <div style={{ display: currentTab === 'admin' ? 'block' : 'none' }}>
            <AdminConsoleView
              key={`admin_${refreshKey}`}
              activeForm={activeAdminForm}
              setActiveForm={setActiveAdminForm}
              onPendingCountChange={setPendingMembersCount}
            />
          </div>
        )}
      </main>

      {/* Navigation Dock: Switches dynamically to Dedicated Admin Dock in Admin mode */}
      {currentTab === 'admin' ? (
        <AdminNavigationDock
          activeForm={activeAdminForm}
          setActiveForm={setActiveAdminForm}
          pendingCount={pendingMembersCount}
        />
      ) : (
        <NavigationDock
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          onOpenAddExpense={() => setShowAddExpense(true)}
        />
      )}

      {/* Quick Add Expense Sheet with PhonePe-style Success Animation */}
      <QuickAddModal
        isOpen={showAddExpense}
        onClose={() => {
          if (action === 'add') history.replaceState(null,'',location.pathname);
          setShowAddExpense(false);
        }}
        onExpenseAdded={() => {
          setRefreshKey((prev) => prev + 1);
        }}
      />

      {/* Auto-Popup Recent Activity Catch-Up Modal (5 Transactions, Animated Admin Reminders & Grouped Settlements) */}
      <RecentActivityModal
        isOpen={showRecentActivity}
        onPaymentReported={creditorId => {
          clearApiCache();
          setProofCreditor(creditorId);
          setRefreshKey(key => key+1);
          setCurrentTab('settlements');
        }}
        onClose={() => {
          setShowRecentActivity(false);
          sessionStorage.setItem('nmk_activity_modal_seen_session', 'true');
        }}
        onNavigateToTab={(tab) => setCurrentTab(tab)}
      />

      {/* Floating Move to Top Button */}
      <ScrollToTopButton />
    </div>
  );
};
