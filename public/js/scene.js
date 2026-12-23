// Turns a World into a 3D scene: track mesh, terrain, scenery, karts, items and particles.
import * as T from 'three';
import { locate, hazardLat, angDiff } from './tracks.js';
import { rng, DT } from './world.js';
import { Builder, buildKart, model, solid, shiny, look } from './models.js';

// g ground tint, cliff: rock strata colours + cap; tex picks the painted surfaces below
export const THEMES = {
  oasis:  { sky: ['#1a62c9', '#5fb4ea', '#ffd9a0'], sun: [0.62, 0.3, 46, '#fff6b8', '#ffd76a'], cloud: '#fff3dc', far1: '#d99a68', far2: '#b9713f', fog: 0xf3cf9a, far: 420, g: [0xf2c478, 0xe0a558], road: 0xe3b684, kerb: [0xd9402f, 0xfff0d2], wall: [0xffffff, 0xf3dcc0], side: 0xf0c27c, light: 0xffeec4, si: 2.5, amb: 0xc9dcff, ai: 1.7, hill: 15, sea: -3.2, seaC: 0x1fb5b0, cliff: { type: 'rock', h: 11, on: 0.62, c: ['#e2a566', '#c97c43', '#f0c284', '#a85a30', '#d9945a'], cap: 0x79b83f, lip: 0x5a9a30 }, tex: ['slab', 'sand', 'logs'], decor: [['palm', 60], ['bush', 40], ['rock', 34], ['drygrass', 90], ['tuft', 60], ['tent', 9], ['spiny', 20]] },
  souq:   { sky: ['#0b0a33', '#4a2a86', '#e0708c'], sun: [0.4, 0.26, 40, '#fffbe0', '#f8d98a'], cloud: '#7a4aa0', far1: '#5a3276', far2: '#371c56', fog: 0x6a3a74, far: 330, g: [0xb0785e, 0x8d5a52], road: 0xb48a8e, kerb: [0xffb703, 0x4b2a66], wall: [0xffffff, 0xf0cfae], side: 0xbb8368, light: 0xcfc4ff, si: 1.7, amb: 0xe0b4ff, ai: 2, hill: 5, stars: 1, cliff: { type: 'city', h: 10, on: 0.8, c: ['#c98a5c', '#b87650', '#d9a273', '#a5654a', '#c07c58'], cap: 0x8f5440, lip: 0x7a4434 }, tex: ['cobble', 'dirt', 'brick'], decor: [['lampion', 60], ['house', 30], ['stall', 34], ['dome', 14], ['palm', 24], ['bush', 16]] },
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
const SURF = {}; const surfaces = name => SURF[name] ||= (() => { const th = THEMES[name], mat = map => new T.MeshLambertMaterial({ vertexColors: true, map, side: T.DoubleSide }); return { road: mat(pic(th.tex[0])), side: mat(pic(th.tex[1])), wall: mat(pic(th.tex[2])), cliff: mat(pic('cliff-' + name)), flat: mat(null), mud: mat(pic('mud')), water: mat(pic('water')), ice: mat(pic('ice')), sky: new T.MeshBasicMaterial({ map: pic('sky-' + name, true), side: T.BackSide, fog: false, depthWrite: false, toneMapped: false }) }; })();
export class RaceScene {
  constructor(world, quality, views = 1) {
    this.w = world; this.q = quality; this.many = views > 1; this.sh = quality === 2 || (quality === 1 && !this.many); const th = this.th = THEMES[world.def.theme], s = this.scene = new T.Scene();
    this.own = [];                                    // GPU resources to free when leaving the race
    s.fog = new T.Fog(th.fog, th.far * 0.35, th.far); s.background = new T.Color(th.fog);
    s.add(new T.HemisphereLight(th.amb, th.g[1], th.ai)); const sun = this.sun = new T.DirectionalLight(th.light, th.si); sun.position.set(60, 90, 30); s.add(sun, sun.target);
    look.rim.value.set(th.amb).lerp(new T.Color(0xffffff), 0.3); look.sky.value.set(th.sky[1]); if (this.sh) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const c = sun.shadow.camera; const R0 = quality === 2 ? 45 : 32; c.left = c.bottom = -R0; c.right = c.top = R0; c.far = 220; sun.shadow.bias = -0.002; }
    this.mats = surfaces(world.def.theme); this.ground = this.mats.side; this.cliffPlan();
    this.sky(); this.track(); this.terrain(); this.lampL = []; this.decor(); this.props(); this.crowd(); this.particles();
    this.karts = world.karts.map(k => this.addKart(k)); this.shots = new Map(); this.t = 0;
  }
  keep(o) { this.own.push(o); return o; }
  mesh(g, m) { const o = new T.Mesh(this.keep(g), m); this.scene.add(o); return o; }
  sky() { const g = new T.SphereGeometry(600, 32, 20), m = this.mats.sky; this.skyM = this.mesh(g, m); this.skyM.renderOrder = -1; this.skyM.rotation.y = 0.9; }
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
    const quad = (a, b, d, e, color, u0, u1, v0, v1) => { c.set(color); for (const [q, u, v] of [[a, u0, v0], [b, u1, v0], [d, u1, v1], [a, u0, v0], [d, u1, v1], [e, u0, v1]]) { pos.push(...q); uv.push(u, v); col.push(c.r, c.g, c.b); } };
    const strip = (f, color, us = 1) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n, [a, ya, b, yb] = f(i), [d, yd, e, ye] = f(j), v = i / 4; quad(pt(i, a, ya), pt(i, b, yb), pt(j, e, ye), pt(j, d, yd), typeof color === 'function' ? color(i) : color, 0, us, v, v + 0.25); } };
    const L = i => p.hw[i] + p.sL[i], R = i => p.hw[i] + p.sR[i];
    const road = new T.Color(th.road), edge = road.clone().multiplyScalar(0.72);
    const rc = i => p.ramp[i] || p.ramp[(i + 1) % n] ? (i % 2 ? 0xffc21a : 0xff7a1a) : road, re = i => p.ramp[i] || p.ramp[(i + 1) % n] ? 0xd9480f : edge;
    // five lanes across: darker worn edges, clean racing line
    for (const [a, b, q] of [[-1, -0.72, re], [-0.72, 0.72, rc], [0.72, 1, re]]) { const N2 = b - a > 1 ? 2 : 1; for (let k = 0; k < N2; k++) strip(i => [p.hw[i] * (a + (b - a) * k / N2), 0, p.hw[i] * (a + (b - a) * (k + 1) / N2), 0], q, (b - a) / N2 * 1.15); }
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
    if (!list.length) return null; const im = new T.InstancedMesh(model(name), name === 'box' || name === 'date' ? shiny : solid, list.length), o = new T.Object3D();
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
    this.haz = p.hazards.map(h => { const m = new T.Mesh(model(h.type), solid); m.rotation.order = 'YXZ'; m.castShadow = this.q === 2; this.scene.add(m); return m; });
    const sg = this.keep(new T.CircleGeometry(1.35, 12)); sg.rotateX(-Math.PI / 2); this.shadowG = sg; this.shadowMat = this.keep(new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: this.sh ? 0.2 : 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.hazSh = p.hazards.map(() => { const m = new T.Mesh(sg, this.shadowMat); this.scene.add(m); return m; });
  }
  addKart(k) {
    const v = buildKart(k); v.k = k; this.scene.add(v.root); v.shadow = new T.Mesh(this.shadowG, this.shadowMat); this.scene.add(v.shadow); v.spinA = 0; v.lean = 0; v.pitch = 0;
    if (this.sh) for (const m of this.q === 2 ? [v.body, v.head, v.torso, v.arms, v.cheer, ...v.wheels] : [v.body, v.head, ...v.wheels]) m.castShadow = true;
    const dome = v.dome = new T.Mesh(this.domeG ||= this.keep(new T.SphereGeometry(1.75, 20, 14)), this.domeM ||= new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 n,v,o;void main(){o=position;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v,o;uniform float t;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.);float b=smoothstep(.93,1.,sin(o.y*5.-t*6.));gl_FragColor=vec4(mix(vec3(.15,.7,1.),vec3(.85,1.,1.),f)*(f*1.1+.13+b*.25),1.);}' })); dome.position.y = 0.9; dome.visible = false; v.root.add(dome);
    const fl = v.flame = new T.Mesh(this.flameG ||= this.keep(new Builder(true).cone(0xffffff, 0.24, 1.5, [0.36, 0.58, -2.05], [-1.57, 0, 0], 12).cone(0xffffff, 0.24, 1.5, [-0.36, 0.58, -2.05], [-1.57, 0, 0], 12).geo()), this.flameM ||= new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 o,n,v;void main(){o=position;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 o,n,v;uniform float t;void main(){float k=clamp((-1.3-o.z)/1.5,0.,1.),e=abs(dot(normalize(n),normalize(v))),w=.8+.2*sin(o.z*16.+t*42.);vec3 c=mix(vec3(1.,.95,.7),mix(vec3(1.,.55,.08),vec3(.9,.12,.02),smoothstep(.4,1.,k)),smoothstep(0.,.35,k));gl_FragColor=vec4(c*w*(1.-k)*(.35+e),1.);}' })); fl.visible = false; v.root.add(fl);
    this.glowT ||= this.keep(canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#ffffffcc'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, false));
    v.glow = [-1, 1].map(s => { const m = new T.Sprite(this.keep(new T.SpriteMaterial({ map: this.glowT, blending: T.AdditiveBlending, depthWrite: false, fog: false }))); m.position.set(s * 0.36, 0.58, -1.5); v.root.add(m); return m; });
    return v;
  }
  skid(x, z, y, yaw) { if (!this.sk) { const g = this.keep(new T.PlaneGeometry(0.3, 1.1)); g.rotateX(-Math.PI / 2); this.sk = new T.InstancedMesh(g, this.keep(new T.MeshBasicMaterial({ color: 0x1a1018, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })), 420); this.sk.frustumCulled = false; this.sk.count = 0; this.skI = 0; this.keep(this.sk); this.scene.add(this.sk); } const o = this.tmp ||= new T.Object3D(); o.position.set(x, y + 0.05, z); o.rotation.set(0, yaw, 0); o.scale.setScalar(1); o.updateMatrix(); this.sk.setMatrixAt(this.skI, o.matrix); this.skI = (this.skI + 1) % 420; this.sk.count = Math.max(this.sk.count, this.skI); this.sk.instanceMatrix.needsUpdate = true; }
  tag(v, text) {
    const t = this.keep(canvasTex(256, 64, (g, w, h) => { g.font = '700 34px Cairo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = '#1b1030'; g.strokeText(text, w / 2, h / 2); g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2); }, false));
    const s = new T.Sprite(this.keep(new T.SpriteMaterial({ map: t, depthWrite: false }))); s.scale.set(4, 1, 1); s.position.y = 3.1; v.root.add(s); v.tagS = s;
  }
  // ---- particles: one draw call for everything ----
  particles() {
    const n = this.pn = [160, 320, 480][this.q], g = this.keep(new T.BufferGeometry()); this.pp = new Float32Array(n * 3).fill(-999); this.pc = new Float32Array(n * 4); this.ps = new Float32Array(n); this.pl = Array.from({ length: n }, () => ({ l: 0 })); this.pi = 0;
    g.setAttribute('position', new T.BufferAttribute(this.pp, 3)); g.setAttribute('color', new T.BufferAttribute(this.pc, 4)); g.setAttribute('size', new T.BufferAttribute(this.ps, 1));
    const m = this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 600 } }, vertexShader: 'attribute vec4 color;attribute float size;varying vec4 c;uniform float h;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*h/max(.5,-p.z),h*.09);}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float e=smoothstep(1.,.55,d);float top=.5-gl_PointCoord.y;gl_FragColor=vec4(c.rgb*(1.02+.55*top-.12*d),c.a*e);}' }));
    this.points = new T.Points(g, m); this.points.frustumCulled = false; this.scene.add(this.points);
  }
  halo(color, size, y = 0) { const m = new T.Sprite(new T.SpriteMaterial({ map: this.glowT, color, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.scale.setScalar(size); m.position.y = y; return m; }
  /** Shock ring and flash for hits, explosions and pick-ups. */
  flash(x, y, z, color, s = 1) { const f = this.fx.find(q => q.t >= 1) || this.fx[0]; f.t = 0; f.s = s; f.ring.position.set(x, y + 0.25, z); f.spark.position.set(x, y + 1, z); f.ring.material.color.set(color); f.spark.material.color.set(color); }
  /** Spectators, flags and lamp light: the life around the road. */
  crowd() {
    const p = this.w.path, n = p.n, r = rng(31), th = this.th, spots = []; this.fanL = []; this.glowT ||= this.keep(canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#ffffffcc'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, false));
    for (const i of [n - 7, 6, ...Array.from({ length: Math.floor(n / 9) }, (_, k) => k * 9 + 12)]) for (const s of [-1, 1]) {
      if (spots.length >= [3, 6, 8][this.q]) break; let ok = Math.abs(p.curv[i]) < 0.012; for (let o = -5; o <= 5; o++) if (this.cl[s][(i + o + n) % n] > 0) ok = false; const lat = s * (p.hw[i] + (s < 0 ? p.sL[i] : p.sR[i]) + 1.8), x = p.x[i] - p.tz[i] * lat, z = p.z[i] + p.tx[i] * lat, X = x - p.tz[i] * s * 3, Z = z + p.tx[i] * s * 3; if (!ok || this.heightAt(X, Z).d < 3 || spots.some(q => Math.hypot(q.x - x, q.z - z) < 26)) continue;
      const yaw = Math.atan2(p.tz[i] * s, -p.tx[i] * s), y = p.y[i] + 0.7; spots.push({ x, z, y, r: yaw }); for (let row = 0; row < 3; row++) for (let k = 0; k < 7; k++) { if (r() < 0.16) continue; const u = (k - 3) * 1.6 + (r() - 0.5) * 0.7, d = -row * 1.5; this.fanL.push({ x: x + Math.cos(yaw) * u + Math.sin(yaw) * d, z: z - Math.sin(yaw) * u + Math.cos(yaw) * d, y: y + row * 0.9 + 0.45, r: yaw, v: 5 + r() * 5, p: r() * 6, s: 0.95 + r() * 0.35 }); }
    }
    this.instanced('stands', spots); if (this.fanL.length) { const m = this.fans = new T.InstancedMesh(model('fan'), solid, this.fanL.length), c = new T.Color(); this.fanL.forEach((f, i) => m.setColorAt(i, c.set([0xff5a4f, 0xffc93c, 0x36b8e8, 0x5fd068, 0xff8fc4, 0xa97bff, 0xff9a3c][Math.floor(r() * 7)]))); m.frustumCulled = false; this.keep(m); this.scene.add(m); }
    // bunting across the road, away from bridges
    const b = new Builder(), cols = [0xe8402f, 0xffc93c, 0x2aa7dc, 0x4fc46a, 0xff7fb6]; for (let i = 34; i < n - 20; i += 46) { let clear = !p.ramp[i]; for (let j = 0; j < n && clear; j += 2) if (Math.min(Math.abs(j - i), n - Math.abs(j - i)) > 14 && Math.hypot(p.x[j] - p.x[i], p.z[j] - p.z[i]) < 24) clear = false; if (!clear) continue;
      const wL = p.hw[i] + p.sL[i] + 0.9, wR = p.hw[i] + p.sR[i] + 0.9, yaw = Math.atan2(p.tx[i], p.tz[i]), at = (lat, y) => [p.x[i] - p.tz[i] * lat, p.y[i] + y, p.z[i] + p.tx[i] * lat]; for (const l of [-wL, wR]) b.cyl(0xf4ead2, 0.12, 0.17, 9, at(l, 3.6), [0, 0, 0], 6).ball(0xffc93c, 0.28, at(l, 8.2), 1, 7, 5);
      const N = 15, line = []; for (let k = 0; k <= N; k++) { const u = k / N, lat = -wL + (wL + wR) * u, y = 7.9 - Math.sin(u * Math.PI) * 1.5; line.push(at(lat, y)); if (k && k < N) b.add(new T.ConeGeometry(0.42, 0.95, 3), cols[k % 5], at(lat, y - 0.5), [Math.PI, yaw, 0], [1, 1, 0.08]); } b.tube(0x4a2f2a, line, 0.035, 26); }
    if (b.p.length) this.mesh(b.geo(), solid);
    if (this.lampL.length) { const g = this.keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(this.lampL, 3)); const m = new T.Points(g, new T.PointsMaterial({ map: this.glowT, color: th.stars ? 0xffa64a : 0xfff0b0, size: th.stars ? 7 : 2.6, transparent: true, opacity: th.stars ? 0.6 : 0.5, blending: T.AdditiveBlending, depthWrite: false })); this.scene.add(m); }
    this.fx = Array.from({ length: 7 }, () => { const ring = new T.Mesh(this.ringG ||= this.keep(new T.RingGeometry(0.72, 1, 28).rotateX(-Math.PI / 2)), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })), spark = this.halo(0xffffff, 1); ring.visible = spark.visible = false; this.scene.add(ring, spark); return { ring, spark, t: 1, s: 1 }; });
  }
  puff(x, y, z, color, o = {}) {
    const i = this.pi = (this.pi + 1) % this.pn, s = o.sp ?? 1, r = () => (Math.random() - 0.5) * 2 * s; C.set(color);
    this.pl[i] = { l: o.life ?? 0.5, m: o.life ?? 0.5, vx: (o.vx || 0) + r(), vy: (o.vy ?? 1) + r() * 0.5, vz: (o.vz || 0) + r(), g: o.g || 0, s: o.size ?? 0.5, gr: o.grow ?? 1, a: o.a ?? 0.8 };
    this.pp.set([x, y, z], i * 3); this.pc.set([C.r, C.g, C.b, 1], i * 4);
  }
  burst(x, y, z, colors, n, o) { for (let i = 0; i < n; i++) this.puff(x, y + 0.6, z, colors[i % colors.length], { sp: 6, vy: 4, g: 12, life: 0.7, size: 0.4, grow: 0, ...o }); }

  /** a = interpolation between the last two physics steps */
  update(dt, a, focus) {
    this.t += dt; if (this.domeM) this.domeM.uniforms.t.value = this.flameM.uniforms.t.value = this.t; const w = this.w, p = w.path, t = this.t, o = this.tmp ||= new T.Object3D();
    this.skyM.position.set(focus.x, 0, focus.z); if (this.waves) this.waves.offset.set(t * 0.012, Math.sin(t * 0.3) * 0.02); if (this.sea) this.sea.position.y = this.th.sea + Math.sin(t) * 0.12;
    if (this.sh) { this.sun.position.set(focus.x + 40, focus.y + 80, focus.z + 25); this.sun.target.position.copy(focus); }
    for (const [m, list, y, wob] of [[this.crateM, w.crates, 1.1, 0.15], [this.dateM, w.dates, 0.9, 0.1]]) if (m) { let n = 0; list.forEach((c, i) => { if (c.off > 0 || (!this.many && (c.x - focus.x) ** 2 + (c.z - focus.z) ** 2 > 19600)) return; const s = m === this.dateM ? 0.85 : 1.08; o.position.set(c.x, c.y + y + Math.sin(t * 2.5 + i) * wob, c.z); o.rotation.set(0, t * 1.6 + i, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(n++, o.matrix); }); m.count = n; m.instanceMatrix.needsUpdate = true; }
    p.hazards.forEach((h, i) => { const T0 = Math.max(0, (w.tick - 240 + a) * DT), lat = hazardLat(h, T0), m = this.haz[i], x = p.x[h.i] - p.tz[h.i] * lat, z = p.z[h.i] + p.tx[h.i] * lat, yaw = Math.atan2(p.tx[h.i], p.tz[h.i]); m.position.set(x, p.y[h.i] + (h.type === 'cart' ? 1.1 : 1.45), z); m.rotation.y = yaw; if (h.type === 'ball' || h.type === 'snowball') m.rotation.z = lat / 1.5; this.hazSh[i].position.set(x, p.y[h.i] + 0.07, z); });
    for (const v of this.karts) this.kart(v, dt, a);
    const live = new Set();
    for (const s of w.shots) {
      live.add(s.id); let m = this.shots.get(s.id); if (!m) { m = new T.Mesh(model(s.type), shiny); m.castShadow = this.sh; if (s.type === 'meteor') m.add(this.halo(0xff7a1a, 4)); if (s.type === 'barrel') m.add(this.halo(0xffd23f, 1.3, 1.86)); m.rotation.order = 'YXZ'; this.scene.add(m); this.shots.set(s.id, m); if (s.pow && !s.v) m.scale.setScalar(1.25); }
      m.position.set(s.x, s.y + (s.type === 'meteor' ? 1 : s.type === 'melon' ? 0.75 : 0.05), s.z); m.rotation.y = s.type === 'storm' ? t * 14 : s.yaw; if (s.type === 'melon') m.rotation.x = t * 14;
      if (s.type === 'meteor') { m.rotation.z = t * 5; for (let i = 0; i < 2; i++) this.puff(s.x - Math.sin(s.yaw) * 1.4, s.y + 1, s.z - Math.cos(s.yaw) * 1.4, [0xff8c1a, 0xffd23f, 0x5a4a50][Math.random() * 3 | 0], { life: 0.5, size: 0.75, grow: 1.4 }); } if (s.type === 'storm') this.puff(s.x + (Math.random() - 0.5) * 3, s.y + 0.3, s.z + (Math.random() - 0.5) * 3, 0xd8f0ff, { life: 0.6, size: 0.6, vy: 3, a: 0.5 }); if (s.type === 'barrel' && Math.random() < 0.4) this.puff(s.x, s.y + 1.9, s.z, 0xffd23f, { life: 0.3, size: 0.18, sp: 2, g: 6 });
    }
    for (const f of this.fx) if (f.t < 1) { f.t += dt * 2.6; const e = 1 - (1 - Math.min(1, f.t)) ** 3; f.ring.visible = f.spark.visible = f.t < 1; f.ring.scale.setScalar(0.5 + e * f.s * 2.4); f.ring.material.opacity = (1 - e) * 0.9; f.spark.scale.setScalar(f.s * (1.6 + e * 2)); f.spark.material.opacity = (1 - e) ** 1.5; }
    if (this.fans) for (let i = 0; i < this.fanL.length; i++) { const f = this.fanL[i]; o.position.set(f.x, f.y + Math.abs(Math.sin(t * f.v + f.p)) * 0.38, f.z); o.rotation.set(0, f.r + Math.sin(t * 2 + f.p) * 0.2, Math.sin(t * f.v * 0.5 + f.p) * 0.1); o.scale.setScalar(f.s); o.updateMatrix(); this.fans.setMatrixAt(i, o.matrix); } if (this.fans) this.fans.instanceMatrix.needsUpdate = true;
    for (const [id, m] of this.shots) if (!live.has(id)) { this.scene.remove(m); this.shots.delete(id); }
    if (this.th.snow && this.q) for (let i = 0; i < 2; i++) this.puff(focus.x + (Math.random() - 0.5) * 50, focus.y + 10, focus.z + (Math.random() - 0.5) * 50, 0xffffff, { life: 2.4, vy: -5, size: 0.16, grow: 0, sp: 1.5 });
    for (let i = 0; i < this.pn; i++) { const q = this.pl[i]; if (q.l <= 0) { this.ps[i] = 0; continue; } q.l -= dt; q.vy -= q.g * dt; this.pp[i * 3] += q.vx * dt; this.pp[i * 3 + 1] += q.vy * dt; this.pp[i * 3 + 2] += q.vz * dt; const f = Math.max(0, q.l / q.m); this.ps[i] = q.s * (1 + (1 - f) * q.gr); this.pc[i * 4 + 3] = f * q.a; }
    for (const k of ['position', 'color', 'size']) this.points.geometry.attributes[k].needsUpdate = true;
  }
  kart(v, dt, a) {
    const k = v.k, r = v.root, mix = (f, g) => k[g] === undefined ? k[f] : k[g] + (k[f] - k[g]) * a;
    const x = mix('x', 'px') + k.ex, y = mix('y', 'py') + k.ey, z = mix('z', 'pz') + k.ez, yaw = (k.pyaw === undefined ? k.yaw : k.pyaw + angDiff(k.yaw, k.pyaw) * a) + k.eyaw;
    r.position.set(x, y, z); if (k.spin > 0) v.spinA += dt * 11; else v.spinA += (Math.round(v.spinA / 6.2832) * 6.2832 - v.spinA) * Math.min(1, dt * 10);
    v.yaw = yaw; r.rotation.order = 'YXZ'; r.rotation.y = yaw - k.slip + v.spinA; const g = k.L?.y ?? y, sl = k.ground ? Math.atan(k.L?.slope || 0) : Math.max(-0.25, Math.min(0.3, (k.vy || 0) * 0.03)); v.pitch += (-sl - v.pitch) * Math.min(1, dt * 10); r.rotation.x = v.pitch;
    v.lean += ((k.steer * 0.1 + k.drift * 0.09) - v.lean) * Math.min(1, dt * 8); v.tilt.rotation.z = v.lean; const jit = k.v < 2 ? 0.012 : 0.006 + (k.off ? 0.05 : 0); v.tilt.position.y = Math.sin(this.t * 38 + k.kid) * jit * (k.ground ? 1 : 0);
    v.head.rotation.set(k.boostT > 0 ? -0.22 : 0, k.finish ? Math.sin(this.t * 5) * 0.5 : -k.steer * 0.4, v.lean * -1.2 + (k.spin > 0 ? Math.sin(this.t * 25) * 0.4 : 0)); v.head.position.y = 1.04 + (k.finish ? Math.abs(Math.sin(this.t * 7)) * 0.25 : Math.sin(this.t * 6 + k.kid) * 0.015); const bl = (this.t * 0.4 + k.kid * 0.37) % 1; v.head.scale.y = bl < 0.02 ? 0.95 : 1;
    const won = k.finish && k.rank <= 3; v.cheer.visible = !!won || k.spin > 0; v.arms.visible = !v.cheer.visible; if (v.cheer.visible) v.cheer.rotation.set(Math.sin(this.t * 11) * 0.12, 0, Math.sin(this.t * 7) * 0.12); if (k.finish && !won) v.head.rotation.x = 0.45; v.arms.rotation.z = -k.steer * 0.13; v.torso.rotation.z = v.lean * -0.7;
    v.wheels.forEach((w, i) => { w.rotation.x += k.v * dt / 0.33; if (i < 2) w.rotation.y = -k.steer * 0.45; });
    v.dome.visible = k.shield > 0; if (k.shield > 0) v.dome.rotation.y = this.t * 2; const gl = k.boostT > 0 ? 1.5 + Math.random() * 0.5 : 0.3 + Math.min(0.25, k.v * 0.007) + Math.random() * 0.1; for (const m of v.glow) { m.scale.setScalar(gl); m.material.color.set(k.boostT > 0 ? (k.boostP > 9.5 ? 0x9fd8ff : 0xffd27a) : 0xffb070); m.material.opacity = k.boostT > 0 ? 1 : 0.6; } v.flame.visible = k.boostT > 0; if (k.boostT > 0) v.flame.scale.set(1, 1, 0.7 + Math.random() * 0.6 + k.boostP * 0.03);
    const it = !k.roll && !k.finish && k.item ? { chili3: 'chili', honey: 'jar' }[k.item] || k.item : ''; if (v.it !== it) { v.it = it; if (!v.held) { v.held = new T.Mesh(undefined, shiny); v.held.position.set(0, 2.35, -1.25); v.root.add(v.held); } v.held.visible = !!it && !k.view; if (it) { v.held.geometry = model(it); v.held.scale.setScalar(it === 'storm' ? 0.2 : it === 'barrel' ? 0.36 : 0.45); } } if (v.held?.visible) { v.held.rotation.y = this.t * 2.5; v.held.position.y = 2.35 + Math.sin(this.t * 4) * 0.08; }
    const hid = k.hide > 0; r.visible = !hid || (k.view && Math.sin(this.t * 30) > -0.2); v.shadow.visible = !hid; v.shadow.position.set(x, g + 0.06, z); v.shadow.scale.setScalar(Math.max(0.4, 1 - (y - g) * 0.15)); if (v.tagS) v.tagS.visible = !hid;
    if (hid) return; const fx = Math.sin(r.rotation.y), fz = Math.cos(r.rotation.y);
    if (k.drift && k.ground && (v.skN = (v.skN || 0) + dt * k.v) > 1) { v.skN = 0; for (const q of [-0.84, 0.84]) this.skid(x - fx * 0.8 + fz * q, z - fz * 0.8 - fx * q, g, yaw); }
    if (k.drift && k.ground && Math.random() < 0.75) { const s = Math.random() < 0.5 ? 0.8 : -0.8, hot = k.meter > 0.5; this.puff(x - fx * 0.9 + fz * s, y + 0.2, z - fz * 0.9 - fx * s, hot ? (k.chain ? 0xff5a1f : 0xffc93c) : 0xf2efe6, { life: hot ? 0.3 : 0.45, size: hot ? 0.3 : 0.5, sp: hot ? 3 : 0.8 }); }
    if (k.off && k.ground && k.v > 8 && Math.random() < 0.5) this.puff(x - fx, y + 0.2, z - fz, this.th.g[1], { life: 0.5, size: 0.6, a: 0.6 });
    if (k.surf === 'water' && k.v > 8) this.puff(x - fx, y + 0.2, z - fz, 0xbdeeff, { vy: 4, g: 10, sp: 2, size: 0.3 });
    if (k.boostT > 0 && Math.random() < 0.6) this.puff(x - fx * 2, y + 0.55, z - fz * 2, Math.random() < 0.5 ? 0xff7a1a : 0xffd23f, { life: 0.28, size: 0.42, grow: -0.7 });
  }
  /** Materials are left to the garbage collector: disposing them would force every shader to compile again next race. */
  dispose() { for (const o of this.own) if (!o.isMaterial) o.dispose(); }
}
const C = new T.Color();
