// `npm run build` se pehle khud chalta hai (package.json -> prebuild).
// scripts/sw.template.js se public/sw.js banata hai aur har deploy ke liye naya BUILD ID lagata hai,
// taake browser ko naya version nazar aaye aur purani cache files replace ho jayein.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const commit = (process.env.COMMIT_REF || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || 'local').slice(0, 8);
const build = `${commit}-${Date.now().toString(36)}`;
const src = readFileSync(path.join(root, 'scripts', 'sw.template.js'), 'utf8');
if (!src.includes('__BUILD_ID__')) throw new Error('sw.template.js mein __BUILD_ID__ nahi mila');
const banner = '// GENERATED FILE – mat badlein. Source: scripts/sw.template.js (npm run build isay dobara banata hai)\n';
writeFileSync(path.join(root, 'public', 'sw.js'), banner + src.replace('__BUILD_ID__', build));
console.log(`[pwa] service worker generated, build ${build}`);
