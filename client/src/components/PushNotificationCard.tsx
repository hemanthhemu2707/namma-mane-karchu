import React, { useState, useEffect } from 'react';
import {
  Bell,
  BellRing,
  BellOff,
  Send,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  isPushNotificationSupported,
  getPushPermissionState,
  getExistingPushSubscription,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  sendTestPushNotification,
  fetchPushServerStatus
} from '../utils/pushNotifications';

interface PushNotificationCardProps {
  compact?: boolean;
}

export const PushNotificationCard: React.FC<PushNotificationCardProps> = ({ compact = false }) => {
  const { token } = useAuth();

  const [supported, setSupported] = useState<boolean>(true);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [subscriptionsCount, setSubscriptionsCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [testing, setTesting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  const checkStatus = async () => {
    const isSupp = isPushNotificationSupported();
    setSupported(isSupp);
    if (!isSupp) {
      setPermission('unsupported');
      return;
    }

    const perm = getPushPermissionState();
    setPermission(perm);

    const sub = await getExistingPushSubscription();
    setIsSubscribed(Boolean(sub));

    if (token) {
      const serverStatus = await fetchPushServerStatus(token);
      setSubscriptionsCount(serverStatus.subscriptionsCount);
      if (serverStatus.hasActiveSubscription && !sub) {
        // Active on another device of this user
      }
    }
  };

  useEffect(() => {
    checkStatus();
  }, [token]);

  const handleToggleSubscription = async () => {
    if (!token) return;
    setLoading(true);
    setStatusMessage(null);

    try {
      if (isSubscribed) {
        const res = await unsubscribeFromPushNotifications(token);
        if (res.success) {
          setIsSubscribed(false);
          setStatusMessage({ text: 'Notifications disabled for this browser.', type: 'info' });
        } else {
          setStatusMessage({ text: res.message, type: 'error' });
        }
      } else {
        const res = await subscribeToPushNotifications(token);
        if (res.success) {
          setIsSubscribed(true);
          setPermission('granted');
          setStatusMessage({ text: 'Web push notifications enabled! 🔔', type: 'success' });
        } else {
          setStatusMessage({ text: res.message, type: 'error' });
        }
      }
      await checkStatus();
    } catch (err: any) {
      setStatusMessage({ text: err?.message || 'Action failed', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleSendTestPush = async () => {
    if (!token) return;
    setTesting(true);
    setStatusMessage(null);

    try {
      const res = await sendTestPushNotification(token);
      if (res.success) {
        setStatusMessage({ text: 'Test push notification sent! Check your device banner/lock screen.', type: 'success' });
      } else {
        setStatusMessage({ text: res.message, type: 'error' });
      }
    } catch (err: any) {
      setStatusMessage({ text: err?.message || 'Failed to dispatch test push', type: 'error' });
    } finally {
      setTesting(false);
    }
  };

  if (!supported) {
    return (
      <div
        className="fintech-card"
        style={{
          padding: 16,
          borderRadius: 16,
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          gap: 12
        }}
      >
        <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--bg-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)', flexShrink: 0 }}>
          <BellOff size={18} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Push Notifications Unsupported</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            This browser does not support the Web Push API. For iOS, install to Home Screen via Safari.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fintech-card"
      style={{
        padding: compact ? 16 : 18,
        borderRadius: 18,
        background: 'var(--bg-card)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: 14
      }}
    >
      {/* Header Row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0, flex: 1 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: isSubscribed ? 'var(--primary-subtle)' : 'var(--bg-subtle)',
              color: isSubscribed ? 'var(--primary)' : 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              marginTop: 1
            }}
          >
            {isSubscribed ? <BellRing size={20} /> : <Bell size={20} />}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0, lineHeight: 1.3 }}>
              Web Push Notifications
            </h3>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginTop: 3, lineHeight: 1.3 }}>
              Real-time roommate alerts on phone & desktop
            </span>
          </div>
        </div>

        {/* Status Pill */}
        <span
          className="badge-pill"
          style={{
            background: isSubscribed ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.12)',
            color: isSubscribed ? '#10B981' : '#EF4444',
            border: `1px solid ${isSubscribed ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.25)'}`,
            padding: '4px 10px',
            borderRadius: 20,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.4px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            marginTop: 2
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: isSubscribed ? '#10B981' : '#EF4444' }} />
          <span>{isSubscribed ? 'Active 🔔' : 'Disabled 🔕'}</span>
        </span>
      </div>

      {/* Benefits / Feature Bullets */}
      {!compact && (
        <div style={{ background: 'var(--bg-app)', borderRadius: 12, padding: '10px 14px', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: 14 }}>💸</span>
            <span>Instant alert when roommates add shared household expenses</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: 14 }}>🤝</span>
            <span>Immediate notification when UPI settlements are recorded or confirmed</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            <span style={{ fontSize: 14 }}>🛒</span>
            <span>Live updates when grocery needs are added or marked purchased</span>
          </div>
        </div>
      )}

      {/* Action Buttons Row */}
      <div style={{ display: 'grid', gridTemplateColumns: isSubscribed ? '1fr 1fr' : '1fr', gap: 8 }}>
        <button
          type="button"
          onClick={handleToggleSubscription}
          disabled={loading}
          className={isSubscribed ? 'btn-secondary' : 'btn-primary'}
          style={{
            minHeight: 40,
            fontSize: 13,
            fontWeight: 600,
            borderRadius: 20,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            whiteSpace: 'nowrap'
          }}
        >
          {loading ? (
            <RefreshCw size={15} className="spinner" />
          ) : isSubscribed ? (
            <BellOff size={15} />
          ) : (
            <BellRing size={15} />
          )}
          <span>{isSubscribed ? 'Disable on Device' : 'Enable Notifications'}</span>
        </button>

        {isSubscribed && (
          <button
            type="button"
            onClick={handleSendTestPush}
            disabled={testing}
            className="btn-primary"
            style={{
              minHeight: 40,
              fontSize: 13,
              fontWeight: 600,
              borderRadius: 20,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              whiteSpace: 'nowrap'
            }}
          >
            {testing ? <RefreshCw size={15} className="spinner" /> : <Send size={15} />}
            <span>Send Test Push</span>
          </button>
        )}
      </div>

      {/* Status Feedback Message */}
      {statusMessage && (
        <div
          style={{
            fontSize: 12,
            padding: '8px 12px',
            borderRadius: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background:
              statusMessage.type === 'success'
                ? 'var(--success-bg)'
                : statusMessage.type === 'error'
                ? 'var(--error-bg)'
                : 'var(--primary-subtle)',
            color:
              statusMessage.type === 'success'
                ? 'var(--success-text)'
                : statusMessage.type === 'error'
                ? 'var(--error-text)'
                : 'var(--primary)',
            border: `1px solid ${
              statusMessage.type === 'success'
                ? 'var(--success-border)'
                : statusMessage.type === 'error'
                ? 'var(--error-border)'
                : 'var(--border-subtle)'
            }`
          }}
        >
          {statusMessage.type === 'success' && <CheckCircle2 size={15} style={{ flexShrink: 0 }} />}
          {statusMessage.type === 'error' && <AlertCircle size={15} style={{ flexShrink: 0 }} />}
          {statusMessage.type === 'info' && <Bell size={15} style={{ flexShrink: 0 }} />}
          <span>{statusMessage.text}</span>
        </div>
      )}
    </div>
  );
};
