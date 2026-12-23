// Race simulation: kart physics, items, bots and ranking. No DOM or WebGL, so tests can run it in Node.
import { buildPath, locate, angDiff, spot, hazardLat } from './tracks.js';

export const DT = 1 / 60;
export const CHARS = [
  { id: 'shoky',  name: 'شوكي', desc: 'قنفد مغرور وأسنانه قدامه', color: 0x8a5a3c, accent: 0xffc93c, speed: 0,    accel: 0,    turn: 0 },
  { id: 'barrad', name: 'هجّان', desc: 'جمل نعسان لحد ما السباق يبدأ',    color: 0xd99a52, accent: 0x18a7b5, speed: -0.5, accel: 3,    turn: 0 },
  { id: 'goora',  name: 'جعرون', desc: 'جعران لامع وشايف نفسه', color: 0x7a3fb8, accent: 0x4be3c1, speed: -0.6, accel: 1,    turn: 0.12 },
  { id: 'eshta',  name: 'قشطة', desc: 'فرس نهر نجمة ومابتخسرش',    color: 0xd9628b, accent: 0xfff1c9, speed: 1,    accel: -2.5, turn: -0.06 },
  { id: 'tamnya', name: 'تمانية', desc: 'أخطبوط مجنون بتمن دراعات',        color: 0xf2784b, accent: 0x2ec4d6, speed: 0.2,  accel: 1,    turn: -0.03 },
  { id: 'booma',  name: 'بومة', desc: 'طيارة قديمة ومكشرة دايمًا',       color: 0x8a5a3b, accent: 0xffe08a, speed: -0.3, accel: 0,    turn: 0.09 },
  { id: 'sakhr',  name: 'هرقل', desc: 'جاموس محدش يقدر يزقه',            color: 0x5a5270, accent: 0xc22a2f, speed: 0.8,  accel: -2,   turn: -0.04 },
  { id: 'lamba',  name: 'تيتة', desc: 'سواقة من زمان قوي',   color: 0xd22f55, accent: 0xffd23f, speed: 0.1,  accel: 0.5,  turn: 0.02 },
  { id: 'bunduq', name: 'بندق', desc: 'باندكوت نطاط ومناخيره سابقاه', color: 0xb99a74, accent: 0x12a594, speed: 0.1, accel: 1.2, turn: 0.03 },
  { id: 'lafloof', name: 'لفلوف', desc: 'مومياء صحيت مخصوص للسباق', color: 0x1f56b8, accent: 0xffc93c, speed: 0.6, accel: -1.5, turn: -0.02 },
  { id: 'fanka',  name: 'فنكة', desc: 'فنك ودانها أكبر من العربية', color: 0xf0c890, accent: 0xff5fa2, speed: -0.5, accel: 2.4, turn: 0.1 },
  { id: 'zambalk', name: 'زمبلك', desc: 'روبوت صفيح بيتملى بالمفتاح', color: 0x4aa3df, accent: 0xffb347, speed: 0.4, accel: -0.5, turn: 0 },
];
export const KARTS = [
  { id: 'aseel', name: 'الأصيل', desc: 'متوازن في كل حاجة', speed: 0, accel: 0, turn: 0, cost: 0 },
  { id: 'nasma', name: 'نسمة', desc: 'خفيفة وبتلف بسهولة', speed: -0.5, accel: 3, turn: 0.08, cost: 0 },
  { id: 'dabbaba', name: 'المدرعة', desc: 'تقيلة وسرعتها عالية', speed: 0.7, accel: -2, turn: -0.04, cost: 150 },
  { id: 'sahm', name: 'السهم', desc: 'مدبب وسريع في المستقيم', speed: 0.45, accel: 0, turn: -0.02, cost: 300 },
];
export const CLASSES = [{ name: 'هادية', m: 0.86 }, { name: 'سريعة', m: 1 }, { name: 'مجنونة', m: 1.16 }];
export const ITEMS = {
  chili:  { name: 'شطة',        icon: '🌶️' },
  chili3: { name: 'شطة ×٣',     icon: '🌶️' },
  meteor: { name: 'نيزك',       icon: '☄️' },
  rocket: { name: 'صاروخ',      icon: '🚀' },
  rocket3:{ name: 'صاروخ ×٣',   icon: '🚀' },
  melon:  { name: 'بطيخة',      icon: '🍉' },
  honey:  { name: 'عسل',        icon: '🍯' },
  dome:   { name: 'قبة حماية',  icon: '🛡️' },
  barrel: { name: 'برميل بارود', icon: '🛢️' },
  tnt:    { name: 'صندوق TNT',  icon: '🧨' },
  elixir: { name: 'إكسير',      icon: '🧪' },
  ghost:  { name: 'اختفاء',     icon: '👻' },
  storm:  { name: 'زوبعة',      icon: '🌪️' },
  sand:   { name: 'ساعة رملية', icon: '⏳' },
  slipper:{ name: 'شبشب طاير',  icon: '🩴' },
  bomb:   { name: 'بمب العيد',  icon: '🎆' },
  ice:    { name: 'مكعب تلج',   icon: '🧊' },
  magnet: { name: 'مغناطيس',    icon: '🧲' },
  drum:   { name: 'طبلة',       icon: '🥁' },
  carpet: { name: 'بساط الريح', icon: '🧞' },
};
// Item weights: [front of the pack, back of the pack]
const WEIGHTS = { chili: [3, 3], chili3: [0, 3], meteor: [0.6, 2.4], rocket: [2, 3], rocket3: [0, 1.8], melon: [3, 2], honey: [3.5, 0.8], tnt: [3.2, 0.8], elixir: [3, 1.2], dome: [3, 1.5], barrel: [2, 0.8], ghost: [1.2, 1.5], storm: [0, 1.8], sand: [0, 1.2], slipper: [2.6, 2.2], bomb: [2.2, 2.2], ice: [2.2, 2.2], magnet: [1.8, 1.2], drum: [2.4, 1], carpet: [0, 2.2] };

