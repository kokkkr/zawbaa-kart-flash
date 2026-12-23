// Headless check: track geometry is sane and bots can finish every track without getting stuck.
import { TRACKS, buildPath } from '../public/js/tracks.js';
import { World, CHARS, ITEMS, DT } from '../public/js/world.js';
let bad = 0; const fail = m => { bad++; console.log('  FAIL', m); };
const only = process.argv[2];
for (const def of TRACKS) {
  if (only && def.id !== only) continue;
  const p = buildPath(def); let maxC = 0, clash = 0, worst = 1e9, slope = 0;
  for (let i = 0; i < p.n; i++) {
    maxC = Math.max(maxC, Math.abs(p.curv[i])); slope = Math.max(slope, Math.abs(p.y[(i + 1) % p.n] - p.y[i]) / p.step);
    for (let j = i + 30; j < p.n; j++) { if (p.n - j + i < 30) continue; const d = Math.hypot(p.x[i] - p.x[j], p.z[i] - p.z[j]); if (Math.abs(p.y[i] - p.y[j]) < 6 ) { worst = Math.min(worst, d); if (d < p.hw[i] + p.hw[j] + 2 * p.shoulder + 1) clash++; } }
  }
  console.log(def.id, 'len', p.len.toFixed(0), 'minR', (1 / maxC).toFixed(1), 'gap', worst.toFixed(0), 'slope', slope.toFixed(2), 'rampCurv', p.ramps.map(r => Math.max(...Array.from({ length: 18 }, (_, k) => Math.abs(p.curv[(r.i0 + k) % p.n]))).toFixed(3)).join());
  if (clash) fail('road overlaps itself ' + clash); if (1 / maxC < p.def.points[0][3] + 4) fail('corner too tight');
  for (const diff of [0, 2]) {
    const w = new World(def, CHARS.slice(0, 8).map((c, i) => ({ kid: i, char: i, name: c.name, bot: true })), { diff, seed: 7 + diff });
    const cnt = {}; let slow = 0, steps = 0;
    while (w.time < 300 && w.karts.some(k => !k.finish)) { w.step(); steps++; for (const e of w.events) cnt[e.t] = (cnt[e.t] || 0) + 1; w.events.length = 0; for (const k of w.karts) { if (!Number.isFinite(k.x + k.y + k.z + k.v)) { fail('NaN'); process.exit(1); } if (w.time > 5 && !k.finish && k.v < 4 && k.spin <= 0) slow++; } }
    const f = w.karts.filter(k => k.finish).map(k => k.finish).sort((a, b) => a - b);
    console.log(`  diff${diff} finished ${f.length}/8 first ${f[0]?.toFixed(1)} last ${f.at(-1)?.toFixed(1)} slow ${(slow * DT).toFixed(1)}s best lap ${Math.min(...w.karts.map(k => k.bestLap || 1e9)).toFixed(1)}`, JSON.stringify(cnt));
    if (f.length < 8) fail('bots did not finish');
  }
}
// Every item must do something and leave the race in a valid state.
if (!only || only === 'oasis') {
  for (const it of Object.keys(ITEMS)) {
    const w = new World(TRACKS[0], CHARS.slice(0, 4).map((c, i) => ({ kid: i, char: i, bot: true })), { diff: 2, seed: 3 }), seen = new Set();
    while (w.time < 25) { w.step(); if (Math.abs(w.time - 8) < 0.005 || Math.abs(w.time - 12) < 0.005) { const k = w.order[2]; k.item = it; k.itemN = 1; w.useItem(k); } for (const e of w.events) if (w.time > 7.9) seen.add(e.t); w.events.length = 0; }
    if (!seen.has('use') && !seen.has('shot') && !seen.has('sand')) fail('item ' + it);
  }
  console.log('items checked');
}
console.log(bad ? bad + ' FAILED' : 'SIM OK'); process.exit(bad ? 1 : 0);
