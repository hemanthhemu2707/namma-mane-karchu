import React from 'react';
import { Home, BarChart3, Plus, FileText, ArrowLeftRight, FolderLock, Receipt } from 'lucide-react';

interface NavigationDockProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onOpenAddExpense: () => void;
}

export const NavigationDock: React.FC<NavigationDockProps> = ({
  currentTab,
  setCurrentTab,
  onOpenAddExpense
}) => {
  return (
    <nav className="bottom-dock">
      {/* 1. Home */}
      <button
        className={`dock-slot ${currentTab === 'dashboard' ? 'active' : ''}`}
        onClick={() => setCurrentTab('dashboard')}
      >
        <div className="slot-icon">
          <Home size={20} strokeWidth={currentTab === 'dashboard' ? 2.5 : 2} />
        </div>
        <span>Home</span>
      </button>

      {/* 2. Analytics */}
      <button
        className={`dock-slot ${currentTab === 'analytics' ? 'active' : ''}`}
        onClick={() => setCurrentTab('analytics')}
      >
        <div className="slot-icon">
          <BarChart3 size={20} strokeWidth={currentTab === 'analytics' ? 2.5 : 2} />
        </div>
        <span>Stats</span>
      </button>

      {/* 3. Bills */}
      <button
        className={`dock-slot ${currentTab === 'bill' ? 'active' : ''}`}
        onClick={() => setCurrentTab('bill')}
      >
        <div className="slot-icon">
          <FileText size={20} strokeWidth={currentTab === 'bill' ? 2.5 : 2} />
        </div>
        <span>Bills</span>
      </button>

      {/* 4. Center Elevated FAB */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          className="dock-fab"
          onClick={onOpenAddExpense}
          aria-label="Add Expense"
        >
          <Plus size={24} strokeWidth={2.5} />
        </button>
        <span style={{ fontSize: 10, color: 'var(--primary)', fontWeight: 600, marginTop: 2 }}>
          Add
        </span>
      </div>

      {/* 5. Ledger */}
      <button
        className={`dock-slot ${currentTab === 'ledger' ? 'active' : ''}`}
        onClick={() => setCurrentTab('ledger')}
      >
        <div className="slot-icon">
          <Receipt size={20} strokeWidth={currentTab === 'ledger' ? 2.5 : 2} />
        </div>
        <span>Ledger</span>
      </button>

      {/* 6. Settlements */}
      <button
        className={`dock-slot ${currentTab === 'settlements' ? 'active' : ''}`}
        onClick={() => setCurrentTab('settlements')}
      >
        <div className="slot-icon">
          <ArrowLeftRight size={20} strokeWidth={currentTab === 'settlements' ? 2.5 : 2} />
        </div>
        <span>Settle</span>
      </button>

      {/* 7. Vault */}
      <button
        className={`dock-slot ${currentTab === 'vault' ? 'active' : ''}`}
        onClick={() => setCurrentTab('vault')}
      >
        <div className="slot-icon">
          <FolderLock size={20} strokeWidth={currentTab === 'vault' ? 2.5 : 2} />
        </div>
        <span>Vault</span>
      </button>
    </nav>
  );
};