const DROPS = new Set(['honey', 'barrel', 'tnt', 'elixir']), LOB = 0.8, TNT_T = 3.2, TNT_HOPS = 5, TURN = 0.85, DRUM_R = 11, HOVER = 2.4;
const VMAX = 31, GRAV = 24, HOP = 5.9;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const START = 240; // countdown length in ticks
// Input is quantised so that the client's prediction and the server see exactly the same numbers.
export const encode = i => [Math.round(clamp(i.steer, -1, 1) * 100), (i.gas > 0.3 ? 1 : 0) | (i.brake > 0.3 ? 2 : 0) | (i.hop ? 4 : 0) | (i.turbo ? 8 : 0) | (i.item ? 16 : 0) | (i.back ? 32 : 0) | (i.up ? 64 : 0) | (i.down ? 128 : 0)];
export const decode = (st, b) => ({ steer: clamp(st, -100, 100) / 100, gas: b & 1 ? 1 : 0, brake: b & 2 ? 1 : 0, hop: !!(b & 4), turbo: !!(b & 8), item: !!(b & 16), back: !!(b & 32), up: !!(b & 64), down: !!(b & 128) });
// Everything stepOne() reads or writes; sent to a kart's own driver so prediction can rewind and replay.
const SELF = ['x','y','z','yaw','v','vy','kx','kz','slip','steer','ground','air','hint','s','lat','prog','slope','off','drift','hopHeld','meter','chain','lock','boostT','boostP','spin','safe','shield','hide','tnt','tntN','tiny','fly','ice','mag','rev','revDead','stuck','roll','item','itemN','dates','padT','draft','lap','lapStart','bestLap','tick','wrong'];

export const noInput = () => ({ steer: 0, gas: 0, brake: 0, hop: false, turbo: false, item: false, back: false, up: false, down: false });

export class World {
  /** entries: [{kid, char, name, bot, local}] in grid order */
  constructor(def, entries, opts = {}) {
    this.client = !!opts.client; this.mute = false; this.tick = 0; this.cls = CLASSES[opts.cls ?? 1]?.m || 1;
    this.def = def; this.path = buildPath(def); this.laps = opts.laps || def.laps;
    this.diff = opts.diff ?? 1; this.items = opts.items !== false; this.rand = rng(opts.seed || 1);
    this.time = 0; this.running = false; this.events = []; this.pid = 0;
    this.shots = []; this.sandT = 0; this.sandBy = -1;
    this.crates = this.path.crates.map(c => ({ ...c, off: 0 })); this.dates = this.path.dates.map(c => ({ ...c, off: 0 }));
    if (!this.items) this.crates = [];
    this.karts = entries.map((e, g) => this.makeKart(e, g));
    this.rank();
  }
  makeKart(e, g) {
    const p = this.path, back = 5 + Math.floor(g / 2) * 5 + (g % 2) * 2.5, i = (p.n - Math.round(back / p.step)) % p.n;
    const s = spot(p, i, g % 2 ? 3.6 : -3.6);
    return {
      kid: e.kid, char: e.char, name: e.name, bot: !!e.bot, local: e.local !== false, stats: stats(e.char, e.kart), kart: e.kart | 0, paint: e.paint | 0, hat: e.hat | 0, pid: e.pid || 0, queue: null, credit: 0, starve: 0, ack: 0, inp: noInput(), prev: noInput(),
      x: s.x, y: s.y, z: s.z, yaw: Math.atan2(p.tx[i], p.tz[i]), v: 0, vy: 0, kx: 0, kz: 0, slip: 0, steer: 0, ground: true, air: 0,
      hint: i, s: i, lat: s.lat, prog: i - p.n, slope: 0, off: false,
      drift: 0, hopHeld: false, meter: 0, chain: 0, lock: false, boostT: 0, boostP: 0, spin: 0, safe: 0, shield: 0, hide: 0, tnt: 0, tntN: 0, tntBy: -1, tiny: 0, fly: 0, ice: 0, mag: 0, again: 0, draft: 0, padT: 0, tick: 0, rev: 0, revDead: 0,
      dates: 0, item: null, itemN: 0, roll: 0, rank: g + 1, finish: 0, lap: 0, lapStart: 0, bestLap: 0, wrong: 0, stuck: 0, ex: 0, ey: 0, ez: 0, eyaw: 0,
      ai: { lane: (this.rand() - 0.5) * 6, laneT: 0, useT: 2, skill: 0.9 + this.rand() * 0.1 }, net: null,
    };
  }
  emit(t, k, d) { if (!this.mute) this.events.push({ t, k, ...d }); }

