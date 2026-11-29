import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App Uncaught ErrorBoundary caught:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            background: 'var(--bg-app, #0B071A)',
            color: 'var(--text-primary, #FFFFFF)',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
          }}
        >
          <div
            style={{
              maxWidth: 380,
              width: '100%',
              background: 'var(--bg-card, #140E2E)',
              padding: 24,
              borderRadius: 20,
              border: '1.5px solid var(--border-subtle, #34296B)',
              textAlign: 'center',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.5)'
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.15)',
                color: '#EF4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto'
              }}
            >
              <AlertTriangle size={28} />
            </div>

            <h2 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 8px 0' }}>
              Something went wrong
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary, #B8B0D6)', margin: '0 0 20px 0', lineHeight: 1.5 }}>
              The application encountered a temporary display issue after returning from an external app.
            </p>

            <button
              onClick={this.handleReload}
              style={{
                width: '100%',
                minHeight: 46,
                borderRadius: 12,
                border: 'none',
                background: 'linear-gradient(135deg, #6739B7 0%, #4C1D95 100%)',
                color: '#FFFFFF',
                fontSize: 14,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={16} />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
