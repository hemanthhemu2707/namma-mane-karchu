import React from 'react';

export interface AppLoaderProps {
  /** If true, renders fixed full-screen overlay (splash/tab switch) */
  fullscreen?: boolean;
  /** Custom dynamic status message below the progress track */
  message?: string;
  /** Whether to show the bottom footer "Family expense tracker" */
  showFooter?: boolean;
  /** If true, renders a slightly more compact layout for view containers */
  compact?: boolean;
}

export const AppLoader: React.FC<AppLoaderProps> = ({
  fullscreen = false,
  message = 'Getting things ready...',
  showFooter = true,
  compact = false
}) => {
  return (
    <div
      className={fullscreen ? 'app-loader-fullscreen' : 'app-loader-inline'}
      role="status"
      aria-live="polite"
      style={compact ? { minHeight: 280, padding: 24 } : undefined}
    >
      {/* Concentric Ambient Waves / Ripple Rings */}
      <div className="loader-ambient-rings" aria-hidden="true">
        <div className="loader-ring loader-ring-1" />
        <div className="loader-ring loader-ring-2" />
        <div className="loader-ring loader-ring-3" />
        <div className="loader-ring loader-ring-4" />
        <div className="loader-ring loader-ring-5" />
      </div>

      {/* Central Branded Squircle with House + Rupee Icon */}
      <div className="loader-badge-container">
        <div
          className="loader-squircle"
          style={compact ? { width: 76, height: 76, borderRadius: 22 } : undefined}
        >
          <svg
            width={compact ? 38 : 46}
            height={compact ? 38 : 46}
            viewBox="0 0 44 44"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Peaked-Roof House Outline */}
            <path
              d="M22 6L7 18.5V36C7 37.1 7.9 38 9 38H35C36.1 38 37 37.1 37 36V18.5L22 6Z"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Indian Rupee ₹ Top Bar */}
            <path
              d="M16.5 18.5H27.5"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            {/* Indian Rupee ₹ Middle Bar */}
            <path
              d="M16.5 22.5H25.5"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            {/* Indian Rupee ₹ Stem & Upper Curve */}
            <path
              d="M19 18.5V27H20.5C23.2 27 25 25.5 25 22.8C25 20.2 23.2 18.5 20.5 18.5H19Z"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Indian Rupee ₹ Slanted Leg */}
            <path
              d="M20 27L26.5 33.5"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      {/* Title & Subtitle */}
      <div style={{ position: 'relative', zIndex: 2, textAlign: 'center' }}>
        <h1
          style={{
            fontSize: compact ? 20 : 25,
            fontWeight: 700,
            color: 'var(--text-primary, #1E1B4B)',
            letterSpacing: '-0.4px',
            margin: 0,
            lineHeight: 1.2
          }}
        >
          Namma Mane Karchu
        </h1>
        <p
          style={{
            fontSize: compact ? 13 : 14.5,
            fontWeight: 450,
            color: 'var(--text-secondary, #64748B)',
            margin: '6px 0 0 0',
            letterSpacing: '-0.1px'
          }}
        >
          Manage your home. Together.
        </p>

        {/* Shimmer Indeterminate Progress Track */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div className="loader-progress-track">
            <div className="loader-progress-bar" />
          </div>
        </div>

        {/* Dynamic Contextual Status Message */}
        <p
          style={{
            fontSize: 13,
            fontWeight: 400,
            color: 'var(--text-tertiary, #94A3B8)',
            margin: '12px 0 0 0',
            minHeight: 20
          }}
        >
          {message}
        </p>
      </div>

      {/* Bottom Pinned Footer */}
      {showFooter && fullscreen && (
        <div className="loader-footer-pinned">
          Family expense tracker
        </div>
      )}
    </div>
  );
};