  step() {
    this.tick++;
    if (this.tick < START && this.tick % 60 === 0) this.emit('count', null, { n: (START - this.tick) / 60 });
    if (this.tick === START) { this.running = true; this.emit('go'); }
    if (this.tick > START) this.time += DT;
    if (this.sandT > 0) this.sandT -= DT;
    for (const k of this.karts) {
      if (!k.local) { this.stepRemote(k); continue; }
      if (k.queue && !k.finish) { this.stepQueued(k); continue; }
      if (k.bot || k.finish) this.think(k);
      this.stepOne(k);
    }
    if (!this.client) { this.collide(); this.pickups(); }
    this.stepShots(); this.rank();
  }
  /** Server side: a remote driver's kart advances one tick per input received, never faster than real time. */
  stepQueued(k) {
    k.credit = Math.min(15, k.credit + 1); let n = 0;
    while (k.queue.length && k.credit > 0 && n < 3) { const q = k.queue.shift(); k.inp = decode(q[1], q[2]); k.ack = q[0]; this.stepOne(k); k.credit--; n++; k.starve = 0; if (k.finish) return; }
    if (!n && ++k.starve > 20) { this.stepOne(k); k.credit = 0; }   // connection stalled: coast on the last input
  }
  stepOne(k) {
    k.tick++;
    if (k.tick < START) this.stepGrid(k); else { if (k.tick === START) this.launch(k); this.stepKart(k); }
    Object.assign(k.prev, k.inp);
  }
  clock(k) { return Math.max(0, k.tick - START) * DT; }
  // Countdown: hold gas so the needle sits in the green band when the light turns green.
  stepGrid(k) {
    if (k.bot) { k.rev = 0.5; return; }
    if (k.tick > 60) k.rev = clamp(k.rev + (k.inp.gas ? 0.62 : -0.9) * DT, 0, 1);
  }
  launch(k) {
    if (k.bot) { if (this.rand() < 0.25 + this.diff * 0.25) this.boost(k, 0.8, 8); return; }
    if (k.rev > 0.62 && k.rev < 0.92) { this.boost(k, 1.4, 10); this.emit('perfect', k); }
    else if (k.rev >= 0.92) { k.revDead = 0.9; this.emit('backfire', k); }
  }
  boost(k, t, p) {
    k.boostT = Math.min(5, k.boostT + t); k.boostP = k.boostT > t + 0.05 ? Math.max(k.boostP, p) : p;
    this.emit('boost', k, { p });
  }
  topSpeed(k) {
    let v = VMAX + k.stats.speed + Math.min(10, k.dates) * 0.22;
    if (k.bot || k.finish) v *= this.botPace(k);
    v *= this.cls; if (k.tiny > 0) v *= 0.8;
    if (this.sandT > 0 && this.sandBy !== k.kid && k.shield <= 0) v *= 0.68;
    return v;
  }
  botPace(k) {
    const base = [0.86, 0.94, 1.0][this.diff] * (0.97 + k.ai.skill * 0.03); if (k.finish) return 0.7;
    let h = null; for (const o of this.karts) if (!o.bot && !o.finish && (!h || o.prog > h.prog)) h = o;
    if (!h) return base;
    return base * (1 + clamp((h.prog - k.prog) / 120, -0.09, 0.07));
  }
  stepKart(k) {
    const inp = k.inp, pr = k.prev, p = this.path;
    for (const q of ['spin', 'safe', 'shield', 'hide', 'padT', 'revDead', 'tiny', 'fly', 'ice', 'mag']) if (k[q] > 0) k[q] -= DT;
    if (k.tnt > 0 && (k.tnt -= DT) <= 0) { k.tnt = 0; if (!this.client) { this.emit('boom', null, { s: { x: k.x, y: k.y, z: k.z, type: 'tnt' } }); this.hurt(k, 'tnt', k.tntBy); } }
    const brake = inp.brake || (inp.down && !inp.gas);           // d-pad down reverses when the gas is released
    k.steer += (inp.steer - k.steer) * Math.min(1, DT * 12);
    const spinning = k.spin > 0 || k.ice > 0, flying = k.fly > 0; if (k.ice > 0 && inp.hop && !pr.hop) { k.ice = Math.max(0, k.ice - 0.22); this.emit('crack', k); }   // hopping cracks the ice sooner
    // --- slipstream: stay right behind someone for a moment and get slung forward ---
    let tow = false; if (k.ground && k.v > 18 && k.boostT <= 0 && !spinning && !k.off && !k.finish) { const sn = Math.sin(k.yaw), cs = Math.cos(k.yaw); for (const o of this.karts) { if (o === k || o.finish || o.v < 15 || o.hide > 0) continue; const dx = o.x - k.x, dz = o.z - k.z, f = dx * sn + dz * cs; if (f > 3 && f < 15 && Math.abs(dx * cs - dz * sn) < 1.7) { tow = true; break; } } }
    k.draft = tow ? k.draft + DT : Math.max(0, k.draft - 2 * DT); if (k.draft > (k.bot ? 2.6 : 1.2)) { k.draft = 0; this.boost(k, 0.9, 7); this.emit('draft', k); }
    // --- speed ---
    const boosting = k.boostT > 0; if (boosting) k.boostT -= DT;
    let top = this.topSpeed(k), acc = 15 + k.stats.accel;
    if (boosting) { top += k.boostP; acc = 48; } else if (flying) { top += 8; acc = 40; } else if (k.off && k.ground) top *= 0.52;
    if (boosting && k.off && k.ground) top *= 0.9;
    let surf = null; if (k.ground) for (const q of p.patches) { const d = wrapN(k.s - q.i0, p.n); if (d > 0 && d < q.len && Math.abs(k.lat - q.lat) < q.half) surf = q.type; }
    k.surf = surf; if (surf && !boosting) top *= surf === 'mud' ? 0.62 : surf === 'water' ? 0.8 : 1;
    let want = spinning || k.revDead > 0 ? 0 : boosting ? 1 : inp.gas;
    if (spinning) k.v *= 1 - (k.ice > 0 ? 0.7 : 2.2) * DT;
    else if (k.ground || boosting || flying) {
      if (brake && !boosting) k.v = k.v > 0.5 ? k.v - 38 * DT : Math.max(-10, k.v - 14 * DT);
      else if (want > 0) { if (k.v < top) k.v = Math.min(top, k.v + acc * want * (k.v < 0 ? 3 : 1.15 - 0.75 * Math.max(0, k.v / top)) * DT); }
      else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 9 * DT);
      if (k.v > top) k.v = Math.max(top, k.v - (k.off ? 34 : 13) * DT);
      k.v -= k.slope * 5 * DT;
    }
    // --- hop and drift ---
    if (inp.hop && !pr.hop && k.ground && !spinning) { k.vy = HOP; k.ground = false; k.air = 0; k.hopHeld = true; this.emit('hop', k); if (k.tnt > 0 && ++k.tntN >= TNT_HOPS) { k.tnt = 0; this.emit('shake', k); } }
    if (!inp.hop) k.hopHeld = false;
    if (!k.drift && k.hopHeld && k.ground && Math.abs(inp.steer) > 0.3 && k.v > 13 && !spinning) {
      k.drift = Math.sign(inp.steer); k.meter = 0; k.chain = 0; k.lock = false; this.emit('drift', k);
    }
    if (k.drift) {
      if (!inp.hop || k.v < 10 || spinning) this.endDrift(k);
      else if (!k.lock) {
        k.meter += DT / 0.95;
        if (inp.turbo && !pr.turbo) {
          if (k.meter >= 0.5) {
            k.chain++; const q = (k.meter - 0.5) * 2;
            this.boost(k, 0.5 + q * 0.55, 5 + k.chain * 1.8); this.emit('turbo', k, { n: k.chain, great: q > 0.65 });
            k.meter = 0; if (k.chain >= 3) k.lock = true;
          } else { k.meter = 0; this.emit('backfire', k); }
        } else if (k.meter >= 1) { k.meter = 0; k.lock = true; this.emit('backfire', k); }
      }
    }
    // --- steering (+steer = right = yaw decreasing) ---
    const sf = clamp(Math.abs(k.v) / 9, 0, 1) * Math.sign(k.v || 1), grip = (this.def.slippery ? 0.9 : 1) * (surf === 'ice' ? 0.55 : 1);
    let turn = k.drift ? (k.drift * 1.15 + k.steer * 0.95) : k.steer * (1.55 + k.stats.turn) * grip;
    if (brake && k.v > 6) turn *= 1.35;
    if (!k.ground && !k.drift && !flying) turn *= 0.6;
    if (!spinning) k.yaw -= turn * sf * DT;
    const slipT = k.drift ? k.drift * (0.42 + 0.16 * k.steer * k.drift) : k.steer * 0.1;
    k.slip += (slipT - k.slip) * Math.min(1, DT * 7);
    // --- move ---
    const damp = Math.exp(-5 * DT); k.kx *= damp; k.kz *= damp;
    k.x += (Math.sin(k.yaw) * k.v + k.kx) * DT; k.z += (Math.cos(k.yaw) * k.v + k.kz) * DT;
    const L = locate(p, k.x, k.z, k.hint, k.L || (k.L = {}));
    const wall = L.hw + (L.lat > 0 ? L.sR : L.sL) - 1;
    if (Math.abs(L.lat) > wall) {           // barrier: clamp and slide along it
      const sg = Math.sign(L.lat), over = Math.abs(L.lat) - wall; k.x += L.tz * sg * over; k.z -= L.tx * sg * over; L.lat = sg * wall;
      const ty = Math.atan2(L.tx, L.tz), d = angDiff(k.yaw, ty), into = Math.sin(d) * -sg * Math.sign(k.v);
      if (into > 0) {
        const hit = into * Math.abs(k.v); const fwd = Math.cos(d) >= 0;
        k.yaw -= (fwd ? d : angDiff(d, Math.PI)) * Math.min(1, DT * 9);
        if (hit > 7 && k.stuck <= 0) { k.v *= 1 - 0.5 * into; this.endDrift(k); k.kx += L.tz * sg * 5; k.kz -= L.tx * sg * 5; k.stuck = 0.3; this.emit('wall', k, { hit }); }
        else k.v *= 1 - 1.4 * into * DT;
      }
    }
    if (k.stuck > 0) k.stuck -= DT;
    // --- vertical ---
    if (flying) { k.ground = false; k.air = 0; k.vy = 0; k.y += (L.y + HOVER - k.y) * Math.min(1, DT * 6); }   // the carpet floats over everything on the road
    else if (k.ground) {
      const gap = k.y - L.y;
      if (gap > 0.35) { k.ground = false; k.air = 0; }
      else { k.vy = clamp((L.y - k.y) / DT, -12, 9); k.y = L.y; }
    }
    if (!k.ground && !flying) {
      k.vy -= GRAV * DT; k.y += k.vy * DT; k.air += DT;
      if (k.y <= L.y) {
        k.y = L.y; k.ground = true;
        if (k.air > 0.62) { this.boost(k, Math.min(1.1, k.air), 7); this.emit('air', k); }
        if (k.air > 0.2) this.emit('land', k); k.vy = 0;
      }
    }
    k.off = Math.abs(L.lat) > L.hw; k.slope = k.ground ? L.slope : 0;
    this.track(k, L);
    for (const pad of p.pads) if (k.ground && Math.abs(wrapN(k.s - pad.i, p.n)) < 2.2 && Math.abs(k.lat - pad.lat) < 3 && k.padT <= 0) { k.padT = 0.8; this.boost(k, 1.1, 10); this.emit('pad', k); }
    for (const h of p.hazards) if (Math.abs(wrapN(k.s - h.i, p.n)) * p.step < h.r + 0.9 && Math.abs(k.lat - hazardLat(h, this.clock(k))) < h.r + 0.9 && k.y - L.y < 1.8) this.hurt(k, 'hazard', -1);
    // --- items ---
    if (k.roll > 0) { k.roll -= DT; if (k.roll <= 0 && !this.client) { k.item = this.rollItem(k); k.itemN = k.item.endsWith('3') ? 3 : 1; this.emit('got', k); } }
    if (inp.item && !pr.item && k.roll > 0.25) k.roll = 0.25;    // a second press stops the roulette early
    if (inp.item && !pr.item && k.item && !spinning && !k.finish && k.roll <= 0) this.useItem(k, inp.back || inp.brake > 0.5 || inp.down, inp.up);
  }
  endDrift(k) { k.drift = 0; k.meter = 0; k.chain = 0; k.lock = false; k.hopHeld = false; }
  track(k, L) {
    const n = this.path.n, ds = wrapN(L.s - k.s, n);
    k.s = L.s; k.hint = L.i; k.lat = L.lat; k.prog += ds;
    const facing = Math.sin(k.yaw) * L.tx + Math.cos(k.yaw) * L.tz;
    k.wrong = facing < -0.4 && k.v > 3 ? k.wrong + DT : 0;
    const lap = Math.floor(k.prog / n);
    if (lap > k.lap && !k.finish) {
      if (this.client && lap >= this.laps) return;
      const now = this.clock(k), t = now - k.lapStart; k.lapStart = now; k.lap = lap; if (!k.bestLap || t < k.bestLap) k.bestLap = t;
      if (lap >= this.laps) this.finish(k, now); else this.emit('lap', k, { lap, time: t });
    }
  }
  finish(k, time) {
    if (k.finish) return; k.finish = time; this.endDrift(k); k.item = null; k.roll = 0; this.rank();
    this.emit('finish', k, { time, best: k.bestLap });
  }
  rank() {
    const o = [...this.karts].sort((a, b) => (a.finish || 1e9) - (b.finish || 1e9) || b.prog - a.prog); o.forEach((k, i) => { k.rank = i + 1; }); this.order = o;
  }

  // ---------------- items ----------------
  rollItem(k) {
    const f = this.karts.length > 1 ? (k.rank - 1) / (this.karts.length - 1) : 0.5; let sum = 0; const w = {};
    for (const id in WEIGHTS) { w[id] = WEIGHTS[id][0] * (1 - f) + WEIGHTS[id][1] * f; if (this.karts.length < 2 && !id.startsWith('chili')) w[id] = 0; sum += w[id]; }
    let r = this.rand() * sum; for (const id in w) { r -= w[id]; if (r <= 0) return id; } return 'chili';
  }
  useItem(k, back, up) {
    const it = k.item === 'rocket3' ? 'rocket' : k.item, pow = k.dates >= 10; if (--k.itemN <= 0) k.item = null;
    if (it.startsWith('chili')) { this.boost(k, pow ? 2 : 1.4, 11); this.emit('use', k, { it }); return; }
    if (it === 'dome') { k.shield = pow ? 11 : 7; k.tiny = 0; this.emit('use', k, { it }); return; }
    if (it === 'ghost') { k.hide = pow ? 7 : 4.5; this.emit('use', k, { it }); return; }
    if (it === 'carpet') { this.endDrift(k); k.fly = pow ? 4.6 : 3.4; k.ground = false; this.emit('use', k, { it }); return; }
    if (it === 'magnet') {                  // pulls dates off the road, and two out of every pocket nearby
      k.mag = pow ? 9 : 6; this.emit('use', k, { it }); if (this.client) return;
      for (const o of this.karts) if (o !== k && !o.finish && o.hide <= 0 && o.shield <= 0 && o.dates && Math.hypot(o.x - k.x, o.z - k.z) < 24) { const n = Math.min(2, o.dates); o.dates -= n; k.dates = Math.min(10, k.dates + n); this.emit('steal', o, { by: k.kid, n }); }
      return;
    }
    if (it === 'drum') {                    // one beat throws everybody close by and knocks out whatever was chasing
      k.tnt = 0; this.emit('use', k, { it }); if (this.client) return; const R = pow ? DRUM_R + 4 : DRUM_R;
      for (const o of this.karts) { const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz); if (o === k || o.finish || o.hide > 0 || d > R || Math.abs(o.y - k.y) > 3.5) continue; if (!this.hurt(o, 'drum', k.kid)) { o.kx += dx / (d || 1) * 11; o.kz += dz / (d || 1) * 11; } }
      for (const s of this.shots) if (s.owner !== k.kid && Math.hypot(s.x - k.x, s.z - k.z) < R + 3) s.dead = true;
      return;
    }
    if (this.client) return;                // the server spawns everything other racers can touch
    if (it === 'sand') { this.applySand(k.kid, pow ? 5 : 3.5); return; }
    let target = -1;
    if (it === 'meteor' || it === 'rocket') { const a = this.aim ? this.aim(k) : this.order[k.rank - 2]; target = a && !a.finish && a.hide <= 0 ? a.kid : -1; }
    if (it === 'storm') { const a = this.order.find(o => !o.finish && o !== k); target = a ? a.kid : -1; }
    if (it === 'bomb') {                    // three firecrackers fan out and go off where they land
      for (let i = 0; i < 3; i++) { const a = k.yaw + (back ? Math.PI : 0) + (i - 1) * 0.2; this.spawnShot({ id: k.kid * 1000 + (this.pid++ % 1000), type: it, owner: k.kid, x: k.x + Math.sin(a) * 1.6, z: k.z + Math.cos(a) * 1.6, y: k.y, yaw: a, hint: k.hint, target: -1, pow, v: back ? 13 : Math.max(0, k.v) + (i === 1 ? 22 : 17), fly: LOB, n: i }); }
      return;
    }
    const drop = DROPS.has(it), lob = drop && up, rear = !lob && (drop || ((it === 'melon' || it === 'ice') && back)), d = rear ? -3.4 : 3;
    const s = { id: k.kid * 1000 + (this.pid++ % 1000), type: it, owner: k.kid, x: k.x + Math.sin(k.yaw) * d, z: k.z + Math.cos(k.yaw) * d, y: k.y, yaw: k.yaw + (rear ? Math.PI : 0), hint: k.hint, target, pow, v: lob ? Math.max(0, k.v) + 21 : { meteor: 46, rocket: 53, melon: 50, storm: 58, ice: 52, slipper: 52 }[it] || 0 }; if (lob) s.fly = LOB; if (it === 'slipper') { s.lane = k.lat; s.last = k.again ? 1 : 0; k.again = 0; }
    this.spawnShot(s);
  }
  spawnShot(s) { this.shots.push({ ...s, t: 0, L: {} }); this.emit('shot', this.byId(s.owner), { s: { ...s }, it: s.type }); }
  applySand(kid, t) { this.sandT = t; this.sandBy = kid; this.emit('sand', this.byId(kid), { it: 'sand', d: t }); }
  byId(kid) { return this.karts.find(k => k.kid === kid); }
  stepShots() {
    const p = this.path;
    for (const s of this.shots) {
      s.t += DT; if (s.t > (s.v ? 12 : 40)) { s.dead = true; continue; }
      if (s.fly > 0) {                      // lobbed forward: a short arc, then it lies where it lands
        const L = locate(p, s.x, s.z, s.hint, s.L); s.hint = L.i; s.fly -= DT; s.x += Math.sin(s.yaw) * s.v * DT; s.z += Math.cos(s.yaw) * s.v * DT; const lim = L.hw + (L.lat > 0 ? L.sR : L.sL) - 1; if (Math.abs(L.lat) > lim) { const sg = Math.sign(L.lat), o = Math.abs(L.lat) - lim; s.x += L.tz * sg * o; s.z -= L.tx * sg * o; }
        const u = Math.max(0, s.fly / LOB); s.y = L.y + 11 * u * (1 - u) + u; if (s.fly <= 0) { s.fly = 0; s.v = 0; if (s.type === 'bomb' && !this.client) { s.dead = true; this.blast(s, s.pow ? 5.8 : 4.6); } }
      } else if (s.v) {
        const L = locate(p, s.x, s.z, s.hint, s.L); s.hint = L.i;
        if (s.type === 'slipper' && s.t > TURN) {   // comes back to whoever threw it
          const o = this.byId(s.owner), d = o ? Math.hypot(o.x - s.x, o.z - s.z) : 0; if (!o || s.t > 4) { s.dead = true; continue; } s.yaw = Math.atan2(o.x - s.x, o.z - s.z);
          if (d < 2.4 && !this.client) { s.dead = s.caught = true; if (!s.last && !o.item && o.roll <= 0 && !o.finish) { o.item = 'slipper'; o.itemN = 1; o.again = 1; this.emit('got', o); this.emit('catch', o); } continue; }
        } else if (s.type !== 'melon' && s.type !== 'ice') {
          const tg = s.target >= 0 ? this.byId(s.target) : null; let ax, az;
          if (tg && Math.abs(wrapN(tg.s - L.s, p.n)) < 12) { ax = tg.x; az = tg.z; }
          else { const i = (L.i + 6) % p.n, q = s.lane || 0; ax = p.x[i] - p.tz[i] * q; az = p.z[i] + p.tx[i] * q; }
          s.yaw += clamp(angDiff(Math.atan2(ax - s.x, az - s.z), s.yaw), -(s.type === 'rocket' ? 8 : 5) * DT, (s.type === 'rocket' ? 8 : 5) * DT);
          const lim = L.hw + (L.lat > 0 ? L.sR : L.sL); if (Math.abs(L.lat) > lim) { const sg = Math.sign(L.lat), o = Math.abs(L.lat) - lim; s.x += L.tz * sg * o; s.z -= L.tx * sg * o; }
        } else if (Math.abs(L.lat) > L.hw + (L.lat > 0 ? L.sR : L.sL) - 0.8) {
          const ty = Math.atan2(L.tx, L.tz), d = angDiff(s.yaw, ty); if (Math.sin(d) * -Math.sign(L.lat) > 0) { s.yaw = ty - d; s.bounce = (s.bounce || 0) + 1; if (s.bounce > 5) s.dead = true; }
        }
        s.x += Math.sin(s.yaw) * s.v * DT; s.z += Math.cos(s.yaw) * s.v * DT; s.y = L.y;
      }
      if (this.client) continue;
      for (const k of this.karts) {
        if (s.dead || k.hide > 0 || (k.kid === s.owner && (s.t < 1.2 || s.type === 'slipper')) || k.finish) continue;
        const r = s.type === 'honey' ? (s.pow ? 2.6 : 2) : s.type === 'storm' ? 3 : s.type === 'slipper' ? 2.5 : 2.1;
        if (Math.abs(k.y - s.y) < 1.8 && (k.x - s.x) ** 2 + (k.z - s.z) ** 2 < r * r) {
          if (s.type === 'storm' && k.kid !== s.target && s.target >= 0) continue;
          s.dead = true; if (s.type === 'bomb') { this.blast(s, s.pow ? 5.8 : 4.6); break; } if (s.type === 'tnt' && !(k.shield > 0 || k.safe > 0 || k.spin > 0 || k.tnt > 0)) { k.tnt = TNT_T; k.tntN = 0; k.tntBy = s.owner; this.emit('tnt', k, { by: s.owner }); break; }
          this.hurt(k, s.type, s.owner);
          const area = { storm: 6, barrel: 5, meteor: 4.5, elixir: s.pow ? 4 : 0, tnt: 3 }[s.type];
          if (area) { this.emit('boom', null, { s: { x: s.x, y: s.y, z: s.z, type: s.type } }); for (const o of this.karts) if (o !== k && !o.finish && o.hide <= 0 && (o.kid !== s.owner || s.type === 'barrel' || s.type === 'tnt') && Math.hypot(o.x - s.x, o.z - s.z) < area && Math.abs(o.y - s.y) < 3) this.hurt(o, s.type, s.owner); }
        }
      }
    }
    if (this.shots.some(s => s.dead)) { for (const s of this.shots) if (s.dead && !this.client) this.emit('pop', null, { id: s.id, s: { x: s.x, y: s.y, z: s.z, type: s.type } }); this.shots = this.shots.filter(s => !s.dead); }
  }
  /** A firecracker goes off: everyone close by is hit, except the one who threw it. */
  blast(s, r) { this.emit('boom', null, { s: { x: s.x, y: s.y, z: s.z, type: s.type } }); for (const o of this.karts) if (o.kid !== s.owner && !o.finish && o.hide <= 0 && Math.hypot(o.x - s.x, o.z - s.z) < r && Math.abs(o.y - s.y) < 3) this.hurt(o, s.type, s.owner); }
  /** returns true when a shield or grace period absorbed the hit */
  hurt(k, it, by) {
    k.tnt = 0; if (k.shield > 0) { k.shield = 0; k.safe = 1; this.emit('block', k); return true; }
    if (k.safe > 0 || k.spin > 0 || k.ice > 0 || k.hide > 0) return true;
    k.fly = 0; if (it === 'ice') { k.ice = 1.7; k.safe = 3.4; k.boostT = 0; k.v *= 0.8; k.dates = Math.max(0, k.dates - 1); this.endDrift(k); this.emit('hit', k, { it, by }); return false; }   // slides on, frozen solid, until it melts
    if (it === 'elixir') { k.tiny = 5; k.spin = 0.6; k.safe = 2; k.boostT = 0; k.v *= 0.6; this.endDrift(k); this.emit('hit', k, { it, by }); return false; }   // shrinks instead of a full spin-out
    k.spin = it === 'storm' ? 1.7 : 1.2; k.safe = k.spin + 1.6; k.boostT = 0; k.v *= 0.35; k.dates = Math.max(0, k.dates - 3); this.endDrift(k);
    if (it !== 'honey' && it !== 'hazard' && k.ground) { k.vy = it === 'storm' || it === 'tnt' ? 10 : 7; k.ground = false; k.air = -1; }
    this.emit('hit', k, { it, by }); return false;
  }
  pickups() {
    const lists = [['crates', 1.9, 5], ['dates', 1.7, 8]];
    for (const [name, r, wait] of lists) this[name].forEach((c, idx) => {
      if (c.off > 0) { c.off -= DT; return; }
      for (const k of this.karts) if (!k.finish && Math.abs(k.y - c.y) < 2.5 && (k.x - c.x) ** 2 + (k.z - c.z) ** 2 < (k.mag > 0 && name === 'dates' ? 64 : r * r)) {
        c.off = wait;
        if (name === 'crates') { if (!k.item && k.roll <= 0) k.roll = 1.1; this.emit('crate', k, { i: idx }); }
        else { k.dates = Math.min(10, k.dates + 1); this.emit('date', k, { i: idx }); }
        break;
      }
    });
  }
  collide() {
    const K = this.karts;
    for (const a of K) for (const b of K) {
      if (a === b || a.hide > 0 || b.hide > 0 || Math.abs(a.y - b.y) > 1.6) continue;
      const dx = a.x - b.x, dz = a.z - b.z, d2 = dx * dx + dz * dz; if (d2 > 4.4 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = (2.1 - d) * 0.5, m = a.stats.id === 'sakhr' || a.stats.id === 'eshta' ? 0.6 : 1;
      a.x += nx * push; a.z += nz * push; a.kx += nx * 3.2 * m; a.kz += nz * 3.2 * m;
      if (!(a.bumpT > this.time)) { a.bumpT = this.time + 0.4; this.emit('bump', a); }
    }
  }

  // ---------------- bots ----------------
  think(k) {
    const p = this.path, n = p.n, inp = k.inp, ai = k.ai; Object.assign(inp, noInput());
    if (k.tick < START) return;
    const look = Math.round((7 + Math.max(0, k.v) * 0.42) / p.step), i = (k.hint + look) % n;
    if ((ai.laneT -= DT) <= 0) { ai.laneT = 1.5 + this.rand() * 2.5; ai.lane = (this.rand() - 0.5) * 9; }
    let lane = ai.lane; const c = p.curv[i]; if (Math.abs(c) > 0.012) lane = -Math.sign(c) * p.hw[i] * 0.4 + ai.lane * 0.25; // inside of the corner
    for (const s of this.shots) if (!s.v) { const d = wrapN(s.hint - k.s, n); if (d > 0 && d < 16 && s.L) { const sl = locate(p, s.x, s.z, s.hint, {}).lat; if (Math.abs(sl - lane) < 3.5) lane = sl + (sl > 0 ? -5 : 5); } }
    for (const h of p.hazards) { const d = wrapN(h.i - k.s, n) * p.step; if (d > 0 && d < 30) { const hl = hazardLat(h, this.clock(k) + d / Math.max(12, k.v)); if (Math.abs(hl - lane) < 4 && ai.skill > 0.92) lane = hl > 0 ? hl - 5.5 : hl + 5.5; } }
    const tx = p.x[i] - p.tz[i] * lane, tz = p.z[i] + p.tx[i] * lane;
    const err = angDiff(Math.atan2(tx - k.x, tz - k.z), k.yaw);
    inp.steer = clamp(-err * 3.2, -1, 1); inp.gas = 1;
    if (Math.abs(err) > 0.75 && k.v > 16) { inp.brake = 1; inp.gas = 0; }
    // Drift through long corners, tapping turbo with skill-based timing
    const near = p.curv[(k.hint + 5) % n], far = p.curv[(k.hint + 14) % n];
    const hopping = k.hopHeld && !k.finish && Math.abs(near) > 0.008; // keep holding through the hop so the slide starts on landing
    if (!k.drift) { if (hopping || near * far > 0 && Math.min(Math.abs(near), Math.abs(far)) > 0.016 && k.v > 20 && !k.off && !k.finish) { inp.hop = true; inp.steer = -Math.sign(near) * Math.max(0.5, Math.abs(inp.steer)); } }
    else if (-Math.sign(near) === k.drift && Math.abs(near) > 0.011 && Math.abs(err) < 0.6) {
      inp.hop = true; inp.brake = 0; inp.gas = 1; inp.steer = clamp((-err * 60 / Math.max(look, 1) / 1.6 - k.drift * 1.15) / 0.95, -1, 1);
      if (k.meter > 0.62 + (1 - ai.skill) * 2 && this.diff > 0) inp.turbo = !k.prev.turbo;
    }
    if (k.ice > 0 && ai.skill > 0.93) inp.hop = this.tick % 16 < 8;
    if (k.tnt > 0 && ai.skill > 0.915 && !k.drift) inp.hop = k.ground && !k.prev.hop;   // most bots know to hop it off
    if (k.item === 'drum' && ai.useT > 0 && ai.useT < 0.5 && !this.karts.some(o => o !== k && !o.finish && Math.hypot(o.x - k.x, o.z - k.z) < DRUM_R - 2) && (ai.hold = (ai.hold || 0) + DT) < 12) ai.useT = 0.5; else if (k.item !== 'drum') ai.hold = 0;   // saves the drum for company
    if (k.item && (ai.useT -= DT) <= 0) { inp.item = !k.prev.item; ai.useT = 1.5 + this.rand() * 4; }
    if (k.v < 3) { ai.slow = (ai.slow || 0) + DT; if (ai.slow > 1.8) { ai.slow = 0; k.yaw = Math.atan2(p.tx[k.hint], p.tz[k.hint]); k.v = 8; } } else ai.slow = 0;
  }

  // ---------------- network ----------------
  pack(k) {
    const r = v => Math.round(v * 100) / 100;
    const fl = (k.ground ? 1 : 0) | (k.boostT > 0 ? 2 : 0) | (k.shield > 0 ? 4 : 0) | (k.off ? 8 : 0) | (k.finish ? 16 : 0) | (k.hide > 0 ? 32 : 0) | (k.bot ? 64 : 0) | (k.tnt > 0 ? 128 : 0) | (k.tiny > 0 ? 256 : 0) | (k.ice > 0 ? 512 : 0) | (k.fly > 0 ? 1024 : 0) | (k.mag > 0 ? 2048 : 0);
    return [k.kid, r(k.x), r(k.y), r(k.z), r(k.yaw % (Math.PI * 2)), r(k.v), r(k.slip), r(k.prog), fl, k.drift, r(Math.max(0, k.spin)), k.dates, r(k.steer)];
  }
  /** Exact state for the kart's own driver. */
  packSelf(k) { return { a: k.ack, p: encode(k.prev), s: SELF.map(f => { const v = k[f]; return typeof v === 'boolean' ? +v : typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v; }) }; }
  /** Client side: rewind to the server's state, replay inputs it has not seen, and hide the correction smoothly. */
  reconcile(k, m, pending) {
    const ox = k.x, oy = k.y, oz = k.z, oyaw = k.yaw, had = k.item, keep = k.inp;
    SELF.forEach((f, i) => { k[f] = typeof k[f] === 'boolean' ? !!m.s[i] : m.s[i]; });
    k.prev = decode(m.p[0], m.p[1]); this.mute = true;
    for (const q of pending) { k.inp = decode(q[1], q[2]); this.stepOne(k); }
    this.mute = false; k.inp = keep; k.ex += ox - k.x; k.ey += oy - k.y; k.ez += oz - k.z; k.eyaw += angDiff(oyaw, k.yaw);
    if (Math.hypot(k.ex, k.ez) > 12) k.ex = k.ey = k.ez = k.eyaw = 0;
    if (k.item && !had) this.emit('got', k);
    return Math.hypot(ox - k.x, oz - k.z);
  }
  applyState(a) {
    const k = this.byId(a[0]); if (!k || k.local) return;
    k.net = { x: a[1], y: a[2], z: a[3], yaw: a[4], v: a[5], t: 0 }; k.slipN = a[6]; k.prog = a[7];
    const fl = a[8]; k.ground = !!(fl & 1); k.boostT = fl & 2 ? 0.3 : 0; k.boostP = 8; k.shield = fl & 4 ? 0.5 : 0; k.off = !!(fl & 8); k.hide = fl & 32 ? 0.5 : 0; k.bot = !!(fl & 64); k.tnt = fl & 128 ? 0.8 : 0; k.tiny = fl & 256 ? 0.5 : 0; k.ice = fl & 512 ? 0.5 : 0; k.fly = fl & 1024 ? 0.5 : 0; k.mag = fl & 2048 ? 0.5 : 0;
    k.drift = a[9]; k.spin = a[10]; k.dates = a[11]; k.steer = a[12]; k.lap = Math.max(k.lap, Math.floor(k.prog / this.path.n));
  }
  stepRemote(k) {
    const N = k.net; if (!N) return; if (k.spin > 0) k.spin -= DT;
    N.t += DT; if (N.t < 0.6) { N.x += Math.sin(N.yaw) * N.v * DT; N.z += Math.cos(N.yaw) * N.v * DT; }
    const far = Math.hypot(N.x - k.x, N.z - k.z) > 14, a = far ? 1 : Math.min(1, DT * 11);
    if (far) k.hint = ((Math.round(k.prog) % this.path.n) + this.path.n) % this.path.n;
    k.x += (N.x - k.x) * a; k.y += (N.y - k.y) * a; k.z += (N.z - k.z) * a; k.yaw += angDiff(N.yaw, k.yaw) * a; k.v = N.v; k.slip += ((k.slipN || 0) - k.slip) * a;
    const L = locate(this.path, k.x, k.z, k.hint, k.L || (k.L = {})); k.hint = L.i; k.s = L.s; k.lat = L.lat;
  }
  /** Client side: apply an event the server decided. */
  applyEvent(ev) {
    const k = ev.k === undefined ? null : this.byId(ev.k), own = k && k.local;
    if (ev.t === 'shot') this.spawnShot(ev.s);
    else if (ev.t === 'sand') this.applySand(ev.k, ev.d);
    else if (ev.t === 'pop') { this.shots = this.shots.filter(s => s.id !== ev.id); this.emit('pop', null, ev); }
    else if (ev.t === 'crate') { this.crates[ev.i].off = 5; this.emit('crate', k, ev); }
    else if (ev.t === 'date') { this.dates[ev.i].off = 8; this.emit('date', k, ev); }
    else if (ev.t === 'finish') { k.bestLap = ev.best; k.finish = ev.time; k.local = false; k.item = null; this.rank(); this.emit('finish', k, ev); }
    else if (ev.t === 'got') { if (!own) return; }
    else if (own && ['use', 'lap', 'boost', 'perfect', 'shake'].includes(ev.t)) return;   // already predicted here
    else { const { t, k: _, ...d } = ev; this.emit(t, k, d); }
  }
}
/** Raise this whenever racers, items or driving rules change: a game and a server with different rules cannot race together. */
export const RULES = 6;

