// Connection to the game server, and the client half of an online race (prediction + correction).
import { World, encode, decode, RULES } from './world.js';
import { TRACKS } from './tracks.js';

export class Net {
  constructor(WS = globalThis.WebSocket) { this.WS = WS; this.h = {}; this.ws = null; this.rtt = 0; this.own = 0; this.help = []; this.heard = 0; }
  on(t, f) { this.h[t] = f; return this; }
  fire(t, m) { this.h[t]?.(m); }
  get up() { return this.ws?.readyState === 1; }
  connect(url) {
    this.close(); this.url = url; this.own = 0;
    return new Promise((res, rej) => {
      let ws; try { ws = this.ws = new this.WS(url); } catch (e) { rej(e); return; }
      const t = setTimeout(() => { rej(new Error('timeout')); ws.close(); }, 45000); // free hosts can take a while to wake up
      ws.onopen = () => { clearTimeout(t); this.ver = 0; this.send({ t: 'ver', v: RULES }); const ping = () => { this.blast({ t: 'ping', n: performance.now() }); }; ping(); this.pt = setInterval(ping, 1000); this.heard = performance.now(); res(); };
      ws.onerror = () => { clearTimeout(t); rej(new Error('connect')); };
      ws.onclose = () => { clearInterval(this.pt); if (this.ws === ws) this.alone(); if (this.ws === ws) { this.ws = null; this.fire('down'); } };
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'pong') { this.own = performance.now() - m.n; this.best(); } else if (m.t === 'kicked') { this.alone(); this.fire(m.t, m); } else if (m.t === 'joined') { this.fire(m.t, m); this.scout(m); } else if (m.t === 'ver') this.ver = m.v; else this.fire(m.t, m); };
    });
  }
  send(m) { if (m.t === 'leave') this.alone(); if (this.up) this.ws.send(JSON.stringify(m)); }
  /** Sends on every line; the first copy to arrive counts. */
  blast(m) { this.send(m); const s = JSON.stringify(m); for (const h of this.help) if (h.ws.readyState === 1) h.ws.send(s); }
  best() { this.heard = performance.now(); this.rtt = Math.min(this.own || 1e9, ...this.help.map(h => h.rtt)); }
  /** Delay to show the player, in ms: there and back on the best line. When answers stop coming it grows instead of staying on the last good number. */
  get ping() { const quiet = performance.now() - this.heard - 1000; return this.up ? quiet > this.rtt + 500 ? quiet : this.rtt : null; }
  alone() { this.hunt = null; for (const h of this.help) { h.ws.onclose = null; h.ws.close(); } this.help = []; }
  /** Some providers send every new connection down a different route, and a few of those routes are slow or lose data.
   *  So a player in a room keeps up to two spare lines next to the main one, and looks for a fast one while none is. */
  async scout({ id, seat }) {
    this.alone(); const hunt = this.hunt = {}, FAST = 110, go = () => this.hunt === hunt && this.up;
    for (let i = 0; i < 16 && go(); i++) {
      const h = await this.line(this.url); if (!h) continue; if (!go()) { h.ws.close(); return; }
      h.ws.send(JSON.stringify({ t: 'link', id, seat })); h.ws.onclose = () => { this.help = this.help.filter(q => q !== h); };
      this.help.push(h); this.help.sort((a, b) => a.rtt - b.rtt); if (this.help.length > 2) { const w = this.help.pop(); w.ws.onclose = null; w.ws.close(); } this.best();
      if (this.rtt <= FAST && (this.own <= FAST || this.help.length > 1)) return;
    }
  }
  /** Opens one spare line and times it; null if it does not answer. */
  line(url) {
    return new Promise(res => {
      let ws, n = 0; const h = { rtt: 1e9 }, end = ok => { clearTimeout(t); if (!ok) { ws.onclose = ws.onerror = null; ws.close(); } res(ok ? h : null); }, t = setTimeout(() => end(n > 0), 4000), ping = () => { if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'ping', n: performance.now() })); };
      try { ws = h.ws = new this.WS(url); } catch { clearTimeout(t); return res(null); }
      ws.onopen = ping; ws.onerror = ws.onclose = () => end(false);
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'pong') { const d = performance.now() - m.n; h.rtt = n < 3 ? Math.min(h.rtt, d) : d; if (++n < 3) ping(); else if (n === 3) end(true); else this.best(); } else if (m.t === 'st' || m.t === 'go') this.fire(m.t, m); };
    });
  }
  close() { this.alone(); const w = this.ws; this.ws = null; clearInterval(this.pt); if (w) { w.onclose = null; w.close(); } }
}

export class NetRace {
  constructor(net, m, pid) {
    this.net = net; this.seq = 0; this.pending = []; this.out = []; this.maxErr = 0; this.seen = -1;
    this.world = new World(TRACKS[m.opts.track], m.grid.map(g => ({ ...g, bot: g.bot, local: g.pid === pid })), { client: true, seed: m.seed, laps: m.opts.laps, cls: m.opts.cls, items: m.opts.items });
    this.me = this.world.karts.find(k => k.pid === pid); this.live = false;
    if (m.resume) {
      const w = this.world, r = m.resume; w.tick = r.tick; w.running = r.tick > 240; w.time = Math.max(0, r.tick - 240) / 60; [w.sandBy, w.sandT] = r.sand;
      for (const [kid, t, b] of r.fin) { const k = w.byId(kid); k.finish = t; k.bestLap = b; k.local = false; }
      for (const a of r.state) { w.applyState(a); const k = w.byId(a[0]); if (k.net) { k.x = a[1]; k.y = a[2]; k.z = a[3]; k.yaw = a[4]; k.hint = ((Math.round(a[7]) % w.path.n) + w.path.n) % w.path.n; } }
      if (r.self && this.me.local) { w.reconcile(this.me, r.self, []); this.me.ex = this.me.ey = this.me.ez = this.me.eyaw = 0; }
      this.live = r.tick > 0;
    }
  }
  step(input) {
    if (!this.live) return; const w = this.world, k = this.me;
    if (k && k.local) {
      const [st, b] = encode(input), q = [++this.seq, st, b]; k.inp = decode(st, b); this.pending.push(q); this.out.push(q);
      if (this.pending.length > 180) this.pending.shift();
      if (this.out.length >= 2) { this.net.blast({ t: 'in', q: this.out }); this.out = []; }
    }
    w.step();
    if (k) for (const f of ['ex', 'ey', 'ez', 'eyaw']) k[f] *= 0.88;
  }
  state(m) {
    if (m.n <= this.seen) return; this.seen = m.n;   // a copy that came by a slower line
    const w = this.world; for (const a of m.k) w.applyState(a);
    if (m.me && this.me?.local) { this.pending = this.pending.filter(q => q[0] > m.me.a); const e = w.reconcile(this.me, m.me, this.pending); if (w.tick > 260) this.maxErr = Math.max(this.maxErr, e); }
  }
}
