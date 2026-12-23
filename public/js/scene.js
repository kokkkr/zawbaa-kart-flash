// Turns a World into a 3D scene: track mesh, terrain, scenery, karts, items and particles.
import * as T from 'three';
import { locate, hazardLat, angDiff } from './tracks.js';
import { rng, DT } from './world.js';
import { Builder, buildKart, model, shape, solid, shiny, woodM, look, dress, gateway } from './models.js';

// g ground tint, cliff: rock strata colours + cap; tex picks the painted surfaces below
export const THEMES = {
  oasis:  { sky: ['#1a62c9', '#5fb4ea', '#ffd9a0'], sun: [0.62, 0.3, 46, '#fff6b8', '#ffd76a'], cloud: '#fff3dc', far1: '#d99a68', far2: '#b9713f', fog: 0xf3cf9a, far: 420, g: [0xf2c478, 0xe0a558], road: 0xe3b684, kerb: [0xd9402f, 0xfff0d2], wall: [0xffffff, 0xf3dcc0], side: 0xf0c27c, light: 0xffeec4, si: 2.5, amb: 0xc9dcff, ai: 1.7, hill: 15, sea: -3.2, seaC: 0x1fb5b0, cliff: { type: 'rock', h: 11, on: 0.62, c: ['#e2a566', '#c97c43', '#f0c284', '#a85a30', '#d9945a'], cap: 0x79b83f, lip: 0x5a9a30 }, tex: ['slab', 'sand', 'logs'], decor: [['palm', 60], ['bush', 40], ['rock', 34], ['drygrass', 90], ['tuft', 60], ['tent', 9], ['spiny', 20]] },
  souq:   { sky: ['#0b0a33', '#4a2a86', '#e0708c'], sun: [0.4, 0.26, 40, '#fffbe0', '#f8d98a'], cloud: '#7a4aa0', far1: '#5a3276', far2: '#371c56', fog: 0x6a3a74, far: 330, g: [0xb0785e, 0x8d5a52], road: 0xb48a8e, kerb: [0xffb703, 0x4b2a66], wall: [0xffffff, 0xf0cfae], side: 0xbb8368, light: 0xdcd6ff, si: 2.3, amb: 0xf0d8ff, ai: 2.7, hill: 5, stars: 1, cliff: { type: 'city', h: 10, on: 0.8, c: ['#c98a5c', '#b87650', '#d9a273', '#a5654a', '#c07c58'], cap: 0x8f5440, lip: 0x7a4434 }, tex: ['cobble', 'dirt', 'brick'], decor: [['lampion', 60], ['house', 30], ['stall', 34], ['dome', 14], ['palm', 24], ['bush', 16]] },
  harbor: { sky: ['#1668d8', '#6cc4f5', '#e8f7ff'], sun: [0.55, 0.28, 44, '#fffde0', '#ffe98a'], cloud: '#ffffff', far1: '#8fb9d8', far2: '#6a9fc4', fog: 0xcdeaf8, far: 440, g: [0xdcc188, 0xc4a468], road: 0xb98d5e, kerb: [0x1d7dd4, 0xffffff], wall: [0xffffff, 0xffb4a8], side: 0xd7bd8a, light: 0xffffff, si: 2.4, amb: 0xd6ecff, ai: 1.8, hill: -9, sea: -1, seaC: 0x1c93cf, cliff: { type: 'rock', h: 9, on: 0.3, c: ['#d8cdb4', '#b9a98a', '#eee4cc', '#98876a', '#cabb9c'], cap: 0x6cbb48, lip: 0x4d9434 }, tex: ['planks', 'sand', 'boards'], decor: [['lamp', 40], ['crates', 26], ['boat', 26], ['lighthouse', 2], ['tuft', 50], ['bush', 24], ['rock', 14]] },
  snow:   { sky: ['#2a6fd0', '#8ccaf5', '#fff0e0'], sun: [0.6, 0.31, 36, '#fffdf0', '#ffeec0'], cloud: '#ffffff', far1: '#b8d3ea', far2: '#86aed2', fog: 0xdcecf8, far: 380, g: [0xffffff, 0xdcebf8], road: 0xc4dcec, kerb: [0xe0443c, 0xffffff], wall: [0xffffff, 0xd5e8f6], side: 0xf4faff, light: 0xfff2dc, si: 2.1, amb: 0xd2e4ff, ai: 1.9, hill: 15, snow: 1, cliff: { type: 'rock', h: 12, on: 0.6, c: ['#8aa0ba', '#6d86a4', '#b4c8dc', '#59708e', '#9db3cb'], cap: 0xffffff, lip: 0xe6f3ff }, tex: ['ice', 'snow', 'iceblock'], decor: [['pine', 100], ['greyrock', 24], ['snowtuft', 60], ['icicle', 26], ['snowman', 14], ['cabin', 9]] },
  sweets: { sky: ['#7a4fd6', '#ff9ad0', '#fff0c4'], sun: [0.58, 0.3, 44, '#fffbe0', '#ffe48a'], cloud: '#fff5fb', far1: '#f7a8cf', far2: '#d977b4', fog: 0xffd2e2, far: 400, g: [0xffc4dc, 0xff9fc8], road: 0xa06a4a, kerb: [0xffffff, 0xff4f8a], wall: [0xffffff, 0xffe3f0], side: 0xffd7a0, light: 0xfff0dc, si: 2.3, amb: 0xffe0f4, ai: 1.8, hill: 10, cliff: { type: 'cake', h: 9, on: 0.6, c: ['#f0c27e', '#ff7fae', '#f7dca4', '#8a4b32', '#fff0dc'], cap: 0xfff4fa, lip: 0xffd0e6 }, tex: ['choco', 'sugar', 'wafer'], decor: [['lolly', 36], ['cane', 40], ['donut', 20], ['cupcake', 26], ['gumdrop', 60]] },
};

