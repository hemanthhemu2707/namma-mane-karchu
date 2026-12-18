import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Shield,
  Folder,
  ArrowUpDown,
  ArrowLeft,
  Home,
  Check,
  Sparkles,
  Sun,
  Moon,
  Monitor,
  RotateCw,
  ChevronDown,
  FileText,
  Smartphone,
  Download,
  ShoppingBag,
  Bell
} from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { ConfirmationModal } from './ConfirmationModal';

interface HeaderProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ currentTab, setCurrentTab }) => {
  const { user, family, members } = useAuth();
  const {
    themePreference,
    resolvedThemeName,
    theme,
    setThemePreference,
    handleToggleTheme,
    themes
  } = useTheme();

  const [showThemeSheet, setShowThemeSheet] = useState(false);
  const [showRefreshConfirm, setShowRefreshConfirm] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [menu, setMenu] = useState(false);
  const go = (tab: string) => { setMenu(false); setCurrentTab(tab); };
  const name = user?.name?.trim() || 'Member';
  return (
    <>
      <header className="family-head">
        {currentTab === 'admin' || currentTab === 'profile'
          ? <button aria-label="Back to Home" onClick={() => go('dashboard')}><ArrowLeft/></button>
          : <button className="portrait" aria-label="Open Account Profile Form" onClick={() => go('profile')}>
              {user?.photo ? <img src={user.photo} alt=""/> : name[0].toUpperCase()}
            </button>}
        <div><small>{family?.name || 'Namma Mane Karchu'}</small>
          <h1>{currentTab === 'admin' ? 'Admin console' : currentTab === 'profile' ? 'My profile' : 'Hi, ' + name.split(' ')[0]}</h1>
        </div>
        <button aria-label="Refresh App & Data" onClick={() => setShowRefreshConfirm(true)}><RotateCw/></button>
        <button aria-label="Change appearance" onClick={handleToggleTheme}>{resolvedThemeName === 'light' ? <Moon/> : <Sun/>}</button>
        <button aria-label="Recent Household Activity & Settlements" onClick={() => window.dispatchEvent(new Event('nmk-open-recent-activity'))}><Bell/></button>
        <button aria-label="Header Options" onClick={() => setMenu(true)}><ChevronDown/></button>
      </header>
      <BottomSheet isOpen={menu} onClose={() => setMenu(false)} title="Namma Mane Karchu" subtitle={family?.name}>
        <div className="family-menu">
          <button onClick={() => go('profile')}><Bell/>Profile & notifications</button>
          {user?.isAdmin && <button onClick={() => go('admin')}><Shield/>Admin Console</button>}
          <button onClick={() => go('bill')}><FileText/>Bills & reports</button>
          <button onClick={() => go('vault')}><Folder/>Home Vault</button>
          <button onClick={() => go('pantry')}><ShoppingBag/>Pantry</button>
          <button onClick={() => {setMenu(false);setShowThemeSheet(true)}}><Sun/>Appearance</button>
          <button className="install-link" onClick={() => {setMenu(false);window.dispatchEvent(new Event('open-install-apk-modal'))}}><Smartphone/>Install app</button>
        </div>
      </BottomSheet>
      {/* FinTracker 4-Way Reactive Theme Selector Bottom Sheet */}
      <BottomSheet
        isOpen={showThemeSheet}
        onClose={() => setShowThemeSheet(false)}
        title="App Appearance"
        subtitle="Choose a theme or follow your device"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Section 5.1: 4-Way Segmented Control */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 6,
              padding: 4,
              background: 'var(--border-subtle)',
              borderRadius: 14
            }}
          >
            {[
              { id: 'phonepe', label: 'PhonePe', icon: Sparkles },
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Monitor }
            ].map((opt) => {
              const Icon = opt.icon;
              const active = themePreference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setThemePreference(opt.id as any);
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    padding: '10px 4px',
                    borderRadius: 10,
                    border: 'none',
                    backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                    color: active ? 'var(--primary)' : 'var(--text-secondary)',
                    boxShadow: active ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
                    cursor: 'pointer',
                    fontWeight: active ? 700 : 500,
                    fontSize: 12,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Icon size={16} strokeWidth={active ? 2.5 : 2} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Theme Descriptions and Detail List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {themes.map((t) => {
              const isSelected = themePreference === t.id;
              const isCurrentlyActiveResolved = resolvedThemeName === t.id;

              return (
                <div
                  key={t.id}
                  onClick={() => setThemePreference(t.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 14,
                    border: `1.5px solid ${isSelected ? 'var(--primary)' : 'var(--border-subtle)'}`,
                    background: isSelected ? 'var(--primary-subtle)' : 'var(--bg-card)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        background: t.colorHex,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#FFFFFF',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                      }}
                    >
                      {t.id === 'phonepe' && <Sparkles size={16} />}
                      {t.id === 'light' && <Sun size={16} />}
                      {t.id === 'dark' && <Moon size={16} />}
                      {t.id === 'system' && <Monitor size={16} />}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>
                          {t.label}
                        </strong>
                        {t.id === 'system' && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 600,
                              padding: '2px 6px',
                              borderRadius: 6,
                              background: 'var(--border-subtle)',
                              color: 'var(--text-secondary)'
                            }}
                          >
                            Auto: {resolvedThemeName}
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {t.subtitle}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      border: `2px solid ${isSelected ? 'var(--primary)' : 'var(--border-subtle)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: isSelected ? 'var(--primary)' : 'transparent',
                      color: '#FFFFFF'
                    }}
                  >
                    {isSelected && <Check size={12} strokeWidth={3} />}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Cycle Button (Section 5.2) */}
          <button
            type="button"
            onClick={handleToggleTheme}
            className="btn-secondary"
            style={{
              width: '100%',
              minHeight: 40,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              fontSize: 13,
              fontWeight: 600
            }}
          >
            <RotateCw size={15} />
            <span>Cycle Theme ({resolvedThemeName.toUpperCase()})</span>
          </button>
        </div>
      </BottomSheet>

      {/* Uniform Fintech Confirmation Dialog for App & Data Reload */}
      <ConfirmationModal
        isOpen={showRefreshConfirm}
        onClose={() => setShowRefreshConfirm(false)}
        onConfirm={async () => {
          setIsRefreshing(true);
          try {
            await window.purgeAppCacheAndReload();
          } catch (e) {
            console.error('Refresh reload error:', e);
            window.location.reload();
          }
        }}
        title="Refresh App & Data?"
        message="Are you sure you want to continue? This will reload the latest application version and fresh household data from the server."
        confirmText="Yes, Refresh Now"
        cancelText="Cancel"
        type="primary"
        isLoading={isRefreshing}
      />
    </>
  );
};
