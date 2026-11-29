import React from 'react';
import { Home, Calendar, Users, Tags, Bell, Sliders } from 'lucide-react';

export type AdminFormTab = 'HOUSEHOLD' | 'BILL_CYCLE' | 'MEMBERS' | 'UTILITIES' | 'CATEGORIES' | 'ALERTS';

interface AdminNavigationDockProps {
  activeForm: AdminFormTab;
  setActiveForm: (form: AdminFormTab) => void;
  pendingCount?: number;
}

export const AdminNavigationDock: React.FC<AdminNavigationDockProps> = ({
  activeForm,
  setActiveForm,
  pendingCount = 0
}) => {
  return (
    <nav className="bottom-dock admin-bottom-dock">
      {/* 1. Household Profile Form */}
      <button
        type="button"
        className={`dock-slot ${activeForm === 'HOUSEHOLD' ? 'active' : ''}`}
        onClick={() => setActiveForm('HOUSEHOLD')}
        aria-label="Household Profile Form"
      >
        <div className="slot-icon">
          <Home size={21} strokeWidth={activeForm === 'HOUSEHOLD' ? 2.5 : 2} />
        </div>
        <span>Profile</span>
      </button>

      {/* 2. Bill Cycle Form */}
      <button
        type="button"
        className={`dock-slot ${activeForm === 'BILL_CYCLE' ? 'active' : ''}`}
        onClick={() => setActiveForm('BILL_CYCLE')}
        aria-label="Bill Cycle Form"
      >
        <div className="slot-icon">
          <Calendar size={21} strokeWidth={activeForm === 'BILL_CYCLE' ? 2.5 : 2} />
        </div>
        <span>Cycle</span>
      </button>

      {/* 3. Members & Roster Form (with Pending Badge) */}
      <button
        type="button"
        className={`dock-slot ${activeForm === 'MEMBERS' ? 'active' : ''}`}
        onClick={() => setActiveForm('MEMBERS')}
        aria-label="Members & Roles Form"
        style={{ position: 'relative' }}
      >
        <div className="slot-icon" style={{ position: 'relative' }}>
          <Users size={21} strokeWidth={activeForm === 'MEMBERS' ? 2.5 : 2} />
          {pendingCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -4,
                right: -8,
                background: 'var(--error)',
                color: '#FFFFFF',
                borderRadius: '50%',
                fontSize: 10,
                fontWeight: 700,
                minWidth: 16,
                height: 16,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 2px',
                border: '1.5px solid var(--dock-bg)'
              }}
            >
              {pendingCount}
            </span>
          )}
        </div>
        <span>Members</span>
      </button>

      {/* 4. Utilities & Custom Info Form */}
      <button
        type="button"
        className={`dock-slot ${activeForm === 'UTILITIES' ? 'active' : ''}`}
        onClick={() => setActiveForm('UTILITIES')}
        aria-label="Household Utilities & Info"
      >
        <div className="slot-icon">
          <Sliders size={21} strokeWidth={activeForm === 'UTILITIES' ? 2.5 : 2} />
        </div>
        <span>Utilities</span>
      </button>

      {/* 5. Categories Form */}
      <button
        type="button"
        className={`dock-slot ${activeForm === 'CATEGORIES' ? 'active' : ''}`}
        onClick={() => setActiveForm('CATEGORIES')}
        aria-label="Expense Categories Form"
      >
        <div className="slot-icon">
          <Tags size={21} strokeWidth={activeForm === 'CATEGORIES' ? 2.5 : 2} />
        </div>
        <span>Categories</span>
      </button>

      {/* 5. Alerts & SMTP Form */}
      <button
        type="button"
        className={`dock-slot ${activeForm === 'ALERTS' ? 'active' : ''}`}
        onClick={() => setActiveForm('ALERTS')}
        aria-label="Alerts & SMTP Form"
      >
        <div className="slot-icon">
          <Bell size={21} strokeWidth={activeForm === 'ALERTS' ? 2.5 : 2} />
        </div>
        <span>Alerts</span>
      </button>
    </nav>
  );
};
