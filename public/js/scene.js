// Turns a World into a 3D scene: track mesh, terrain, scenery, karts, items and particles.
import * as T from 'three';
import { locate, hazardLat, angDiff } from './tracks.js';
import { rng, DT } from './world.js';
import { Builder, buildKart, model, solid } from './models.js';

// g ground tint, cliff: rock strata colours + cap; tex picks the painted surfaces below
export const THEMES = {
  oasis:  { sky: ['#1a62c9', '#5fb4ea', '#ffd9a0'], sun: [0.62, 0.3, 46, '#fff6b8', '#ffd76a'], cloud: '#fff3dc', far1: '#d99a68', far2: '#b9713f', fog: 0xf3cf9a, far: 420, g: [0xf2c478, 0xe0a558], road: 0xd9a869, kerb: [0xd9402f, 0xfff0d2], wall: [0xffffff, 0xf3dcc0], side: 0xf0c27c, light: 0xffeec4, si: 2.5, amb: 0xc9dcff, ai: 1.7, hill: 15, sea: -3.2, seaC: 0x1fb5b0, cliff: { type: 'rock', h: 11, on: 0.62, c: ['#e2a566', '#c97c43', '#f0c284', '#a85a30', '#d9945a'], cap: 0x79b83f, lip: 0x5a9a30 }, tex: ['sand', 'dirt', 'logs'], decor: [['palm', 60], ['bush', 40], ['rock', 34], ['drygrass', 90], ['tuft', 60], ['tent', 9], ['spiny', 20]] },
  souq:   { sky: ['#0b0a33', '#4a2a86', '#e0708c'], sun: [0.4, 0.26, 40, '#fffbe0', '#f8d98a'], cloud: '#7a4aa0', far1: '#5a3276', far2: '#371c56', fog: 0x6a3a74, far: 330, g: [0xb0785e, 0x8d5a52], road: 0xb48a8e, kerb: [0xffb703, 0x4b2a66], wall: [0xffffff, 0xf0cfae], side: 0xbb8368, light: 0xcfc4ff, si: 1.7, amb: 0xe0b4ff, ai: 2, hill: 5, stars: 1, cliff: { type: 'city', h: 10, on: 0.8, c: ['#c98a5c', '#b87650', '#d9a273', '#a5654a', '#c07c58'], cap: 0x8f5440, lip: 0x7a4434 }, tex: ['cobble', 'dirt', 'brick'], decor: [['lampion', 60], ['house', 30], ['stall', 34], ['dome', 14], ['palm', 24], ['bush', 16]] },
  harbor: { sky: ['#1668d8', '#6cc4f5', '#e8f7ff'], sun: [0.55, 0.28, 44, '#fffde0', '#ffe98a'], cloud: '#ffffff', far1: '#8fb9d8', far2: '#6a9fc4', fog: 0xcdeaf8, far: 440, g: [0xdcc188, 0xc4a468], road: 0xb98d5e, kerb: [0x1d7dd4, 0xffffff], wall: [0xffffff, 0xffb4a8], side: 0xd7bd8a, light: 0xffffff, si: 2.4, amb: 0xd6ecff, ai: 1.8, hill: -9, sea: -1, seaC: 0x1c93cf, cliff: { type: 'rock', h: 9, on: 0.3, c: ['#d8cdb4', '#b9a98a', '#eee4cc', '#98876a', '#cabb9c'], cap: 0x6cbb48, lip: 0x4d9434 }, tex: ['planks', 'sand', 'boards'], decor: [['lamp', 40], ['crates', 26], ['boat', 26], ['lighthouse', 2], ['tuft', 50], ['bush', 24], ['rock', 14]] },
  snow:   { sky: ['#2a6fd0', '#8ccaf5', '#fff0e0'], sun: [0.6, 0.31, 36, '#fffdf0', '#ffeec0'], cloud: '#ffffff', far1: '#b8d3ea', far2: '#86aed2', fog: 0xdcecf8, far: 380, g: [0xffffff, 0xdcebf8], road: 0xc4dcec, kerb: [0xe0443c, 0xffffff], wall: [0xffffff, 0xd5e8f6], side: 0xf4faff, light: 0xfff2dc, si: 2.1, amb: 0xd2e4ff, ai: 1.9, hill: 15, snow: 1, cliff: { type: 'rock', h: 12, on: 0.6, c: ['#8aa0ba', '#6d86a4', '#b4c8dc', '#59708e', '#9db3cb'], cap: 0xffffff, lip: 0xe6f3ff }, tex: ['ice', 'snow', 'iceblock'], decor: [['pine', 100], ['greyrock', 24], ['snowtuft', 60], ['icicle', 26], ['snowman', 14], ['cabin', 9]] },
  sweets: { sky: ['#7a4fd6', '#ff9ad0', '#fff0c4'], sun: [0.58, 0.3, 44, '#fffbe0', '#ffe48a'], cloud: '#fff5fb', far1: '#f7a8cf', far2: '#d977b4', fog: 0xffd2e2, far: 400, g: [0xffc4dc, 0xff9fc8], road: 0xa06a4a, kerb: [0xffffff, 0xff4f8a], wall: [0xffffff, 0xffe3f0], side: 0xffd7a0, light: 0xfff0dc, si: 2.3, amb: 0xffe0f4, ai: 1.8, hill: 10, cliff: { type: 'cake', h: 9, on: 0.6, c: ['#f0c27e', '#ff7fae', '#f7dca4', '#8a4b32', '#fff0dc'], cap: 0xfff4fa, lip: 0xffd0e6 }, tex: ['choco', 'sugar', 'wafer'], decor: [['lolly', 36], ['cane', 40], ['donut', 20], ['cupcake', 26], ['gumdrop', 60]] },
};