function canvasTex(w, h, draw, nearest = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (nearest) t.magFilter = T.NearestFilter; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
// ---- surface pictures, baked by tools/images.cjs ----
const PIC = {}, px = () => { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.fillStyle = '#ddd'; g.fillRect(0, 0, 1, 1); return c; };
/** Shared texture; a plain tint stands in until the picture has been decoded. */
function pic(name, clampV = false) {
  return PIC[name] ||= (() => { const t = new T.Texture(px()), i = new Image(); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = clampV ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; i.src = `img/t-${name}.webp`; i.decode().then(() => { t.dispose(); t.image = i; t.needsUpdate = true; }).catch(() => {}); return t; })();
}
export const preload = theme => { const th = THEMES[theme]; th.tex.forEach(n => pic(n)); pic('mud'); pic('water'); pic('cliff-' + theme); pic('sky-' + theme, true); };

/** Painted surfaces are drawn once per theme and shared by every later race. */
const SURF = {}; const surfaces = name => SURF[name] ||= (() => { const th = THEMES[name], mat = map => new T.MeshLambertMaterial({ vertexColors: true, map, side: T.DoubleSide }); return { road: dress(mat(pic(th.tex[0])), { gloss: { souq: 0.7, snow: 0.75, sweets: 0.5, harbor: 0.3 }[name] || 0.12 }), side: mat(pic(th.tex[1])), wall: mat(pic(th.tex[2])), cliff: mat(pic('cliff-' + name)), flat: mat(null), mud: mat(pic('mud')), water: dress(mat(pic('water')), { gloss: 1 }), ice: dress(mat(pic('ice')), { gloss: 1 }), sky: new T.MeshBasicMaterial({ map: pic('sky-' + name, true), side: T.BackSide, fog: false, depthWrite: false, toneMapped: false }) }; })();
export class RaceScene {
  constructor(world, quality, views = 1) {
    this.w = world; this.q = quality; this.many = views > 1; this.sh = quality === 2 || (quality === 1 && views < 3); const th = this.th = THEMES[world.def.theme], s = this.scene = new T.Scene();
    this.own = [];                                    // GPU resources to free when leaving the race
    s.fog = new T.Fog(th.fog, th.far * 0.35, th.far); s.background = new T.Color(th.fog); s.userData.grade = GRADE[world.def.theme];
    s.add(new T.HemisphereLight(th.amb, th.g[1], th.ai)); const sun = this.sun = new T.DirectionalLight(th.light, th.si); const az = th.sun[0] * Math.PI * 2, po = th.sun[1] * Math.PI, sd = this.sunD = new T.Vector3(-Math.cos(az) * Math.sin(po), Math.cos(po), Math.sin(az) * Math.sin(po)).applyAxisAngle(new T.Vector3(0, 1, 0), 0.9); this.sunO = new T.Vector3(sd.x, 0, sd.z).setLength(52).setY(74); sun.position.copy(this.sunO); s.add(sun, sun.target);
    look.rim.value.set(th.amb).lerp(new T.Color(0xffffff), 0.3); look.sky.value.set(th.sky[1]); if (this.sh) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const c = sun.shadow.camera; const R0 = quality === 2 ? 45 : 32; c.left = c.bottom = -R0; c.right = c.top = R0; c.far = 220; sun.shadow.bias = -0.002; }
    this.mats = surfaces(world.def.theme); this.ground = this.mats.side; this.cliffPlan();
    this.sky(); this.track(); this.terrain(); this.lampL = []; this.decor(); this.props(); this.wonders(); this.crowd(); this.particles();
    this.karts = world.karts.map(k => this.addKart(k)); this.shots = new Map(); this.t = 0;
  }
  keep(o) { this.own.push(o); return o; }
  mesh(g, m) { const o = new T.Mesh(this.keep(g), m); this.scene.add(o); return o; }
  get glowTex() { return this.glowT ||= this.keep(canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#ffffffcc'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, false)); }
  sky() { const g = new T.SphereGeometry(600, 32, 20), m = this.mats.sky; this.skyM = this.mesh(g, m); this.skyM.renderOrder = -1; this.skyM.rotation.y = 0.9; this.sunS = this.halo(0xffffff, 1); this.sunS.material.color.set(this.th.sun[3]).multiplyScalar(this.th.stars ? 0.8 : 1.9); this.sunS.material.opacity = 0.75; this.sunS.scale.setScalar(this.th.stars ? 130 : 210); this.sunS.renderOrder = -0.5; this.scene.add(this.sunS); }
  /** Decide where tall scenery can hug the track without touching another stretch of road. */
  cliffPlan() {
    const p = this.w.path, n = p.n, th = this.th; this.cl = {};
    // the most the distance to the road can change between samples: lets the scans below skip far-away stretches safely
    this.gap = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.gap = Math.max(this.gap, Math.hypot(p.x[j] - p.x[i], p.z[j] - p.z[i]) + Math.abs(p.hw[j] - p.hw[i]) + Math.max(Math.abs(p.sL[j] - p.sL[i]), Math.abs(p.sR[j] - p.sR[i]))); }
    for (const s of [-1, 1]) {
      const W = s < 0 ? p.sL : p.sR, raw = new Float32Array(n), out = new Float32Array(n);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, v = 0.5 + 0.32 * Math.sin(a * 3 + s * 1.3) + 0.28 * Math.sin(a * 7 + s * 2.1); let ok = v > 1 - th.cliff.on - 0.12; for (const d of [6, 15, 24]) { const lat = s * (p.hw[i] + W[i] + d), x = p.x[i] - p.tz[i] * lat, z = p.z[i] + p.tx[i] * lat; for (let j = 0; ok && j < n; j += 2) { const q = Math.abs(((j - i) % n + n + n / 2) % n - n / 2), e = Math.hypot(x - p.x[j], z - p.z[j]) - p.hw[j] - Math.max(p.sL[j], p.sR[j]); if (e < (q < 30 ? 1.5 : 5)) ok = false; else if (e > 5) j += Math.floor((e - 5) / this.gap / 2) * 2; } } if (i < 8 || i > n - 14) ok = false; raw[i] = ok ? 1 : 0; }
      for (let i = 0; i < n; i++) { let m = 1; for (let o = -5; o <= 5; o++) m = Math.min(m, raw[(i + o + n) % n]); out[i] = m; }
      const sm = new Float32Array(n); for (let i = 0; i < n; i++) { let t = 0; for (let o = -5; o <= 5; o++) t += out[(i + o + n) % n]; sm[i] = Math.min(out[i] ? 1 : 0, 1) * (t / 11); if (!out[i]) sm[i] = 0; } this.cl[s] = sm;
    }
  }
  cliffH(i, s) { const c = this.th.cliff, n = this.w.path.n, a = i / n * Math.PI * 2, k = this.cl[s][i]; if (k <= 0) return 0; return c.type === 'city' ? 6 + Math.abs(Math.sin(Math.floor(i / 8) * 7.3 + s)) * 7 : k * c.h * (0.85 + 0.3 * Math.sin(a * 11 + s) + 0.16 * Math.sin(a * 29)); }
  track() {
    const p = this.w.path, th = this.th, n = p.n, c = new T.Color(), B = {}; let pos, uv, col; const use = k => { const q = B[k] ||= { pos: [], uv: [], col: [] }; ({ pos, uv, col } = q); }; use('road');
    const pt = (i, lat, y) => [p.x[i] - p.tz[i] * lat, p.y[i] + p.ramp[i] + y, p.z[i] + p.tx[i] * lat];
    const c2 = new T.Color(), quad = (a, b, d, e, color, u0, u1, v0, v1, far) => { c.set(color); c2.set(far ?? color); for (const [q, u, v, k] of [[a, u0, v0, c], [b, u1, v0, c2], [d, u1, v1, c2], [a, u0, v0, c], [d, u1, v1, c2], [e, u0, v1, c]]) { pos.push(...q); uv.push(u, v); col.push(k.r, k.g, k.b); } };
    const strip = (f, color, us = 1) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n, [a, ya, b, yb] = f(i), [d, yd, e, ye] = f(j), v = i / 4; quad(pt(i, a, ya), pt(i, b, yb), pt(j, e, ye), pt(j, d, yd), typeof color === 'function' ? color(i) : color, 0, us, v, v + 0.25); } };
    const L = i => p.hw[i] + p.sL[i], R = i => p.hw[i] + p.sR[i];
    const road = new T.Color(th.road), edge = road.clone().multiplyScalar(0.72);
    const rc = i => p.ramp[i] || p.ramp[(i + 1) % n] ? (i % 2 ? 0xffc21a : 0xff7a1a) : road, re = i => p.ramp[i] || p.ramp[(i + 1) % n] ? 0xd9480f : edge;
    // bands across the road shade smoothly from dusty edges to two worn wheel tracks; slow waves along it hide the repeating picture
    const LAT = [-1, -0.78, -0.36, 0, 0.36, 0.78, 1], SH = [0.6, 0.93, 1.1, 0.98, 1.1, 0.93, 0.6], rep = Math.round(n / 2.9), tint = (i, k) => p.ramp[i] || p.ramp[(i + 1) % n] ? (k % 6 ? rc(i) : re(i)) : new T.Color(road).multiplyScalar(SH[k] * (1 + 0.07 * Math.sin(i * 0.31 + k) + 0.06 * Math.sin(i * 0.117 + k * 2.1)));
    for (let k = 0; k < 6; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = LAT[k], b = LAT[k + 1]; quad(pt(i, p.hw[i] * a, 0), pt(i, p.hw[i] * b, 0), pt(j, p.hw[j] * b, 0), pt(j, p.hw[j] * a, 0), tint(i, k), (a + 1) * 1.7, (b + 1) * 1.7, i * rep / n, (i + 1) * rep / n, tint(i, k + 1)); }
    use('flat');
    for (let i = 0; i < n; i += 4) for (const o of [0]) { if (p.ramp[i]) continue; const j = (i + 2) % n; quad(pt(i, o - 0.13, 0.03), pt(i, o + 0.13, 0.03), pt(j, o + 0.13, 0.03), pt(j, o - 0.13, 0.03), th.kerb[1], 0, 1, 0, 1); }
    for (const s of [-1, 1]) {
      const W = s < 0 ? L : R;
      use('flat'); strip(i => [s * (p.hw[i] - 0.8), 0.04, s * (p.hw[i] - 0.1), 0.14], i => th.kerb[(i >> 1) & 1]); strip(i => [s * (p.hw[i] - 0.1), 0.14, s * p.hw[i], 0], i => new T.Color(th.kerb[(i >> 1) & 1]).multiplyScalar(0.7));
      use('side'); strip(i => [s * p.hw[i], 0.02, s * W(i), 0], i => W(i) - p.hw[i] > p.shoulder + 1 ? new T.Color(th.side).multiplyScalar(0.86) : th.side, 0.8); strip(i => [s * (W(i) - 0.9), 0.025, s * W(i), 0.03], () => new T.Color(th.side).multiplyScalar(0.66), 0.2);
      use('wall'); const wv = (i, f) => { const j = (i + 1) % n, [a, ya, b, yb] = f(i), [d, yd, e, ye] = f(j), u = i / 3; quad(pt(i, a, ya), pt(j, d, yd), pt(j, e, ye), pt(i, b, yb), th.wall[(i >> 3) & 1], u, u + 1 / 3, 0, 1); }; for (let i = 0; i < n; i++) { wv(i, q => [s * W(q), -0.1, s * W(q), 1.15]); wv(i, q => [s * (W(q) + 0.5), -4 - p.ramp[q], s * (W(q) + 0.5), 1.15]); }
      use('flat'); strip(i => [s * (W(i) - 0.06), 1.15, s * (W(i) + 0.56), 1.22], i => new T.Color(th.cliff.lip).lerp(new T.Color(th.wall[1]), 0.55));
      // --- cliffs, house fronts or cake layers ---
      const H = i => this.cliffH(i, s), city = th.cliff.type === 'city', RW = [[0, 0.1], [0.22, 0.75], [0.45, 0.35], [0.7, 1.5], [0.9, 1.15], [1, 1.9]], off = (i, k) => city ? 1.4 : 1.1 + RW[k][1] * 1.3 + Math.sin(i * 0.9 + k * 2.3) * 0.55 * (k ? 1 : 0.2) + Math.sin(i * 0.31 + k) * 0.6 * (k ? 1 : 0.2);
      for (let i = 0; i < n; i += city ? 1 : 2) {
        const j = (i + (city ? 1 : 2)) % n, h0 = H(i), h1 = city ? (H(j) ? h0 : 0) : H(j); if (h0 <= 0.4 || (city && !h1)) continue; const P3 = (q, k, h) => pt(q, s * (W(q) + off(q, k)), -1 + (h + 1) * RW[k][0] - p.ramp[q]);
        use('cliff'); for (let k = 0; k < 5; k++) { if (city && k) break; const k1 = city ? 5 : k + 1, vh = city ? 1 : h0 / 11, u0 = i / (city ? 32 : 26), u1 = u0 + (city ? 1 / 32 : 2 / 26), f = 0.8 + 0.2 * RW[k1][0]; quad(P3(i, k, h0), P3(j, k, h1), P3(j, k1, h1), P3(i, k1, h0), new T.Color(f, f, f), u0, u1, 1 - (1 - RW[k][0]) * vh, 1 - (1 - RW[k1][0]) * vh); }
        use(city ? 'flat' : 'side'); const top = (q, o, y, h) => pt(q, s * (W(q) + off(q, 5) + o), h + y - p.ramp[q]), cap = th.cliff.cap, lp = new T.Color(th.cliff.lip), ed = (a, b, d, e, C2, us) => quad(a, b, d, e, C2, i / 6, (i + 2) / 6, 0, us);
        const dr = q => city ? 0.5 : 0.7 + 0.55 * Math.abs(Math.sin(q * 1.9)); ed(top(i, -0.55, -dr(i), h0), top(j, -0.55, -dr(j), h1), top(j, -0.5, 0.12, h1), top(i, -0.5, 0.12, h0), lp, 0.3); ed(top(i, -0.5, 0.12, h0), top(j, -0.5, 0.12, h1), top(j, 6, 0.7, h1), top(i, 6, 0.7, h0), cap, 1); ed(top(i, 6, 0.7, h0), top(j, 6, 0.7, h1), top(j, 17, -h1 * 0.75, h1), top(i, 17, -h0 * 0.75, h0), new T.Color(cap).multiplyScalar(0.88), 1.6);
        if (city) { const k0 = H((i + n - 1) % n), dy = Math.abs(k0 - h0) > 0.1; if (dy) { use('flat'); quad(P3(i, 0, h0), top(i, 6, -h0, h0), top(i, 6, 0.6, h0), top(i, -0.5, 0.1, h0), 0x7a4a44, 0, 1, 0, 1); } if (i % 2) { use('flat'); quad(top(i, -0.5, 0.1, h0), top(j, -0.5, 0.1, h0), top(j, -0.5, 0.9, h0), top(i, -0.5, 0.9, h0), 0xc98a5c, 0, 1, 0, 1); } }
      }
    }
    use('flat');
    for (const q of p.patches) { const C = { mud: 0x8a5a34, water: 0x45b9ee, ice: 0xd8f6ff }[q.type], wob = (k, a) => 1 + 0.06 * Math.sin(k * 1.7 + a) + 0.04 * Math.sin(k * 3.1 + a * 2), w = (x, a) => q.half * Math.sin((x + 0.6) / (q.len + 1) * Math.PI) ** 0.5 * wob(x, a); for (const [grow, y, c, b] of [[0.45, 0.04, new T.Color(C).multiplyScalar(0.5), 'flat'], [0, 0.055, C, q.type]]) { use(b); for (let k = 0; k < q.len; k++) { const i = (q.i0 + k) % n, j = (i + 1) % n; quad(pt(i, q.lat - w(k, 0) - grow, y), pt(j, q.lat - w(k + 1, 0) - grow, y), pt(j, q.lat + w(k + 1, 2) + grow, y), pt(i, q.lat + w(k, 2) + grow, y), c, k / 6, (k + 1) / 6, 0, 1); } } }
    for (const [k, q] of Object.entries(B)) {
      // faces that should look up must also be wound that way: the double-sided material turns the normal of a back face over, which left them dark
      if (k !== 'cliff' && k !== 'wall') for (let i = 0, P = q.pos; i < P.length; i += 9) if ((P[i + 5] - P[i + 2]) * (P[i + 6] - P[i]) - (P[i + 3] - P[i]) * (P[i + 8] - P[i + 2]) < 0) for (const [A, m] of [[q.pos, 3], [q.uv, 2], [q.col, 3]]) { const o = i / 9 * 3 * m; for (let e = 0; e < m; e++) { const x = A[o + m + e]; A[o + m + e] = A[o + 2 * m + e]; A[o + 2 * m + e] = x; } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(q.col, 3)); g.computeVertexNormals(); const nm = g.attributes.normal; if (k !== 'cliff' && k !== 'wall') for (let i = 0; i < nm.count; i++) if (nm.getY(i) < 0) nm.setXYZ(i, -nm.getX(i), -nm.getY(i), -nm.getZ(i));
      this.mesh(g, this.mats[k]).receiveShadow = this.sh;
    }
  }
  heightAt(x, z) {
    const p = this.w.path, th = this.th; let best = 1e9, y = 0, low = 1e9;
    for (let i = 0; i < p.n; i += 2) { const d = Math.hypot(x - p.x[i], z - p.z[i]) - p.hw[i] - Math.max(p.sL[i], p.sR[i]); if (d < best) { best = d; y = p.y[i]; } if (d < 10) low = Math.min(low, p.y[i]); const far = d - Math.max(best, 10); if (far > 0) i += Math.floor(far / this.gap / 2) * 2; }
    const base = Math.min(y, low) - 1.1, f = Math.min(1, Math.max(0, (best - 9) / 45)), nz = Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027) + 0.5 * Math.sin(x * 0.07 + z * 0.05);
    const hill = th.hill < 0 ? th.hill : (0.55 + nz * 0.6) * th.hill;
    return { y: base + (hill - (th.hill < 0 ? 0 : y * 0.4)) * f * f * (3 - 2 * f), d: best };
  }
  terrain() {
    const b = this.w.path.bounds, m = 150, N = 72, x0 = b.minx - m, z0 = b.minz - m, sx = (b.maxx - b.minx + 2 * m) / N, sz = (b.maxz - b.minz + 2 * m) / N;
    const g = new T.PlaneGeometry(1, 1, N, N), a = g.attributes.position, uv = g.attributes.uv, col = [], A = new T.Color(this.th.g[0]), B = new T.Color(this.th.g[1]), o = new T.Color(), r = rng(3);
    for (let i = 0; i < a.count; i++) { const ix = i % (N + 1), iz = Math.floor(i / (N + 1)), x = x0 + ix * sx, z = z0 + iz * sz, h = this.heightAt(x, z); a.setXYZ(i, x, h.y, z); uv.setXY(i, x / 11, z / 11); o.copy(A).lerp(B, Math.max(0, Math.min(1, 0.5 + 0.5 * Math.sin(x * 0.05) * Math.cos(z * 0.043) + (r() - 0.5) * 0.4))); if (this.th.sea !== undefined && h.y < this.th.sea + 0.6) o.multiplyScalar(0.7); col.push(o.r, o.g, o.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); this.mesh(g, this.ground).receiveShadow = this.sh;
    if (this.th.sea !== undefined) { const wt = this.waves = this.keep(canvasTex(256, 256, (g, S) => { const r = rng(8); g.fillStyle = '#e4eef2'; g.fillRect(0, 0, S, S); for (let i = 0; i < 46; i++) { const x = r() * S, y = r() * S, L = 16 + r() * 36; g.strokeStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(20,90,140,.25)'; g.lineWidth = 2 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L / 2, y - 9, x + L, y); g.stroke(); } }, false)); wt.repeat.set(90, 90); const s = this.mesh(new T.PlaneGeometry(1400, 1400), this.keep(new T.MeshLambertMaterial({ color: this.th.seaC, map: wt, transparent: true, opacity: 0.93 }))); s.rotation.x = -Math.PI / 2; s.position.set((b.minx + b.maxx) / 2, this.th.sea, (b.minz + b.maxz) / 2); this.sea = s; }
  }
  instanced(name, list) {
    if (!list.length) return null; const im = new T.InstancedMesh(model(name), name === 'box' ? woodM : name === 'date' ? shiny : solid, list.length), o = new T.Object3D();
    list.forEach((e, i) => { o.position.set(e.x, e.y, e.z); o.rotation.set(0, e.r || 0, 0); o.scale.setScalar(e.s || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = this.q === 2; this.keep(im); this.scene.add(im); return im;
  }
  decor() {
    const p = this.w.path, r = rng(77), size = { house: 4.2, dome: 4.2, crates: 4, tent: 3, lighthouse: 5, cabin: 3.6 }, mul = [0.45, 0.8, 1][this.q];
    for (const [name, count] of this.th.decor) {
      const list = [], want = Math.ceil(count * (name === 'lighthouse' ? 1 : mul)), rad = size[name] || 1.6;
      for (let t = 0; t < want * 12 && list.length < want; t++) {
        const i = Math.floor(r() * p.n), s = r() < 0.5 ? -1 : 1, small = ['tuft', 'drygrass', 'snowtuft', 'gumdrop', 'bush', 'icicle'].includes(name), near = ['lampion', 'lamp'].includes(name), boat = name === 'boat', d = p.hw[i] + (s < 0 ? p.sL[i] : p.sR[i]) + rad + (near ? 0.4 : boat ? 32 + r() * 60 : small ? 0.4 + r() * r() * 12 : 1 + r() * r() * 42);
        const D0 = d - p.hw[i] - (s < 0 ? p.sL[i] : p.sR[i]), ch = this.cliffH(i, s), onTop = ch > 3 && !near && !boat && rad < 2 && !['stall', 'spiny'].includes(name) && r() < 0.75; let d2 = d; if (ch > 0.4 && !near) { if (onTop) d2 = d - D0 + 4 + r() * 5; else if (D0 < 24) continue; } if (ch > 0.4 && near && D0 > 1.2 && this.th.cliff.type !== 'city') continue;
        const x = p.x[i] - p.tz[i] * s * d2, z = p.z[i] + p.tx[i] * s * d, h = this.heightAt(x, z);
        if ((!onTop && h.d < rad * (small ? 0.4 : 1) + 0.2) || list.some(e => Math.hypot(e.x - x, e.z - z) < rad * (small ? 0.7 : 2))) continue; if (!boat && this.th.sea !== undefined && h.y < this.th.sea && !near) continue;
        list.push({ x, z, y: onTop ? p.y[i] + ch + 0.25 : boat ? this.th.sea : near ? p.y[i] - 0.5 : h.y - 0.15, r: r() * 6.28, s: name === 'lighthouse' ? 1.3 : 0.85 + r() * 0.5 });
      }
      this.instanced(name, list); if (name === 'lampion') for (const e of list) for (const q of [-0.7, 0.7]) this.lampL.push(e.x + Math.cos(e.r) * q * e.s, e.y + 3.75 * e.s, e.z - Math.sin(e.r) * q * e.s); if (name === 'lamp') for (const e of list) this.lampL.push(e.x, e.y + 4.8 * e.s, e.z);
    }
    // Corner arrows on the outside of sharp bends
    const b = new Builder(); for (let i = 0; i < p.n; i += 7) if (Math.abs(p.curv[i]) > 0.024) { const s = Math.sign(p.curv[i]), lat = s * (p.hw[i] + (s < 0 ? p.sL[i] : p.sR[i]) + 0.5), yaw = Math.atan2(p.tx[i], p.tz[i]), x = p.x[i] - p.tz[i] * lat, z = p.z[i] + p.tx[i] * lat, y = p.y[i]; b.box(0x23272f, 0.15, 1.7, 2.4, [x, y + 1.9, z], [0, yaw, 0]); for (const e of [1, -1]) b.box(0xffd23f, 0.2, 0.3, 1.2, [x + Math.sin(yaw) * -0, y + 1.9 + e * 0.35, z], [e * 0.65, yaw, 0]); }
    if (b.p.length) this.mesh(b.geo(), solid);
    // Bridge pillars where the road is well above ground
    const pl = new Builder(); for (let i = 0; i < p.n; i += 14) if (p.y[i] > 6) for (const s of [-1, 1]) { const lat = s * p.hw[i], x = p.x[i] - p.tz[i] * lat, z = p.z[i] + p.tx[i] * lat; let clash = false; for (let j = 0; j < p.n; j += 2) if (Math.abs(p.y[j] - p.y[i]) > 5 && Math.hypot(x - p.x[j], z - p.z[j]) < p.hw[j] + p.shoulder + 2) clash = true; if (!clash) pl.cyl(this.th.wall[0], 0.8, 1, p.y[i] + 6, [x, (p.y[i] - 6) / 2, z], [0, 0, 0], 7); }
    if (pl.p.length) this.mesh(pl.geo(), solid);
    // Start gate
    const yaw = Math.atan2(p.tx[0], p.tz[0]), gate = new T.Group(); gate.position.set(p.x[0], p.y[0], p.z[0]); gate.rotation.y = yaw; const w = p.hw[0] + p.shoulder + 1, gb = new Builder();
    for (const s of [-1, 1]) gb.cyl(this.th.kerb[0], 0.5, 0.7, 7.4, [s * w, 3.7, 0]).ball(0xffc93c, 0.8, [s * w, 7.7, 0]); const gm = new T.Mesh(this.keep(gb.geo()), solid);
    const tx = this.keep(canvasTex(512, 64, (g, W, H) => { g.fillStyle = '#23172f'; g.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 16) for (let y = 0; y < 2; y++) { g.fillStyle = (x / 16 + y) % 2 ? '#fff' : '#111'; g.fillRect(x, y * 8, 16, 8); g.fillRect(x, H - 16 + y * 8, 16, 8); } g.fillStyle = '#ffd23f'; g.font = '34px Lalezar'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('زوبعة كارت', W / 2, H / 2 + 2); }, false));
    const bm = this.keep(new T.MeshBasicMaterial({ map: tx })); for (const s of [0, Math.PI]) { const f = new T.Mesh(this.keep(new T.PlaneGeometry(w * 2, 2.2)), bm); f.position.set(0, 6.6, s ? -0.05 : 0.05); f.rotation.y = s; gate.add(f); }
    const ck = this.keep(canvasTex(32, 8, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#fff' : '#16121d'; g.fillRect(x * 2, y * 2, 2, 2); } })); const line = new T.Mesh(this.keep(new T.PlaneGeometry(p.hw[0] * 2, 3)), this.keep(new T.MeshBasicMaterial({ map: ck }))); line.rotation.x = -Math.PI / 2; line.position.y = 0.07; gate.add(gm, line); this.scene.add(gate);
  }
  props() {
    const w = this.w, p = w.path, b = new Builder();
    for (const q of p.pads) { const i = q.i, yaw = Math.atan2(p.tx[i], p.tz[i]), x = p.x[i] - p.tz[i] * q.lat, z = p.z[i] + p.tx[i] * q.lat, y = p.y[i] + 0.08; b.add(new T.BoxGeometry(5.4, 0.04, 5), 0x16324a, [x, y, z], [0, yaw, 0]); for (let k = -1; k < 2; k++) for (const s of [-1, 1]) { const f = k * 1.5; b.box(0x3dffb0, 2.4, 0.05, 0.55, [x + Math.sin(yaw) * f + Math.cos(yaw) * s * 0.95, y + 0.03, z + Math.cos(yaw) * f - Math.sin(yaw) * s * 0.95], [0, yaw + s * 0.6, 0]); } }
    this.padM = this.mesh(b.geo(), this.keep(new T.MeshBasicMaterial({ vertexColors: true })));
    this.crateM = this.instanced('box', w.crates.map(c => ({ ...c, y: c.y + 1.1 }))); this.dateM = this.instanced('date', w.dates.map(c => ({ ...c, y: c.y + 0.9 })));
    for (const m of [this.crateM, this.dateM]) if (m) m.frustumCulled = false;
    if (this.crateM) { const N = this.many ? 96 : 64; this.woodI = new T.InstancedMesh(model('plank'), woodM, N); this.markI = new T.InstancedMesh(model('qmark'), shiny, 6); for (const m of [this.woodI, this.markI]) { m.frustumCulled = false; m.count = 0; this.keep(m); this.scene.add(m); } this.woods = []; this.marks = []; }
    this.haz = p.hazards.map(h => { const m = new T.Mesh(model(h.type), solid); m.rotation.order = 'YXZ'; m.castShadow = this.q === 2; this.scene.add(m); return m; });
    const sg = this.keep(new T.CircleGeometry(1.35, 12)); sg.rotateX(-Math.PI / 2); this.shadowG = sg; this.shadowMat = this.keep(new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: this.sh ? 0.2 : 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.hazSh = p.hazards.map(() => { const m = new T.Mesh(sg, this.shadowMat); this.scene.add(m); return m; });
  }
  addKart(k) {
    const v = buildKart(k); v.k = k; this.scene.add(v.root); v.shadow = new T.Mesh(this.shadowG, this.shadowMat); this.scene.add(v.shadow); v.spinA = 0; v.lean = 0; v.pitch = 0;
    if (this.sh) for (const m of this.q === 2 ? [v.body, v.head, v.torso, v.arms, v.cheer, ...v.wheels] : [v.body, v.head, ...v.wheels]) m.castShadow = true;
    const dome = v.dome = new T.Mesh(this.domeG ||= this.keep(new T.SphereGeometry(1.75, 20, 14)), this.domeM ||= new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 n,v,o;void main(){o=position;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v,o;uniform float t;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.);float b=smoothstep(.93,1.,sin(o.y*5.-t*6.));gl_FragColor=vec4(mix(vec3(.15,.7,1.),vec3(.85,1.,1.),f)*(f*1.1+.13+b*.25),1.);}' })); dome.position.y = 0.9; dome.visible = false; v.root.add(dome);
    const fl = v.flame = new T.Mesh(this.flameG ||= this.keep(new Builder(true).cone(0xffffff, 0.24, 1.5, [0.36, 0.58, -2.05], [-1.57, 0, 0], 12).cone(0xffffff, 0.24, 1.5, [-0.36, 0.58, -2.05], [-1.57, 0, 0], 12).geo()), this.flameM ||= new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 o,n,v;void main(){o=position;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 o,n,v;uniform float t;void main(){float k=clamp((-1.3-o.z)/1.5,0.,1.),e=abs(dot(normalize(n),normalize(v))),w=.8+.2*sin(o.z*16.+t*42.);vec3 c=mix(vec3(1.,.95,.7),mix(vec3(1.,.55,.08),vec3(.9,.12,.02),smoothstep(.4,1.,k)),smoothstep(0.,.35,k));gl_FragColor=vec4(c*w*(1.-k)*(.35+e)*1.5,1.);}' })); fl.visible = false; v.root.add(fl);
    this.glowT ||= this.keep(canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#ffffffcc'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, false));
    v.glow = [-1, 1].map(s => { const m = new T.Sprite(this.keep(new T.SpriteMaterial({ map: this.glowT, blending: T.AdditiveBlending, depthWrite: false, fog: false }))); m.position.set(s * 0.36, 0.58, -1.5); v.root.add(m); return m; });
    return v;
  }
  skid(x, z, y, yaw) { if (!this.sk) { const g = this.keep(new T.PlaneGeometry(0.3, 1.1)); g.rotateX(-Math.PI / 2); this.sk = new T.InstancedMesh(g, this.keep(new T.MeshBasicMaterial({ color: 0x1a1018, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })), 420); this.sk.frustumCulled = false; this.sk.count = 0; this.skI = 0; this.keep(this.sk); this.scene.add(this.sk); } const o = this.tmp ||= new T.Object3D(); o.position.set(x, y + 0.05, z); o.rotation.set(0, yaw, 0); o.scale.setScalar(1); o.updateMatrix(); this.sk.setMatrixAt(this.skI, o.matrix); this.skI = (this.skI + 1) % 420; this.sk.count = Math.max(this.sk.count, this.skI); this.sk.instanceMatrix.needsUpdate = true; }
  tag(v, text, color = '#fff') {
    const t = this.keep(canvasTex(256, 64, (g, w, h) => { g.font = '700 34px Cairo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = '#1b1030'; g.strokeText(text, w / 2, h / 2); g.fillStyle = color; g.fillText(text, w / 2, h / 2); }, false));
    const s = new T.Sprite(this.keep(new T.SpriteMaterial({ map: t, depthWrite: false }))); s.scale.set(2.9, 0.72, 1); s.position.y = 2.95; v.root.add(s); v.tagS = s; return s;
  }
  // ---- particles: one draw call for everything ----
  particles() {
    const n = this.pn = [160, 320, 480][this.q], g = this.keep(new T.BufferGeometry()); this.pp = new Float32Array(n * 3).fill(-999); this.pc = new Float32Array(n * 4); this.ps = new Float32Array(n * 3); this.pl = Array.from({ length: n }, () => ({ l: 0 })); this.pi = 0;
    g.setAttribute('position', new T.BufferAttribute(this.pp, 3)); g.setAttribute('color', new T.BufferAttribute(this.pc, 4)); g.setAttribute('size', new T.BufferAttribute(this.ps, 3));
    const m = this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { h: { value: 600 }, m: { value: PUFF ||= puffTex() } },
      vertexShader: 'attribute vec4 color;attribute vec3 size;varying vec4 c;varying vec3 k;uniform float h;void main(){c=color;k=vec3(cos(size.y),sin(size.y),size.z);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size.x*1.35*h/max(.5,-p.z),h*.2);}',
      // cartoon puffs: lit from above, eaten away from the edges as they fade; hot ones glow and add light
      fragmentShader: 'varying vec4 c;varying vec3 k;uniform sampler2D m;void main(){vec2 q=gl_PointCoord-.5;vec4 t=texture2D(m,mat2(k.x,k.y,-k.y,k.x)*q+.5);float d=length(q)*2.,e=(1.-c.a)*.62,a=smoothstep(e,e+.3,t.a)*min(1.,c.a*2.2);float core=smoothstep(1.,.1,d);a=mix(a,max(a*.8,core*core*c.a),k.z);vec3 l=c.rgb*mix(.72+.5*t.r-.35*q.y,.75+.75*core,k.z);gl_FragColor=vec4(l*a,a*(1.-.75*k.z));}' }));
    this.points = new T.Points(g, m); this.points.frustumCulled = false; this.scene.add(this.points);
  }
  halo(color, size, y = 0) { const m = new T.Sprite(new T.SpriteMaterial({ map: this.glowTex, color, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.scale.setScalar(size); m.position.y = y; return m; }
  /** Shock ring and flash for hits, explosions and pick-ups. */
  flash(x, y, z, color, s = 1) { const f = this.fx.find(q => q.t >= 1) || this.fx[0]; f.t = 0; f.s = s; f.ring.position.set(x, y + 0.25, z); f.spark.position.set(x, y + 1, z); f.ring.material.color.set(color); f.spark.material.color.set(color); }
  /** Far landmark, gateways over the road, balloons and the posts that give a sense of speed. */
  wonders() {
    const p = this.w.path, n = p.n, name = this.w.def.theme, r = rng(19), b = p.bounds; this.gates = [];
    // the landmark goes where drivers look at it the longest: roughly ahead, at a medium distance
    // and never touching the road: its whole footprint (circles x, z, radius) stays clear, shrinking a little when there is no room
    const foot = { oasis: [[0, 0, 44], [-52, 14, 30], [44, 22, 22]], souq: [[0, 0, 29]], harbor: [[0, -12, 14], [0, 8, 14], [0, 26, 10]], snow: [[0, 0, 32]], sweets: [[0, 0, 46]] }[name]; let best = null;
    for (const k of [1, 0.85, 0.7, 0.55]) { for (let t = 0; t < 140; t++) { const i = Math.floor(r() * n), s = r() < 0.5 ? -1 : 1, d = (foot[0][2] + 14) * k + 8 + r() * 80, x = p.x[i] - p.tz[i] * s * d, z = p.z[i] + p.tx[i] * s * d; let sc = 0, bx = 0, bz = 0;
        for (let j = 0; j < n; j += 6) { const dx = x - p.x[j], dz = z - p.z[j], D = Math.hypot(dx, dz) || 1, f = (dx * p.tx[j] + dz * p.tz[j]) / D; if (D > 60 && D < 250 && f > 0.86) sc += (f - 0.86) * 8 * (1.2 - D / 280); if (D < 250 && f > 0.8) { bx -= dx / D; bz -= dz / D; } }
        if (best && sc <= best.sc) continue; const ro = (bx || bz ? Math.atan2(bx, bz) : 0) + (name === 'harbor' ? 1.2 : 0), C1 = Math.cos(ro) * k, S1 = Math.sin(ro) * k; let free = true;
        for (const [fx, fz, fr] of foot) { const X = x + fx * C1 + fz * S1, Z = z - fx * S1 + fz * C1; for (let j = 0; j < n && free; j += 2) if (Math.hypot(p.x[j] - X, p.z[j] - Z) < fr * k + p.hw[j] + 7) free = false; if (!free) break; }
        if (free) best = { x, z, i, sc, ro, k }; }
      if (best && best.sc > 1.5) break; }
    if (best) { const m = new T.Mesh(model('big-' + name), solid); m.position.set(best.x, name === 'harbor' ? this.th.sea - 1.5 : Math.max(this.heightAt(best.x, best.z).y, p.y[best.i] - 4) - 1.5, best.z); m.rotation.y = best.ro; m.scale.setScalar(best.k); this.scene.add(m); this.big = m; }
    for (const f of [0.13, 0.3, 0.47, 0.64, 0.82]) { let ok = -1; for (let o = 0; o < 26 && ok < 0; o++) { const i = Math.round(f * n + (o % 2 ? o : -o) / 2 * 2 + n) % n; if (p.ramp[i] || Math.abs(p.curv[i]) > 0.02 || i < 18 || i > n - 18 || this.cliffH(i, 1) > 0.4 && this.cliffH(i, -1) > 0.4 && this.th.cliff.type === 'city') continue; let clear = true; for (let j = 0; j < n && clear; j += 2) if (Math.min(Math.abs(j - i), n - Math.abs(j - i)) > 16 && Math.hypot(p.x[j] - p.x[i], p.z[j] - p.z[i]) < 32) clear = false; for (const q of [...p.ramps.map(e => e.i0 + e.len), ...p.hazards.map(e => e.i)]) if (Math.abs(wrap(q - i, n)) < 12) clear = false; if (clear) ok = i; }
      if (ok < 0 || this.gates.some(g => Math.abs(g - ok) < 50) || this.gates.length > 2) continue; const w = p.hw[ok] + Math.max(p.sL[ok], p.sR[ok]) + 0.9, m = this.mesh(gateway(name, w), solid); m.position.set(p.x[ok], p.y[ok], p.z[ok]); m.rotation.y = Math.atan2(p.tx[ok], p.tz[ok]); m.castShadow = this.sh; this.gates.push(ok); }
    const kind = { oasis: 'pillar', snow: 'post', sweets: 'cane', souq: 'lampion', harbor: 'lamp' }[name], list = []; for (let i = 6; i < n - 6; i += name === 'oasis' ? 11 : 8) for (const s of [-1, 1]) { if (this.cl[s][i] > 0 || this.gates.some(g => Math.abs(g - i) < 6)) continue; const lat = s * (p.hw[i] + (s < 0 ? p.sL[i] : p.sR[i]) + 1.5), x = p.x[i] - p.tz[i] * lat, z = p.z[i] + p.tx[i] * lat; if (this.heightAt(x, z).d < 1.1) continue; list.push({ x, z, y: p.y[i] - 0.6, r: Math.atan2(p.tx[i], p.tz[i]) + (s > 0 ? 0 : Math.PI), s: kind === 'cane' ? 1.3 : 1, i, sd: s }); }
    this.posts = list; const im = this.instanced(kind, list); if (im) im.castShadow = this.sh; for (const e of list) if (kind === 'post') this.lampL.push(e.x + Math.cos(e.r) * 0.75, e.y + 2.95, e.z - Math.sin(e.r) * 0.75); else if (kind === 'lamp') this.lampL.push(e.x, e.y + 4.8, e.z); else if (kind === 'lampion') for (const q of [-0.7, 0.7]) this.lampL.push(e.x + Math.cos(e.r) * q, e.y + 3.75, e.z - Math.sin(e.r) * q);
    if (name === 'souq') for (let i = 0; i < 46; i++) this.lampL.push(b.minx - 30 + r() * (b.maxx - b.minx + 60), 26 + r() * 40, b.minz - 30 + r() * (b.maxz - b.minz + 60));   // paper lanterns drifting over the town
    else this.airs = [0, 1, 2, 3].map(i => { const m = new T.Mesh(model('balloon'), solid), a = i * 1.7 + 0.6, R = 0.42 * Math.max(b.maxx - b.minx, b.maxz - b.minz); m.position.set((b.minx + b.maxx) / 2 + Math.sin(a) * R * (0.5 + i * 0.22), 34 + i * 9, (b.minz + b.maxz) / 2 + Math.cos(a) * R * (0.5 + i * 0.22)); m.scale.setScalar(1.15); m.userData.y = m.position.y; this.scene.add(m); return m; });
  }
  /** Spectators, flags and lamp light: the life around the road. */
  crowd() {
    const p = this.w.path, n = p.n, r = rng(31), th = this.th, spots = []; this.fanL = []; this.glowT ||= this.keep(canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#ffffffcc'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, false));
    for (const i of [n - 7, 6, ...Array.from({ length: Math.floor(n / 9) }, (_, k) => k * 9 + 12)]) for (const s of [-1, 1]) {
      if (spots.length >= [3, 6, 8][this.q]) break; let ok = Math.abs(p.curv[i]) < 0.012; for (let o = -5; o <= 5; o++) if (this.cl[s][(i + o + n) % n] > 0) ok = false; const lat = s * (p.hw[i] + (s < 0 ? p.sL[i] : p.sR[i]) + 1.8), x = p.x[i] - p.tz[i] * lat, z = p.z[i] + p.tx[i] * lat, X = x - p.tz[i] * s * 3, Z = z + p.tx[i] * s * 3; if (!ok || this.heightAt(X, Z).d < 3 || spots.some(q => Math.hypot(q.x - x, q.z - z) < 26)) continue;
      const yaw = Math.atan2(p.tz[i] * s, -p.tx[i] * s), y = p.y[i] + 0.7; spots.push({ x, z, y, r: yaw }); for (let row = 0; row < 3; row++) for (let k = 0; k < 7; k++) { if (r() < 0.16) continue; const u = (k - 3) * 1.6 + (r() - 0.5) * 0.7, d = -row * 1.5; this.fanL.push({ x: x + Math.cos(yaw) * u + Math.sin(yaw) * d, z: z - Math.sin(yaw) * u + Math.cos(yaw) * d, y: y + row * 0.9 + 0.45, r: yaw, v: 5 + r() * 5, p: r() * 6, s: 0.95 + r() * 0.35 }); }
    }
    this.instanced('stands', spots); if (this.fanL.length) { const m = this.fans = new T.InstancedMesh(model('fan'), solid, this.fanL.length), c = new T.Color(); this.fanL.forEach((f, i) => m.setColorAt(i, c.set([0xff5a4f, 0xffc93c, 0x36b8e8, 0x5fd068, 0xff8fc4, 0xa97bff, 0xff9a3c][Math.floor(r() * 7)]))); m.frustumCulled = false; this.keep(m); this.scene.add(m); }
    // bunting across the road, away from bridges
    const b = new Builder(), cols = [0xe8402f, 0xffc93c, 0x2aa7dc, 0x4fc46a, 0xff7fb6]; for (let i = 34; i < n - 20; i += 46) { let clear = !p.ramp[i] && !this.gates.some(g => Math.abs(g - i) < 16); for (let j = 0; j < n && clear; j += 2) if (Math.min(Math.abs(j - i), n - Math.abs(j - i)) > 14 && Math.hypot(p.x[j] - p.x[i], p.z[j] - p.z[i]) < 24) clear = false; if (!clear) continue;
      const wL = p.hw[i] + p.sL[i] + 0.9, wR = p.hw[i] + p.sR[i] + 0.9, yaw = Math.atan2(p.tx[i], p.tz[i]), at = (lat, y) => [p.x[i] - p.tz[i] * lat, p.y[i] + y, p.z[i] + p.tx[i] * lat]; for (const l of [-wL, wR]) b.cyl(0xf4ead2, 0.12, 0.17, 9, at(l, 3.6), [0, 0, 0], 6).ball(0xffc93c, 0.28, at(l, 8.2), 1, 7, 5);
      const N = 15, line = []; for (let k = 0; k <= N; k++) { const u = k / N, lat = -wL + (wL + wR) * u, y = 7.9 - Math.sin(u * Math.PI) * 1.5; line.push(at(lat, y)); if (k && k < N) b.add(new T.ConeGeometry(0.42, 0.95, 3), cols[k % 5], at(lat, y - 0.5), [Math.PI, yaw, 0], [1, 1, 0.08]); } b.tube(0x4a2f2a, line, 0.035, 26); }
    if (b.p.length) this.mesh(b.geo(), solid);
    if (this.lampL.length) { const g = this.keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(this.lampL, 3)); const m = new T.Points(g, new T.PointsMaterial({ map: this.glowT, color: new T.Color(th.stars ? 0xffa64a : 0xffdc8a).multiplyScalar(th.stars ? 1.5 : 1.2), size: th.stars ? 5 : 2.6, transparent: true, opacity: th.stars ? 0.6 : 0.5, blending: T.AdditiveBlending, depthWrite: false })); m.material.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n gl_PointSize = min(gl_PointSize, 90.);\n vec4 nearer = mvPosition; nearer.xyz *= 1. - min(.5, 1.6 / max(1., length(mvPosition.xyz))); gl_Position = projectionMatrix * nearer;'); }; this.scene.add(m); }
    this.fx = Array.from({ length: 7 }, () => { const ring = new T.Mesh(this.ringG ||= this.keep(new T.RingGeometry(0.72, 1, 28).rotateX(-Math.PI / 2)), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })), spark = this.halo(0xffffff, 1); ring.visible = spark.visible = false; this.scene.add(ring, spark); return { ring, spark, t: 1, s: 1 }; });
  }
  /** Plays the racer's use animation; s is the thing that was launched, if any. */
  use(k, it, s) {
    const v = this.karts.find(q => q.k === k); if (!v) return; const n = shape(it); if (!v.prop) { v.prop = new T.Mesh(undefined, shiny); v.root.add(v.prop); } v.prop.geometry = model(n);
    v.act = { t: 0, n, kind: s ? s.v > 0 ? 'throw' : 'drop' : n === 'chili' ? 'eat' : 'cast', S: (PROP[n] || 0.45) * 1.35 }; if (s) this.flash(k.x + Math.sin(s.yaw) * 1.2, k.y + 0.4, k.z + Math.cos(s.yaw) * 1.2, TINT[n] || 0xffffff, 0.8);
  }
  /** Moves arms, body and the held object; returns extra head turn, head pitch, torso pitch and kart pitch. */
  acting(v, dt) {
    const A = v.act; if (!A) { if (v.prop) v.prop.visible = false; return null; } A.t += dt / { throw: 0.5, drop: 0.6, eat: 0.75, cast: 0.85 }[A.kind]; const u = A.t, P = v.prop, s = Math.sin(Math.min(1, u) * Math.PI); if (u >= 1) { v.act = null; P.visible = false; return null; }
    if (A.kind === 'throw') { P.visible = false; const e = 1 - (1 - Math.min(1, u * 1.9)) ** 3; return { up: 1, ax: -0.75 + e * 1.75, hy: 0, hx: -0.2 + e * 0.4, tx: (-0.25 + e * 0.75) * (1 - u), px: -0.16 * s }; }
    if (A.kind === 'drop') { P.visible = false; return { up: 1, ax: -0.5 - s * 0.9, hy: s * 2.4, hx: -0.1, tx: -0.42 * s, px: 0.07 * s }; }
    if (A.kind === 'eat') { P.visible = u < 0.5; const e = Math.min(1, u * 2); P.position.set(0, 2.35 - 0.85 * e * e, -0.95 + 1.35 * e); P.rotation.set(0, e * 3, 0.6); P.scale.setScalar(A.S * (1 - e * 0.55)); if (u > 0.5 && !A.fire) { A.fire = 1; const x = v.root.position, y = v.yaw; for (let i = 0; i < 9; i++) this.puff(x.x + Math.sin(y) * 0.6, x.y + 1.5, x.z + Math.cos(y) * 0.6, i % 2 ? 0xff5a14 : 0xffc21f, { vx: Math.sin(y) * 14, vz: Math.cos(y) * 14, sp: 3, life: 0.35, size: 0.5, grow: 1 }); } return { up: 0, ax: 0, hy: u > 0.5 ? Math.sin(u * 60) * 0.12 : 0, hx: u < 0.5 ? -0.5 * e : 0.25 * (1 - u) * 2, tx: u < 0.5 ? -0.15 : 0.2, px: 0, puffed: u > 0.4 ? 1 + 0.16 * s : 1 }; }
    P.visible = u < 0.72; const e = Math.min(1, u / 0.72); P.position.set(0, 2.1 + e * 1.25, -0.3); P.rotation.set(0, e * e * 14, A.n === 'sand' ? e * 3.14 : 0); P.scale.setScalar(A.S * pop(e * 1.6) * (1 + e * 0.5)); if (u > 0.72 && !A.fire) { A.fire = 1; const x = v.root.position; this.flash(x.x, x.y + 2, x.z, TINT[A.n] || 0xffffff, 2); this.burst(x.x, x.y + 2.2, x.z, [TINT[A.n] || 0xffffff, 0xffffff], 12, { size: 0.28, g: 5 }); } return { up: 1, ax: -0.15 * s, hy: 0, hx: -0.35 * s, tx: -0.1 * s, px: -0.05 * s };
  }
  puff(x, y, z, color, o = {}) {
    const i = this.pi = (this.pi + 1) % this.pn, s = o.sp ?? 1, r = () => (Math.random() - 0.5) * 2 * s; C.set(color);
    this.pl[i] = { l: o.life ?? 0.5, m: o.life ?? 0.5, vx: (o.vx || 0) + r(), vy: (o.vy ?? 1) + r() * 0.5, vz: (o.vz || 0) + r(), g: o.g || 0, s: o.size ?? 0.5, gr: o.grow ?? 1, a: o.a ?? 0.9, ro: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2, hot: o.hot ?? (C.r > 0.85 && C.b < 0.1 ? 1 : 0) };
    this.pp.set([x, y, z], i * 3); this.pc.set([C.r, C.g, C.b, 1], i * 4);
  }
  burst(x, y, z, colors, n, o) { for (let i = 0; i < n; i++) this.puff(x, y + 0.6, z, colors[i % colors.length], { sp: 6, vy: 4, g: 12, life: 0.7, size: 0.4, grow: 0, ...o }); }

  /** A crate bursts: boards tumble along with the kart that hit it, and its question mark jumps out. k may be missing. */
  smash(c, k) {
    if (!this.woodI) return; const vx = k ? Math.sin(k.yaw) * k.v * 0.62 : 0, vz = k ? Math.cos(k.yaw) * k.v * 0.62 : 0, y = c.y + 1.1, n = this.many ? 12 : 15;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * 0.5, s = 3 + Math.random() * 5; this.woods.push({ x: c.x + Math.cos(a) * 0.5, y: y + (Math.random() - 0.4) * 0.9, z: c.z + Math.sin(a) * 0.5, vx: vx + Math.cos(a) * s, vy: 4 + Math.random() * 6, vz: vz + Math.sin(a) * s, rx: Math.random() * 6, ry: a, rz: Math.random() * 6, wx: (Math.random() - 0.5) * 22, wz: (Math.random() - 0.5) * 22, g: c.y + 0.12, l: 1.25 + Math.random() * 0.4, s: 0.55 + Math.random() * 0.4 }); }
    while (this.woods.length > this.woodI.instanceMatrix.count) this.woods.shift(); this.marks.push({ x: c.x, y: y + 0.3, z: c.z, vx: k ? Math.sin(k.yaw) * k.v * 0.93 : 0, vz: k ? Math.cos(k.yaw) * k.v * 0.93 : 0, t: 0 }); if (this.marks.length > 6) this.marks.shift();
    this.flash(c.x, c.y, c.z, 0xffcf4a, 1.2); this.burst(c.x, c.y + 0.3, c.z, [0xe6b877, 0xb5722f, 0x8a4f22], 9, { vx: vx * 0.6, vz: vz * 0.6, size: 0.26, sp: 7 }); for (let i = 0; i < 5; i++) this.puff(c.x, c.y + 0.9, c.z, 0xe2c39a, { life: 0.7, size: 0.7, grow: 1.8, sp: 2.4, a: 0.55, vx: vx * 0.4, vz: vz * 0.4 }); this.burst(c.x, c.y + 0.6, c.z, [0xffd23f, 0xfff0a8], 7, { vx: vx * 0.9, vz: vz * 0.9, size: 0.22, hot: 1 });
  }
  debris(dt) {
    const o = this.tmp, W = this.woods = this.woods.filter(q => (q.l -= dt) > 0), w = this.woodI, M = this.marks = this.marks.filter(q => (q.t += dt) < 0.85), m = this.markI; if (!w.count && !W.length && !m.count && !M.length) return;
    W.forEach((q, i) => { q.vy -= 22 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.g && q.vy < 0) { q.y = q.g; q.vy *= -0.38; q.vx *= 0.6; q.vz *= 0.6; q.wx *= 0.5; q.wz *= 0.5; } q.rx += q.wx * dt; q.rz += q.wz * dt; o.position.set(q.x, q.y, q.z); o.rotation.set(q.rx, q.ry, q.rz); o.scale.setScalar(q.s * Math.min(1, q.l * 3)); o.updateMatrix(); w.setMatrixAt(i, o.matrix); }); w.count = W.length; w.instanceMatrix.needsUpdate = true;
    M.forEach((q, i) => { const u = q.t / 0.85; q.x += q.vx * dt; q.z += q.vz * dt; o.position.set(q.x, q.y + 2.1 * (1 - (1 - u) ** 2), q.z); o.rotation.set(0, q.t * 13, 0); o.scale.setScalar(1.5 * pop(Math.min(1, u * 3)) * Math.min(1, (1 - u) * 4)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.count = M.length; m.instanceMatrix.needsUpdate = true;
  }

  /** Points the shadow-casting sun at one player's surroundings. */
  aim(p) { if (this.sh) { this.sun.position.copy(p).add(this.sunO); this.sun.target.position.copy(p); this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld(); } }
  /** a = interpolation between the last two physics steps */
  update(dt, a, focus) {
    this.t += dt; if (this.domeM) this.domeM.uniforms.t.value = this.flameM.uniforms.t.value = this.t; const w = this.w, p = w.path, t = this.t, o = this.tmp ||= new T.Object3D();
    this.skyM.position.set(focus.x, 0, focus.z); this.sunS.position.copy(this.sunD).multiplyScalar(560).add(this.skyM.position); if (this.waves) this.waves.offset.set(t * 0.012, Math.sin(t * 0.3) * 0.02); if (this.sea) this.sea.position.y = this.th.sea + Math.sin(t) * 0.12;
    if (this.sh) { this.sun.position.copy(focus).add(this.sunO); this.sun.target.position.copy(focus); }
    for (const [m, list, y, wob] of [[this.crateM, w.crates, 1.1, 0.15], [this.dateM, w.dates, 0.9, 0.1]]) if (m) { let n = 0; list.forEach((c, i) => { if (c.off > 0) { c.back = 0; return; } if (c.back != null && c.back < 1) c.back = Math.min(1, c.back + dt * 2.8); if ((!this.many && (c.x - focus.x) ** 2 + (c.z - focus.z) ** 2 > 19600)) return; const s = (m === this.dateM ? 0.85 : 1.08) * (c.back == null ? 1 : Math.max(0.01, pop(c.back))); o.position.set(c.x, c.y + y + Math.sin(t * 2.5 + i) * wob, c.z); if (m === this.crateM) o.rotation.set(Math.sin(t * 1.9 + i) * 0.13, t * 2.1 + i, Math.cos(t * 1.6 + i) * 0.13); else o.rotation.set(0, t * 1.6 + i, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(n++, o.matrix); }); m.count = n; m.instanceMatrix.needsUpdate = true; }
    if (this.woodI) this.debris(dt);
    p.hazards.forEach((h, i) => { const T0 = Math.max(0, (w.tick - 240 + a) * DT), lat = hazardLat(h, T0), m = this.haz[i], x = p.x[h.i] - p.tz[h.i] * lat, z = p.z[h.i] + p.tx[h.i] * lat, yaw = Math.atan2(p.tx[h.i], p.tz[h.i]); m.position.set(x, p.y[h.i] + (h.type === 'cart' ? 1.1 : 1.45), z); m.rotation.y = yaw; if (h.type === 'ball' || h.type === 'snowball') m.rotation.z = lat / 1.5; this.hazSh[i].position.set(x, p.y[h.i] + 0.07, z); });
    for (const v of this.karts) this.kart(v, dt, a);
    const live = new Set();
    for (const s of w.shots) {
      live.add(s.id); let m = this.shots.get(s.id); if (!m) { m = new T.Mesh(model(s.type), shiny); m.castShadow = this.sh; if (s.type === 'meteor') m.add(this.halo(0xff7a1a, 4)); if (s.type === 'barrel') m.add(this.halo(0xffd23f, 1.3, 1.86)); if (s.type === 'rocket') m.add(this.halo(0xffa030, 2.2)); if (s.type === 'tnt') m.add(this.halo(0xffd23f, 1, 1.8)); if (s.type === 'elixir') m.add(this.halo(0x9a5cff, 2.4)); m.born = this.t; const w0 = this.karts.find(v => v.k.kid === s.owner); m.from = w0 ? w0.root.position.clone().add(new T.Vector3(0, 2, 0)) : null; m.rotation.order = 'YXZ'; this.scene.add(m); this.shots.set(s.id, m); m.big = s.pow && !s.v ? 1.25 : 1; }
      m.position.set(s.x, s.y + ({ meteor: 1, melon: 0.75, rocket: 0.85, elixir: 0.72 }[s.type] ?? 0.05), s.z); const b0 = Math.min(1, (t - m.born) / 0.24); m.scale.setScalar(m.big * (0.3 + 0.7 * pop(b0))); if (b0 < 1 && m.from) { const q = 1 - (1 - b0) ** 2; m.position.lerpVectors(m.from, V1.copy(m.position), q); m.position.y += Math.sin(b0 * Math.PI) * 0.7; } if (s.fly > 0) m.rotation.x = -t * 11; else if (s.type === 'elixir' || s.type === 'tnt') m.rotation.x = 0; m.rotation.y = s.type === 'storm' ? t * 14 : s.type === 'elixir' && !(s.fly > 0) ? t * 2 : s.yaw; if (s.type === 'melon') m.rotation.x = t * 14;
      if (s.type === 'meteor') { m.rotation.z = t * 5; for (let i = 0; i < 2; i++) this.puff(s.x - Math.sin(s.yaw) * 1.4, s.y + 1, s.z - Math.cos(s.yaw) * 1.4, [0xff8c1a, 0xffd23f, 0x5a4a50][Math.random() * 3 | 0], { life: 0.5, size: 0.75, grow: 1.4 }); } if (s.type === 'rocket') { m.rotation.z = t * 9; const bx = s.x - Math.sin(s.yaw) * 1.1, bz = s.z - Math.cos(s.yaw) * 1.1; this.puff(bx, s.y + 0.85, bz, Math.random() < 0.5 ? 0xffc93c : 0xff6a1a, { life: 0.22, size: 0.55, sp: 0.6, vy: 0 }); this.puff(bx, s.y + 0.85, bz, 0xe9e2dc, { life: 0.75, size: 0.45, grow: 2, sp: 0.5, vy: 0.6, a: 0.6 }); } if (s.type === 'elixir' && Math.random() < 0.25) this.puff(s.x, s.y + 1.4, s.z, Math.random() < 0.5 ? 0x35e0b0 : 0xb56bff, { life: 0.8, size: 0.2, vy: 1.6, sp: 0.6, grow: 0 }); if (s.type === 'tnt' && Math.random() < 0.4) this.puff(s.x, s.y + 1.85, s.z, 0xffd23f, { life: 0.3, size: 0.16, sp: 2, g: 6 }); if (s.type === 'storm') this.puff(s.x + (Math.random() - 0.5) * 3, s.y + 0.3, s.z + (Math.random() - 0.5) * 3, 0xd8f0ff, { life: 0.6, size: 0.6, vy: 3, a: 0.5 }); if (s.type === 'barrel' && Math.random() < 0.4) this.puff(s.x, s.y + 1.9, s.z, 0xffd23f, { life: 0.3, size: 0.18, sp: 2, g: 6 });
    }
    for (const f of this.fx) if (f.t < 1) { f.t += dt * 2.6; const e = 1 - (1 - Math.min(1, f.t)) ** 3; f.ring.visible = f.spark.visible = f.t < 1; f.ring.scale.setScalar(0.5 + e * f.s * 2.4); f.ring.material.opacity = (1 - e) * 0.9; f.spark.scale.setScalar(f.s * (1.6 + e * 2)); f.spark.material.opacity = (1 - e) ** 1.5; }
    if (this.airs) this.airs.forEach((m, i) => { m.position.y = m.userData.y + Math.sin(t * 0.5 + i) * 2.2; m.rotation.y = t * 0.08 + i; });
    if (this.fans) for (let i = 0; i < this.fanL.length; i++) { const f = this.fanL[i]; o.position.set(f.x, f.y + Math.abs(Math.sin(t * f.v + f.p)) * 0.38, f.z); o.rotation.set(0, f.r + Math.sin(t * 2 + f.p) * 0.2, Math.sin(t * f.v * 0.5 + f.p) * 0.1); o.scale.setScalar(f.s); o.updateMatrix(); this.fans.setMatrixAt(i, o.matrix); } if (this.fans) this.fans.instanceMatrix.needsUpdate = true;
    for (const [id, m] of this.shots) if (!live.has(id)) { this.scene.remove(m); this.shots.delete(id); }
    if (this.th.snow && this.q) for (let i = 0; i < 2; i++) this.puff(focus.x + (Math.random() - 0.5) * 50, focus.y + 10, focus.z + (Math.random() - 0.5) * 50, 0xffffff, { life: 2.4, vy: -5, size: 0.16, grow: 0, sp: 1.5 });
    for (let i = 0; i < this.pn; i++) { const q = this.pl[i]; if (q.l <= 0) { this.ps[i * 3] = 0; continue; } q.l -= dt; q.vy -= q.g * dt; this.pp[i * 3] += q.vx * dt; this.pp[i * 3 + 1] += q.vy * dt; this.pp[i * 3 + 2] += q.vz * dt; const f = Math.max(0, q.l / q.m); this.ps[i * 3] = q.s * (1 + (1 - f) * q.gr); this.ps[i * 3 + 1] = q.ro + q.vr * (1 - f); this.ps[i * 3 + 2] = q.hot; this.pc[i * 4 + 3] = f * q.a; }
    for (const k of ['position', 'color', 'size']) this.points.geometry.attributes[k].needsUpdate = true;
  }
  kart(v, dt, a) {
    const k = v.k, r = v.root, mix = (f, g) => k[g] === undefined ? k[f] : k[g] + (k[f] - k[g]) * a;
    const x = mix('x', 'px') + k.ex, y = mix('y', 'py') + k.ey, z = mix('z', 'pz') + k.ez, yaw = (k.pyaw === undefined ? k.yaw : k.pyaw + angDiff(k.yaw, k.pyaw) * a) + k.eyaw;
    r.position.set(x, y, z); if (k.spin > 0) v.spinA += dt * 11; else v.spinA += (Math.round(v.spinA / 6.2832) * 6.2832 - v.spinA) * Math.min(1, dt * 10);
    v.yaw = yaw; r.rotation.order = 'YXZ'; r.rotation.y = yaw - k.slip + v.spinA; const g = k.L?.y ?? y, sl = k.ground ? Math.atan(k.L?.slope || 0) : Math.max(-0.25, Math.min(0.3, (k.vy || 0) * 0.03)); v.pitch += (-sl - v.pitch) * Math.min(1, dt * 10); r.rotation.x = v.pitch;
    v.lean += ((k.steer * 0.1 + k.drift * 0.09) - v.lean) * Math.min(1, dt * 8); v.tilt.rotation.z = v.lean; const jit = k.v < 2 ? 0.012 : 0.006 + (k.off ? 0.05 : 0); v.tilt.position.y = Math.sin(this.t * 38 + k.kid) * jit * (k.ground ? 1 : 0);
    v.head.rotation.set(k.boostT > 0 ? -0.22 : 0, k.finish ? Math.sin(this.t * 5) * 0.5 : -k.steer * 0.4, v.lean * -1.2 + (k.spin > 0 ? Math.sin(this.t * 25) * 0.4 : 0)); v.head.position.y = 1.04 + (k.finish ? Math.abs(Math.sin(this.t * 7)) * 0.25 : Math.sin(this.t * 6 + k.kid) * 0.015); const bl = (this.t * 0.4 + k.kid * 0.37) % 1; v.head.scale.y = bl < 0.02 ? 0.95 : 1;
    const A = this.acting(v, dt); let near = 0, nd = 64;    // glance at whoever is alongside or right behind
    for (const q of this.karts) if (q !== v && q.k.hide <= 0) { const dx = q.root.position.x - x, dz = q.root.position.z - z, d2 = dx * dx + dz * dz; if (d2 < nd && d2 > 0.1) { const an = angDiff(Math.atan2(dx, dz), yaw); if (Math.abs(an) > 0.6 && Math.abs(an) < 2.6) { nd = d2; near = Math.max(-1.15, Math.min(1.15, an)); } } } v.look = (v.look || 0) + ((k.view || k.spin > 0 || k.finish ? 0 : near) - (v.look || 0)) * Math.min(1, dt * 6); v.head.rotation.y += v.look; v.nod = (v.nod || 0) + (((v.lv ?? k.v) - k.v) / Math.max(dt, 0.008) * 0.004 - (v.nod || 0)) * Math.min(1, dt * 7); v.lv = k.v; v.head.rotation.x += Math.max(-0.25, Math.min(0.3, v.nod)); v.torso.rotation.x = Math.max(-0.12, Math.min(0.16, v.nod * 0.6));
    if (A) { v.head.rotation.y += A.hy; v.head.rotation.x += A.hx; v.torso.rotation.x += A.tx; r.rotation.x += A.px; } const fat = A?.puffed || 1; v.head.scale.x = v.head.scale.z = fat; v.head.scale.y *= fat;
    // springy squash on hops and landings, and the elixir's shrink
    if (v.gr !== undefined && v.gr !== k.ground) v.sv = (v.sv || 0) + (k.ground ? -2.6 : 1.7); v.gr = k.ground; const h1 = Math.min(dt, 0.033); v.sv = (v.sv || 0) + (-(v.sq || 0) * 330 - (v.sv || 0) * 15) * h1; v.sq = (v.sq || 0) + v.sv * h1; v.tiny = (v.tiny ?? 1) + ((k.tiny > 0 ? 0.52 : 1) - (v.tiny ?? 1)) * Math.min(1, dt * 7); const wob = k.tiny > 0 ? 1 + Math.sin(this.t * 16) * 0.05 : 1; r.scale.set(v.tiny * (1 - v.sq * 0.5) * wob, v.tiny * (1 + v.sq) / wob, v.tiny * (1 - v.sq * 0.5) * wob);
    if (k.tnt > 0 !== !!v.tntM?.visible) { if (!v.tntM) { v.tntM = new T.Mesh(model('tnt'), shiny); v.tntM.add(this.halo(0xffb02a, 1.5, 1.8)); v.root.add(v.tntM); } v.tntM.visible = k.tnt > 0; v.tntT = 0; }
    if (k.tnt > 0) { v.tntT += dt; const q = Math.min(1, v.tntT / 3.2), bt = Math.abs(Math.sin(v.tntT * (4 + q * 14))); v.tntM.position.set(0, 1.85 + Math.max(0, v.sq) * 2, -0.35); v.tntM.rotation.set(0, Math.sin(this.t * 9) * 0.1, Math.sin(this.t * 13) * 0.08); v.tntM.scale.setScalar(0.72 * pop(v.tntT * 4) * (1 + bt * 0.14 * q)); v.tntM.children[0].material.opacity = 0.4 + bt * 0.6; if (Math.random() < 0.5) this.puff(x, y + 3.2, z, 0xffd23f, { life: 0.3, size: 0.16, sp: 2.2, g: 6 }); }
    if (k.tiny > 0 && Math.random() < 0.3) this.puff(x, y + 0.9, z, Math.random() < 0.5 ? 0x35e0b0 : 0xb56bff, { life: 0.7, size: 0.2, vy: 1.8, sp: 0.8, grow: 0 });
    const won = k.finish && k.rank <= 3; v.cheer.visible = !!won || k.spin > 0 || !!A?.up || k.tnt > 0 || (!k.ground && k.air > 0.45); v.arms.visible = !v.cheer.visible; if (v.cheer.visible) v.cheer.rotation.set(Math.sin(this.t * 11) * 0.12, 0, Math.sin(this.t * 7) * 0.12); if (A?.up) v.cheer.rotation.set(A.ax, A.hy * 0.4, 0); if (k.finish && !won) v.head.rotation.x = 0.45; v.arms.rotation.z = -k.steer * 0.13; v.torso.rotation.z = v.lean * -0.7;
    v.wheels.forEach((w, i) => { w.rotation.x += k.v * dt / 0.33; if (i < 2) w.rotation.y = -k.steer * 0.45; });
    if (k.shield > 0 && !v.dome.visible) v.domeT = 0; v.dome.visible = k.shield > 0; if (k.shield > 0) { v.domeT += dt; v.dome.scale.setScalar(pop(v.domeT * 2.2)); v.dome.rotation.y = this.t * 2; } const gl = k.boostT > 0 ? 1.5 + Math.random() * 0.5 : 0.3 + Math.min(0.25, k.v * 0.007) + Math.random() * 0.1; for (const m of v.glow) { m.scale.setScalar(gl); m.material.color.set(k.boostT > 0 ? (k.boostP > 9.5 ? 0x9fd8ff : 0xffd27a) : 0xffb070); m.material.opacity = k.boostT > 0 ? 0.7 : 0.45; } v.flame.visible = k.boostT > 0; if (k.boostT > 0) v.flame.scale.set(1, 1, 0.7 + Math.random() * 0.6 + k.boostP * 0.03);
    const it = !k.roll && !k.finish && k.item ? shape(k.item) : ''; if (v.it !== it) { v.it = it; if (!v.held) { v.held = new T.Mesh(undefined, shiny); v.held.position.set(0, 2.35, -1.25); v.root.add(v.held); } v.held.visible = !!it && !k.view; v.heldT = 0; if (it) { v.held.geometry = model(it); v.held.scale.setScalar(v.heldS = PROP[it] || 0.45); } } if (v.held?.visible) { v.heldT += dt; v.held.scale.setScalar(v.heldS * pop(v.heldT * 3)); v.held.rotation.y = this.t * 2.5; v.held.position.y = 2.35 + Math.sin(this.t * 4) * 0.08; }
    const hid = k.hide > 0 && !v.act; r.visible = !hid || (k.view && Math.sin(this.t * 30) > -0.2); v.shadow.visible = !hid; v.shadow.position.set(x, g + 0.06, z); v.shadow.scale.setScalar(Math.max(0.4, 1 - (y - g) * 0.15)); if (v.tagS) v.tagS.visible = !hid;
    if (hid) return; const fx = Math.sin(r.rotation.y), fz = Math.cos(r.rotation.y);
    if (k.draft > 0.25 && !k.bot) for (const q of [-1, 1]) this.puff(x + fx * 3 + fz * q * 1.1, y + 0.7 + Math.random() * 0.8, z + fz * 3 - fx * q * 1.1, 0xffffff, { vx: -fx * 16, vz: -fz * 16, vy: 0, sp: 0.4, life: 0.24, size: 0.12 + k.draft * 0.12, grow: 0, a: 0.55 });
    if (k.drift && k.ground && (v.skN = (v.skN || 0) + dt * k.v) > 1) { v.skN = 0; for (const q of [-0.84, 0.84]) this.skid(x - fx * 0.8 + fz * q, z - fz * 0.8 - fx * q, g, yaw); }
    if (k.drift && k.ground && Math.random() < 0.75) { const s = Math.random() < 0.5 ? 0.8 : -0.8, hot = k.meter > 0.5; this.puff(x - fx * 0.9 + fz * s, y + 0.2, z - fz * 0.9 - fx * s, hot ? (k.chain ? 0xff5a1f : 0xffc93c) : 0xf2efe6, { life: hot ? 0.3 : 0.45, size: hot ? 0.3 : 0.5, sp: hot ? 3 : 0.8 }); }
    if (k.off && k.ground && k.v > 8 && Math.random() < 0.5) this.puff(x - fx, y + 0.2, z - fz, this.th.g[1], { life: 0.5, size: 0.6, a: 0.6 });
    if (k.surf === 'water' && k.v > 8) this.puff(x - fx, y + 0.2, z - fz, 0xbdeeff, { vy: 4, g: 10, sp: 2, size: 0.3 });
    if (k.boostT > 0 && Math.random() < 0.6) this.puff(x - fx * 2, y + 0.55, z - fz * 2, Math.random() < 0.5 ? 0xff7a1a : 0xffd23f, { life: 0.28, size: 0.42, grow: -0.7 });
  }
  /** Materials are left to the garbage collector: disposing them would force every shader to compile again next race. */
  dispose() { for (const o of this.own) if (!o.isMaterial) o.dispose(); }
}
/** Soft cloud made of overlapping balls; red holds the light, alpha the shape. */
let PUFF; const puffTex = () => canvasTex(128, 128, g => { const r = rng(4); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = i < 9 ? 34 : 34 * Math.sqrt(r()), x = 64 + Math.cos(a) * d * 0.85, y = 64 + Math.sin(a) * d * 0.85, R = 17 + r() * 10, l = Math.round(150 + r() * 105), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${l},${l},${l},.85)`); q.addColorStop(0.55, `rgba(${l},${l},${l},.5)`); q.addColorStop(1, `rgba(${l},${l},${l},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } }, false);
/** Colour mood of each track: shadows, highlights, bloom strength. */
const GRADE = { oasis: { lo: [0.93, 0.95, 1.12], hi: [1.05, 1.0, 0.93], bloom: 1 }, souq: { lo: [0.98, 0.98, 1.14], hi: [1.03, 1.02, 0.98], bloom: 1 }, harbor: { lo: [0.9, 0.98, 1.1], hi: [1.03, 1.01, 0.97], bloom: 0.9 }, snow: { lo: [0.88, 0.97, 1.15], hi: [1.04, 1.0, 0.98], bloom: 0.7 }, sweets: { lo: [1.0, 0.9, 1.1], hi: [1.03, 1.0, 0.99], bloom: 0.9 } };
const C = new T.Color(), V1 = new T.Vector3();
/** 0..1 with a little overshoot. */
const pop = u => { u = Math.min(1, u); const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
const wrap = (d, n) => { d %= n; return d > n / 2 ? d - n : d < -n / 2 ? d + n : d; };
const PROP = { storm: 0.2, barrel: 0.36, tnt: 0.36, rocket: 0.62 }, TINT = { chili: 0xff5a1f, meteor: 0xff7a1a, rocket: 0xffb02a, melon: 0x7fd44a, jar: 0xffb52a, barrel: 0xff7a1a, tnt: 0xffc21f, elixir: 0xa35cff, dome: 0x5fe0ff, ghost: 0xe6ecff, storm: 0xaee4ff, sand: 0xffd98a };
