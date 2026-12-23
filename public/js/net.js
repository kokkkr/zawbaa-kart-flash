// Connection to the game server, and the client half of an online race (prediction + correction).
import { World, encode, decode, RULES } from './world.js';
import { TRACKS } from './tracks.js';

export class Net {
  constructor(WS = globalThis.WebSocket) { this.WS = WS; this.h = {}; this.ws = null; this.rtt = 0; }
  on(t, f) { this.h[t] = f; return this; }
  fire(t, m) { this.h[t]?.(m); }
  get up() { return this.ws?.readyState === 1; }
  connect(url) {
    this.close();
    return new Promise((res, rej) => {
      let ws; try { ws = this.ws = new this.WS(url); } catch (e) { rej(e); return; }
      const t = setTimeout(() => { rej(new Error('timeout')); ws.close(); }, 45000); // free hosts can take a while to wake up
      ws.onopen = () => { clearTimeout(t); this.ver = 0; this.send({ t: 'ver', v: RULES }); this.pt = setInterval(() => this.send({ t: 'ping', n: performance.now() }), 2000); res(); };
      ws.onerror = () => { clearTimeout(t); rej(new Error('connect')); };
      ws.onclose = () => { clearInterval(this.pt); if (this.ws === ws) { this.ws = null; this.fire('down'); } };
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'pong') this.rtt = performance.now() - m.n; else if (m.t === 'ver') this.ver = m.v; else this.fire(m.t, m); };
    });
  }
  send(m) { if (this.up) this.ws.send(JSON.stringify(m)); }
  close() { const w = this.ws; this.ws = null; clearInterval(this.pt); if (w) { w.onclose = null; w.close(); } }
}

export class NetRace {
  constructor(net, m, pid) {
    this.net = net; this.seq = 0; this.pending = []; this.out = []; this.maxErr = 0;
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
      if (this.out.length >= 2) { this.net.send({ t: 'in', q: this.out }); this.out = []; }
    }
    w.step();
    if (k) for (const f of ['ex', 'ey', 'ez', 'eyaw']) k[f] *= 0.88;
  }
  state(m) {
    const w = this.world; for (const a of m.k) w.applyState(a);
    if (m.me && this.me?.local) { this.pending = this.pending.filter(q => q[0] > m.me.a); const e = w.reconcile(this.me, m.me, this.pending); if (w.tick > 260) this.maxErr = Math.max(this.maxErr, e); }
  }
}
