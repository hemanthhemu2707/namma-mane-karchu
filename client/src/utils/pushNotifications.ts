/**
 * Web Push Notifications Utility for Namma Mane Karchu
 * Manages ServiceWorker PushManager subscriptions, VAPID key conversion, and backend synchronization.
 */

const API_BASE_URL = '';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushNotificationSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getPushPermissionState(): NotificationPermission | 'unsupported' {
  if (!isPushNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushNotificationSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch (err) {
    console.warn('Failed to query existing push subscription:', err);
    return null;
  }
}

/**
 * Request notification permission, obtain browser push subscription, and sync with backend
 */
export async function subscribeToPushNotifications(token: string): Promise<{
  success: boolean;
  message: string;
  subscription?: PushSubscription;
}> {
  if (!isPushNotificationSupported()) {
    return {
      success: false,
      message: 'Web push notifications are not supported by this browser/platform.'
    };
  }

  // 1. Request native browser notification permission
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      success: false,
      message: 'Notification permission was denied by the user.'
    };
  }

  try {
    // 2. Fetch public VAPID key from backend
    const keyRes = await fetch(`${API_BASE_URL}/api/push/public-key`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!keyRes.ok) {
      throw new Error(`Failed to retrieve VAPID key: HTTP ${keyRes.status}`);
    }

    const { publicKey } = await keyRes.json();
    if (!publicKey) {
      throw new Error('Server returned empty public VAPID key');
    }

    // 3. Register push subscription with browser PushManager
    const registration = await navigator.serviceWorker.ready;
    const applicationServerKey = urlBase64ToUint8Array(publicKey);

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey as any
      });
    }

    const subJson = subscription.toJSON();

    // 4. Send subscription credentials to backend
    const syncRes = await fetch(`${API_BASE_URL}/api/push/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subJson.keys?.p256dh,
          auth: subJson.keys?.auth
        },
        userAgent: navigator.userAgent
      })
    });

    const syncData = await syncRes.json();
    if (!syncRes.ok || !syncData.success) {
      throw new Error(syncData.message || 'Failed to register subscription on server');
    }

    return {
      success: true,
      message: 'Push notifications enabled successfully! 🔔',
      subscription
    };
  } catch (error: any) {
    console.error('subscribeToPushNotifications error:', error);
    return {
      success: false,
      message: error?.message || 'Failed to complete push subscription'
    };
  }
}

/**
 * Unsubscribe push subscription and remove endpoint from backend
 */
export async function unsubscribeFromPushNotifications(token: string): Promise<{
  success: boolean;
  message: string;
}> {
  if (!isPushNotificationSupported()) {
    return { success: false, message: 'Push notifications not supported.' };
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();

      await fetch(`${API_BASE_URL}/api/push/unsubscribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ endpoint })
      }).catch(() => undefined);
    }

    return {
      success: true,
      message: 'Push notifications disabled.'
    };
  } catch (error: any) {
    console.error('unsubscribeFromPushNotifications error:', error);
    return {
      success: false,
      message: error?.message || 'Failed to unsubscribe'
    };
  }
}

/**
 * Send an immediate test push notification from backend to this device
 */
export async function sendTestPushNotification(token: string): Promise<{
  success: boolean;
  message: string;
}> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/push/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    });

    const data = await res.json();
    return {
      success: res.ok && data.success,
      message: data.message || (res.ok ? 'Test push dispatched!' : 'Failed to send test push')
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Network error triggering test push'
    };
  }
}

/**
 * Check backend database status of active subscriptions for current user
 */
export async function fetchPushServerStatus(token: string): Promise<{
  hasActiveSubscription: boolean;
  subscriptionsCount: number;
}> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/push/status`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    if (!res.ok) return { hasActiveSubscription: false, subscriptionsCount: 0 };
    const data = await res.json();
    return {
      hasActiveSubscription: Boolean(data.hasActiveSubscription),
      subscriptionsCount: Number(data.subscriptionsCount || 0)
    };
  } catch {
    return { hasActiveSubscription: false, subscriptionsCount: 0 };
  }
}
