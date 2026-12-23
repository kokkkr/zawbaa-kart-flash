// Runs the real server and real client netcode: accounts, rooms, cheating attempts, latency, a full race, disconnect and reconnect.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import WebSocket from 'ws';
import { Net, NetRace } from '../public/js/net.js';
const PORT = 8123, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zk-')), srv = spawn(process.execPath, [fileURLToPath(new URL('../server/server.js', import.meta.url))], { env: { ...process.env, PORT, DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
let bad = 0; const ok = (c, m) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) bad++; };
const wait = ms => new Promise(r => setTimeout(r, ms)), get = p => new Promise(r => http.get({ port: PORT, path: p }, x => { x.resume(); r(x.statusCode); }));
const LAG = 60; // one-way milliseconds
class Laggy extends WebSocket { send(d) { setTimeout(() => this.readyState === 1 && super.send(d), LAG); } set onmessage(f) { super.onmessage = e => { const d = { data: e.data }; setTimeout(() => f(d), LAG); }; } }
async function cli(WS = WebSocket) {
  const n = new Net(WS), log = []; n.fire = (t, m) => { log.push(m || { t }); n.h[t]?.(m); }; await n.connect(`ws://localhost:${PORT}/ws`);
  n.log = log; n.last = t => log.filter(m => m.t === t).at(-1); n.has = async (t, f = () => true) => { for (let i = 0; i < 100; i++) { const m = log.find(x => x.t === t && f(x)); if (m) return m; await wait(20); } }; return n;
}
try {
  await new Promise(r => srv.stdout.once('data', r));
  ok(await get('/js/world.js') === 200, 'serves game files');
  ok(await get('/..%2fserver%2fserver.js') === 404 && await get('/..%5cpackage.json') === 404, 'files outside public are blocked');
  const a = await cli(Laggy), b = await cli(Laggy), c = await cli();
  const old = await cli(); old.send({ t: 'ver', v: 1 }); old.send({ t: 'quick' }); ok(!!(await old.has('err', e => e.c === 'old_game')), 'a game with other rules is told to update'); old.close();
  a.send({ t: 'register', name: 'Ali_1', pass: 'short' }); ok(!!(await a.has('err', e => e.c === 'weak_pass')), 'short password refused');
  a.send({ t: 'register', name: 'Ali_1', pass: 'test-pass-a1' }); const au = await a.has('auth'); ok(/^ZK-/.test(au?.user.id), 'registered ' + au?.user.id);
  b.send({ t: 'register', name: 'ALI_1', pass: 'test-pass-b1' }); ok(!!(await b.has('err', e => e.c === 'name_taken')), 'duplicate name refused');
  b.send({ t: 'register', name: 'عمر', pass: 'test-pass-b1' }); const bu = await b.has('auth'); ok(!!bu, 'arabic username works');
  c.send({ t: 'login', name: 'ali_1', pass: 'wrong-pass' }); ok(!!(await c.has('err', e => e.c === 'bad_login')), 'wrong login refused');
  c.send({ t: 'resume', token: au.token }); ok((await c.has('auth'))?.user.id === au.user.id, 'session token signs back in');
  await wait(500); const raw = fs.readFileSync(path.join(dir, 'accounts.json'), 'utf8'); ok(!raw.includes('test-pass') && !raw.includes(au.token), 'no plain passwords or tokens on disk');
  a.send({ t: 'create', char: 1, pass: 'secret', opts: { track: 1, bots: 2, laps: 1 } }); const id = (await a.has('joined')).id; ok(/^[A-Z2-9]{5}$/.test(id), 'room ' + id);
  const rl = async n => { n.log.length = 0; n.send({ t: 'list' }); return (await n.has('rooms')).list; }, seen1 = (await rl(c)).find(r => r.id === id); ok(seen1?.locked && seen1.name === 'Ali_1' && seen1.n === 1 && !JSON.stringify(seen1).includes('secret'), 'room is listed with its owner and a lock, without the password');
  const g = await cli(), g2 = await cli(); g.send({ t: 'create', name: 'هاني', pass: '', opts: {} }); const gid = (await g.has('joined')).id; g2.send({ t: 'join', id: gid, name: 'ضيف' }); const gp = (await g2.has('joined')).you; g2.send({ t: 'kick', pid: 1 }); await wait(150); ok(g.last('room').players.length === 2 && !g.last('kicked'), 'only the owner can remove players');
  g.send({ t: 'kick', pid: gp }); ok(!!(await g2.has('kicked')) && g.last('room').players.length === 1, 'owner removes a player'); g2.send({ t: 'join', id: gid }); ok(!!(await g2.has('err', e => e.c === 'kicked')), 'a removed player cannot come back');
  g.send({ t: 'leave' }); await wait(100); ok(!(await rl(c)).some(r => r.id === gid), 'an empty room leaves the list'); g.close(); g2.close();
  b.send({ t: 'join', id, pass: 'nope' }); ok(!!(await b.has('err', e => e.c === 'bad_pass')), 'wrong room password refused');
  a.send({ t: 'friend', id: bu.user.id }); await a.has('friends'); a.send({ t: 'invite', id: bu.user.id }); await wait(250); ok(!b.last('invite'), 'one-sided friend cannot invite');
  b.send({ t: 'friend', id: au.user.id }); await b.has('friends'); a.send({ t: 'invite', id: bu.user.id }); ok((await b.has('invite'))?.id === id, 'mutual friend invite arrives');
  b.send({ t: 'join', id: id.toLowerCase() }); ok(!!(await b.has('joined')), 'invited friend joins without password');
  a.send({ t: 'start' }); ok(!!(await a.has('err', e => e.c === 'not_ready')), 'start waits for ready');
  b.send({ t: 'opts', opts: { track: 4 } }); b.send({ t: 'set', ready: true, char: 2 }); await a.has('room', r => r.players[1]?.ready); ok(a.last('room').opts.track === 1, 'only host changes options');
  const sides = {}; const side = (n, name) => {
    n.on('start', m => { const pid = n.last('joined').you; sides[name] = new NetRace(n, m, pid); n.send({ t: 'loaded' }); }).on('go', () => { sides[name].live = true; }).on('st', m => sides[name].state(m)).on('ev', m => sides[name].world.applyEvent(m.ev)); };
  side(a, 'a'); side(b, 'b'); a.send({ t: 'start' }); await b.has('go'); ok(b.last('start').grid.length === 4, 'race started with 2 players + 2 bots');
  c.send({ t: 'join', id, pass: 'secret' }); ok(!!(await c.has('err', e => e.c === 'racing')), 'cannot join mid-race'); ok((await rl(c)).find(r => r.id === id)?.racing, 'the list says it is racing');
  // Drive both clients with the bot brain, exactly as a person's inputs would arrive.
  let last = performance.now(), acc = 0; const drive = setInterval(() => { const t = performance.now(); acc = Math.min(0.2, acc + (t - last) / 1000); last = t; while (acc > 1 / 60) { acc -= 1 / 60; for (const s of Object.values(sides)) if (s.live) { const k = s.me; let i = { ...k.inp }; if (k.local) { s.world.think(k); i = { ...k.inp }; if (k.tick < 240) i.gas = k.tick > 175 ? 1 : 0; } s.step(i); s.world.events.length = 0; } } }, 8);
  await wait(7000);
  const seen = () => { const k = sides.b.world.karts.find(q => q.pid === 1), m = sides.a.me; return Math.hypot(k.x - m.x, k.z - m.z); };
  ok(sides.a.me.v > 15 && seen() < 14, `other player sees me within ${seen().toFixed(1)}m at speed ${sides.a.me.v.toFixed(0)}`);
  a.send({ t: 'ev', ev: { e: 'fin', time: 1 } }); a.send({ t: 'st', k: [[0, 999, 0, 999]] }); a.send({ t: 'finish', time: 1 }); await wait(400); ok(!a.last('results') && sides.a.world.karts.every(k => !k.finish), 'forged finish and position ignored');
  ok(a.help.length > 0 && a.help.every(h => h.ws.readyState === 1), 'spare lines are open'); { const n0 = sides.a.seen; a.ws.pause(); await wait(500); ok(sides.a.seen > n0 + 15, 'a stuck main line does not freeze the race'); a.ws.resume(); } const thief = await cli(); thief.send({ t: 'link', id, seat: 'guess' }); await wait(200); ok(thief.ws === null, 'a spare line needs the seat key');
  const seat = b.last('joined').seat; b.ws.terminate(); sides.b.live = false; ok((await a.has('left'))?.quit === false, 'disconnect noticed'); await wait(1500);
  const b2 = await cli(Laggy); side(b2, 'b'); b2.send({ t: 'join', id, seat }); ok(!!(await b2.has('start', m => !!m.resume)), 'reconnected into the running race');
  await wait(2500); ok(sides.b.live && sides.b.me.v > 10, 'driving again after reconnect');
  for (let i = 0; i < 70 && !a.last('results'); i++) await wait(1000);
  clearInterval(drive); const res = a.last('results'); ok(res && res.list.filter(e => e.pid && e.time > 20).length === 2, 'server results: ' + res?.list.map(e => e.name + ' ' + e.time.toFixed(1)).join(', '));
  console.log('  biggest prediction correction (m): a', sides.a.maxErr.toFixed(2), 'b', sides.b.maxErr.toFixed(2)); 
  a.send({ t: 'boards', key: 'souq-1' }); ok((await a.has('boards'))?.best.length >= 1, 'verified lap on leaderboard');
  a.close(); await b2.has('left', () => true); await wait(200); ok(b2.last('room').host === 2, 'host hands over when leaving');
} catch (e) { bad++; console.log('  FAIL', e); }
srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); console.log(bad ? bad + ' FAILED' : 'NET OK'); process.exit(bad ? 1 : 0);
