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
  const slot = (tab: string, label: string, Icon: typeof Home) => (
    <button aria-current={currentTab === tab ? 'page' : undefined} onClick={() => setCurrentTab(tab)}>
      <Icon size={21}/>{label}
    </button>
  );
  return (
    <nav className="family-dock" aria-label="Household">
      {slot('dashboard', 'Home', Home)}
      {slot('ledger', 'Ledger', Receipt)}
      <button aria-label="Add Expense" onClick={onOpenAddExpense}><Plus size={28}/></button>
      {slot('analytics', 'Analytics', BarChart3)}
      {slot('settlements', 'Settlements', ArrowLeftRight)}
    </nav>
  );
};
