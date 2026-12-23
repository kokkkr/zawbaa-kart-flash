// Plays a real two-player race on the public server, over the internet: list, password, race, results. node test/public.js [address]
// Each player is a program of its own, like two computers: sharing one would make the connection look worse than it is.
import WebSocket from 'ws';
import tcp from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Net, NetRace } from '../public/js/net.js';
import { SERVER } from '../public/js/config.js';
tcp.setDefaultAutoSelectFamilyAttemptTimeout(5000);   // Node gives up on an address after a quarter of a second; the game does not
const url = (process.argv[2] || SERVER).replace(/^http/, 'ws') + '/ws', friend = process.argv[3], who = friend ? 'B' : 'A', wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (c, m) => { console.log(c ? '  ok  ' : '  FAIL', who, m); if (!c) bad++; };
try {
  const n = new Net(WebSocket), log = [], gaps = [], errs = []; let at = 0, race = null; n.fire = (t, m) => { log.push(m || { t }); n.h[t]?.(m); }; const last = t => log.filter(m => m.t === t).at(-1);
  const has = async (t, f = () => true, s = 8) => { for (let i = 0; i < s * 50; i++) { const m = log.find(x => x.t === t && f(x)); if (m) return m; await wait(20); } };
  n.on('start', m => { race = new NetRace(n, m, last('joined').you); n.send({ t: 'loaded' }); }).on('go', () => { race.live = true; }).on('ev', m => race.world.applyEvent(m.ev)).on('st', m => { if (m.n <= race.seen) return; const t = performance.now(); if (at) gaps.push(t - at); at = t; race.maxErr = 0; race.state(m); errs.push(race.maxErr); });
  const t0 = performance.now(); await n.connect(url); ok(true, `connected in ${(performance.now() - t0).toFixed(0)} ms`); let child, closed;
  if (!friend) {
    const pw = 'pw' + Date.now().toString(36); n.send({ t: 'create', name: 'Test A', pass: pw, char: 1, opts: { track: 0, laps: 1, bots: 6 } }); const id = (await has('joined')).id;
    child = spawn(process.execPath, [fileURLToPath(import.meta.url), process.argv[2] || SERVER, id + ':' + pw], { stdio: 'inherit' }); closed = new Promise(r => child.on('exit', r));
    ok(!!(await has('room', r => r.players[1]?.ready, 20)), 'the friend joined and is ready'); n.send({ t: 'start' });
  } else {
    const [id, pw] = friend.split(':'); n.send({ t: 'list' }); ok((await has('rooms'))?.list.find(r => r.id === id)?.locked, 'the room is in the public list, locked'); n.send({ t: 'join', id, pass: 'nope' }); ok(!!(await has('err', e => e.c === 'bad_pass')), 'wrong password refused');
    n.send({ t: 'join', id, pass: pw, name: 'Test B', char: 2 }); ok(!!(await has('joined')), 'joined with the password'); n.send({ t: 'set', ready: true });
  }
  ok(!!(await has('go', undefined, 20)), 'race started');
  let l = performance.now(), acc = 0; const drive = setInterval(() => { const t = performance.now(); acc = Math.min(.2, acc + (t - l) / 1000); l = t; while (acc > 1 / 60) { acc -= 1 / 60; if (!race.live) continue; const k = race.me; if (k.local) race.world.think(k); race.step({ ...k.inp, gas: k.tick < 240 ? +(k.tick > 175) : k.inp.gas }); race.world.events.length = 0; } }, 5);
  for (let i = 0; i < 80 && !last('results'); i++) await wait(1000); clearInterval(drive); const res = last('results'); ok(res?.list.filter(e => e.pid && e.time > 20).length === 2, 'both finished: ' + res?.list.map(e => e.name + ' ' + e.time.toFixed(1)).join(', '));
  const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]; console.log(`  ${who}: delay there and back: main line ${n.own.toFixed(0)} ms, spare lines ${n.help.map(h => h.rtt.toFixed(0)).join(' and ') || 'none'}; updates every ${q(gaps, .5).toFixed(0)} ms, 99% within ${q(gaps, .99).toFixed(0)}, worst ${q(gaps, 1).toFixed(0)}; position corrections: 99% under ${q(errs, .99).toFixed(2)} m, worst ${q(errs, 1).toFixed(2)} m`);
  n.send({ t: 'leave' }); await wait(300); n.close(); if (closed && await closed) bad++;
} catch (e) { bad++; console.log('  FAIL', who, e); }
if (!friend) console.log(bad ? 'FAILED' : 'PUBLIC OK'); process.exit(bad ? 1 : 0);
