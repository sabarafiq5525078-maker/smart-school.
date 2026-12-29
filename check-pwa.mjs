// Deploy se pehle PWA ki tamam zaroori cheezein check karta hai:  npm run check:pwa
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (f) => path.join(root, 'public', f);
let fail = 0; const ok = (n, c, extra = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${!c && extra ? '  -> ' + extra : ''}`); if (!c) fail++; };

const pngSize = (f) => { const b = readFileSync(pub(f)); return b.toString('ascii', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };

let m; try { m = JSON.parse(readFileSync(pub('manifest.json'), 'utf8')); ok('manifest.json valid JSON', true); } catch (e) { ok('manifest.json valid JSON', false, e.message); process.exit(1); }
ok('name = Smart School', m.name === 'Smart School');
ok('short_name = Smart School', m.short_name === 'Smart School');
ok('display = standalone', m.display === 'standalone');
ok('orientation = any', m.orientation === 'any');
ok('start_url scope ke andar', typeof m.start_url === 'string' && m.start_url.startsWith('/') && (m.scope || '/') === '/');
ok('theme_color aur background_color set', /^#[0-9a-f]{6}$/i.test(m.theme_color) && /^#[0-9a-f]{6}$/i.test(m.background_color));
ok('id set hai', !!m.id);

const icons = m.icons || [];
const has = (size, purpose) => icons.some((i) => i.sizes === size && (i.purpose || 'any').split(' ').includes(purpose) && i.type === 'image/png');
ok('icon 192x192 (any)', has('192x192', 'any')); ok('icon 512x512 (any)', has('512x512', 'any'));
ok('maskable icon 192x192', has('192x192', 'maskable')); ok('maskable icon 512x512', has('512x512', 'maskable'));
for (const i of icons) {
  ok(`icon file mojood: ${i.src}`, existsSync(pub(i.src.replace(/^\//, ''))));
  if (i.type === 'image/png') { const s = pngSize(i.src.replace(/^\//, '')); const [w, h] = (i.sizes || '').split('x').map(Number); ok(`icon asli size sahi: ${i.src}`, !!s && s[0] === w && s[1] === h, JSON.stringify(s)); }
}
for (const s of m.shortcuts || []) ok(`shortcut URL sahi: ${s.url}`, s.url.startsWith('/dashboard'));

ok('apple-touch-icon.png 180x180', JSON.stringify(pngSize('apple-touch-icon.png')) === '[180,180]');
ok('favicon.ico mojood', existsSync(pub('favicon.ico')));
ok('offline.html mojood aur "offline" batata hai', existsSync(pub('offline.html')) && /offline/i.test(readFileSync(pub('offline.html'), 'utf8')));

const sw = readFileSync(pub('sw.js'), 'utf8');
ok('sw.js: BUILD ID stamp ho chuka', /const BUILD = '(?!__BUILD_ID__)[^']+'/.test(sw));
ok('sw.js: /api aur /dashboard private list mein', sw.includes("'/api/'") && sw.includes("'/dashboard'"));
ok('sw.js: skipWaiting sirf message par (install mein nahi)', !/install[\s\S]{0,400}skipWaiting\(\)\s*\)\s*;?\s*\}\)/.test(sw) && sw.includes("'SKIP_WAITING'"));
for (const f of [...(JSON.parse(JSON.stringify(sw.match(/const PRECACHE = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g)))).map((x) => x.slice(1, -1))]) ok(`precache file mojood: ${f}`, f === '/offline.html' || existsSync(pub(f.replace(/^\//, ''))));

const layout = readFileSync(path.join(root, 'app', 'layout.tsx'), 'utf8');
ok('layout: manifest link', layout.includes("manifest: '/manifest.json'"));
ok('layout: apple touch icon + appleWebApp', layout.includes('apple-touch-icon.png') && layout.includes('appleWebApp'));
ok('layout: service worker register hota hai', layout.includes('<SWRegister'));
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
ok('package.json: prebuild SW stamp karta hai', /build-sw\.mjs/.test(pkg.scripts.prebuild || ''));
ok('production code mein localhost URL nahi (supabase.ts sirf dev fallback)', !/localhost/.test(readFileSync(path.join(root, 'netlify.toml'), 'utf8')) && /dev \?/.test(readFileSync(path.join(root, 'lib', 'supabase.ts'), 'utf8')));
console.log(fail ? `\n${fail} CHECK(S) FAILED` : '\nPWA checks passed'); process.exit(fail ? 1 : 0);
