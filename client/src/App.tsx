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
  
  // Persist current tab across mobile navigation and page switches (supports direct deep links from email)
  const [currentTab, setCurrentTabState] = useState<string>(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const queryTab = urlParams.get('tab');
      if (queryTab) return queryTab;
    } catch (e) {}
    return localStorage.getItem('nmk_active_tab') || 'dashboard';
  });

  // Track visited tabs to lazy-mount views only when accessed (eliminates 20+ concurrent startup queries)
  const [visitedTabs, setVisitedTabs] = useState<Set<string>>(() => {
    const initialTab = (() => {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const queryTab = urlParams.get('tab');
        if (queryTab) return queryTab;
      } catch (e) {}
      return localStorage.getItem('nmk_active_tab') || 'dashboard';
    })();
    return new Set([initialTab, 'dashboard']);
  });

  const [activeAdminForm, setActiveAdminForm] = useState<AdminFormTab>('HOUSEHOLD');
  const [pendingMembersCount, setPendingMembersCount] = useState<number>(0);
  const [showAddExpense, setShowAddExpense] = useState<boolean>(false);
  const [refreshKey, setRefreshKey] = useState<number>(0);

  // Recent Activity & Catch-up Popup Modal (Opens automatically on application launch)
  const [showRecentActivity, setShowRecentActivity] = useState<boolean>(() => {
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
              onOpenAddExpense={() => setShowAddExpense(true)}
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
            <SettlementsView key={`settle_${refreshKey}`} onNavigateToTab={setCurrentTab} />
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
        onClose={() => setShowAddExpense(false)}
        onExpenseAdded={() => {
          setRefreshKey((prev) => prev + 1);
        }}
      />

      {/* Auto-Popup Recent Activity Catch-Up Modal (5 Transactions, Animated Admin Reminders & Grouped Settlements) */}
      <RecentActivityModal
        isOpen={showRecentActivity}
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
