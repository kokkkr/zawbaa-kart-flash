// Builds the Windows app into dist/ (npm run build). 'npm run build:flash' packs the light edition instead, from the folder tools/flash.cjs has just made.
import { packager } from '@electron/packager';
import fs from 'node:fs'; import path from 'node:path';
const KEEP = [/^\/?$/, /^\/package\.json$/, /^\/(app|public|server)(\/|$)/, /^\/node_modules$/, /^\/node_modules\/ws(\/|$)/], LANG = new Set(['ar.pak', 'en-US.pak']);
const FLASH = process.argv[2] === 'flash';
const [dir] = await packager({ dir: FLASH ? 'dist/flash-src' : '.', name: FLASH ? 'Zawbaa Kart Flash' : 'Zawbaa Kart', executableName: FLASH ? 'ZawbaaKartFlash' : 'ZawbaaKart', ...(FLASH ? { electronVersion: JSON.parse(fs.readFileSync('node_modules/electron/package.json', 'utf8')).version } : {}), platform: 'win32', arch: 'x64', out: 'dist', tmpdir: false, overwrite: true, prune: false, asar: false, ignore: f => f.startsWith('/server/data') || !KEEP.some(r => r.test(f)) });
for (const f of fs.readdirSync(path.join(dir, 'locales'))) if (!LANG.has(f)) fs.rmSync(path.join(dir, 'locales', f));
for (const f of ['dxcompiler.dll', 'dxil.dll']) fs.rmSync(path.join(dir, f), { force: true });   // WebGPU shader compiler; the game only uses WebGL
const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log(`${dir}  ${(size(dir) / 1e6).toFixed(0)} MB (game files ${(size(path.join(dir, 'resources', 'app')) / 1e6).toFixed(1)} MB)`);
