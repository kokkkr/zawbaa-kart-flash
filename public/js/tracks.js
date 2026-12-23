// Original track definitions + pure-math path helpers (no rendering, usable from Node tests).
// Forward for a yaw angle is (sin yaw, cos yaw); "right" of a tangent (tx,tz) is (-tz, tx).

export const TRACKS = [
  {
    id: 'oasis', name: 'وادي النخيل', desc: 'واحة واسعة وسهلة، بداية مظبوطة', stars: 1, laps: 3, theme: 'oasis', shoulder: 5,
    cuts: [0.24, 0.6], patches: [[0.17,'mud',1],[0.55,'water',-1],[0.9,'mud',0]], hazards: [[0.27,'ball',7,5],[0.78,'ball',7,4]],
    points: [[0,0,0,10],[0,0,90,10],[20,0,150,10],[80,2,180,10],[140,6,160,10],[162,8,100,10],[135,6,45,10],[150,3,-10,10],[200,0,-50,10],[190,0,-115,10],[120,0,-145,10],[50,0,-125,10],[8,0,-70,10]],
    ramps: [0.43], pads: [0.05, 0.36, 0.72], crates: [0.13, 0.4, 0.62, 0.86], dates: [0.09, 0.2, 0.48, 0.68, 0.8, 0.93],
  },
  {
    id: 'souq', name: 'سوق القمر', desc: 'لفات ضيقة وفوانيس بالليل', stars: 2, laps: 3, theme: 'souq', shoulder: 3,
    cuts: [0.33], patches: [[0.21,'water',-1],[0.66,'mud',1]], hazards: [[0.25,'cart',6,6],[0.72,'cart',6,5]],
    points: [[0,0,0,9],[0,0,80,9],[-28,0,132,9],[-90,0,142,9],[-124,0,100,9],[-104,0,48,9],[-134,2,0,9],[-195,4,-12,9],[-228,6,-66,9],[-190,6,-122,9],[-128,4,-120,9],[-90,2,-78,9],[-45,0,-95,9],[-8,0,-62,9]],
    ramps: [0.5], pads: [0.06, 0.45, 0.8], crates: [0.1, 0.36, 0.6, 0.85], dates: [0.16, 0.28, 0.42, 0.55, 0.7, 0.92],
  },
  {
    id: 'harbor', name: 'مينا الفنار', desc: 'خط مستقيم طويل ونطات فوق البحر', stars: 2, laps: 3, theme: 'harbor', shoulder: 3.5,
    cuts: [0.28, 0.93], patches: [[0.33,'water',0],[0.65,'water',1]], hazards: [[0.45,'hook',7,5],[0.88,'hook',7,4]],
    points: [[0,1,0,10],[0,1,120,10],[0,1,200,10],[-42,1,244,10],[-104,1,232,10],[-126,1,180,10],[-96,3,128,10],[-112,6,70,10],[-172,8,46,10],[-206,6,-4,10],[-174,3,-60,10],[-108,1,-72,10],[-55,1,-104,10],[-8,1,-68,10]],
    ramps: [0.1, 0.52], pads: [0.04, 0.2, 0.75], crates: [0.15, 0.38, 0.6, 0.84], dates: [0.07, 0.27, 0.45, 0.57, 0.7, 0.92],
  },
  {
    id: 'snow', name: 'جبل الثلج', desc: 'طلعة طويلة ونزلة سريعة وأرض بتزحلق', stars: 3, laps: 3, theme: 'snow', shoulder: 4, slippery: true,
    cuts: [0.52, 0.76], patches: [[0.18,'ice',0],[0.45,'ice',1],[0.9,'ice',-1]], hazards: [[0.27,'snowball',7,5],[0.62,'snowball',7,4]],
    points: [[0,0,0,9.5],[8,2,66,9.5],[58,6,112,9.5],[118,10,94,9.5],[172,15,122,9.5],[232,20,90,9.5],[242,24,22,9.5],[192,26,-18,9.5],[132,24,14,9.5],[84,20,-22,9.5],[112,14,-86,9.5],[66,8,-140,9.5],[4,3,-124,9.5],[-14,0,-62,9.5]],
    ramps: [0.68], pads: [0.05, 0.34, 0.86], crates: [0.12, 0.33, 0.56, 0.82], dates: [0.08, 0.2, 0.4, 0.5, 0.75, 0.92],
  },
  {
    id: 'sweets', name: 'مصنع الحلويات', desc: 'كوبري فوق الطريق ولفات متتابعة', stars: 3, laps: 3, theme: 'sweets', shoulder: 3.5,
    cuts: [0.2, 0.68], patches: [[0.14,'mud',1],[0.46,'mud',-1],[0.72,'ice',0]], hazards: [[0.23,'press',6,5],[0.6,'press',6,4]],
    points: [[0,0,70,9.5],[10,0,125,9.5],[58,0,156,9.5],[116,3,126,9.5],[118,7,56,9.5],[62,11,12,9.5],[0,12,-8,9.5],[-62,9,-34,9.5],[-122,5,-26,9.5],[-160,2,-74,9.5],[-122,0,-130,9.5],[-56,0,-144,9.5],[-10,0,-104,9.5],[0,0,-50,9.5],[0,0,10,9.5]],
    ramps: [0.33], pads: [0.04, 0.3, 0.8], crates: [0.1, 0.27, 0.55, 0.88], dates: [0.07, 0.2, 0.4, 0.5, 0.66, 0.76],
  },
  {
    id: 'jungle', name: 'غابة المطر', desc: 'شجر عملاق وآثار مدفونة وطريق واسع', stars: 1, laps: 3, theme: 'jungle', shoulder: 4.5,
    cuts: [0.3, 0.62], patches: [[0.2,'mud',-1],[0.5,'water',1],[0.84,'mud',0]], hazards: [[0.36,'log',7,5.5],[0.73,'log',7,4.6]],
    points: [[0,0,0,10.5],[0,0,100,10.5],[34,1,158,10.5],[100,3,172,10.5],[148,5,128,10.5],[126,6,66,10.5],[164,6,14,10.5],[226,4,-10,10.5],[236,2,-76,10.5],[180,1,-116,10.5],[114,1,-84,10.5],[62,0,-120,10.5],[12,0,-88,10.5]],
    ramps: [0.47], pads: [0.05, 0.4, 0.78], crates: [0.12, 0.33, 0.58, 0.86], dates: [0.08, 0.24, 0.43, 0.54, 0.68, 0.92],
  },
  {
    id: 'reef', name: 'قاع المرجان', desc: 'سباق تحت البحر ومنحنيات ورا بعض', stars: 2, laps: 3, theme: 'reef', shoulder: 4,
    cuts: [0.42, 0.8], patches: [[0.24,'water',1],[0.7,'water',-1]], hazards: [[0.31,'crab',7,4.6],[0.86,'crab',7,4]],
    points: [[0,0,0,9.5],[0,0,92,9.5],[-42,-1,142,9.5],[-98,-2,120,9.5],[-136,-3,164,9.5],[-196,-2,176,9.5],[-240,0,130,9.5],[-222,3,72,9.5],[-166,5,42,9.5],[-182,6,-20,9.5],[-238,5,-62,9.5],[-216,3,-124,9.5],[-150,2,-132,9.5],[-104,1,-84,9.5],[-58,0,-124,9.5],[-10,0,-80,9.5]],
    ramps: [0.56], pads: [0.05, 0.38, 0.74], crates: [0.1, 0.35, 0.6, 0.88], dates: [0.08, 0.2, 0.28, 0.48, 0.66, 0.93],
  },
  {
    id: 'volcano', name: 'جبل النار', desc: 'طالع لفوهة البركان ونازل وسط الحمم', stars: 3, laps: 3, theme: 'volcano', shoulder: 3.5,
    cuts: [0.36, 0.7], patches: [[0.15,'mud',1],[0.62,'mud',-1]], hazards: [[0.24,'lavaball',7,4.6],[0.55,'lavaball',6.5,4],[0.9,'lavaball',7,4.4]],
    points: [[0,0,0,9.5],[0,0,84,9.5],[-14,3,152,9.5],[-68,7,190,9.5],[-128,11,166,9.5],[-142,14,106,9.5],[-98,17,60,9.5],[-116,20,2,9.5],[-176,20,-14,9.5],[-222,16,-62,9.5],[-196,11,-124,9.5],[-134,7,-142,9.5],[-88,5,-102,9.5],[-44,2,-132,9.5],[-4,0,-82,9.5]],
    ramps: [0.76], pads: [0.04, 0.3, 0.68], crates: [0.11, 0.33, 0.58, 0.84], dates: [0.07, 0.2, 0.4, 0.5, 0.66, 0.94],
  },
];

