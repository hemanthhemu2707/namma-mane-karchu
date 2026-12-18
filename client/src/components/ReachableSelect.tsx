import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, X } from 'lucide-react';

export interface ReachableOption {
  value: any;
  label: string;
  icon?: React.ReactNode;
  subtitle?: string;
}

export interface ReachableSelectProps {
  label?: string;
  value: any;
  onChange: (val: any) => void;
  options: ReachableOption[];
  placeholder?: string;
  title?: string;
  searchable?: boolean;
  disabled?: boolean;
  mode?: 'dropdown' | 'sheet';
  style?: React.CSSProperties;
  triggerStyle?: React.CSSProperties;
}

export const ReachableSelect: React.FC<ReachableSelectProps> = ({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  title,
  searchable = true,
  disabled = false,
  mode = 'dropdown',
  style,
  triggerStyle
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((o) => String(o.value) === String(value)),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subtitle && o.subtitle.toLowerCase().includes(q))
    );
  }, [options, searchQuery]);

  const handleSelect = (val: any) => {
    onChange(val);
    setIsOpen(false);
    setSearchQuery('');
  };

  // Close dropdown on outside click or touch
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isOpen]);

  const sheetTitle = title || label || 'Select Option';

  return (
    <div
      ref={containerRef}
      style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 6, ...style }}
    >
      {label && <label className="input-label" style={{ marginBottom: 0 }}>{label}</label>}

      {/* Trigger Button (Fixed In-Place Select Field) */}
      <button
        type="button"
        aria-label={placeholder || sheetTitle}
        aria-expanded={isOpen}
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setSearchQuery('');
            setIsOpen(!isOpen);
          }
        }}
        style={{
          width: '100%',
          minHeight: 48,
          padding: '0 14px',
          background: 'var(--bg-card)',
          border: `1.5px solid ${isOpen ? 'var(--primary)' : 'var(--border-subtle)'}`,
          borderRadius: 'var(--radius-md)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          textAlign: 'left',
          boxShadow: isOpen ? '0 0 0 3px var(--primary-subtle)' : 'none',
          transition: 'border-color var(--transition-fast), box-shadow var(--transition-fast)',
          ...triggerStyle
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
          {selectedOption?.icon && (
            <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
              {selectedOption.icon}
            </div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: selectedOption ? 'var(--text-primary)' : 'var(--text-tertiary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </div>
            {selectedOption?.subtitle && (
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {selectedOption.subtitle}
              </div>
            )}
          </div>
        </div>

        <ChevronDown
          size={18}
          style={{
            color: isOpen ? 'var(--primary)' : 'var(--text-tertiary)',
            flexShrink: 0,
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease'
          }}
        />
      </button>

      {/* 1. FIXED IN-PLACE SEARCHABLE DROPDOWN (Anchored directly under the trigger) */}
      {isOpen && mode === 'dropdown' && (
        <div role="group" aria-label={sheetTitle}
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 1000,
            background: 'var(--bg-card)',
            border: '1.5px solid var(--primary)',
            borderRadius: 'var(--radius-md)',
            boxShadow: '0 12px 36px rgba(0, 0, 0, 0.4)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {/* Search Bar at Top of Fixed Dropdown */}
          {searchable && (
            <div
              style={{
                padding: '8px 10px',
                borderBottom: '1px solid var(--border-subtle)',
                background: 'var(--bg-app)'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left: 10,
                    color: 'var(--text-tertiary)'
                  }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${label || 'options'}...`}
                  className="input-control"
                  style={{
                    height: 36,
                    paddingLeft: 32,
                    paddingRight: searchQuery ? 30 : 10,
                    fontSize: 13,
                    background: 'var(--bg-card)'
                  }}
                  autoFocus
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{
                      position: 'absolute',
                      right: 8,
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-tertiary)',
                      cursor: 'pointer',
                      padding: 2
                    }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options List */}
          <div
            style={{
              maxHeight: 230,
              overflowY: 'auto',
              padding: '6px',
              display: 'flex',
              flexDirection: 'column',
              gap: 4
            }}
          >
            {filteredOptions.length === 0 ? (
              <div
                style={{
                  padding: '18px 12px',
                  textAlign: 'center',
                  fontSize: 13,
                  color: 'var(--text-secondary)'
                }}
              >
                No matching options found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);

                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      minHeight: 44,
                      borderRadius: 12,
                      border: isSelected ? '1px solid var(--primary)' : '1px solid transparent',
                      background: isSelected ? 'var(--primary-subtle)' : 'transparent',
                      color: isSelected ? 'var(--primary)' : 'var(--text-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                      {opt.icon && (
                        <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                          {opt.icon}
                        </div>
                      )}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 13.5,
                            fontWeight: isSelected ? 700 : 500,
                            color: isSelected ? 'var(--primary)' : 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {opt.label}
                        </div>
                        {opt.subtitle && (
                          <div
                            style={{
                              fontSize: 11,
                              color: 'var(--text-secondary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}
                          >
                            {opt.subtitle}
                          </div>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <Check size={16} strokeWidth={2.5} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 2. OPTIONAL BOTTOM SHEET MODE (If explicitly set to mode='sheet') */}
      {isOpen && mode === 'sheet' && createPortal(
        <div
          className="sheet-overlay"
          style={{ zIndex: 300 }}
          onClick={() => {
            setIsOpen(false);
            setSearchQuery('');
          }}
        >
          <div
            className="sheet-modal"
            style={{
              maxHeight: '82vh',
              display: 'flex',
              flexDirection: 'column',
              background: 'var(--bg-card)',
              borderTopLeftRadius: 'var(--radius-sheet)',
              borderTopRightRadius: 'var(--radius-sheet)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-xl)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Pill */}
            <div className="sheet-drag-handle" style={{ margin: '12px auto 6px auto' }} />

            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 20px 14px 20px',
                borderBottom: '1px solid var(--border-subtle)'
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: 18,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    letterSpacing: '-0.3px',
                    margin: 0
                  }}
                >
                  {sheetTitle}
                </h3>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Tap to select an option
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setSearchQuery('');
                }}
                style={{
                  background: 'var(--bg-app)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '50%',
                  width: 32,
                  height: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: 'var(--text-secondary)'
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Search Input */}
            {searchable && (
              <div style={{ padding: '12px 16px 4px 16px' }}>
                <div style={{ position: 'relative' }}>
                  <Search
                    size={16}
                    style={{
                      position: 'absolute',
                      left: 14,
                      top: 15,
                      color: 'var(--text-tertiary)'
                    }}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${sheetTitle.toLowerCase()}...`}
                    className="input-control"
                    style={{ paddingLeft: 38, paddingRight: searchQuery ? 36 : 14 }}
                    autoFocus
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      style={{
                        position: 'absolute',
                        right: 12,
                        top: 14,
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-tertiary)',
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Options List */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '12px 16px 28px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                maxHeight: '60vh'
              }}
            >
              {filteredOptions.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '32px 16px',
                    color: 'var(--text-secondary)',
                    fontSize: 13
                  }}
                >
                  No matching options found for "{searchQuery}"
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = String(opt.value) === String(value);

                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => handleSelect(opt.value)}
                      style={{
                        width: '100%',
                        minHeight: 52,
                        padding: '10px 14px',
                        background: isSelected ? 'var(--primary-subtle)' : 'var(--bg-app)',
                        border: isSelected
                          ? '1.5px solid var(--primary)'
                          : '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-md)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all var(--transition-fast)'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          minWidth: 0,
                          flex: 1
                        }}
                      >
                        {opt.icon && (
                          <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                            {opt.icon}
                          </div>
                        )}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: isSelected ? 700 : 600,
                              color: isSelected ? 'var(--primary)' : 'var(--text-primary)'
                            }}
                          >
                            {opt.label}
                          </div>
                          {opt.subtitle && (
                            <div
                              style={{
                                fontSize: 12,
                                color: 'var(--text-secondary)',
                                marginTop: 2
                              }}
                            >
                              {opt.subtitle}
                            </div>
                          )}
                        </div>
                      </div>

                      {isSelected ? (
                        <div
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: '50%',
                            background: 'var(--primary)',
                            color: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          <Check size={16} strokeWidth={3} />
                        </div>
                      ) : (
                        <div
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: '50%',
                            border: '1.5px solid var(--border-subtle)',
                            flexShrink: 0
                          }}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
