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
  const [isHeaderExpanded, setIsHeaderExpanded] = useState<boolean>(() => {
    return localStorage.getItem('nmk_header_expanded') === 'true';
  });

  const toggleHeaderExpanded = () => {
    setIsHeaderExpanded((prev) => {
      const next = !prev;
      localStorage.setItem('nmk_header_expanded', String(next));
      return next;
    });
  };

  const memberCount = members?.length || 1;

  // 1. DEDICATED ADMIN MODE HEADER
  if (currentTab === 'admin') {
    return (
      <header className="app-header app-header-admin">
        <div className="header-top-row" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            onClick={() => setCurrentTab('dashboard')}
            className="header-nav-back-btn"
            aria-label="Back to Home"
          >
            <ArrowLeft size={18} strokeWidth={2.4} />
            <span>Exit Admin</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #10B981, #059669)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)'
              }}
            >
              <Shield size={20} />
            </div>
            <div style={{ textAlign: 'left', minWidth: 0 }}>
              <h1 style={{ fontSize: 15, fontWeight: 700, color: '#FFFFFF', margin: 0, letterSpacing: '-0.2px', whiteSpace: 'nowrap' }}>
                Admin Console
              </h1>
              <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.85)', fontWeight: 500, whiteSpace: 'nowrap' }}>
                {family?.name || 'Sri Raam Nilaya'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => setShowRefreshConfirm(true)}
              className="header-theme-toggle-btn"
              aria-label="Refresh Application & Data"
              title="Refresh App & Data"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.2)',
                border: '1px solid rgba(255, 255, 255, 0.35)',
                color: '#FFFFFF',
                cursor: 'pointer',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
              }}
            >
              <RotateCw size={17} strokeWidth={2.4} />
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              className="header-theme-toggle-btn"
              aria-label={`Current theme: ${resolvedThemeName}. Tap to switch.`}
              title={`Theme: ${resolvedThemeName.toUpperCase()} (1-Tap Switch)`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.2)',
                border: '1px solid rgba(255, 255, 255, 0.35)',
                color: '#FFFFFF',
                cursor: 'pointer',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
              }}
            >
              {resolvedThemeName === 'phonepe' && <Sparkles size={17} strokeWidth={2.4} />}
              {resolvedThemeName === 'light' && <Sun size={18} strokeWidth={2.4} />}
              {resolvedThemeName === 'dark' && <Moon size={17} strokeWidth={2.4} />}
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('profile')}
              className="header-profile-avatar"
              style={{ overflow: 'hidden', padding: 0 }}
              aria-label="Open Account Profile"
            >
              {user?.photo ? (
                <img
                  src={user.photo}
                  alt={user?.name || 'User'}
                  style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                user?.name ? user.name.charAt(0).toUpperCase() : 'H'
              )}
            </button>
          </div>
        </div>
      </header>
    );
  }

  // 2. DEDICATED PROFILE MODE HEADER
  if (currentTab === 'profile') {
    return (
      <header className="app-header app-header-profile">
        <div className="header-top-row" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            onClick={() => setCurrentTab('dashboard')}
            className="header-nav-back-btn"
            aria-label="Back to Home"
          >
            <ArrowLeft size={18} strokeWidth={2.4} />
            <span>Home</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                overflow: 'hidden',
                background: 'rgba(255, 255, 255, 0.25)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                border: '2px solid rgba(255, 255, 255, 0.7)'
              }}
            >
              {user?.photo ? (
                <img
                  src={user.photo}
                  alt={user?.name || 'User'}
                  style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                user?.name ? user.name.charAt(0).toUpperCase() : 'H'
              )}
            </div>
            <div style={{ textAlign: 'left' }}>
              <h1 style={{ fontSize: 16, fontWeight: 700, color: '#FFFFFF', margin: 0, letterSpacing: '-0.2px' }}>
                Account Profile
              </h1>
              <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.85)', fontWeight: 500 }}>
                {user?.name || 'Personal Details'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleTheme}
            className="header-theme-toggle-btn"
            aria-label={`Current theme: ${resolvedThemeName}. Tap to switch.`}
            title={`Theme: ${resolvedThemeName.toUpperCase()} (1-Tap Switch)`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.2)',
              border: '1px solid rgba(255, 255, 255, 0.35)',
              color: '#FFFFFF',
              cursor: 'pointer',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
            }}
          >
            {resolvedThemeName === 'phonepe' && <Sparkles size={17} strokeWidth={2.4} />}
            {resolvedThemeName === 'light' && <Sun size={18} strokeWidth={2.4} />}
            {resolvedThemeName === 'dark' && <Moon size={17} strokeWidth={2.4} />}
          </button>
        </div>
      </header>
    );
  }

  // 3. STANDARD FINTECH HEADER
  return (
    <header className={`app-header ${!isHeaderExpanded ? 'collapsed' : 'expanded'}`}>
      {/* Row 1: Brand Identity & Large Profile Avatar + Expandable Toggle */}
      <div className="header-top-row">
        <div className="header-brand-group">
          {/* Logo with Peaked House + ₹ Badge */}
          <div className="header-logo-squircle">
            <Home size={24} strokeWidth={2.3} />
            <div className="header-logo-rupee-badge">₹</div>
          </div>

          <div className="header-brand-text">
            <h1 className="header-title">Namma Mane</h1>
            <div className="header-subtitle">
              {family?.name || 'Sri Raam Nilaya'} · {memberCount} {memberCount === 1 ? 'member' : 'members'}
            </div>
          </div>
        </div>

        {/* Right Action Cluster: 1-Tap Activity Catch-Up + 1-Tap Refresh + 1-Tap Theme Toggle + Compact Expand/Collapse Toggle + Profile Avatar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
          {/* 1-Tap Recent Activity Catch-Up Modal */}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('nmk-open-recent-activity'))}
            className="header-theme-toggle-btn"
            aria-label="Recent Household Activity & Settlements"
            title="Recent Activity & Catch-Up"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.2)',
              border: '1px solid rgba(255, 255, 255, 0.35)',
              color: '#FFFFFF',
              cursor: 'pointer',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
              flexShrink: 0,
              position: 'relative'
            }}
          >
            <Bell size={15} strokeWidth={2.4} />
            <span
              style={{
                position: 'absolute',
                top: 7,
                right: 7,
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: '#10B981',
                boxShadow: '0 0 6px #10B981'
              }}
            />
          </button>

          {/* 1-Tap Refresh Button */}
          <button
            type="button"
            onClick={() => setShowRefreshConfirm(true)}
            className="header-theme-toggle-btn"
            aria-label="Refresh Application & Data"
            title="Refresh App & Data"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.2)',
              border: '1px solid rgba(255, 255, 255, 0.35)',
              color: '#FFFFFF',
              cursor: 'pointer',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
              flexShrink: 0
            }}
          >
            <RotateCw size={15} strokeWidth={2.4} />
          </button>

          {/* 1-Tap Single Theme Toggle Button */}
          <button
            type="button"
            onClick={handleToggleTheme}
            className="header-theme-toggle-btn"
            aria-label={`Current theme: ${resolvedThemeName}. Tap to switch.`}
            title={`Theme: ${resolvedThemeName.toUpperCase()} (1-Tap Switch)`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.2)',
              border: '1px solid rgba(255, 255, 255, 0.35)',
              color: '#FFFFFF',
              cursor: 'pointer',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
              flexShrink: 0
            }}
          >
            {resolvedThemeName === 'phonepe' && <Sparkles size={16} strokeWidth={2.4} />}
            {resolvedThemeName === 'light' && <Sun size={17} strokeWidth={2.4} />}
            {resolvedThemeName === 'dark' && <Moon size={16} strokeWidth={2.4} />}
          </button>

          {/* Compact More/Less circular toggle */}
          <button
            type="button"
            onClick={toggleHeaderExpanded}
            className="header-expand-toggle-pill"
            aria-label={isHeaderExpanded ? 'Collapse Menu' : 'Expand Menu'}
            title={isHeaderExpanded ? 'Collapse Menu' : 'Expand Menu'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: isHeaderExpanded ? 'rgba(255, 255, 255, 0.28)' : 'rgba(255, 255, 255, 0.16)',
              border: '1px solid rgba(255, 255, 255, 0.28)',
              color: '#FFFFFF',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.1)',
              flexShrink: 0
            }}
          >
            <ChevronDown
              size={16}
              strokeWidth={2.5}
              style={{
                transform: isHeaderExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
              }}
            />
          </button>

          {/* User Profile Avatar Button */}
          <button
            type="button"
            onClick={() => setCurrentTab('profile')}
            className="header-profile-avatar"
            style={{
              width: 36,
              height: 36,
              overflow: 'hidden',
              padding: 0,
              borderRadius: '50%',
              border: '2px solid rgba(255, 255, 255, 0.65)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: 15,
              background: 'rgba(255, 255, 255, 0.25)',
              color: '#FFFFFF',
              cursor: 'pointer',
              flexShrink: 0
            }}
            aria-label="Open Account Profile Form"
          >
            {user?.photo ? (
              <img
                src={user.photo}
                alt={user?.name || 'User'}
                style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
              />
            ) : (
              user?.name ? user.name.charAt(0).toUpperCase() : 'H'
            )}
          </button>
        </div>
      </div>

      {/* Expandable Options Drawer (Smooth height animation) */}
      <div
        className="header-expandable-drawer"
        style={{
          maxHeight: isHeaderExpanded ? 180 : 0,
          opacity: isHeaderExpanded ? 1 : 0,
          overflow: 'hidden',
          transition: 'max-height 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s ease',
          pointerEvents: isHeaderExpanded ? 'auto' : 'none'
        }}
      >
        {/* Horizontal Divider */}
        <div className="header-horizontal-divider" style={{ margin: '12px 0 10px 0' }} />

        {/* Row 2: Action Pills [ Refresh ] [ Pantry ] [ Bills ] [ Vault ] [ App ] [ Admin ] */}
        <div className={`header-action-pills ${user?.isAdmin ? 'six-col' : 'five-col'}`}>
          <button
            type="button"
            onClick={() => setShowRefreshConfirm(true)}
            className="header-pill-btn"
            aria-label="Refresh Application & Data"
            title="Refresh App & Data"
          >
            <RotateCw size={16} strokeWidth={2.2} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('pantry')}
            className={`header-pill-btn ${currentTab === 'pantry' ? 'active' : ''}`}
            aria-label="Household Pantry Checklist"
            title="Pantry Checklist"
          >
            <ShoppingBag size={16} strokeWidth={2.2} />
            <span>Pantry</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('bill')}
            className={`header-pill-btn ${currentTab === 'bill' ? 'active' : ''}`}
            aria-label="Bill Generator"
            title="Bill Generator"
          >
            <FileText size={16} strokeWidth={2.2} />
            <span>Bills</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('vault')}
            className={`header-pill-btn ${currentTab === 'vault' ? 'active' : ''}`}
            aria-label="Home Vault"
            title="Home Vault"
          >
            <Folder size={16} strokeWidth={2.2} />
            <span>Vault</span>
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('open-install-apk-modal'))}
            className="header-pill-btn"
            aria-label="Download Android App APK"
            title="Download APK / Install App"
          >
            <Smartphone size={16} strokeWidth={2.2} />
            <span>App</span>
          </button>

          {user?.isAdmin && (
            <button
              type="button"
              onClick={() => setCurrentTab('admin')}
              className={`header-pill-btn ${currentTab === 'admin' ? 'active' : ''}`}
              aria-label="Admin Console"
            >
              <Shield size={16} strokeWidth={2.2} />
              <span>Admin</span>
            </button>
          )}
        </div>
      </div>

      {/* FinTracker 4-Way Reactive Theme Selector Bottom Sheet */}
      <BottomSheet
        isOpen={showThemeSheet}
        onClose={() => setShowThemeSheet(false)}
        title="App Appearance"
        subtitle="Choose your fintech theme or synchronize with device OS"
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
    </header>
  );
};