const STEP = 2;           // metres between path samples
const SCALE = 1.32;        // stretches every layout evenly
const RAMP_LEN = 12, RAMP_H = 2.1;

const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

export function buildPath(def) {
  const P = def.points.map(q => [q[0] * SCALE, q[1] * SCALE, q[2] * SCALE, q[3]]), m = P.length, fine = [];
  for (let i = 0; i < m; i++) {
    const a = P[(i + m - 1) % m], b = P[i], c = P[(i + 1) % m], d = P[(i + 2) % m];
    for (let j = 0; j < 60; j++) { const t = j / 60; fine.push([0, 1, 2, 3].map(k => cr(a[k], b[k], c[k], d[k], t))); }
  }
  const cum = [0];
  for (let i = 0; i < fine.length; i++) {
    const a = fine[i], b = fine[(i + 1) % fine.length];
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[2] - a[2]));
  }
  const len = cum[fine.length], n = Math.round(len / STEP), step = len / n;
  const mk = () => new Float64Array(n);
  const path = { def, n, step, len, x: mk(), y: mk(), z: mk(), hw: mk(), tx: mk(), tz: mk(), curv: mk(), ramp: mk(), shoulder: def.shoulder, sL: mk().fill(def.shoulder), sR: mk().fill(def.shoulder) };
  for (let i = 0, j = 0; i < n; i++) {
    const s = i * step;
    while (cum[j + 1] < s) j++;
    const t = (s - cum[j]) / (cum[j + 1] - cum[j]), a = fine[j], b = fine[(j + 1) % fine.length];
    path.x[i] = a[0] + (b[0] - a[0]) * t; path.y[i] = a[1] + (b[1] - a[1]) * t;
    path.z[i] = a[2] + (b[2] - a[2]) * t; path.hw[i] = a[3] + (b[3] - a[3]) * t;
  }
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n;
    const dx = path.x[q] - path.x[p], dz = path.z[q] - path.z[p], l = Math.hypot(dx, dz);
    path.tx[i] = dx / l; path.tz[i] = dz / l;
  }
  const raw = mk();
  for (let i = 0; i < n; i++) {   // signed curvature, + = left turn (yaw increasing)
    const q = (i + 1) % n;
    raw[i] = angDiff(Math.atan2(path.tx[q], path.tz[q]), Math.atan2(path.tx[i], path.tz[i])) / step;
  }
  for (let i = 0; i < n; i++) { let c = 0; for (let k = -3; k <= 3; k++) c += raw[(i + k + n) % n]; path.curv[i] = c / 7; }
  // Shortcuts: widen the inside of a corner with rough ground. Slow to drive, but worth it with a boost.
  path.cuts = (def.cuts || []).map(f => {
    let c = Math.round(f * n), b = 0; const w = Math.round(n * 0.06);
    for (let o = -w; o <= w; o++) { const i = (Math.round(f * n) + o + n) % n; if (Math.abs(path.curv[i]) > b) { b = Math.abs(path.curv[i]); c = i; } }
    const side = path.curv[c] > 0 ? path.sL : path.sR, half = 16;
    for (let o = -half; o <= half; o++) { const i = (c + o + n) % n, room = 0.72 / Math.max(0.01, b) - path.hw[i]; side[i] = Math.max(side[i], Math.min(room, def.shoulder + 10 * Math.cos(o / half * Math.PI / 2) ** 0.7)); }
    return { i: c, dir: Math.sign(path.curv[c]) };
  });
  // Snap a requested fraction to the straightest nearby spot.
  const straight = (f, span) => {
    let best = 0, bc = 1e9; const c0 = Math.round(f * n), w = Math.round(n * 0.045);
    for (let o = -w; o <= w; o++) {
      let c = 0; for (let k = 0; k <= span; k++) c = Math.max(c, Math.abs(path.curv[(c0 + o + k + n * 2) % n]));
      c += Math.abs(o) / w * 0.002;
      if (c < bc) { bc = c; best = (c0 + o + n) % n; }
    }
    return best;
  };
  const rs = Math.round(RAMP_LEN / step);
  path.ramps = def.ramps.map(f => {
    const i0 = straight(f, rs + 12);
    for (let k = 0; k <= rs; k++) path.ramp[(i0 + k) % n] = RAMP_H * k / rs;
    return { i0, len: rs };
  });
  const nearRamp = i => path.ramps.some(r => { const d = (i - r.i0 + n) % n; return d < rs + 14 || d > n - 4; });
  const clear = (f, span) => { let i = straight(f, span); while (nearRamp(i)) i = (i + 1) % n; return i; };
  path.pads = def.pads.map((f, k) => ({ i: clear(f, 4), lat: [0, -4, 4][k % 3] }));
  path.crates = [];
  def.crates.forEach((f, r) => { const i = clear(f, 3), hw = path.hw[i]; for (let k = 0; k < 5; k++) path.crates.push(spot(path, i, (k - 2) * hw * 0.38, r)); });
  path.dates = [];
  def.dates.forEach((f, r) => { const i = clear(f, 10), side = [-1, 0, 1][r % 3] * 4.2; for (let k = 0; k < 5; k++) path.dates.push(spot(path, (i + k * 2) % n, side, r)); });
  path.dates = path.dates.filter(d => !path.ramp[d.i]);
  path.patches = (def.patches || []).map(([f, type, side]) => ({ i0: clear(f, 8), len: 8, type, lat: side * 4.6, half: 3.6 }));
  path.hazards = (def.hazards || []).map(([f, type, amp, period], k) => ({ i: clear(f, 6), type, amp, period, ph: k * 2, r: 1.5 }));
  let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
  for (let i = 0; i < n; i++) { minx = Math.min(minx, path.x[i]); maxx = Math.max(maxx, path.x[i]); minz = Math.min(minz, path.z[i]); maxz = Math.max(maxz, path.z[i]); }
  path.bounds = { minx, maxx, minz, maxz };
  return path;
}

