import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Sparkles, Sun, Moon, Monitor, RotateCw, Check } from 'lucide-react';

export const AppearanceSettingsView: React.FC = () => {
  const {
    themePreference,
    resolvedThemeName,
    theme,
    setThemePreference,
    handleToggleTheme,
    themes
  } = useTheme();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 4-Way Segmented Control Grid (Section 5.1) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '6px',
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

      {/* Theme Cards List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {themes.map((t) => {
          const isSelected = themePreference === t.id;
          return (
            <div
              key={t.id}
              onClick={() => setThemePreference(t.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 16px',
                borderRadius: 'var(--radius-lg)',
                border: `2px solid ${isSelected ? 'var(--primary)' : 'var(--border-subtle)'}`,
                background: isSelected ? 'var(--primary-subtle)' : 'var(--bg-card)',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: t.colorHex,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FFFFFF',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                  }}
                >
                  {t.id === 'phonepe' && <Sparkles size={18} />}
                  {t.id === 'light' && <Sun size={18} />}
                  {t.id === 'dark' && <Moon size={18} />}
                  {t.id === 'system' && <Monitor size={18} />}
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
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {t.subtitle}
                  </span>
                </div>
              </div>

              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  border: `2px solid ${isSelected ? 'var(--primary)' : 'var(--border-subtle)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: isSelected ? 'var(--primary)' : 'transparent',
                  color: '#FFFFFF'
                }}
              >
                {isSelected && <Check size={14} strokeWidth={3} />}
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
          minHeight: 42,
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
  );
};
