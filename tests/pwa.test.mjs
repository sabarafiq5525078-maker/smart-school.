// Service worker test (koi browser/network nahi chahiye):  npm run test:pwa
// public/sw.js ko nakli worker environment mein chala kar check karta hai ke:
//  - sirf public static files cache hoti hain, private cheezein (API, dashboard, login, Supabase, token wali requests) kabhi nahi
//  - offline par offline page milta hai, online par pages hamesha network se
//  - naye version par purani cache replace hoti hai
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
const ORIGIN = 'https://school.test';
let fail = 0;
const ok = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`); if (!cond) fail++; };

// ---- nakli Cache Storage ----
class FakeCache {
  constructor() { this.m = new Map(); }
  async match(r) { const k = typeof r === 'string' ? new URL(r, ORIGIN).href : r.url; const v = this.m.get(k); return v ? v.clone() : undefined; }
  async put(r, res) { this.m.set(typeof r === 'string' ? new URL(r, ORIGIN).href : r.url, res); }
  async add(r) { const req = typeof r === 'string' ? new Request(r) : r; const res = await fetchMock(req); if (!res.ok) throw new TypeError('bad response'); await this.put(req, res); }
  async keys() { return [...this.m.keys()].map((u) => ({ url: u })); }
  async delete(r) { return this.m.delete(typeof r === 'string' ? new URL(r, ORIGIN).href : r.url); }
}
const store = new Map();
const caches = {
  async open(n) { if (!store.has(n)) store.set(n, new FakeCache()); return store.get(n); },
  async keys() { return [...store.keys()]; },
  async delete(n) { return store.delete(n); },
};

// ---- nakla network ----
let online = true; let netHits = [];
const routes = {
  '/offline.html': () => new Response('<html>OFFLINE PAGE</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
  '/dashboard': () => new Response('<html>PRIVATE DASHBOARD student data</html>', { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }),
  '/_next/static/chunks/app.js': () => new Response('console.log(1)', { status: 200, headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } }),
  '/_next/static/chunks/secret-no-store.js': () => new Response('x', { status: 200, headers: { 'Cache-Control': 'no-store' } }),
};
// Asli browser same-origin fetch ko type "basic" deta hai; nakli Response mein yeh khud set karna parta hai
const basic = (res) => { Object.defineProperty(res, 'type', { value: 'basic' }); return res; };
async function fetchMock(input) {
  const url = new URL(typeof input === 'string' ? input : input.url, ORIGIN);
  netHits.push(url.pathname);
  if (!online) throw new TypeError('Failed to fetch');
  const h = routes[url.pathname];
  if (h) return basic(h());
  if (url.pathname.startsWith('/_next/static/')) return basic(new Response('asset', { status: 200, headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } }));
  if (/\.(png|svg|ico|json)$/.test(url.pathname)) return basic(new Response('file', { status: 200 }));
  return basic(new Response('{"rows":["private"]}', { status: 200 }));
}

// ---- worker chalayein ----
const listeners = {};
let skipped = false, claimed = false;
const sandbox = {
  caches, fetch: fetchMock, URL, Response, Headers, console, setTimeout, Promise,
  Request: class extends Request { constructor(u, o) { super(new URL(u, ORIGIN).href, o); } },
  location: new URL(ORIGIN + '/sw.js'),
  addEventListener: (t, f) => { listeners[t] = f; },
  skipWaiting: () => { skipped = true; }, clients: { claim: async () => { claimed = true; } },
};
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const waits = [];
const fire = async (type, extra = {}) => { const ev = { waitUntil: (p) => waits.push(p), ...extra }; listeners[type](ev); await Promise.all(waits.splice(0)); return ev; };
const BUILD = code.match(/const BUILD = '([^']+)'/)[1];
const CACHE = 'ss-static-' + BUILD;
const req = (p, o = {}) => { const u = p.startsWith('http') ? p : ORIGIN + p; return { url: u, method: o.method || 'GET', mode: o.mode || 'cors', headers: new Headers(o.headers || {}) }; };
async function doFetch(r) { let responded = null; await fire('fetch', { request: r, respondWith: (p) => { responded = p; } }); return responded ? await responded : null; }
const cachedPaths = () => [...store.entries()].flatMap(([n, c]) => n.startsWith('ss-') ? [...c.m.keys()].map((u) => new URL(u).pathname) : []);

ok('sw.js ka BUILD ID stamp ho chuka hai (placeholder baqi nahi)', !!BUILD && !code.includes("'__BUILD_ID__'"));

// install / activate
store.set('ss-static-OLDBUILD', new FakeCache()); store.set('some-other-app-cache', new FakeCache());
await fire('install');
ok('install: offline page precache hui', !!(await (await caches.open(CACHE)).match('/offline.html')));
ok('install: icons + manifest precache hue', !!(await (await caches.open(CACHE)).match('/icon-192.png')) && !!(await (await caches.open(CACHE)).match('/manifest.json')) && !!(await (await caches.open(CACHE)).match('/icon-maskable-512.png')));
ok('install: khud skipWaiting nahi (update user ki marzi se)', skipped === false);
await fire('activate');
ok('activate: purani ss-static cache hata di gayi', !store.has('ss-static-OLDBUILD'));
ok('activate: doosri apps ki cache nahi chheri gayi', store.has('some-other-app-cache'));
ok('activate: clients.claim hua', claimed);

// static assets
netHits = [];
let r1 = await doFetch(req('/_next/static/chunks/app.js'));
ok('static JS: network se aaya aur cache hua', r1 && (await r1.text()) === 'console.log(1)' && cachedPaths().includes('/_next/static/chunks/app.js'));
netHits = [];
let r2 = await doFetch(req('/_next/static/chunks/app.js'));
ok('static JS: dobara cache se (network hit nahi)', r2 && (await r2.text()) === 'console.log(1)' && netHits.length === 0);
online = false;
let r3 = await doFetch(req('/_next/static/chunks/app.js'));
ok('static JS: offline mein bhi cache se', r3 && (await r3.text()) === 'console.log(1)');
online = true;
await doFetch(req('/_next/static/chunks/secret-no-store.js'));
ok('Cache-Control: no-store wali file cache nahi hui', !cachedPaths().includes('/_next/static/chunks/secret-no-store.js'));

// PRIVATE cheezein
const privateGets = ['/api/users', '/api/auth/login', '/api/class-teachers', '/dashboard', '/dashboard/attendance', '/dashboard/class/123', '/login', '/register', '/reset', '/forgot', '/_next/data/abc/dashboard.json', '/_next/image?url=%2Fx.png&w=64&q=75', '/rest/v1/students', '/students.json'];
for (const p of privateGets) {
  const r = await doFetch(req(p));
  ok(`private/ghair-static GET ${p}: service worker ne chheda hi nahi`, r === null);
}
ok('cross-origin (Supabase) request nahi chhedi', (await doFetch(req('https://abcd.supabase.co/rest/v1/students?select=*'))) === null);
ok('cross-origin Supabase auth nahi chhedi', (await doFetch(req('https://abcd.supabase.co/auth/v1/token'))) === null);
ok('Authorization header wali request nahi chhedi (static path par bhi)', (await doFetch(req('/_next/static/chunks/app.js', { headers: { Authorization: 'Bearer secret' } }))) === null);
for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) ok(`${m} request (attendance/fees/registration) nahi chhedi`, (await doFetch(req('/_next/static/chunks/app.js', { method: m }))) === null);

// navigation
let nav = await doFetch(req('/dashboard', { mode: 'navigate' }));
ok('online navigation: asli page network se', nav && (await nav.text()).includes('PRIVATE DASHBOARD'));
ok('navigation response kisi cache mein nahi gaya', !cachedPaths().includes('/dashboard'));
online = false;
nav = await doFetch(req('/dashboard/attendance', { mode: 'navigate' }));
ok('offline navigation: offline page dikhta hai', nav && (await nav.text()).includes('OFFLINE PAGE'));
online = true;

// pura audit: kisi bhi cache mein sirf allow-listed public paths
const allowed = (p) => p.startsWith('/_next/static/') || ['/offline.html', '/manifest.json', '/icon.svg', '/favicon.ico', '/icon-192.png', '/icon-512.png', '/icon-maskable-192.png', '/icon-maskable-512.png', '/apple-touch-icon.png'].includes(p);
const all = cachedPaths();
ok(`cache audit: ${all.length} entries, sab public static`, all.every(allowed));
ok('cache audit: dashboard/api/login/supabase/token ka koi nishan nahi', !all.some((p) => /dashboard|\/api\/|login|supabase|student|attendance|token/i.test(p)));
let leaked = false; for (const c of store.values()) for (const v of c.m.values()) { const t = await v.clone().text(); if (/PRIVATE|private|Bearer|secret/.test(t)) leaked = true; }
ok('cache audit: kisi cached body mein private text nahi', !leaked);

// size limit
const rc = await caches.open(CACHE);
for (let i = 0; i < 170; i++) await doFetch(req(`/_next/static/chunks/c${i}.js`));
ok(`cache size limit: ${(await rc.keys()).length} <= 150, precache surakhshit`, (await rc.keys()).length <= 150 && !!(await rc.match('/offline.html')));

// messages
await fire('message', { data: { type: 'SKIP_WAITING' } });
ok('SKIP_WAITING message par skipWaiting chala', skipped === true);
await fire('message', { data: { type: 'CLEAR_CACHES' } });
ok('CLEAR_CACHES message par tamam ss- caches saaf', ![...store.keys()].some((k) => k.startsWith('ss-')) && store.has('some-other-app-cache'));

console.log(fail ? `\n${fail} TEST(S) FAILED` : '\nAll PWA service worker tests passed'); process.exit(fail ? 1 : 0);
