// Renderer, fixed-step loop, cameras and HUD for one race (offline, split-screen or online).
import * as T from 'three';
import { World, ITEMS, CHARS, DT, START } from './world.js';
import { TRACKS, angDiff } from './tracks.js';
import { RaceScene } from './scene.js';
import { buildKart, shape, light } from './models.js';
import { LITE } from './edition.js';
import { Party } from './party.js';
import { Post } from './post.js';
import * as audio from './audio.js';
import { read, clearLatch, rumble } from './input.js';

export const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids.flat()) if (k != null) e.append(k); return e; };
export const fmt = t => t ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}` : '--:--.--';

const hex = c => '#' + c.toString(16).padStart(6, '0');
/** Baked portrait of a racer on a disc in their own colour. */
export const face = (char, cls = '') => { const e = h('span', 'face ' + cls), i = h('img'); i.src = `img/face-${char}.webp`; i.alt = ''; e.style.setProperty('--c', hex(CHARS[char].color)); e.style.setProperty('--a', hex(CHARS[char].accent)); e.append(i); return e; };

/** What a new weapon does, shown the first time a player gets it in a race. */
const HOW = { slipper: 'بيلف ويرجعلك', bomb: 'تلاتة بيفرقعوا قدامك', ice: 'بيجمّد اللي يخبطه', magnet: 'بيشد البلح من الطريق ومن اللي جنبك', drum: 'بتزق كل اللي حواليك', carpet: 'طير فوق الكل' };
const icons = {}; export const icon = id => { const n = shape(id); if (!icons[n]) { icons[n] = new Image(); icons[n].src = `img/item-${n}.webp`; } const i = icons[n].cloneNode(); i.alt = ''; return i; };

export class Stage {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.r.shadowMap.type = T.PCFShadowMap; if (LITE) { this.r.toneMapping = T.NeutralToneMapping; this.r.toneMappingExposure = 1.1; this.r.info.autoReset = false; } else this.post = new Post(this.r); this.r.setScissorTest(true); this.r.autoClear = false;
    this.show = null; this.last = 0; this.fps = 60; this.frames = 0; this.fpsT = 0; this.cap = 0; this.ms = 0;
    addEventListener('resize', () => this.size()); const loop = now => { requestAnimationFrame(loop); this.frame(now); }; requestAnimationFrame(loop);
  }
  config({ quality, scale, retro, cap }) { this.dyn = 1; this.quality = quality; this.scale = scale; this.retro = retro; this.cap = cap; this.r.shadowMap.enabled = quality > 0; this.post?.config(quality, retro); this.size(); }
  size() {
    const w = innerWidth, H = innerHeight, k = this.retro ? 270 / H : LITE ? this.dyn * this.scale * Math.min(1, 720 / H) : this.dyn * this.scale * Math.min(devicePixelRatio, this.quality === 2 ? 1.5 : 1); this.r.setPixelRatio(1); this.w = Math.max(2, Math.round(w * k)); this.h = Math.max(2, Math.round(H * k)); this.r.setSize(this.w, this.h, false); this.r.domElement.style.imageRendering = this.retro ? 'pixelated' : 'auto';
  }
  frame(now) {
    const cap = this.show?.menu ? Math.min(this.cap || 60, 60) : this.cap; if (cap && now - this.last < 1000 / cap - 1.5) return; const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (now - this.fpsT > 500) { this.fps = this.frames * 1000 / (now - this.fpsT); this.frames = 0; this.fpsT = now; this.adapt(); } this.frames++;
    const t = performance.now(); this.r.info.reset(); this.show?.frame(dt); this.ms += (performance.now() - t - this.ms) * 0.05;
  }
  /** Two seconds (one in the Flash edition) of low frame rate during a race lower the internal resolution one step. */
  adapt() { if (!(this.show instanceof Race) || document.hidden) { this.slow = 0; return; } this.slow = this.fps < Math.min(this.cap || 60, 60) * 0.85 ? (this.slow || 0) + 1 : 0; if (this.slow >= (LITE ? 2 : 4) && this.dyn > (LITE ? 0.5 : 0.6)) { this.dyn *= 0.85; this.slow = 0; this.size(); } }
  /** Compiles the scene's shaders in the background, for the target they will really draw to. */
  compile(scene, cam) { this.r.setRenderTarget(this.post?.main || null); const p = this.r.compileAsync(scene, cam); this.r.setRenderTarget(null); return p; }
  draw(scene, cam, x = 0, y = 0, w = 1, hh = 1, speed = 0) { // fractions from the top-left corner
    const X = Math.round(x * this.w), W = Math.round(w * this.w), H = Math.round(hh * this.h), Y = this.h - Math.round(y * this.h) - H; cam.aspect = W / H; cam.updateProjectionMatrix(); if (LITE) { const r = this.r; r.setViewport(X, Y, W, H); r.setScissor(X, Y, W, H); r.clear(); light(scene); r.render(scene, cam); return; } this.post.render(scene, cam, X, Y, W, H, speed);
  }
}

/** A bots-only race behind the menus, filmed from in front of a kart with company; cuts to another one every few seconds. */
export class Attract {
  constructor(stage, track) { this.s = stage; this.menu = true; const def = TRACKS[track ?? Math.floor(Math.random() * TRACKS.length)]; this.w = new World(def, [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ kid: i, char: i, kart: i % 4, paint: i, bot: true })), { seed: Date.now() & 0xffff, laps: 999 }); this.w.tick = START - 30; for (const k of this.w.karts) k.tick = START - 30; this.rs = new RaceScene(this.w, Math.min(1, stage.quality)); this.cam = new T.PerspectiveCamera(46, 1, 0.3, 900); this.cam.setViewOffset(1000, 1000, 170, 0, 1000, 1000); this.acc = 0; this.t = 0; this.cut = 0; this.side = -1; this.f = new T.Vector3(); }
  /** The kart with the most others close behind it makes the best picture. */
  star() { let best = this.w.order[0], n = -1; for (const k of this.w.order) { const c = this.w.karts.filter(q => { const x = q.x - k.x, z = q.z - k.z, back = -(x * Math.sin(k.yaw) + z * Math.cos(k.yaw)); return q !== k && back > 0 && Math.hypot(x, z) < 20; }).length - (k.spin > 0 ? 9 : 0); if (c > n) { n = c; best = k; } } return best; }
  frame(dt) {
    this.acc += Math.min(dt, 0.05); this.t += dt; while (this.acc >= DT) { this.acc -= DT; snap(this.w); this.w.step(); this.w.events.length = 0; }
    this.rs.update(dt, this.acc / DT, this.f); if (this.t >= this.cut) { this.k = this.star(); this.cut = this.t + 9; this.side *= -1; this.yaw = this.k.yaw; }
    const p = this.rs.karts[this.k.kid].root.position; this.yaw += angDiff(this.k.yaw, this.yaw) * Math.min(1, dt * 2.5); const a = this.yaw + this.side * (0.5 + Math.sin(this.t * 0.35) * 0.14); this.f.copy(p); this.cam.position.set(p.x + Math.sin(a) * 8, p.y + 2.5, p.z + Math.cos(a) * 8); this.cam.lookAt(p.x, p.y + 1.1, p.z); this.s.draw(this.rs.scene, this.cam);
  }
  end() { this.rs.dispose(); }
}
/** Studio for the garage and character select; trio() turns it into the winners' podium. */
export class Podium {
  constructor(stage) {
    this.s = stage; const c = this.scene = new T.Scene(), cv = (W, H, f) => { const k = document.createElement('canvas'); k.width = W; k.height = H; f(k.getContext('2d'), W, H); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; return t; };
    c.background = cv(512, 288, (g, W, H) => { const q = g.createRadialGradient(W * 0.36, H * 0.5, 10, W * 0.36, H * 0.5, W * 0.7); q.addColorStop(0, '#ff9a5a'); q.addColorStop(0.35, '#c23a6b'); q.addColorStop(1, '#2a1850'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.translate(W * 0.36, H * 0.55); g.fillStyle = 'rgba(255,225,150,.13)'; for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(700, -68); g.lineTo(700, 68); g.fill(); } });
    c.add(new T.HemisphereLight(0xe4ecff, 0xa0609f, 2)); const d = new T.DirectionalLight(0xfff0d0, 2.4); d.position.set(4, 8, 6); c.add(d); const m = (c, map) => new T.MeshLambertMaterial({ color: c, map });
    const star = cv(256, 256, (g, S) => { g.fillStyle = '#ffc93c'; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); g.fillStyle = '#e8792f'; g.beginPath(); g.arc(0, 0, 118, 0, 7); g.fill(); for (const [r, col] of [[106, '#fff0c9'], [84, '#c22a4e'], [48, '#ffc93c']]) { g.fillStyle = col; for (const a of [0, Math.PI / 4]) { g.save(); g.rotate(a); g.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); g.restore(); } } });
    this.step = (x, y, r) => { const f = new T.Mesh(new T.CylinderGeometry(r, r * 1.08, 3, 28), [m(0xd9482f), m(0xffffff, star), m(0x5a2560)]); f.position.set(x, y - 1.5, 0); const t = new T.Mesh(new T.TorusGeometry(r, 0.09, 6, 32), m(0xffe08a)); t.rotation.x = Math.PI / 2; t.position.set(x, y, 0); const g = new T.Group(); g.add(f, t); return g; };
    this.base = this.step(0, 0, 2.4); c.add(this.base); this.cam = new T.PerspectiveCamera(40, 1, 0.1, 60); this.t = 0;
  }
  set(look) { this.clear(); const key = JSON.stringify(look); if (key === this.key) return; this.key = key; if (this.v) this.scene.remove(this.v.root); this.v = buildKart(look); this.scene.add(this.v.root); this.pop = 1; }
  clear() { if (this.teamOn) { for (const o of this.teamOn) if (o) this.scene.remove(o.v.root); this.teamOn = null; this.stands.forEach(g => { g.visible = false; }); } this.party?.stop(); this.base.visible = true; if (this.v) this.v.root.visible = true; }
  /** Friends choosing together: one stand per slot, side by side, over their cards. */
  team(looks, slots) {
    if (!this.teamOn) { this.clear(); this.teamOn = []; this.key = null; } this.slots = slots; this.base.visible = false; if (this.v) this.v.root.visible = false; this.stands ||= [0, 1, 2, 3].map(() => { const g = this.step(0, 0, 1.62); this.scene.add(g); return g; }); this.stands.forEach((g, i) => { g.visible = i < slots; });
    for (let i = 0; i < 4; i++) { const key = looks[i] && JSON.stringify(looks[i]), o = this.teamOn[i]; if (o?.key === key) continue; if (o) this.scene.remove(o.v.root); if (!key) { this.teamOn[i] = null; continue; } const v = buildKart(looks[i]); this.scene.add(v.root); this.teamOn[i] = { key, v, pop: 1 }; }
  }
  /** Winners on their stands; see Party.start for the options. */
  trio(list, o) { this.clear(); this.base.visible = false; if (this.v) this.v.root.visible = false; this.party ||= new Party(this.scene, this.step); this.party.start(list, o); }
  frame(dt) {
    this.t += dt; if (this.teamOn) { const D = this.slots > 2 ? 10.5 : 8.6, hw = D * Math.tan(0.349) * innerWidth / innerHeight, n = this.slots; for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n * 2 - 1) * hw * 0.93, o = this.teamOn[i]; this.stands[i].position.x = x; if (!o) continue; const v = o.v; o.pop = Math.max(0, o.pop - dt * 3); v.root.position.set(x, Math.sin(o.pop * Math.PI) * 0.5, 0); v.root.rotation.y = Math.sin(this.t * 0.6 + i * 2) * 0.55; v.head.rotation.set(0, Math.sin(this.t * 0.9 + i) * 0.25, Math.sin(this.t * 2.5 + i) * 0.07); v.wheels.forEach(w => { w.rotation.x += dt * 5; }); } this.cam.position.set(0, 2.2, D); this.cam.lookAt(0, 0.05, 0); this.s.draw(this.scene, this.cam); return; }
    if (this.party?.on) { this.party.frame(dt, this.cam); this.s.draw(this.scene, this.cam); return; }
    const v = this.v, wide = innerWidth > 760; if (v) { v.root.rotation.y = Math.sin(this.t * 0.45) * 1.1 - 0.35; this.pop = Math.max(0, (this.pop || 0) - dt * 3); v.root.position.y = Math.sin(this.pop * Math.PI) * 0.5; v.head.rotation.set(0, Math.sin(this.t * 0.9) * 0.25, Math.sin(this.t * 2.5) * 0.07); v.head.position.y = 1.04 + Math.abs(Math.sin(this.t * 3)) * 0.04; v.wheels.forEach(w => { w.rotation.x += dt * 5; }); }
    this.cam.position.set(0, 2.3, wide ? 6.6 : 10); this.cam.lookAt(wide ? 1.75 : 0, 1.05, 0); this.s.draw(this.scene, this.cam);
  }
  end() {}
}
const snap = w => { for (const k of w.karts) { k.px = k.x; k.py = k.y; k.pz = k.z; k.pyaw = k.yaw; } };
/** Colour of each player when friends share the screen. */
export const TEAM = ['#2ed8c3', '#ff9a2e', '#c98bff', '#9be15d'];
const LAYOUT = { 1: [[0, 0, 1, 1]], 2: [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]], 3: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5]], 4: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] };
const TIPS = ['دوس بنزين وامشي في الطريق. الأسهم الخضرا بتديك سرعة.', 'دوس نط وأنت بتلف وفضل دايس: كده بتعمل درفت.', 'أول ما العداد يدخل المنطقة الحمرا دوس تيربو. تلات مرات في الدرفت الواحد!', 'نط وأنت طالع المطب، وكل ما تطوّل في الهوا الدفعة بتزيد.', 'الأرض الخشنة جوه اللفة اختصار، بس لو معاك تيربو.', 'امشي ورا عربية قدامك ثانية: الهوا هيسحبك ويديك دفعة.', 'لم ١٠ بلحات: سرعتك بتزيد وأسلحتك بتقوى.'];

export class Race {
  /** o: {world, views:[{kid, src}], net, mode, ghost, onDone, onPause} */
  constructor(stage, o) {
    Object.assign(this, o); this.s = stage; this.w = o.world; this.rs = new RaceScene(this.w, stage.quality, o.views.length); this.acc = 0; this.paused = false; this.doneT = 0; this.over = false; this.fc = 0; this.rec = [];
    this.root = document.getElementById('hud'); this.root.replaceChildren(); this.root.className = 'n' + this.views.length; document.body.classList.add('racing');
    this.views.forEach((v, i) => { v.k = this.w.byId(v.kid); v.k.view = true; v.cam = new T.PerspectiveCamera(66, 1, 0.3, 900); v.yaw = v.k.yaw; v.box = LAYOUT[this.views.length][i]; v.pos = new T.Vector3(v.k.x, v.k.y, v.k.z); v.sh = 0; this.hud(v); });
    this.w.karts.forEach((k, i) => { if (k.pid && !this.views.some(v => v.k === k)) this.rs.tag(this.rs.karts[i], k.name); });
    if (this.views.length > 1) this.views.forEach((v, i) => { const t = this.rs.tag(this.rs.karts[this.w.karts.indexOf(v.k)], v.k.name, TEAM[i]); t.layers.set(i + 1); this.views.forEach((q, j) => { if (j !== i) v.cam.layers.enable(j + 1); }); });   // your own name never hangs over your own kart
    if (this.goal) { const w = this.w; for (const k of w.karts) k.hits = 0; w.rank = () => { const o = [...w.karts].sort((a, b) => b.hits - a.hits || (a.hitAt || 0) - (b.hitAt || 0) || a.kid - b.kid); o.forEach((k, i) => { k.rank = i + 1; }); w.order = o; }; w.rank(); const pool = ['rocket', 'rocket', 'rocket3', 'meteor', 'melon', 'melon', 'tnt', 'tnt', 'barrel', 'elixir', 'honey', 'storm', 'dome', 'chili']; w.rollItem = () => pool[Math.floor(w.rand() * pool.length)];
      w.aim = k => { let best = null, bd = 95; for (const o of w.karts) { if (o === k || o.finish || o.hide > 0) continue; const dx = o.x - k.x, dz = o.z - k.z, D = Math.hypot(dx, dz); if (D < bd && (dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw)) / D > 0.3) { bd = D; best = o; } } return best; }; }
    for (const id of Object.keys(ITEMS)) icon(id); this.map(); if (o.ghost) { this.gk = { ...this.w.karts[0], ...o.ghost.look, kid: 99, bot: false, view: false, L: { slope: 0 }, spin: 0, shield: 0, hide: 0, drift: 0, boostT: 0, ex: 0, ey: 0, ez: 0, eyaw: 0 }; this.gv = this.rs.addKart(this.gk); const m = this.rs.keep(new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.35 })); this.gv.root.traverse(q => { if (q.isMesh && q !== this.gv.dome && q !== this.gv.flame) q.material = m; }); }
    audio.setEngines(this.views.length); audio.music(this.w.def.theme); clearLatch(); if (o.mode === 'practice') this.tipT = 6;
    if (o.net) this.wait = this.views[0].msg('مستنيين باقي اللاعيبة…', 1e9); else if (o.title) for (const v of this.views) v.msg(o.title, 3);
  }
  hud(v) {
    const [x, y, w, hh] = v.box, d = h('div', 'view'); Object.assign(d.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: hh * 100 + '%' }); const el = v.el = {};
    el.pos = h('b'); el.of = h('small', '', 'من ' + this.w.karts.length); el.itemN = h('u'); el.icon = h('span'); el.lights = h('div', 'lights', h('i'), h('i'), h('i')); el.lights.hidden = true; el.lap = h('div', 'lap'); el.time = h('div', 'time'); el.dates = h('span'); el.item = h('div', 'item', el.icon, el.itemN); el.msg = h('div', 'msg'); el.big = h('div', 'big'); el.fill = h('i'); el.meter = h('div', 'meter', h('em'), el.fill); el.spd = h('span', 'spd'); el.wrong = h('div', 'wrong', 'عكس الاتجاه!'); el.rev = h('div', 'rev', h('em'), h('i'), h('span', '', 'امسك البنزين لحد الأخضر')); el.sand = h('div', 'sandv'); el.gap = h('div', 'gap'); if (this.views.length > 1) { const i = this.views.indexOf(v); d.style.setProperty('--team', TEAM[i]); d.append(h('div', 'who', v.k.name)); }
    const place = h('div', 'place', el.pos, el.of); const all = this.w.karts, solo = all.length < 2; if (solo) place.hidden = true; v.span = Math.min(all.length, this.views.length > 1 ? 4 : 8);
    // standings: one portrait per racer, sliding to its place
    v.rows = solo ? [] : all.map(k => { const n = h('b'), e = h('div', 'st' + (k === v.k ? ' me' : k.pid ? ' human' : ''), n, face(k.char)); return { k, n, e, at: -1 }; }); el.stand = h('div', 'stand', v.rows.map(r => r.e));
    d.append(el.sand, el.stand, place, h('div', 'info', el.lap, el.time, el.gap), h('div', 'dates', icon('date'), el.dates), el.item, h('div', 'dash', el.spd, el.meter), el.lights, el.big, el.msg, el.wrong, el.rev); this.root.append(d); v.div = d;
    v.msg = (t, s = 1.8) => { el.msg.textContent = t; el.msg.classList.remove('in'); void el.msg.offsetWidth; el.msg.classList.add('in'); v.msgT = s; return true; };
  }
  map() {
    const p = this.w.path, b = p.bounds, c = this.mapC = h('canvas', 'map'), S = c.width = c.height = 170, m = 14, k = (S - 2 * m) / Math.max(b.maxx - b.minx, b.maxz - b.minz), ox = (S - (b.maxx - b.minx) * k) / 2, oz = (S - (b.maxz - b.minz) * k) / 2;
    this.mp = (x, z) => [S - ox - (x - b.minx) * k, S - oz - (z - b.minz) * k]; const bg = this.mapBg = document.createElement('canvas'); bg.width = bg.height = S; const g = bg.getContext('2d'); g.lineJoin = 'round'; for (const [col, w] of [['#1b1030', 11], ['#fff4e0', 6]]) { g.beginPath(); for (let i = 0; i <= p.n; i += 3) g.lineTo(...this.mp(p.x[i % p.n], p.z[i % p.n])); g.closePath(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); } const [sx, sy] = this.mp(p.x[0], p.z[0]); g.fillStyle = '#e63946'; g.fillRect(sx - 5, sy - 2, 10, 4); this.root.append(c);
  }
  drawMap() { const g = this.mapC.getContext('2d'); g.clearRect(0, 0, 170, 170); g.drawImage(this.mapBg, 0, 0); for (const k of [...this.w.order].reverse()) { if (k.hide > 0 && !k.view) continue; const [x, y] = this.mp(k.x, k.z); g.beginPath(); g.arc(x, y, k.view ? 6 : 4, 0, 7); g.fillStyle = '#' + this.color(k).toString(16).padStart(6, '0'); g.fill(); g.lineWidth = k.view ? 2.5 : 1; g.strokeStyle = k.view ? '#fff' : '#1b1030'; g.stroke(); } }
  color(k) { return CHARS[k.char].color; }

  frame(dt) {
    if (!this.paused || this.net) {
      this.acc += dt; let n = 0;
      while (this.acc >= DT && n++ < 7) {
        this.acc -= DT; snap(this.w);
        if (this.net) this.net.step(read(this.views[0].src)); else { for (const v of this.views) if (!v.k.finish) Object.assign(v.k.inp, read(v.src)); this.w.step(); }
        clearLatch(); this.events(); this.ghosts();
      }
      if (n >= 7) this.acc = 0;
      this.finishCheck(dt);
    }
    if (this.dead) return;
    const a = Math.min(1, this.acc / DT), f = this.views[0].pos; this.rs.update(this.paused && !this.net ? 0 : dt, a, f);
    this.views.forEach((v, i) => { this.camera(v, dt, i); audio.engine(i, v.k, !this.paused && !v.k.finish); if (this.views.length > 1) this.rs.aim(v.pos); this.s.draw(this.rs.scene, v.cam, ...v.box, v.rush); this.paint(v, dt); });
    if (this.fc++ % 3 === 0) this.drawMap();
  }
  camera(v, dt) {
    const k = v.k, kv = this.rs.karts[this.w.karts.indexOf(k)], p = kv.root.position, I = read(v.src), back = !k.finish && I.back;
    if (I.view && !v.wasView) { v.zoom = ((v.zoom || 0) + 1) % 3; v.msg(['كاميرا عادية', 'كاميرا قريبة', 'كاميرا بعيدة'][v.zoom], 1); } v.wasView = I.view; if (I.map && !v.wasMap) this.root.classList.toggle('nomap'); v.wasMap = I.map; const Z = [1, 0.76, 1.35][v.zoom || 0];
    v.yaw += angDiff(kv.yaw - k.slip * 0.35, v.yaw) * Math.min(1, dt * 7.5); const spin = k.finish ? (v.spin = (v.spin || 0) + dt * 0.7) : 0, q = Math.min(1, k.tick / (START - 50)), sweep = k.tick < START ? (1 - q * q * (3 - 2 * q)) : 0, near = sweep || (k.finish ? 0.6 : 0), yaw = v.yaw + spin + sweep * 2.75 + (back ? Math.PI : 0), d = 6.75 + Math.min(1.2, Math.abs(k.v) * 0.022) - near * 2.2, hh = 2.85 - near * 1.2; const rush = k.finish || back ? 0 : k.boostT > 0 ? 1 : Math.max(0, (Math.abs(k.v) - 30) / 40); v.rush = (v.rush || 0) + (Math.min(1, rush) - (v.rush || 0)) * Math.min(1, dt * 5);
    v.pos.set(p.x, v.pos.y + (p.y - v.pos.y) * Math.min(1, dt * 12), p.z); v.sh = Math.max(0, v.sh - dt * 2.2); const s = v.sh * v.sh * 0.4;
    v.cam.position.set(p.x - Math.sin(yaw) * d * Z + (Math.random() - 0.5) * s, v.pos.y + hh * (0.35 + 0.65 * Z) + (Math.random() - 0.5) * s, p.z - Math.cos(yaw) * d * Z); v.cam.lookAt(p.x + Math.sin(yaw) * 4, v.pos.y + 1.4, p.z + Math.cos(yaw) * 4);
    v.roll = (v.roll || 0) + ((k.finish || back ? 0 : k.steer * (k.drift ? 0.05 : 0.018)) - (v.roll || 0)) * Math.min(1, dt * 4); v.cam.rotateZ(v.roll); const fov = (this.views.length === 2 ? 50 : 63) + (k.boostT > 0 ? 12 : 0) + Math.abs(k.v) * 0.15; v.cam.fov += (fov - v.cam.fov) * Math.min(1, dt * 5); this.rs.points.material.uniforms.h.value = this.s.h * v.box[3];
  }
  paint(v, dt) {
    const k = v.k, e = v.el, w = this.w, set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    if (v.rank !== k.rank) { const up = v.rank > k.rank; v.rank = k.rank; set(e.pos, String(k.rank)); e.pos.dataset.r = k.rank; e.pos.classList.remove('up', 'down'); if (k.tick > START + 60) { void e.pos.offsetWidth; e.pos.classList.add(up ? 'up' : 'down'); } }
    const from = Math.max(1, Math.min(k.rank - 1, v.rows.length - v.span + 1));
    for (const r of v.rows) { const at = r.k.rank - from, st = (r.k.finish ? 1 : 0) + (r.k.spin > 0 ? 2 : 0); if (r.at !== at || r.from !== from) { r.at = at; r.from = from; const vis = at >= 0 && at < v.span; r.e.style.transform = `translateY(${Math.max(-1, Math.min(v.span, at)) * 100}%)`; r.e.style.opacity = vis ? 1 : 0; r.n.textContent = r.k.rank; r.n.dataset.r = r.k.rank; } if (r.st !== st) { r.st = st; r.e.classList.toggle('done', !!(st & 1)); r.e.classList.toggle('ouch', !!(st & 2)); } } this.gap(v, set); set(e.lap, this.goal ? `ضربات ${k.hits} / ${this.goal}` : w.laps > 99 ? `لفة ${k.lap + 1}` : `لفة ${Math.min(w.laps, k.lap + 1)} / ${w.laps}`); set(e.time, fmt(k.finish || w.clock(k)) === '--:--.--' ? '0:00.00' : fmt(k.finish || w.clock(k))); set(e.dates, k.dates + (k.dates >= 10 ? ' ★' : '')); set(e.spd, String(Math.round(Math.abs(k.v) * 3)));
    const ids = Object.keys(ITEMS), ic = k.roll > 0 ? ids[Math.floor(this.fc / 5) % ids.length] : k.item || ''; if (e.ic !== ic) { e.ic = ic; e.icon.replaceChildren(...(ic ? [icon(ic)] : [])); if (ic && !k.roll) { e.item.classList.remove('land'); void e.item.offsetWidth; e.item.classList.add('land'); } } e.item.classList.toggle('roll', k.roll > 0); set(e.itemN, !k.roll && k.item && k.itemN > 1 ? String(k.itemN) : ''); e.item.classList.toggle('on', !!ic); e.item.classList.toggle('pow', k.dates >= 10 && !!k.item);
    e.meter.classList.toggle('on', !!k.drift); e.meter.classList.toggle('hot', k.meter >= 0.5); e.meter.dataset.c = k.chain; e.fill.style.transform = `scaleX(${k.lock ? 0 : k.meter})`; e.wrong.hidden = k.wrong < 0.8 || !!this.goal; e.sand.hidden = !(w.sandT > 0 && w.sandBy !== k.kid && !k.finish);
    if (k.tnt > 0 && Math.ceil(k.tnt * 1.5) !== v.beep) { v.beep = Math.ceil(k.tnt * 1.5); audio.play('count'); }
    const cd = k.tick < START; e.rev.hidden = !cd || !!this.wait; if (cd) e.rev.children[1].style.transform = `scaleX(${k.rev})`; if (v.msgT > 0 && (v.msgT -= dt) <= 0) e.msg.textContent = '';
    if (v.bigT > 0 && (v.bigT -= dt) <= 0) e.big.textContent = '';
    if (this.tipT !== undefined && !cd && (this.tipT -= dt) <= 0) { this.tip = ((this.tip ?? -1) + 1) % TIPS.length; v.msg(TIPS[this.tip], 7); this.tipT = 10; }
  }
  /** Sharing the screen: how far the nearest friend is, in front or behind. */
  gap(v, set) {
    if (this.views.length < 2 || this.fc % 10) return; let b = null; const k = v.k, n = this.w.path.n; for (const q of this.views) if (q !== v) { let d = q.k.prog - k.prog; if (this.goal) { d = ((d % n) + n) % n; if (d > n / 2) d -= n; } if (!b || Math.abs(d) < Math.abs(b.d)) b = { d, k: q.k, c: q.div }; }
    const m = Math.round(Math.abs(b.d) * 2); v.el.gap.hidden = !!(k.finish || b.k.finish); set(v.el.gap, m < 3 ? `${b.k.name} جنبك!` : `${b.k.name} ${b.d > 0 ? 'قدامك' : 'وراك'} بـ ${m} م`); v.el.gap.style.color = b.c.style.getPropertyValue('--team');
  }
  score(by, victim, it) {
    const a = this.w.byId(by); if (!a || a === victim || this.won) return; a.hits++; a.hitAt = this.w.tick; this.w.rank(); const v = this.views.find(q => q.k === a); if (v) this.big(v, `+1`, 0.6);
    if (a.hits === this.goal - 1 && !this.warned) { this.warned = true; for (const q of this.views) q.msg(q.k === a ? 'ضربة كمان وتكسب!' : `${a.name} فاضله ضربة واحدة!`, 2.5); }
    if (a.hits >= this.goal) { this.won = a; const t = this.w.clock(a), o = this.w.order; o.forEach((k, i) => { k.finish = t + i * 0.01; k.item = null; k.roll = 0; this.w.emit('finish', k, { time: k.finish, best: 0 }); }); }
  }
  big(v, t, s = 0.9) { const e = v.el.big; e.textContent = t; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); v.bigT = s; }
  events() {
    const w = this.w, rs = this.rs, near = k => k && this.views.some(v => (v.k.x - k.x) ** 2 + (v.k.z - k.z) ** 2 < 1600);
    if (this.goal) for (const e of [...w.events]) if (e.t === 'hit') this.score(e.by, e.k, e.it);
    for (const e of w.events) {
      const k = e.k, v = k && this.views.find(q => q.k === k), T1 = e.t;
      if (T1 === 'count') { if (e.n <= 3) { audio.play('count'); for (const q of this.views) { q.el.lights.hidden = false; q.el.lights.children[3 - e.n].className = 'on'; } } } else if (T1 === 'go') { audio.play('go'); for (const q of this.views) { this.big(q, 'انطلق!', 1); q.el.lights.classList.add('go'); setTimeout(() => { q.el.lights.hidden = true; }, 900); } }
      if (v) {
        const buzz = (s, ms) => rumble(v.src.pad, s, ms);
        if (['hop', 'got', 'date', 'backfire'].includes(T1)) audio.play(T1); if (T1 === 'turbo') { audio.play('turbo', e.n); this.big(v, e.great ? 'ممتاز!' : 'تيربو ×' + e.n, 0.6); buzz(0.4, 120); } if (T1 === 'pad' || T1 === 'air') { audio.play('boost'); if (T1 === 'air') v.msg('دفعة طيران!', 1); } if (T1 === 'draft') { audio.play('boost'); v.msg('سحب هوا!', 1); buzz(0.4, 120); } if (T1 === 'perfect') { audio.play('boost'); v.msg('بداية صاروخ!', 1.4); }
        if (T1 === 'land') audio.play('land'); if (T1 === 'wall') { audio.play('wall'); v.sh = 0.7; buzz(0.6, 150); } if (T1 === 'bump') { audio.play('bump'); buzz(0.3, 80); } if (T1 === 'crate') { audio.play('crate'); v.sh = Math.max(v.sh, 0.45); buzz(0.3, 90); } if (T1 === 'crack') { audio.play('crack'); rs.burst(k.x, k.y + 1, k.z, [0xffffff, 0xbdf0ff], 7, { size: 0.2, vx: Math.sin(k.yaw) * k.v, vz: Math.cos(k.yaw) * k.v }); buzz(0.4, 60); } if (T1 === 'catch') v.msg('رجعلك! ارميه تاني', 1.4); if (T1 === 'got' && HOW[k.item] && !(v.told ||= new Set()).has(k.item)) { v.told.add(k.item); v.msg(`${ITEMS[k.item].name}: ${HOW[k.item]}`, 2.6); } if (T1 === 'date' && k.mag > 0) { const c = w.dates[e.i]; if (c) rs.pull(c.x, c.y + 0.9, c.z, k); }
        if (T1 === 'hit') { v.sh = 1.2; buzz(1, 400); const by = e.by >= 0 && w.byId(e.by); if (by && by !== k) v.msg(`${by.name} صابك بـ${ITEMS[e.it]?.name || ''}`, 1.6); } if (T1 === 'hit' && e.it === 'ice') v.msg('اتجمّدت! نط بسرعة تكسّر التلج', 1.8); if (T1 === 'block') v.msg('اتصدّت!', 1);
        if (T1 === 'lap') { audio.play('lap'); v.msg(e.lap === w.laps - 1 ? 'آخر لفة!' : 'لفة ' + fmt(e.time), 2); } if (T1 === 'finish') { if (k.rank <= 3) for (let i = 0; i < 3; i++) setTimeout(() => { if (!this.dead) rs.burst(k.x, k.y + 2.5, k.z, [0xff4d5e, 0xffc93c, 0x2ed8c3, 0xc98bff, 0xffffff], 34, { sp: 9, vy: 9, g: 9, life: 1.6, size: 0.3 }); }, i * 450); v.el.msg.textContent = ''; audio.play(k.rank <= 3 ? 'win' : 'lose'); this.big(v, this.views.length > 1 ? k.rank === 1 || this.views.every(q => q === v || q.k.rank > k.rank) ? 'كسبت!' : 'المركز ' + k.rank : w.karts.length > 1 ? 'المركز ' + k.rank : fmt(k.finish), 4); }
      }
      if ((T1 === 'use' || T1 === 'shot' || T1 === 'sand') && !e.s?.n) rs.use(k, e.it, e.s);
      if (T1 === 'steal') { const a = w.byId(e.by); if (a) { rs.pull(k.x, k.y + 1, k.z, a, 12); if (v) v.msg(`${a.name} سحب منك ${e.n > 1 ? 'بلحتين' : 'بلحة'}`, 1.5); const b = this.views.find(q => q.k === a); if (b) audio.play('date'); } }
      if (v && T1 === 'tnt') { v.msg('نط بسرعة وهز الصندوق من فوقك!', 2.8); rumble(v.src.pad, 0.5, 300); } if (v && T1 === 'shake') { v.msg('هربت منه!', 1.2); audio.play('land'); } if (T1 === 'shake') { rs.burst(k.x, k.y + 1.5, k.z, [0xf4ab16, 0x8a5a34, 0xffffff], 14); }
      if (T1 === 'hit' && e.by >= 0 && e.by !== k.kid) { const b = this.views.find(q => q.k.kid === e.by); if (b) b.msg(`صبت ${k.name}!`, 1.3); }
      if ((T1 === 'use' || T1 === 'shot' || T1 === 'sand') && !e.s?.n && near(k)) audio.play({ drum: 'tabla', magnet: 'magnet', carpet: 'carpet', chili: 'boost', chili3: 'boost', dome: 'shield', ghost: 'ghost', sand: 'sand', honey: 'drop', barrel: 'drop', tnt: 'drop', elixir: 'drop' }[e.it] || 'shoot');
      if (T1 === 'hit' && e.it === 'ice') { rs.flash(k.x, k.y, k.z, 0xaeeaff, 1.6); rs.burst(k.x, k.y, k.z, [0xffffff, 0xbdf0ff, 0x7fd4f5], 16); if (near(k)) audio.play('freeze'); } else if (T1 === 'hit') { rs.flash(k.x, k.y, k.z, e.it === 'honey' ? 0xffb52a : e.it === 'elixir' ? 0xa35cff : 0xffa040, 1.5); rs.burst(k.x, k.y, k.z, e.it === 'honey' ? [0xf5a623, 0xffcf5c] : e.it === 'elixir' ? [0x35e0b0, 0xb56bff, 0xffffff] : [0xffd23f, 0xff6a1a, 0xffffff], 18); if (near(k)) audio.play(e.it === 'slipper' ? 'slap' : 'hit'); } if (T1 === 'block') { rs.flash(k.x, k.y, k.z, 0x6ff2ff, 1.4); rs.burst(k.x, k.y, k.z, [0x6ff2ff, 0xffffff], 12); if (near(k)) audio.play('block'); }
      if (T1 === 'boom' && e.s.type === 'bomb') { rs.flash(e.s.x, e.s.y, e.s.z, 0xffd23f, 2.2); rs.burst(e.s.x, e.s.y, e.s.z, [0xe6313c, 0xffd23f, 0x35c9ea, 0xffffff, 0xff8fd0], 24, { sp: 9, vy: 6, size: 0.3, life: 0.8 }); if (near(e.s)) { audio.play('cracker'); for (const q of this.views) q.sh = Math.max(q.sh, 0.4); } } else if (T1 === 'boom') { rs.flash(e.s.x, e.s.y, e.s.z, 0xff8a2a, 4); rs.burst(e.s.x, e.s.y, e.s.z, [0xff6a1a, 0xffd23f, 0x443344], 40, { sp: 11, size: 0.9, life: 0.9, grow: 1 }); if (near(e.s)) { audio.play('boom'); for (const q of this.views) q.sh = Math.max(q.sh, 0.8); } }
      if (T1 === 'pop' && e.s) rs.burst(e.s.x, e.s.y, e.s.z, e.s.type === 'melon' ? [0xe63946, 0x2f8a40] : e.s.type === 'elixir' ? [0x35e0b0, 0xb56bff] : e.s.type === 'ice' ? [0xffffff, 0xbdf0ff] : e.s.type === 'slipper' ? [0x35c9ea, 0xff4f7b] : [0xffffff, 0xffb703], 10); if (T1 === 'crate' && near(k)) { const c = w.crates[e.i]; rs.smash(c, k); } if (T1 === 'land' && k) for (let i = 0; i < 4; i++) rs.puff(k.x, k.y + 0.2, k.z, 0xe8dcc8, { sp: 3, size: 0.4 });
    }
    w.events.length = 0;
  }
  ghosts() {
    const w = this.w, i = w.tick - START; if (i < 0) return;
    if (this.mode === 'trial') { const k = this.views[0].k; if (i % 6 === 0 && !k.finish) this.rec.push(Math.round(k.x * 10), Math.round(k.y * 10), Math.round(k.z * 10), Math.round((k.yaw - k.slip) * 100)); }
    if (this.gk) { const d = this.ghost.data, j = Math.floor(i / 6), f = i % 6 / 6, g = this.gk, q = (o, s) => { const a = d[j * 4 + o], b = d[j * 4 + 4 + o]; return (a + ((b ?? a) - a) * f) / s; }; g.px = g.x; g.py = g.y; g.pz = g.z; g.pyaw = g.yaw; if (j * 4 + 3 < d.length) { const ox = g.x; g.x = q(0, 10); g.y = q(1, 10); g.z = q(2, 10); g.yaw = q(3, 100); g.v = Math.min(45, Math.abs(g.x - ox) * 60); g.L.y = g.y; g.slip = 0; } else this.gv.root.visible = false; }
  }
  live() { if (this.wait) { this.wait = null; this.views[0].el.msg.textContent = ''; if (this.title) this.views[0].msg(this.title, 3); } }
  finishCheck(dt) {
    if (this.views.length > 1 && !this.over && this.views.some(v => v.k.finish) && !this.views.every(v => v.k.finish)) {   // nobody waits forever for the last friend
      this.left = (this.left ?? 40) - dt; const s = Math.ceil(this.left); if (s !== this.leftS && (s <= 10 || s === 40)) { this.leftS = s; for (const v of this.views) if (!v.k.finish) v.msg(`السباق هيقفل بعد ${s}`, 1.5); } if (this.left <= 0) for (const v of this.views) if (!v.k.finish) this.w.finish(v.k, this.w.clock(v.k));
    }
    if (this.over || this.net || !this.views.every(v => v.k.finish)) return; this.doneT += dt; if (this.doneT < 4) return; this.over = true;
    const w = this.w; for (let i = 0; i < 60 * 150 && w.karts.some(k => !k.finish); i++) { w.step(); w.events.length = 0; }   // let the remaining bots finish off-screen
    this.onDone(w.order.map(k => ({ kid: k.kid, name: k.name, char: k.char, kart: k.kart, paint: k.paint, hat: k.hat, bot: k.bot, me: !!k.view, time: k.finish, best: k.bestLap, hits: k.hits })), this);
  }
  end() { this.dead = true; this.rs.dispose(); this.root.replaceChildren(); document.body.classList.remove('racing'); audio.setEngines(0); }
}
