// A whole online cup on the real room code: four maps, 3-2-1 points, the same rivals throughout, then back to normal.
import { Rooms } from '../server/rooms.js'; import { cupAdd, cupOrder } from '../public/js/world.js';
let bad = 0; const ok = (c, m) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) bad++; };
const T = {}; cupAdd(T, ['a', 'b', 'c', 'd'], 0); cupAdd(T, ['b', 'a', 'd', 'c'], 1); ok(cupOrder(T, ['a', 'b', 'c', 'd']).join('') === 'badc' && T.a.pts === 5 && T.d.pts === 2, 'a tie goes to the better last race'); cupAdd(T, ['d', 'e', 'a', 'b', 'c'], 2); ok(T.e.pts === 2 && T.e.got.join() === '0,0,2', 'somebody joining late starts from zero');
const R = new Rooms({ result() {}, best() {} }), sock = () => ({ readyState: 1, got: [], send(s) { this.got.push(JSON.parse(s)); }, close() {}, fails: 0, last(t) { return this.got.filter(m => m.t === t).at(-1); } }), a = sock(), b = sock();
R.create(a, { name: 'A', char: 0, opts: { cup: 2, bots: 4, laps: 1 } }); const r = a.room; R.join(b, { id: r.id, name: 'B', char: 1 }); R.set(b, { ready: true }); R.startBy(a); const maps = [], rivals = new Set();
for (let i = 0; i < 4; i++) {
  if (i) { ok(r.autoAt > Date.now(), 'next map is on its way by itself'); R.opts(b, { opts: { cup: 0 } }); R.opts(a, { opts: { track: 0, cup: 1 } }); r.autoAt = 1; R.update(); }
  maps.push(r.opts.track); rivals.add(r.grid.filter(g => g.bot).map(g => g.char + ':' + g.ck).sort().join()); const w = r.world, kid = pid => w.karts.find(k => k.pid === pid); R.loaded(a); R.loaded(b); w.step(); w.finish(kid(i === 3 ? 2 : 1), 60); w.finish(kid(i === 3 ? 1 : 2), 61); w.karts.filter(k => !k.pid).forEach((k, n) => w.finish(k, 62 + n)); R.debt = 0.1; R.update();
  const m = a.last('results'); ok(m.cup.i === i && m.list.map(e => e.pts).join() === '3,2,1,1,1,1' && m.cup.last === (i === 3), `map ${i + 1}: 3,2,1,1,1,1`);
}
const f = a.last('results').cup.table; ok(maps.join() === '4,2,1,3', 'the four maps of the cup: ' + maps); ok(rivals.size === 1, 'same rivals every time'); ok(f[0].name === 'A' && f[0].pts === 11 && f[1].name === 'B' && f[1].pts === 9 && f[2].pts === 4, 'final table ' + f.map(e => e.name + ' ' + e.pts).join(', ')); ok(!r.cup && r.state === 'lobby' && !r.autoAt, 'room is back to normal');
R.startBy(a); ok(a.last('err')?.c === 'not_ready', 'a new cup waits for everyone again'); R.set(b, { ready: true }); R.startBy(a); r.world.karts.forEach((k, n) => r.world.finish(k, 50 + n)); R.maybeGo(r, true); R.debt = 0.1; R.update(); R.opts(a, { opts: { cup: 0 } }); ok(!r.cup && !r.autoAt && r.opts.cup === 0, 'host can call the cup off');
console.log(bad ? bad + ' FAILED' : 'CUP OK'); process.exit(bad ? 1 : 0);