// ---- cups: 3 points for the winner, 2 for the runner-up, 1 for everyone else ----
export const cupPts = place => [3, 2][place - 1] || 1;
/** Adds race number `i` to a cup table. `keys` are the entrants from first to last; a race somebody missed gives nothing. */
export function cupAdd(tab, keys, i) {
  keys.forEach((k, n) => { const e = tab[k] ||= { pts: 0, sum: 0, got: [] }; while (e.got.length < i) { e.got.push(0); e.sum += 9; } const p = cupPts(n + 1); e.got.push(p); e.pts += p; e.sum += n + 1; e.last = n + 1; });
}
/** Entrants by points. Equal points: better places over the whole cup, then the better last race. */
export const cupOrder = (tab, keys) => [...keys].sort((a, b) => tab[b].pts - tab[a].pts || tab[a].sum - tab[b].sum || tab[a].last - tab[b].last);
export const NET_EVENTS = new Set(['use', 'shot', 'sand', 'hit', 'block', 'crate', 'date', 'pop', 'boom', 'finish', 'lap', 'bump', 'tnt', 'shake', 'steal', 'catch']);
export function stats(c, kart = 0) { const a = CHARS[c], b = KARTS[kart] || KARTS[0]; return { id: a.id, speed: a.speed + b.speed, accel: a.accel + b.accel, turn: a.turn + b.turn }; }
export function wrapN(d, n) { d %= n; if (d > n / 2) d -= n; if (d < -n / 2) d += n; return d; }
