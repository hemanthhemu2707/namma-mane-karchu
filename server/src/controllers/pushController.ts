import { Request, Response } from 'express';
import { query } from '../config/db';

const PUBLIC_KEY =
  process.env.VAPID_PUBLIC_KEY ||
  'BNpaYQRloVBLTNuUyWBGyCLY7IK7PgNnYCq6hTuMCOKLabcFc_qMWunYq7QNRFTaS4ep7_QG-f21MH8M-4U4mzM';
const PRIVATE_KEY =
  process.env.VAPID_PRIVATE_KEY ||
  'glSKus-hSrl5Ev1SttxdGzsUkykuWV1rfZvUNv2MFxw';
const SUBJECT = process.env.VAPID_SUBJECT || 'mailto:hemanthhemu2707@gmail.com';

let webpushInstance: any = null;

async function getWebPush(): Promise<any> {
  if (!webpushInstance) {
    const mod: any = await import('web-push');
    webpushInstance = mod.default || mod;
    try {
      webpushInstance.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
    } catch (err) {
      console.warn('Failed to set VAPID details:', err);
    }
  }
  return webpushInstance;
}

/**
 * Returns public VAPID key to browser client
 */
export const getPublicKey = async (_req: Request, res: Response) => {
  return res.json({
    success: true,
    publicKey: PUBLIC_KEY
  });
};

/**
 * Register or update push subscription for current user & family
 */
export const subscribePush = async (req: any, res: Response) => {
  try {
    const userId = Number(req.user?.userId || req.user?.us_id);
    const famId = Number(req.user?.familyId || req.user?.fam_id);

    if (!userId || !famId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const { endpoint, keys, userAgent } = req.body;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ success: false, message: 'Invalid subscription payload' });
    }

    const upsertSql = `
      INSERT INTO expance.tbl_push_subscriptions (us_id, fam_id, endpoint, p256dh, auth, user_agent, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      ON CONFLICT (endpoint) DO UPDATE
      SET us_id = EXCLUDED.us_id,
          fam_id = EXCLUDED.fam_id,
          p256dh = EXCLUDED.p256dh,
          auth = EXCLUDED.auth,
          user_agent = EXCLUDED.user_agent,
          updated_at = CURRENT_TIMESTAMP
      RETURNING sub_id, us_id, fam_id, created_at;
    `;

    const result = await query(upsertSql, [
      userId,
      famId,
      endpoint,
      keys.p256dh,
      keys.auth,
      userAgent || req.headers['user-agent'] || null
    ]);

    return res.json({
      success: true,
      message: 'Push notification subscription saved successfully',
      subscription: result.rows[0]
    });
  } catch (error: any) {
    console.error('Push subscribe error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to save subscription' });
  }
};

/**
 * Unsubscribe / remove push subscription endpoint
 */
export const unsubscribePush = async (req: any, res: Response) => {
  try {
    const { endpoint } = req.body;
    if (!endpoint) {
      return res.status(400).json({ success: false, message: 'Endpoint is required' });
    }

    await query('DELETE FROM expance.tbl_push_subscriptions WHERE endpoint = $1', [endpoint]);

    return res.json({
      success: true,
      message: 'Push notification subscription removed successfully'
    });
  } catch (error: any) {
    console.error('Push unsubscribe error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to unsubscribe' });
  }
};

/**
 * Check active subscription status for current logged-in user
 */
export const checkSubscriptionStatus = async (req: any, res: Response) => {
  try {
    const userId = Number(req.user?.userId || req.user?.us_id);
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const result = await query(
      'SELECT sub_id, endpoint, user_agent, created_at FROM expance.tbl_push_subscriptions WHERE us_id = $1 ORDER BY created_at DESC',
      [userId]
    );

    return res.json({
      success: true,
      hasActiveSubscription: result.rows.length > 0,
      subscriptionsCount: result.rows.length,
      subscriptions: result.rows
    });
  } catch (error: any) {
    console.error('Check push status error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to check status' });
  }
};

/**
 * Send test push notification directly to user's registered devices
 */
export const sendTestPush = async (req: any, res: Response) => {
  try {
    const userId = Number(req.user?.userId || req.user?.us_id);
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const subscriptions = await query(
      'SELECT sub_id, endpoint, p256dh, auth FROM expance.tbl_push_subscriptions WHERE us_id = $1',
      [userId]
    );

    if (subscriptions.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No push subscription found on server for your account. Please enable notifications first.'
      });
    }

    const webpush = await getWebPush();

    const payload = JSON.stringify({
      title: '🔔 Namma Mane Karchu Alert',
      body: 'Web push notifications are configured & active on this device! 🚀',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      url: '/',
      tag: 'test-push-notification',
      timestamp: Date.now()
    });

    let sentCount = 0;
    const errors: any[] = [];

    for (const sub of subscriptions.rows) {
      const pushConfig = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth
        }
      };

      try {
        await webpush.sendNotification(pushConfig, payload);
        sentCount++;
      } catch (err: any) {
        console.error('Failed to send test push to endpoint:', err?.statusCode || err);
        if (err?.statusCode === 410 || err?.statusCode === 404) {
          // Expired subscription - clean up
          await query('DELETE FROM expance.tbl_push_subscriptions WHERE sub_id = $1', [sub.sub_id]);
        }
        errors.push(err?.message || 'Dispatch error');
      }
    }

    return res.json({
      success: sentCount > 0,
      message: `Test push sent to ${sentCount} device(s)`,
      sentCount,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error: any) {
    console.error('Send test push error:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to send test notification' });
  }
};

/**
 * Dispatch Push Notification across household family members
 * (e.g. when an expense is added, settlement recorded, or pantry item requested)
 */
export const sendPushToFamily = async (
  famId: number,
  excludeUserId: number | null,
  payloadData: { title: string; body: string; url?: string; tag?: string }
): Promise<{ sentCount: number; expiredCount: number }> => {
  try {
    let sql = 'SELECT sub_id, endpoint, p256dh, auth FROM expance.tbl_push_subscriptions WHERE fam_id = $1';
    const params: any[] = [famId];

    if (excludeUserId) {
      sql += ' AND us_id != $2';
      params.push(excludeUserId);
    }

    const subs = await query(sql, params);
    if (subs.rows.length === 0) {
      return { sentCount: 0, expiredCount: 0 };
    }

    const webpush = await getWebPush();

    const payload = JSON.stringify({
      title: payloadData.title,
      body: payloadData.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      url: payloadData.url || '/',
      tag: payloadData.tag || 'household-update',
      timestamp: Date.now()
    });

    let sentCount = 0;
    let expiredCount = 0;

    for (const sub of subs.rows) {
      const pushConfig = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth
        }
      };

      try {
        await webpush.sendNotification(pushConfig, payload);
        sentCount++;
      } catch (err: any) {
        if (err?.statusCode === 410 || err?.statusCode === 404) {
          await query('DELETE FROM expance.tbl_push_subscriptions WHERE sub_id = $1', [sub.sub_id]);
          expiredCount++;
        }
      }
    }

    return { sentCount, expiredCount };
  } catch (err) {
    console.error('sendPushToFamily error:', err);
    return { sentCount: 0, expiredCount: 0 };
  }
};
