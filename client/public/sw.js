// Vite prepends the exact public shell URLs and their content revision at build time.
const cacheName = 'nmk-shell-' + revision;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(shell.map(path => new Request(path, { cache: 'reload', credentials: 'omit' })));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => /^nmk-(shell-|cache-)/.test(key) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'UPDATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || request.headers.has('Authorization')) return;
  const navigation = request.mode === 'navigate' && ['/', '/index.html'].includes(url.pathname);
  if (!navigation && (!shell.includes(url.pathname) || url.search || url.pathname === '/')) return;
  // Keep each page paired with its own hashed build until the update is accepted.
  event.respondWith(caches.open(cacheName).then(async cache =>
    (await cache.match(navigation ? '/' : url.pathname)) || fetch(request)));
});
function target(value) {
  try {
    const url = new URL(value, location.origin);
    const tab = url.searchParams.get('tab') || url.hash.slice(1);
    if (url.origin !== location.origin) return '/';
    const field = tab === 'analytics' ? 'week' : tab === 'ledger' ? 'day' : '';
    const date = field && url.searchParams.get(field);
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) return '/?tab=' + tab + '&' + field + '=' + date;
    if (['ledger','settlements','pantry','profile','analytics'].includes(tab)) return '/?tab=' + tab;
  } catch {}
  return '/';
}
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data.json() || {}; } catch {}
  const url = target(data.url);
  event.waitUntil(self.registration.showNotification(data.title || 'Namma Mane Karchu', {
    body: data.body || 'Open the app to check household activity.',
    icon: '/icons/icon-192.png', tag: data.tag || 'household', data: {url}
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = target(event.notification.data?.url);
    const windows = await self.clients.matchAll({type:'window'});
    const page = windows.find(client => ['/', '/index.html'].includes(new URL(client.url).pathname));
    if (!page) return self.clients.openWindow(url);
    await page.focus();
    page.postMessage({type:'OPEN',url});
  })());
});
