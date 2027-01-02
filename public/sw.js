// GENERATED FILE – mat badlein. Source: scripts/sw.template.js (npm run build isay dobara banata hai)
/* =====================================================================
   SMART SCHOOL – Service Worker
   YEH FILE SOURCE HAI. public/sw.js har `npm run build` par scripts/build-sw.mjs se isi se banti hai
   (BUILD ID har deploy par naya => browser ko naya version nazar aata hai => "Update" notification).

   PRIVACY RULES (is file ka sab se zaroori hissa):
   1. Sirf PUBLIC static files cache hoti hain: /_next/static/* (JS/CSS/fonts), icons, manifest, offline page.
   2. Kuch bhi private kabhi cache nahi hota: /api/*, /dashboard/*, /login, HTML pages, Supabase (doosra origin),
      aur woh requests jin mein Authorization header ho. Students/attendance/fees/tokens ka koi record yahan nahi.
   3. Pages (navigation) hamesha network se aate hain; sirf network na ho to offline page dikhta hai.
   4. Non-GET requests (POST/PUT/DELETE: attendance submit, fees, registration) service worker chhoota hi nahi.
   ===================================================================== */
const BUILD = 'local-my8m58o9';
const CACHE_PREFIX = 'ss-static-';
const STATIC_CACHE = CACHE_PREFIX + BUILD;
const OFFLINE_URL = '/offline.html';
const PRECACHE = [
  OFFLINE_URL, '/manifest.json', '/icon.svg', '/favicon.ico',
  '/icon-192.png', '/icon-512.png', '/icon-maskable-192.png', '/icon-maskable-512.png', '/apple-touch-icon.png',
];
const MAX_ENTRIES = 150;

// Sirf yeh paths cache ho sakte hain (allow-list). Baaqi sab network ke hawale.
function isStaticAsset(url) {
  const p = url.pathname;
  if (p.startsWith('/_next/static/')) return true;
  return PRECACHE.includes(p);
}
// Doosri hifazati line: in paths ko kisi bhi halat mein cache nahi karna
const PRIVATE = ['/api/', '/dashboard', '/login', '/register', '/reset', '/forgot', '/auth', '/_next/data', '/_next/image'];
function isPrivate(url) { return PRIVATE.some((x) => url.pathname === x.replace(/\/$/, '') || url.pathname.startsWith(x)); }

function cacheable(res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return false;
  const cc = res.headers.get('cache-control') || '';
  if (/no-store|private/i.test(cc)) return false;
  if (res.headers.has('set-cookie')) return false;
  return true;
}

async function trim(cache) {
  const keys = await cache.keys();
  const extra = keys.length - MAX_ENTRIES;
  if (extra <= 0) return;
  let removed = 0;
  for (const req of keys) {
    if (removed >= extra) break;
    if (PRECACHE.includes(new URL(req.url).pathname)) continue;
    await cache.delete(req); removed++;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(STATIC_CACHE);
    await cache.add(new Request(OFFLINE_URL, { cache: 'reload' }));      // offline page zaroori hai
    await Promise.all(PRECACHE.filter((u) => u !== OFFLINE_URL).map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    // skipWaiting yahan nahi: naya version tab lagta hai jab user "Update" dabaye (kaam ke beech page reload na ho)
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith(CACHE_PREFIX) && n !== STATIC_CACHE).map((n) => caches.delete(n))); // purani files replace
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  else if (d.type === 'CLEAR_CACHES') event.waitUntil(caches.keys().then((ns) => Promise.all(ns.filter((n) => n.startsWith('ss-')).map((n) => caches.delete(n)))));
  else if (d.type === 'GET_VERSION' && event.source) event.source.postMessage({ type: 'VERSION', build: BUILD });
});

async function navigate(req) {
  try {
    return await fetch(req);                                              // page hamesha network se (cache nahi hota)
  } catch (_) {
    const cache = await caches.open(STATIC_CACHE);
    return (await cache.match(OFFLINE_URL)) || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (cacheable(res)) { try { await cache.put(req, res.clone()); await trim(cache); } catch (_) {} }
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;                                       // POST/PUT/DELETE kabhi nahi
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;                        // Supabase / doosre sites kabhi nahi
  if (req.headers.has('authorization')) return;                           // token wali request kabhi nahi
  if (req.mode === 'navigate') { event.respondWith(navigate(req)); return; }
  if (isPrivate(url)) return;
  if (isStaticAsset(url)) event.respondWith(cacheFirst(req));
});
