import { Request, Response } from 'express';
import { waitUntil } from '@vercel/functions';
const loadWebPush: () => Promise<typeof import('web-push')> = require('../../webPush.cjs');
import { query } from '../config/db';
import type { AuthenticatedRequest } from '../middleware/authMiddleware';

const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
const expoToken = /^(Expo|Exponent)PushToken\[[a-zA-Z0-9_-]{10,256}\]$/;

function webEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)+notify\.windows\.com)$/.test(url.hostname);
  } catch { return false; }
}

export const getPublicKey = (_req: Request, res: Response) => {
  res.set('Cache-Control','no-store');
  if (!publicKey || !privateKey) return res.status(503).json({success:false,message:'Web notifications are not configured.'});
  return res.json({success:true,publicKey});
};

export const subscribePush = async (req: AuthenticatedRequest, res: Response) => {
  const { endpoint, keys } = req.body || {};
  const native = expoToken.test(endpoint);
  if (typeof endpoint !== 'string' || endpoint.length > 4096 ||
    (!native && (!webEndpoint(endpoint) || !/^[\w-]{87}=?$/.test(keys?.p256dh) || !/^[\w-]{22}(==)?$/.test(keys?.auth)))) {
    return res.status(400).json({success:false,message:'Invalid device subscription.'});
  }
  try {
    const {userId,familyId} = req.user!;
    await query(`INSERT INTO expance.tbl_push_subscriptions (us_id,fam_id,endpoint,p256dh,auth,user_agent)
      VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (endpoint) DO UPDATE SET
      reminder_preferences=CASE WHEN tbl_push_subscriptions.us_id=EXCLUDED.us_id AND tbl_push_subscriptions.fam_id=EXCLUDED.fam_id
        THEN tbl_push_subscriptions.reminder_preferences ELSE '{}'::jsonb END,
      us_id=EXCLUDED.us_id,fam_id=EXCLUDED.fam_id,p256dh=EXCLUDED.p256dh,auth=EXCLUDED.auth,
      user_agent=EXCLUDED.user_agent,updated_at=CURRENT_TIMESTAMP`,
      [userId,familyId,endpoint,native?'expo':keys.p256dh,native?'expo':keys.auth,req.headers['user-agent'] || null]);
    return res.json({success:true});
  } catch { return unavailable(res); }
};

export const unsubscribePush = async (req: AuthenticatedRequest, res: Response) => {
  try {
    await query('DELETE FROM expance.tbl_push_subscriptions WHERE endpoint=$1 AND us_id=$2 AND fam_id=$3',
      [req.body?.endpoint,req.user!.userId,req.user!.familyId]);
    return res.json({success:true});
  } catch { return unavailable(res); }
};

function unavailable(res: Response) {
  return res.status(503).json({success:false,message:'Notifications are temporarily unavailable. Please retry.'});
}

export const setReminderPreferences = async (req: AuthenticatedRequest, res: Response) => {
  const { endpoint, preferences } = req.body || {};
  const keys = ['rent','salary','daily','weekly','amounts'];
  if (typeof endpoint !== 'string' || !keys.every(key => typeof preferences?.[key] === 'boolean')) {
    return res.status(400).json({success:false,message:'Invalid preferences.'});
  }
  const settings = Object.fromEntries(keys.map(key => [key,preferences[key]]));
  try {
    const result = await query(
      'UPDATE expance.tbl_push_subscriptions SET reminder_preferences=$1 WHERE endpoint=$2 AND us_id=$3 AND fam_id=$4',
      [settings,endpoint,req.user!.userId,req.user!.familyId]
    );
    if (!result.rowCount) return res.status(404).json({success:false,message:'Enable this device first.'});
    return res.json({success:true});
  } catch { return unavailable(res); }
};

export const checkSubscriptionStatus = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {rows} = await query('SELECT endpoint,reminder_preferences AS preferences FROM expance.tbl_push_subscriptions WHERE us_id=$1 AND fam_id=$2',
      [req.user!.userId,req.user!.familyId]);
    return res.set('Cache-Control','no-store').json({success:true,subscriptions:rows,hasActiveSubscription:!!rows.length,subscriptionsCount:rows.length});
  } catch { return unavailable(res); }
};

export type Alert = {title:string;body:string;url:string;tag:string};
export type Device = {sub_id:number;endpoint:string;p256dh:string;auth:string};
const activeDevices = `SELECT s.sub_id,s.endpoint,s.p256dh,s.auth FROM expance.tbl_push_subscriptions s
  JOIN expance.tbluser u ON s.us_id=u.us_id AND s.fam_id=u.us_family_id
  WHERE u.us_isactive=1 AND u.us_approve_status=1 AND s.fam_id=$1`;

export async function deliver(device: Device, alert: Alert): Promise<boolean> {
  const {endpoint,p256dh,auth} = device;
  let expired = false;
  try {
    if (expoToken.test(endpoint)) {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method:'POST', signal:AbortSignal.timeout(8000), redirect:'error',
        headers:{'Content-Type':'application/json', ...(process.env.EXPO_ACCESS_TOKEN ? {Authorization:'Bearer '+process.env.EXPO_ACCESS_TOKEN} : {})},
        body:JSON.stringify({to:endpoint,title:alert.title,body:alert.body,sound:'default',channelId:'household',ttl:3600,data:{url:alert.url}})
      });
      const {data} = await response.json() as any;
      if (response.ok && data?.status === 'ok') return true;
      expired = data?.details?.error === 'DeviceNotRegistered';
    } else if (webEndpoint(endpoint) && publicKey && privateKey) {
      const webpush = await loadWebPush();
      await webpush.sendNotification({endpoint,keys:{p256dh,auth}},JSON.stringify(alert),{
        timeout:8000,TTL:3600,vapidDetails:{publicKey,privateKey,subject:process.env.VAPID_SUBJECT || 'https://namma-mane-karchu.vercel.app/'}
      });
      return true;
    }
  } catch (error: any) { expired = [404,410].includes(error.statusCode); }
  if (expired) await query('DELETE FROM expance.tbl_push_subscriptions WHERE sub_id=$1 AND endpoint=$2',[device.sub_id,endpoint]);
  return false;
}

export const sendTestPush = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {rows} = await query(activeDevices + ' AND s.us_id=$2 AND s.endpoint=$3',
      [req.user!.familyId,req.user!.userId,req.body?.endpoint]);
    if (!rows.length) return res.status(404).json({success:false,message:'Enable alerts on this device first.'});
    const sent = await deliver(rows[0],{title:'Namma Mane Karchu',body:'Test alert for this device.',url:'/?tab=profile',tag:'test'});
    return res.status(sent ? 200 : 502).json({success:sent,message:sent ? 'Test accepted by the push service.' : 'Delivery failed. Try enabling alerts again.'});
  } catch { return unavailable(res); }
};

// Keep the serverless invocation alive after the transaction commits, without delaying the API response.
export function sendPushToFamily(familyId:number, actor:number, alert:Alert) {
  const task = query(activeDevices + ' AND s.us_id <> $2',[familyId,actor])
    .then(({rows}) => Promise.allSettled(rows.map(device => deliver(device,alert))))
    .catch(() => { console.warn('Household notification dispatch failed'); });
  if (process.env.VERCEL) waitUntil(task);
  return task;
}