export function spot(path, i, lat, row = 0) {
  return { i, lat, row, x: path.x[i] - path.tz[i] * lat, z: path.z[i] + path.tx[i] * lat, y: path.y[i] + path.ramp[i] };
}

/** Lateral position of a moving hazard at race time t; a pure function of time so every machine agrees. */
export const hazardLat = (h, t) => Math.sin(t / h.period * Math.PI * 2 + h.ph) * h.amp;

export function angDiff(a, b) { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

// Find where (x,z) sits on the path, searching only near `hint` so bridges and neighbours never confuse it.
export function locate(path, x, z, hint, out = {}, win = 14) {
  const n = path.n; let bi = hint, bd = 1e18;
  for (let o = -win; o <= win; o++) {
    const i = (hint + o + n) % n, dx = x - path.x[i], dz = z - path.z[i], d = dx * dx + dz * dz;
    if (d < bd) { bd = d; bi = i; }
  }
  let along = (x - path.x[bi]) * path.tx[bi] + (z - path.z[bi]) * path.tz[bi];
  if (along < 0) { bi = (bi + n - 1) % n; along = (x - path.x[bi]) * path.tx[bi] + (z - path.z[bi]) * path.tz[bi]; }
  const f = Math.max(0, Math.min(0.9999, along / path.step)), q = (bi + 1) % n;
  const mix = a => a[bi] + (a[q] - a[bi]) * f;
  let tx = mix(path.tx), tz = mix(path.tz); const l = Math.hypot(tx, tz); tx /= l; tz /= l;
  out.i = bi; out.f = f; out.s = bi + f; out.tx = tx; out.tz = tz; out.hw = mix(path.hw); out.sL = mix(path.sL); out.sR = mix(path.sR);
  out.lat = -(x - mix(path.x)) * tz + (z - mix(path.z)) * tx;
  out.y = mix(path.y) + mix(path.ramp);
  out.slope = (path.y[q] + path.ramp[q] - path.y[bi] - path.ramp[bi]) / path.step;
  return out;
}

/** A cup is four maps. */
export const CUPS = [{ name: 'كأس النخيل', maps: [0, 1, 2, 3] }, { name: 'كأس العاصفة', maps: [5, 6, 4, 7] }, { name: 'كأس الأبطال', maps: [1, 6, 3, 7] }];
export const cupMaps = id => { if (CUPS[id]) return [...CUPS[id].maps]; const a = TRACKS.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 4); };