function canvasTex(w, h, draw, nearest = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (nearest) t.magFilter = T.NearestFilter; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
// ---- painted surface textures (256px, drawn once per race) ----
const shade = (v, a = 1) => v < 0 ? `rgba(60,30,40,${-v * a})` : `rgba(255,250,235,${v * a})`;
function speckle(g, S, r, n, max, a = 0.16) { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, w = 1 + r() * max; g.fillStyle = shade((r() - 0.5) * 2, a); for (const ox of [0, -S]) for (const oy of [0, -S]) { g.beginPath(); g.ellipse(x + (x > S / 2 ? ox : 0), y + (y > S / 2 ? oy : 0), w, w * 0.6, r() * 3, 0, 7); g.fill(); } } }
const TEX = {
  sand(g, S, r) { speckle(g, S, r, 260, 3); g.lineWidth = 3; for (let y = 8; y < S; y += 21) { g.strokeStyle = shade(y % 2 ? -0.1 : 0.16); g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + Math.sin(x / S * Math.PI * 4 + y) * 4); g.stroke(); } },
  dirt(g, S, r) { speckle(g, S, r, 200, 9, 0.12); speckle(g, S, r, 300, 2.5, 0.25); },
  snow(g, S, r) { for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(150,185,225,${0.05 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * S, r() * S, 14 + r() * 30, 5 + r() * 8, 0, 0, 7); g.fill(); } speckle(g, S, r, 120, 1.5, 0.3); },
  sugar(g, S, r) { for (let i = 0; i < 150; i++) { g.save(); g.translate(r() * S, r() * S); g.rotate(r() * 3); g.fillStyle = ['#ff5d8f', '#4be3c1', '#ffd23f', '#9b6bff', '#fff'][i % 5]; g.globalAlpha = 0.55; g.fillRect(-4, -1.3, 8, 2.6); g.restore(); } speckle(g, S, r, 90, 6, 0.12); },
  planks(g, S, r) { const n = 6, w = S / n; for (let i = 0; i < n; i++) { g.fillStyle = shade((r() - 0.55) * 0.5); g.fillRect(0, i * w, S, w); for (let k = 0; k < 7; k++) { g.strokeStyle = shade(-0.06 - r() * 0.14); g.lineWidth = 1 + r(); const y = i * w + r() * w; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S * 0.3, y + 4, S * 0.6, y - 4, S, y); g.stroke(); } g.fillStyle = 'rgba(35,15,20,.7)'; g.fillRect(0, i * w, S, 3.5); g.fillStyle = shade(0.25); g.fillRect(0, i * w + 3.5, S, 2); for (const x of [10, S - 10]) { g.fillStyle = 'rgba(40,20,25,.7)'; g.beginPath(); g.arc(x, i * w + w / 2, 3, 0, 7); g.fill(); } } },
  cobble(g, S, r) { g.fillStyle = 'rgba(45,20,50,.55)'; g.fillRect(0, 0, S, S); const n = 8, w = S / n; for (let y = 0; y < n; y++) for (let x = -1; x <= n; x++) { const v = 185 + ((x + n) % n * 37 + y * 53) % 70, X = x * w + (y % 2) * w / 2; g.fillStyle = `rgb(${v},${v - 6},${v - 3})`; g.beginPath(); g.roundRect(X + 2, y * w + 2, w - 4, w - 4, 8); g.fill(); g.fillStyle = shade(0.35); g.beginPath(); g.roundRect(X + 5, y * w + 4, w - 13, 5, 3); g.fill(); g.fillStyle = shade(-0.18); g.fillRect(X + 5, y * w + w - 8, w - 11, 4); } },
  ice(g, S, r) { for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(255,255,255,${0.2 + r() * 0.4})`; g.lineWidth = 1 + r() * 4; const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + r() * 60, y - 16 - r() * 30); g.stroke(); } for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(70,120,175,.35)'; g.lineWidth = 1.5; let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += (r() - 0.5) * 50, y += (r() - 0.3) * 30); g.stroke(); } },
  choco(g, S) { const w = S / 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = 'rgba(45,15,10,.55)'; g.fillRect(x * w, y * w, w, w); g.fillStyle = '#e8d2c4'; g.beginPath(); g.roundRect(x * w + 3, y * w + 3, w - 6, w - 6, 7); g.fill(); g.fillStyle = shade(0.6); g.fillRect(x * w + 9, y * w + 5, w - 18, 4); g.fillRect(x * w + 5, y * w + 9, 4, w - 18); g.fillStyle = shade(-0.3); g.fillRect(x * w + 9, y * w + w - 9, w - 18, 4); g.fillStyle = '#d9bfae'; g.beginPath(); g.roundRect(x * w + 14, y * w + 14, w - 28, w - 28, 5); g.fill(); } },
  logs(g, S, r) { const n = 8, w = S / n; for (let i = 0; i < n; i++) { const q = g.createLinearGradient(i * w, 0, i * w + w, 0), v = r() * 25; q.addColorStop(0, '#4b2715'); q.addColorStop(0.35, `rgb(${190 + v},${130 + v},${78 + v})`); q.addColorStop(1, '#5a3019'); g.fillStyle = q; g.fillRect(i * w, 0, w, S); } for (const y of [0.22, 0.72]) { g.fillStyle = '#e8cd96'; g.fillRect(0, y * S, S, 22); g.fillStyle = 'rgba(70,35,15,.5)'; for (let x = 0; x < S; x += 9) g.fillRect(x, y * S, 3, 22); } },
  boards(g, S) { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f6f3ea' : '#e4473d'; g.beginPath(); g.moveTo(i * 64, S); g.lineTo(i * 64 + 64, S); g.lineTo(i * 64 + 128, 0); g.lineTo(i * 64 + 64, 0); g.fill(); } g.fillStyle = '#f6f3ea'; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(0, S); g.fill(); g.fillStyle = '#c9ced8'; g.fillRect(0, 0, S, 26); g.fillRect(0, S - 26, S, 26); g.fillStyle = shade(-0.35); g.fillRect(0, 24, S, 6); },
  brick(g, S, r) { g.fillStyle = '#6b3d38'; g.fillRect(0, 0, S, S); const h = S / 6; for (let y = 0; y < 6; y++) for (let x = -1; x < 4; x++) { const v = r() * 34; g.fillStyle = `rgb(${200 + v},${140 + v},${104 + v})`; g.beginPath(); g.roundRect(x * 64 + (y % 2) * 32 + 2, y * h + 2, 60, h - 4, 5); g.fill(); g.fillStyle = shade(0.3); g.fillRect(x * 64 + (y % 2) * 32 + 6, y * h + 4, 50, 4); } },
  iceblock(g, S, r) { const h = S / 3; for (let y = 0; y < 3; y++) for (let x = -1; x < 3; x++) { const X = x * 86 + (y % 2) * 43, q = g.createLinearGradient(0, y * h, 0, y * h + h); q.addColorStop(0, '#f4fcff'); q.addColorStop(1, '#8fc3e6'); g.fillStyle = q; g.fillRect(X, y * h, 86, h); g.strokeStyle = '#5f9cc8'; g.lineWidth = 4; g.strokeRect(X, y * h, 86, h); g.strokeStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(X + 14, y * h + 40); g.lineTo(X + 34, y * h + 16); g.stroke(); } },
  wafer(g, S) { g.fillStyle = '#e8b069'; g.fillRect(0, 0, S, S); g.lineWidth = 9; for (let i = -S; i < S * 2; i += 32) for (const d of [1, -1]) { g.strokeStyle = d > 0 ? '#c98a45' : '#d99c55'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + d * S, S); g.stroke(); } g.fillStyle = '#ff8dbb'; g.fillRect(0, 0, S, 44); for (let x = 16; x < S; x += 32) { g.beginPath(); g.arc(x, 44, 16, 0, 7); g.fill(); } g.fillStyle = '#ffd0e4'; g.fillRect(0, 8, S, 7); },
};
const paintTex = (name, seed = 5) => { const t = canvasTex(256, 256, (g, S) => { g.fillStyle = '#ececec'; g.fillRect(0, 0, S, S); TEX[name](g, S, rng(seed)); }, false); t.anisotropy = 4; return t; };
/** Rock strata, house fronts or cake layers for the tall sides of the track. */
const cliffTex = c => { const t = canvasTex(512, 256, (g, W, H) => {
  const r = rng(11); let y = 0, i = 0; const wob = (x, k) => Math.sin(x / W * Math.PI * 4 + k) * 4 + Math.sin(x / W * Math.PI * 10 + k * 2) * 2.5;
  if (c.type === 'city') { for (let b = 0; b < 4; b++) { g.fillStyle = c.c[b]; g.fillRect(b * 128, 0, 128, H); } speckle(g, W, r, 260, 5, 0.12); for (let b = 0; b < 4; b++) { const x = b * 128; g.fillStyle = shade(-0.4); g.fillRect(x, 0, 4, H); g.fillStyle = shade(-0.3); g.fillRect(x, 0, 128, 12); g.fillStyle = shade(0.25); g.fillRect(x, 12, 128, 5); for (const [wx, wy] of b % 2 ? [[24, 40], [76, 40], [24, 120]] : [[48, 44], [20, 122], [80, 122]]) { g.fillStyle = '#4b2438'; g.beginPath(); g.roundRect(x + wx - 5, wy - 5, 40, 60, [20, 20, 3, 3]); g.fill(); g.fillStyle = r() < 0.75 ? '#ffd36b' : '#7a4a6a'; g.beginPath(); g.roundRect(x + wx, wy, 30, 50, [15, 15, 2, 2]); g.fill(); g.fillStyle = '#5a2c3a'; g.fillRect(x + wx + 13, wy, 4, 50); g.fillRect(x + wx, wy + 24, 30, 4); } g.fillStyle = '#3a1c33'; g.beginPath(); g.roundRect(x + (b % 2 ? 76 : 48), 186, 38, 70, [19, 19, 0, 0]); g.fill(); g.fillStyle = ['#2ec4a6', '#e63946', '#ffb703', '#8e44c9'][b]; g.beginPath(); g.moveTo(x + 8, 172); g.lineTo(x + 120, 172); g.lineTo(x + 126, 188); g.lineTo(x + 2, 188); g.fill(); } return; }
  while (y < H) { const h = c.type === 'cake' ? 34 + (i % 3) * 14 : 12 + r() * 32, k = i * 1.7; g.fillStyle = c.c[i % c.c.length]; g.beginPath(); g.moveTo(0, y + wob(0, k)); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + wob(x, k)); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.lineWidth = c.type === 'cake' ? 6 : 3; for (const [o, v] of [[0, -0.35], [4, 0.3]]) { g.strokeStyle = shade(v); g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + o + wob(x, k)); g.stroke(); } y += h; i++; }
  speckle(g, W, r, 260, 4, 0.14); if (c.type === 'rock') for (let j = 0; j < 14; j++) { g.strokeStyle = 'rgba(50,25,30,.35)'; g.lineWidth = 2 + r() * 2; let x = r() * W, q = r() * H; g.beginPath(); g.moveTo(x, q); for (let k = 0; k < 4; k++) g.lineTo(x += (r() - 0.5) * 16, q += 10 + r() * 14); g.stroke(); }
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(255,240,200,.18)'); q.addColorStop(0.6, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(50,20,40,.4)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }, false); t.anisotropy = 4; return t; };
const skyTex = th => { const t = canvasTex(1024, 512, (g, W, H) => { g.scale(0.5, 0.5); W *= 2; H *= 2;
  const q = g.createLinearGradient(0, 0, 0, H / 2); th.sky.forEach((c, i) => q.addColorStop([0.15, 0.68, 1][i], c)); g.fillStyle = q; g.fillRect(0, 0, W, H); const r = rng(21);
  if (th.stars) for (let i = 0; i < 420; i++) { const y = r() * H * 0.4; g.fillStyle = `rgba(255,250,225,${0.3 + r() * 0.7})`; g.beginPath(); g.arc(r() * W, y, 0.8 + r() * 1.8, 0, 7); g.fill(); }
  const [sx, sy, R, c0, c1] = th.sun, X = sx * W, Y = sy * H, glow = g.createRadialGradient(X, Y, R * 0.8, X, Y, R * 5); glow.addColorStop(0, c1 + 'bb'); glow.addColorStop(0.3, c1 + '44'); glow.addColorStop(1, c1 + '00'); g.fillStyle = glow; g.fillRect(X - R * 5, Y - R * 5, R * 10, R * 10); g.fillStyle = c0; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = c1; g.stroke();
  if (th.stars) { g.fillStyle = 'rgba(220,180,110,.45)'; for (const [a, b, d] of [[-14, -8, 10], [12, 10, 7], [6, -18, 5]]) { g.beginPath(); g.arc(X + a, Y + b, d, 0, 7); g.fill(); } }
  for (let i = 0; i < 26; i++) { const cx = r() * W, cy = H * (0.2 + r() * 0.23), L = 70 + r() * 150; for (let k = 0; k < 16; k++) { const x = cx + (r() - 0.5) * L * 2, u = Math.abs(x - cx) / L, y = cy + (r() - 0.5) * 12, rr = (1 - u * 0.75) * (17 + r() * 17); for (const o of [0, W, -W]) { if (x + o + rr < 0 || x + o - rr > W) continue; const f = g.createRadialGradient(x + o, y, 0, x + o, y, rr); f.addColorStop(0, th.cloud + (th.stars ? '55' : 'aa')); f.addColorStop(1, th.cloud + '00'); g.fillStyle = f; g.fillRect(x + o - rr, y - rr, rr * 2, rr * 2); } } }
  for (const [c, base, amp, s] of [[th.far1, 0.462, 62, 3], [th.far2, 0.482, 40, 8]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) { const a = x / W * Math.PI * 2; let y = Math.abs(Math.sin(a * s + 1)) * 0.6 + Math.abs(Math.sin(a * s * 2 + 2)) * 0.3 + Math.abs(Math.sin(a * s * 5)) * 0.14; if (th.cliff.type === 'city') y = (Math.floor(Math.abs(Math.sin(Math.floor(x / 34) * 12.9)) * 6) / 6) * 0.7 + 0.12; if (th.cliff.type === 'rock' && !th.snow && s === 3) y = Math.min(0.62, y); g.lineTo(x, H * base - y * amp + 22); } g.lineTo(W, H); g.fill(); }
  const hz = g.createLinearGradient(0, H * 0.45, 0, H * 0.52), f = '#' + th.fog.toString(16).padStart(6, '0'); hz.addColorStop(0, f + '00'); hz.addColorStop(1, f); g.fillStyle = hz; g.fillRect(0, H * 0.45, W, H); }, false); t.wrapT = T.ClampToEdgeWrapping; return t; };

/** Painted surfaces are drawn once per theme and shared by every later race. */
const SURF = {}; const surfaces = name => SURF[name] ||= (() => { const th = THEMES[name], mat = map => new T.MeshLambertMaterial({ vertexColors: true, map, side: T.DoubleSide }); return { road: mat(paintTex(th.tex[0])), side: mat(paintTex(th.tex[1])), wall: mat(paintTex(th.tex[2])), cliff: mat(cliffTex(th.cliff)), flat: mat(null), sky: new T.MeshBasicMaterial({ map: skyTex(th), side: T.BackSide, fog: false, depthWrite: false }) }; })();
export class RaceScene {
  constructor(world, quality) {
    this.w = world; this.q = quality; const th = this.th = THEMES[world.def.theme], s = this.scene = new T.Scene();
    this.own = [];                                    // GPU resources to free when leaving the race
    s.fog = new T.Fog(th.fog, th.far * 0.35, th.far); s.background = new T.Color(th.fog);
    s.add(new T.HemisphereLight(th.amb, th.g[1], th.ai)); const sun = this.sun = new T.DirectionalLight(th.light, th.si); sun.position.set(60, 90, 30); s.add(sun, sun.target);
    if (quality === 2) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const c = sun.shadow.camera; c.left = c.bottom = -45; c.right = c.top = 45; c.far = 220; sun.shadow.bias = -0.002; }
    this.mats = surfaces(world.def.theme); this.ground = this.mats.side; this.cliffPlan();
    this.sky(); this.track(); this.terrain(); this.decor(); this.props(); this.particles();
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
      use('side'); strip(i => [s * p.hw[i], 0.02, s * W(i), 0], i => W(i) - p.hw[i] > p.shoulder + 1 ? new T.Color(th.side).multiplyScalar(0.86) : th.side, 0.8);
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
    for (const q of p.patches) { const C = { mud: 0x6b4423, water: 0x4fc3f7, ice: 0xd8f6ff }[q.type]; for (let k = 0; k < q.len; k++) { const i = (q.i0 + k) % n, j = (i + 1) % n, w = x => q.half * Math.sin((x + 0.6) / (q.len + 1) * Math.PI) ** 0.5; quad(pt(i, q.lat - w(k), 0.05), pt(i, q.lat + w(k), 0.05), pt(j, q.lat + w(k + 1), 0.05), pt(j, q.lat - w(k + 1), 0.05), C, 0, 1, 0, 0.3); } }
    for (const [k, q] of Object.entries(B)) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(q.col, 3)); g.computeVertexNormals(); const nm = g.attributes.normal; if (k !== 'cliff' && k !== 'wall') for (let i = 0; i < nm.count; i++) if (nm.getY(i) < 0) nm.setXYZ(i, -nm.getX(i), -nm.getY(i), -nm.getZ(i));
      this.mesh(g, this.mats[k]).receiveShadow = this.q === 2;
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
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); this.mesh(g, this.ground).receiveShadow = this.q === 2;
    if (this.th.sea !== undefined) { const wt = this.waves = this.keep(canvasTex(256, 256, (g, S) => { const r = rng(8); g.fillStyle = '#e4eef2'; g.fillRect(0, 0, S, S); for (let i = 0; i < 46; i++) { const x = r() * S, y = r() * S, L = 16 + r() * 36; g.strokeStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(20,90,140,.25)'; g.lineWidth = 2 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L / 2, y - 9, x + L, y); g.stroke(); } }, false)); wt.repeat.set(90, 90); const s = this.mesh(new T.PlaneGeometry(1400, 1400), this.keep(new T.MeshLambertMaterial({ color: this.th.seaC, map: wt, transparent: true, opacity: 0.93 }))); s.rotation.x = -Math.PI / 2; s.position.set((b.minx + b.maxx) / 2, this.th.sea, (b.minz + b.maxz) / 2); this.sea = s; }
  }
  instanced(name, list) {
    if (!list.length) return null; const im = new T.InstancedMesh(model(name), solid, list.length), o = new T.Object3D();
    list.forEach((e, i) => { o.position.set(e.x, e.y, e.z); o.rotation.set(0, e.r || 0, 0); o.scale.setScalar(e.s || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = this.q === 2; this.keep(im); this.scene.add(im); return im;
  }
  decor() {
    const p = this.w.path, r = rng(77), size = { house: 4.2, dome: 4.2, crates: 4, tent: 3, lighthouse: 5, cabin: 3.6 }, mul = [0.45, 0.8, 1][this.q];
    for (const [name, count] of this.th.decor) {
      const list = [], want = Math.ceil(count * (name === 'lighthouse' ? 1 : mul)), rad = size[name] || 1.6;
      for (let t = 0; t < want * 12 && list.length < want; t++) {
        const i = Math.floor(r() * p.n), s = r() < 0.5 ? -1 : 1, small = ['tuft', 'drygrass', 'snowtuft', 'gumdrop', 'bush', 'icicle'].includes(name), near = ['lampion', 'lamp'].includes(name), boat = name === 'boat', d = p.hw[i] + (s < 0 ? p.sL[i] : p.sR[i]) + rad + (near ? 0.4 : boat ? 32 + r() * 60 : small ? r() * r() * 16 : 1 + r() * r() * 42);
        const D0 = d - p.hw[i] - (s < 0 ? p.sL[i] : p.sR[i]), ch = this.cliffH(i, s), onTop = ch > 3 && !near && !boat && rad < 2 && !['stall', 'spiny'].includes(name) && r() < 0.75; let d2 = d; if (ch > 0.4 && !near) { if (onTop) d2 = d - D0 + 4 + r() * 5; else if (D0 < 24) continue; } if (ch > 0.4 && near && D0 > 1.2 && this.th.cliff.type !== 'city') continue;
        const x = p.x[i] - p.tz[i] * s * d2, z = p.z[i] + p.tx[i] * s * d, h = this.heightAt(x, z);
        if ((!onTop && h.d < rad * (small ? 0.4 : 1) + 0.2) || list.some(e => Math.hypot(e.x - x, e.z - z) < rad * (small ? 0.7 : 2))) continue; if (!boat && this.th.sea !== undefined && h.y < this.th.sea && !near) continue;
        list.push({ x, z, y: onTop ? p.y[i] + ch + 0.25 : boat ? this.th.sea : near ? p.y[i] - 0.5 : h.y - 0.15, r: r() * 6.28, s: name === 'lighthouse' ? 1.3 : 0.85 + r() * 0.5 });
      }
      this.instanced(name, list);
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
    const sg = this.keep(new T.CircleGeometry(1.35, 12)); sg.rotateX(-Math.PI / 2); this.shadowG = sg; this.shadowMat = this.keep(new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.hazSh = p.hazards.map(() => { const m = new T.Mesh(sg, this.shadowMat); this.scene.add(m); return m; });
  }
  addKart(k) {
    const v = buildKart(k); v.k = k; this.scene.add(v.root); v.shadow = new T.Mesh(this.shadowG, this.shadowMat); this.scene.add(v.shadow); v.spinA = 0; v.lean = 0; v.pitch = 0;
    if (this.q === 2) v.root.traverse(o => { o.castShadow = true; });
    const dome = v.dome = new T.Mesh(this.domeG ||= this.keep(new T.IcosahedronGeometry(1.75, 1)), this.domeM ||= this.keep(new T.MeshBasicMaterial({ color: 0x6ff2ff, transparent: true, opacity: 0.28, depthWrite: false }))); dome.position.y = 0.9; dome.visible = false; v.root.add(dome);
    const fl = v.flame = new T.Mesh(this.flameG ||= this.keep(new Builder().cone(0xffd23f, 0.2, 1, [0.28, 0.58, -1.7], [-1.57, 0, 0], 6).cone(0xffd23f, 0.2, 1, [-0.28, 0.58, -1.7], [-1.57, 0, 0], 6).cone(0xff5a1f, 0.29, 0.7, [0.28, 0.58, -1.5], [-1.57, 0, 0], 6).cone(0xff5a1f, 0.29, 0.7, [-0.28, 0.58, -1.5], [-1.57, 0, 0], 6).geo()), this.flameM ||= this.keep(new T.MeshBasicMaterial({ vertexColors: true }))); fl.visible = false; v.root.add(fl);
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
    const m = this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 600 } }, vertexShader: 'attribute vec4 color;attribute float size;varying vec4 c;uniform float h;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*h/max(.5,-p.z),h*.09);}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float e=smoothstep(1.,.55,d);gl_FragColor=vec4(c.rgb*(1.06-.3*d),c.a*e);}' }));
    this.points = new T.Points(g, m); this.points.frustumCulled = false; this.scene.add(this.points);
  }
  puff(x, y, z, color, o = {}) {
    const i = this.pi = (this.pi + 1) % this.pn, s = o.sp ?? 1, r = () => (Math.random() - 0.5) * 2 * s; C.set(color);
    this.pl[i] = { l: o.life ?? 0.5, m: o.life ?? 0.5, vx: (o.vx || 0) + r(), vy: (o.vy ?? 1) + r() * 0.5, vz: (o.vz || 0) + r(), g: o.g || 0, s: o.size ?? 0.5, gr: o.grow ?? 1, a: o.a ?? 0.8 };
    this.pp.set([x, y, z], i * 3); this.pc.set([C.r, C.g, C.b, 1], i * 4);
  }
  burst(x, y, z, colors, n, o) { for (let i = 0; i < n; i++) this.puff(x, y + 0.6, z, colors[i % colors.length], { sp: 6, vy: 4, g: 12, life: 0.7, size: 0.4, grow: 0, ...o }); }

  /** a = interpolation between the last two physics steps */
  update(dt, a, focus) {
    this.t += dt; const w = this.w, p = w.path, t = this.t, o = this.tmp ||= new T.Object3D();
    this.skyM.position.set(focus.x, 0, focus.z); if (this.waves) this.waves.offset.set(t * 0.012, Math.sin(t * 0.3) * 0.02); if (this.sea) this.sea.position.y = this.th.sea + Math.sin(t) * 0.12;
    if (this.q === 2) { this.sun.position.set(focus.x + 40, focus.y + 80, focus.z + 25); this.sun.target.position.copy(focus); }
    for (const [m, list, y, wob] of [[this.crateM, w.crates, 1.1, 0.15], [this.dateM, w.dates, 0.9, 0.1]]) if (m) { list.forEach((c, i) => { const s = c.off > 0 ? 0.0001 : 1; o.position.set(c.x, c.y + y + Math.sin(t * 2.5 + i) * wob, c.z); o.rotation.set(0, t * 1.6 + i, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }
    p.hazards.forEach((h, i) => { const T0 = Math.max(0, (w.tick - 240 + a) * DT), lat = hazardLat(h, T0), m = this.haz[i], x = p.x[h.i] - p.tz[h.i] * lat, z = p.z[h.i] + p.tx[h.i] * lat, yaw = Math.atan2(p.tx[h.i], p.tz[h.i]); m.position.set(x, p.y[h.i] + (h.type === 'cart' ? 1.1 : 1.45), z); m.rotation.y = yaw; if (h.type === 'ball' || h.type === 'snowball') m.rotation.z = lat / 1.5; this.hazSh[i].position.set(x, p.y[h.i] + 0.07, z); });
    for (const v of this.karts) this.kart(v, dt, a);
    const live = new Set();
    for (const s of w.shots) {
      live.add(s.id); let m = this.shots.get(s.id); if (!m) { m = new T.Mesh(model(s.type), solid); m.rotation.order = 'YXZ'; this.scene.add(m); this.shots.set(s.id, m); if (s.pow && !s.v) m.scale.setScalar(1.25); }
      m.position.set(s.x, s.y + (s.type === 'meteor' ? 1 : s.type === 'melon' ? 0.75 : 0.05), s.z); m.rotation.y = s.type === 'storm' ? t * 14 : s.yaw; if (s.type === 'melon') m.rotation.x = t * 14;
      if (s.type === 'meteor' && Math.random() < 0.7) this.puff(s.x, s.y + 1, s.z, Math.random() < 0.5 ? 0xff8c1a : 0x554a4a, { life: 0.4, size: 0.6 });
    }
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
    const hid = k.hide > 0; r.visible = !hid || (k.view && Math.sin(this.t * 30) > -0.2); v.shadow.visible = !hid; v.shadow.position.set(x, g + 0.06, z); v.shadow.scale.setScalar(Math.max(0.4, 1 - (y - g) * 0.15)); if (v.tagS) v.tagS.visible = !hid;
    if (hid) return; const fx = Math.sin(r.rotation.y), fz = Math.cos(r.rotation.y);
    if (k.drift && k.ground && (v.skN = (v.skN || 0) + dt * k.v) > 1) { v.skN = 0; for (const q of [-0.84, 0.84]) this.skid(x - fx * 0.8 + fz * q, z - fz * 0.8 - fx * q, g, yaw); }
    if (k.drift && k.ground && Math.random() < 0.75) { const s = Math.random() < 0.5 ? 0.8 : -0.8, hot = k.meter > 0.5; this.puff(x - fx * 0.9 + fz * s, y + 0.2, z - fz * 0.9 - fx * s, hot ? (k.chain ? 0xff5a1f : 0xffc93c) : 0xf2efe6, { life: hot ? 0.3 : 0.45, size: hot ? 0.3 : 0.5, sp: hot ? 3 : 0.8 }); }
    if (k.off && k.ground && k.v > 8 && Math.random() < 0.5) this.puff(x - fx, y + 0.2, z - fz, this.th.g[1], { life: 0.5, size: 0.6, a: 0.6 });
    if (k.surf === 'water' && k.v > 8) this.puff(x - fx, y + 0.2, z - fz, 0xbdeeff, { vy: 4, g: 10, sp: 2, size: 0.3 });
    if (k.boostT > 0 && Math.random() < 0.6) this.puff(x - fx * 2, y + 0.55, z - fz * 2, Math.random() < 0.5 ? 0xff7a1a : 0xffd23f, { life: 0.25, size: 0.4 });
  }
  /** Materials are left to the garbage collector: disposing them would force every shader to compile again next race. */
  dispose() { for (const o of this.own) if (!o.isMaterial) o.dispose(); }
}
const C = new T.Color();
