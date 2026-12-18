type NativeResult = {endpoint?:string;error?:string};
declare global {
  interface Window {
    ReactNativeWebView?: {postMessage: (message:string) => void};
  }
}

export const nativeApp = !!window.ReactNativeWebView;
export const supported = nativeApp || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext);

async function device(enable = false): Promise<string | undefined> {
  if (!nativeApp) {
    if (!supported) return;
    const registration = await navigator.serviceWorker.getRegistration('/');
    return (await registration?.pushManager.getSubscription())?.endpoint;
  }
  return new Promise((resolve,reject) => {
    const id = crypto.randomUUID();
    function finish() {
      window.removeEventListener('nmk-device',receive);
      clearTimeout(timer);
    }
    function receive(event: Event) {
      const result: NativeResult & {id:string} = (event as CustomEvent).detail;
      if (result.id !== id) return;
      finish();
      if (result.error) reject(new Error(result.error));
      else resolve(result.endpoint);
    }
    const timer = setTimeout(() => { finish();reject(new Error('Device did not respond. Try again.')); },45000);
    window.addEventListener('nmk-device',receive);
    window.ReactNativeWebView?.postMessage(JSON.stringify({type:'DEVICE',enable,id}));
  });
}

async function pushApi(token:string, path:string, body?:unknown) {
  const response = await fetch('/api/push/' + path,{
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    cache:'no-store', method:body ? 'POST' : 'GET', body:JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.message || 'Unable to reach the notification service.');
  return data;
}

const keyString = (key:ArrayBuffer|null) => key && btoa(String.fromCharCode(...new Uint8Array(key))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');

export const defaults = {rent:true,salary:true,daily:true,weekly:true,amounts:false};
export type ReminderPreferences = typeof defaults;

export async function savePreferences(token:string, preferences: ReminderPreferences) {
  const endpoint = await device();
  if (!endpoint) throw new Error('Enable this device first.');
  await pushApi(token,'preferences',{endpoint,preferences});
}

export async function status(token:string): Promise<ReminderPreferences | false> {
  if (!supported) return false;
  const endpoint = await device();
  if (!endpoint) return false;
  const remote = await pushApi(token,'status');
  const subscription = remote.subscriptions?.find((row:{endpoint:string}) => row.endpoint === endpoint);
  if (!subscription) return false;
  const preferences = {...defaults,...subscription.preferences};
  if (nativeApp) return preferences;
  const registration = await navigator.serviceWorker.getRegistration('/');
  const current = await registration?.pushManager.getSubscription();
  const {publicKey} = await pushApi(token,'public-key');
  return Notification.permission === 'granted' && keyString(current?.options.applicationServerKey || null) === publicKey ? preferences : false;
}

export async function enable(token:string) {
  if (nativeApp) {
    const endpoint = await device(true);
    if (!endpoint) throw new Error('Enable notifications in device settings.');
    await pushApi(token,'subscribe',{endpoint});
    return;
  }
  if (await Notification.requestPermission() !== 'granted') throw new Error('Allow notifications in your device settings and try again.');
  const {publicKey} = await pushApi(token,'public-key');
  const registration = await navigator.serviceWorker.getRegistration('/');
  if (!registration?.active) throw new Error('Wait for installation to finish, then try again.');
  let sub = await registration.pushManager.getSubscription();
  if (sub && keyString(sub.options.applicationServerKey) !== publicKey) {
    await sub.unsubscribe();
    sub = null;
  }
  const applicationServerKey = Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c => c.charCodeAt(0));
  sub ||= await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
  await pushApi(token,'subscribe',sub.toJSON());
}

export async function unsubscribeFromPushNotifications(token:string) {
  const result = {success:true,message:'Notifications disabled.'};
  if (!supported) return result;
  const endpoint = await device();
  if (!endpoint) return result;
  try {
    await pushApi(token,'unsubscribe',{endpoint});
  } finally {
    if (!nativeApp) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = await reg?.pushManager.getSubscription();
      if (sub?.endpoint === endpoint) await sub.unsubscribe();
      const shown = await reg?.getNotifications();
      shown?.forEach(n => n.close());
    }
  }
  return result;
}

export async function testDevice(token:string) {
  const endpoint = await device();
  if (!endpoint) throw new Error('Enable alerts on this device first.');
  return (await pushApi(token,'test',{endpoint})).message;
}

// Keep the existing push utility API available to other clients.
export const getExistingPushSubscription = async () =>
  (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();
export async function subscribeToPushNotifications(token:string) {
  await enable(token);
  return {success:true,message:'Notifications enabled.'};
}
export async function sendTestPushNotification(token:string) {
  return {success:true,message:await testDevice(token)};
}
