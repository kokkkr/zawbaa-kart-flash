// Rooms and authoritative races. The server runs the same World as the game; clients only send button input.
import { randomInt, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { World, CHARS, KARTS, NET_EVENTS, DT, cupPts, cupAdd, cupOrder } from '../public/js/world.js';
import { TRACKS, CUPS, cupMaps } from '../public/js/tracks.js';
import { code } from './accounts.js';
const MAX = 8, MAX_ROOMS = +process.env.MAX_ROOMS || 200, hash = s => createHash('sha256').update(s).digest();
export const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
const int = (v, a, b, d) => { v = Math.floor(+v); return v >= a && v <= b ? v : d; };
export const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const cleanOpts = (o, d = {}) => { o = o && typeof o === 'object' ? o : {}; return { track: int(o.track, 0, TRACKS.length - 1, d.track ?? 0), cup: int(o.cup, 0, CUPS.length + 1, d.cup ?? 0), laps: int(o.laps, 1, 9, d.laps ?? 3), bots: int(o.bots, 0, 7, d.bots ?? 0), diff: int(o.diff, 0, 2, d.diff ?? 1), cls: int(o.cls, 0, 2, d.cls ?? 1), items: typeof o.items === 'boolean' ? o.items : d.items ?? true }; };

export class Rooms {
  constructor(accounts) { this.acc = accounts; this.map = new Map(); this.last = performance.now(); this.debt = 0; }
  create(ws, m, pub = false) {
    if (ws.room) return; if (this.map.size >= MAX_ROOMS) return send(ws, { t: 'err', c: 'full_server' });
    let id; do id = code(5); while (this.map.has(id));
    const pw = str(m.pass, 24), r = { id, pub, pass: pw ? hash(pw) : null, host: 1, state: 'lobby', opts: cleanOpts(m.opts), players: [], invited: new Set(), banned: new Set(), autoAt: 0 };
    this.map.set(id, r); this.enter(ws, r, m);
  }
  join(ws, m) {
    if (ws.room) return; const r = this.map.get(str(m.id, 5).toUpperCase());
    const bad = c => { send(ws, { t: 'err', c }); if (++ws.fails >= 6) ws.close(4001, 'too many attempts'); };
    if (!r) return bad('no_room');
    const old = m.seat && r.players.find(p => p.seat === m.seat); if (old) return this.rejoin(ws, r, old);
    if (r.banned.has(ws.user?.id) || r.banned.has(ws.ip)) return send(ws, { t: 'err', c: 'kicked' });
    if (r.pass && !(ws.user && r.invited.has(ws.user.id)) && !timingSafeEqual(r.pass, hash(str(m.pass, 24)))) return bad('bad_pass');
    if (r.players.length >= MAX) return send(ws, { t: 'err', c: 'full' });
    if (r.state !== 'lobby') return send(ws, { t: 'err', c: 'racing' });
    this.enter(ws, r, m);
  }
  /** What the room browser shows: rooms you can join first, then the ones racing. Never the password itself. */
  list() {
    const a = []; for (const r of this.map.values()) { const live = r.players.filter(p => p.ws), host = live.find(p => p.pid === r.host) || live[0]; if (host) a.push({ id: r.id, name: host.name, char: host.char, pub: r.pub, locked: !!r.pass, n: r.players.length, max: MAX, racing: r.state !== 'lobby', track: r.opts.track, cup: r.opts.cup, cls: r.opts.cls, laps: r.opts.laps }); }
    const rank = e => (e.racing ? 2 : 0) + (e.n >= e.max ? 1 : 0); return a.sort((x, y) => rank(x) - rank(y)).slice(0, 60);
  }
  kick(ws, m) {
    const r = ws.room, p = r.players.find(q => q.pid === m.pid); if (r.pub || ws.p.pid !== r.host || r.state !== 'lobby' || !p?.ws || p === ws.p) return;
    const out = p.ws; r.banned.add(p.uid || out.ip); if (p.uid) r.invited.delete(p.uid); this.drop(out, true); send(out, { t: 'kicked' });
  }
  quick(ws, m) {
    if (ws.room) return;
    for (const r of this.map.values()) if (r.pub && r.state === 'lobby' && r.players.length < MAX && !r.banned.has(ws.ip)) return this.enter(ws, r, m);
    this.create(ws, { ...m, pass: '', opts: { track: randomInt(TRACKS.length), laps: 3, bots: 4 } }, true);
  }
  look(p, m) { p.char = int(m.char, 0, CHARS.length - 1, p.char ?? 0); p.kart = int(m.kart, 0, KARTS.length - 1, p.kart ?? 0); p.paint = int(m.paint, 0, 15, p.paint ?? 0); p.hat = int(m.hat, 0, 15, p.hat ?? 0); }
  enter(ws, r, m) {
    let pid = 1; while (r.players.some(p => p.pid === pid)) pid++;
    const p = { ws, pid, uid: ws.user?.id || null, name: ws.user?.name || str(m.name, 14) || 'ضيف ' + pid, ready: false, pts: 0, loaded: false, seat: randomBytes(12).toString('hex') };
    this.look(p, m); r.players.push(p); ws.room = r; ws.p = p; ws.fails = 0;
    if (r.pub && r.players.length >= 2 && !r.autoAt) r.autoAt = Date.now() + 25000;
    send(ws, { t: 'joined', you: pid, id: r.id, seat: p.seat }); this.sync(r);
  }
  rejoin(ws, r, p) {
    this.unlink(p); if (p.ws && p.ws !== ws) { p.ws.room = p.ws.p = null; p.ws.close(4002, 'replaced'); }
    p.ws = ws; ws.room = r; ws.p = p; ws.fails = 0; send(ws, { t: 'joined', you: p.pid, id: r.id, seat: p.seat });
    if (r.state === 'race' || r.state === 'loading') {
      const w = r.world, k = w.karts.find(q => q.pid === p.pid);
      if (k && !k.finish) { k.bot = false; k.queue = []; k.starve = 0; k.ack = 0; p.seq = 0; }
      send(ws, { t: 'start', seed: r.seed, grid: r.grid, opts: r.opts, resume: { tick: w.tick, sand: [w.sandBy, w.sandT], fin: w.karts.filter(q => q.finish).map(q => [q.kid, q.finish, q.bestLap]), state: w.karts.map(q => w.pack(q)), self: k ? w.packSelf(k) : null } });
      if (r.state === 'loading') p.loaded = false;
      this.cast(r, { t: 'back', pid: p.pid, name: p.name }, ws);
    }
    this.sync(r);
  }
  /** A spare line for a player already in the room: carries their input and a copy of the race state, nothing else. */
  link(ws, m) {
    if (ws.room || ws.spare) return; const r = this.map.get(str(m.id, 5)), p = r && typeof m.seat === 'string' && r.players.find(q => q.seat === m.seat); if (!p?.ws) return ws.close(4003, 'no seat');
    p.spares ||= new Set(); if (p.spares.size >= 4) return ws.close(4003, 'enough'); p.spares.add(ws); ws.spare = { room: r, p };
  }
  unlink(p) { for (const l of p.spares || []) { l.spare = null; l.close(4000, 'done'); } p.spares = null; }
  drop(ws, quit) {
    if (ws.spare) { ws.spare.p.spares?.delete(ws); ws.spare = null; return; }
    const r = ws.room, p = ws.p; if (!r) return; ws.room = ws.p = null; p.ws = null; this.unlink(p);
    if (r.world) { const k = r.world.karts.find(q => q.pid === p.pid); if (k) { k.queue = null; k.bot = true; } }
    if (quit || r.state === 'lobby') r.players = r.players.filter(q => q !== p);     // mid-race drops keep their seat for a reconnect
    const live = r.players.filter(q => q.ws);
    if (!live.length) { if (!r.players.length) { this.map.delete(r.id); return; } r.emptyAt = Date.now(); return; }
    if (!live.some(q => q.pid === r.host)) r.host = live[0].pid;
    if (r.pub && live.length < 2) r.autoAt = 0;
    this.cast(r, { t: 'left', pid: p.pid, name: p.name, quit: !!quit }); this.sync(r); this.maybeGo(r);
  }
  cast(r, m, not) { const s = JSON.stringify(m); for (const p of r.players) if (p.ws && p.ws !== not) send(p.ws, s); }
  sync(r) { this.cast(r, { t: 'room', id: r.id, pub: r.pub, locked: !!r.pass, host: r.host, state: r.state, opts: r.opts, cup: r.cup ? { i: r.cup.i, maps: r.cup.maps } : null, auto: r.autoAt ? Math.max(0, Math.ceil((r.autoAt - Date.now()) / 1000)) : 0, players: r.players.map(({ pid, uid, name, char, kart, paint, hat, ready, pts, ws }) => ({ pid, uid, name, char, kart, paint, hat, ready, pts, on: !!ws })) }); }
  set(ws, m) { const r = ws.room, p = ws.p; if (r.state !== 'lobby') return; this.look(p, m); if (typeof m.ready === 'boolean') p.ready = m.ready; this.sync(r); }
  opts(ws, m) { const r = ws.room; if (ws.p.pid !== r.host || r.state !== 'lobby') return; if (r.cup) { if (m.opts?.cup !== 0) return; r.cup = null; r.autoAt = 0; } r.opts = cleanOpts(m.opts, r.opts); this.sync(r); }   // a running cup can only be called off
  startBy(ws) {
    const r = ws.room; if (ws.p.pid !== r.host || r.state !== 'lobby') return;
    if (r.players.some(q => q.pid !== r.host && !q.ready)) return send(ws, { t: 'err', c: 'not_ready' });
    this.start(r);
  }
  start(r) {
    if (r.opts.cup && !r.cup) r.cup = { i: 0, maps: cupMaps(r.opts.cup - 1), tab: {}, bots: null }; if (r.cup) r.opts.track = r.cup.maps[r.cup.i];
    const seats = r.players.map(p => ({ pid: p.pid, char: p.char, kart: p.kart, paint: p.paint, hat: p.hat, name: p.name, bot: false, ck: 'p' + p.pid }));
    const used = new Set(seats.map(s => s.char)), free = CHARS.map((_, i) => i).filter(c => !used.has(c));
    if (r.cup?.bots) seats.push(...r.cup.bots.slice(0, MAX - seats.length));   // the same rivals for the whole cup
    else for (let i = 0; i < r.opts.bots && seats.length < MAX; i++) { const c = free.length ? free.splice(randomInt(free.length), 1)[0] : randomInt(CHARS.length); seats.push({ pid: 0, char: c, kart: randomInt(KARTS.length), paint: randomInt(8), hat: 0, name: CHARS[c].name, bot: true, ck: 'b' + i }); }
    if (r.cup) r.cup.bots ||= seats.filter(s => s.bot);
    for (let i = seats.length - 1; i > 0; i--) { const j = randomInt(i + 1); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    r.grid = seats.map((s, kid) => ({ kid, ...s })); r.seed = randomInt(1, 2 ** 31); r.state = 'loading'; r.autoAt = 0; r.firstFin = 0;
    r.world = new World(TRACKS[r.opts.track], r.grid, { seed: r.seed, laps: r.opts.laps, diff: r.opts.diff, cls: r.opts.cls, items: r.opts.items });
    for (const p of r.players) { p.loaded = false; p.ready = false; p.seq = 0; r.world.karts.find(k => k.pid === p.pid).queue = []; }
    this.cast(r, { t: 'start', seed: r.seed, grid: r.grid, opts: r.opts, cup: r.cup ? r.cup.i : null }); r.loadBy = Date.now() + 20000;
  }
  loaded(ws) { ws.p.loaded = true; this.maybeGo(ws.room); }
  maybeGo(r, force) { if (r.state !== 'loading' || !(force || r.players.every(p => p.loaded || !p.ws))) return; r.state = 'race'; this.cast(r, { t: 'go' }); for (const p of r.players) for (const l of p.spares || []) send(l, { t: 'go' }); }
  input(ws, m) {
    const r = ws.room, p = ws.p; if (r.state !== 'race' || !Array.isArray(m.q)) return;
    const k = r.world.karts.find(q => q.pid === p.pid); if (!k || !k.queue) return;
    for (const q of m.q.slice(0, 30)) {
      if (!Array.isArray(q) || !q.every(Number.isInteger) || q.length !== 3 || q[0] <= p.seq || q[0] > p.seq + 100000) continue;
      p.seq = q[0]; k.queue.push(q); if (k.queue.length > 90) k.queue.shift();
    }
  }
  /** Fixed-rate loop for every running race. */
  update() {
    const now = performance.now(); this.debt = Math.min(0.25, this.debt + (now - this.last) / 1000); this.last = now; let steps = 0; while (this.debt >= DT) { this.debt -= DT; steps++; }
    const wall = Date.now();
    for (const r of [...this.map.values()]) {
      if (!r.players.some(p => p.ws)) { if (wall - (r.emptyAt || wall) > 30000) this.map.delete(r.id); }
      if (r.state === 'lobby') { if (r.autoAt && wall > r.autoAt) this.start(r); continue; }
      if (r.state === 'loading') { if (wall > r.loadBy) this.maybeGo(r, true); continue; }
      const w = r.world;
      for (let i = 0; i < steps; i++) {
        w.step();
        for (const e of w.events) {
          if (!NET_EVENTS.has(e.t)) continue; const { k, ...d } = e; this.cast(r, { t: 'ev', ev: k ? { ...d, k: k.kid } : d });
          if (e.t === 'finish' && !k.bot && !r.firstFin) r.firstFin = w.time;
        }
        w.events.length = 0;
        if (w.tick % 3 === 0) {
          const all = JSON.stringify(w.karts.map(k => w.pack(k)));
          for (const p of r.players) if (p.ws) { const k = w.karts.find(q => q.pid === p.pid); const s = `{"t":"st","n":${w.tick},"k":${all}${k && !k.finish ? `,"me":${JSON.stringify(w.packSelf(k))}` : ''}}`; send(p.ws, s); for (const l of p.spares || []) send(l, s); }
        }
        const human = w.karts.filter(k => k.pid && !k.bot);
        if ((human.length && human.every(k => k.finish)) || (r.firstFin && w.time - r.firstFin > 40) || w.time > 900 || !w.karts.some(k => !k.finish)) { this.end(r); break; }
      }
    }
  }
  end(r) {
    const w = r.world, list = w.order.map((k, i) => ({ kid: k.kid, pid: k.pid, name: k.name, char: k.char, hat: r.grid[k.kid].hat, bot: k.bot, time: k.finish, best: k.bestLap, pts: k.finish || r.cup ? cupPts(i + 1) : 0 })), key = e => r.grid[e.kid].ck;
    for (const e of list) {
      const p = e.pid && r.players.find(q => q.pid === e.pid); if (!p || e.bot) continue;
      p.pts += e.pts;
      if (p.uid) { this.acc.result(p.uid, e.time ? list.indexOf(e) + 1 : 99, e.pts); if (e.best) this.acc.best(`${TRACKS[r.opts.track].id}-${r.opts.cls}`, p.uid, e.best, e.char); }
    }
    let cup = null; if (r.cup) {
      const C = r.cup, by = {}; for (const e of list) by[key(e)] = e; cupAdd(C.tab, list.map(key), C.i); const last = C.i === C.maps.length - 1;
      cup = { i: C.i, n: C.maps.length, id: r.opts.cup, last, next: last ? null : C.maps[C.i + 1], table: cupOrder(C.tab, list.map(key)).map(q => { const { kid, pid, name, char, hat } = by[q]; return { kid, pid, name, char, hat, now: by[q].pts, pts: C.tab[q].pts, got: C.tab[q].got }; }) };
      if (last) r.cup = null; else { C.i++; r.autoAt = Date.now() + 20000; }
    }
    r.state = 'lobby'; r.world = null; r.players = r.players.filter(p => p.ws);
    if (!r.players.length) { this.map.delete(r.id); return; }
    if (!r.players.some(p => p.pid === r.host)) r.host = r.players[0].pid;
    if (r.pub) { r.opts.track = randomInt(TRACKS.length); if (r.players.length > 1) r.autoAt = Date.now() + 40000; }
    this.cast(r, { t: 'results', list, cup }); this.sync(r);
  }
}
