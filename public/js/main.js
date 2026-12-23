// Menus, garage, settings, local modes and online screens.
import { World, CHARS, KARTS, CLASSES, RULES, stats } from './world.js';
import { TRACKS, buildPath } from './tracks.js';
import { PAINTS, HATS } from './models.js';
import { preload } from './scene.js';
import { Stage, Attract, Podium, Race, TEAM, h, fmt, face } from './game.js';
import { Net, NetRace } from './net.js';
import * as audio from './audio.js';
import { ACTIONS, DEF_KEYS, DEF_PAD, padName, keyName, pads, std, isPS, cal, PADN, keys } from './input.js';
import { SERVER } from './config.js';

// ---------------- saved data ----------------
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem('zk.' + k) || '{}') }; } catch { return { ...d }; } };
const S = load('settings', { sfx: 0.4, music: 0.25, vol: 0, quality: 1, scale: 1, retro: false, cap: 0, server: '', keys: DEF_KEYS, pads: [DEF_PAD, DEF_PAD, DEF_PAD, DEF_PAD], showFps: false, vsync: true });
const P = load('profile', { name: '', coins: 0, karts: [0, 1], paints: [0, 1, 2, 3, 4], hats: [0], looks: [0, 1, 2, 3].map(i => ({ char: i, kart: 0, paint: i, hat: 0 })), trial: {}, races: 0, wins: 0 });
if (S.vol !== 2) { S.sfx = 0.4; S.music = 0.25; S.vol = 2; }   // one-time reset of the old, too loud defaults
S.keys = S.keys.map((k, i) => ({ ...DEF_KEYS[i], ...k })); if (S.padV !== 2) { S.pads = S.pads.map(() => ({ ...DEF_PAD })); S.padV = 2; } Object.assign(cal, S.cal ||= {});   // new classic controller layout
const save = () => { localStorage.setItem('zk.settings', JSON.stringify(S)); localStorage.setItem('zk.profile', JSON.stringify(P)); };
const COST = { karts: i => KARTS[i].cost, paints: () => 60, hats: () => 100 }, PTS = [10, 8, 6, 5, 4, 3, 2, 1], app = window.zk;

// ---------------- shell ----------------
const ui = document.getElementById('ui'), stage = new Stage(document.getElementById('gl')); let race = null, cup = null, screen = null, backTo = null, podium = null;
const apply = () => { stage.config(S); audio.setVolume(S); document.getElementById('fps').hidden = !S.showFps; };
setInterval(() => { if (S.showFps) document.getElementById('fps').textContent = `${Math.round(stage.fps)} FPS · ${stage.ms.toFixed(1)} ms`; }, 500);
function toast(t, act) { const e = h('div', 'toast', t); if (act) e.append(btn(act[0], () => { e.remove(); act[1](); }, 'sm')); document.getElementById('toasts').append(e); setTimeout(() => e.remove(), act ? 15000 : 4000); }
function btn(label, fn, cls = '') { const b = h('button', 'btn ' + cls, label); b.onclick = () => { audio.unlock(); audio.play(cls.includes('back') ? 'back' : 'ok'); fn(b); }; return b; }
const field = (ph, val = '', o = {}) => Object.assign(h('input'), { placeholder: ph, value: val, maxLength: 24, autocomplete: 'off', ...o }), row = (...k) => h('div', 'row', ...k), labelled = (l, ...k) => h('label', 'field', h('span', '', l), ...k);
function choice(opts, val, fn) { const d = h('div', 'choice'); const draw = () => d.replaceChildren(...opts.map(([v, l]) => { const b = h('button', v === val ? 'on' : '', l); b.setAttribute('aria-pressed', v === val); b.onclick = () => { val = v; audio.play('move'); draw(); fn(v); [...d.children].find(q => q.className)?.focus(); }; return b; })); draw(); return d; }
function show(name, back, ...kids) { screen = name; backTo = back; ui.className = 'scr-' + name; ui.replaceChildren(...kids.flat().filter(Boolean)); ui.hidden = false; (ui.querySelector('[data-first]') || ui.querySelector('button:not(.back)'))?.focus({ preventScroll: true }); }
const head = (t, sub) => h('header', '', backTo_ ? btn('رجوع', () => backTo?.(), 'back sm') : null, h('h1', '', t), sub != null ? typeof sub === 'number' ? h('p', 'coins coin', String(sub)) : h('p', '', sub) : null); let backTo_ = true;
// The menu background is built after the menu itself is on screen, and survives trips to the garage.
let att = null, attT = 0, lastTrack;
function setShow(o) { clearTimeout(attT); attT = 0; const s = stage.show; if (s && s !== o && s !== podium && s !== att) s.end(); if (att && o !== podium && o !== att) { att.end(); att = null; } stage.show = o; }
const attract = () => { audio.music('menu'); if (att) { if (stage.show !== att) setShow(att); return; } if (attT) return; setShow(null); attT = setTimeout(() => { attT = 0; const a = new Attract(stage, lastTrack), id = attT = -1; stage.compile(a.rs.scene, a.cam).catch(() => {}).then(() => { if (attT !== id) return a.end(); attT = 0; setShow(att = a); for (const d of TRACKS) preload(d.theme); }); }, 60); };
const showPodium = () => { podium ||= new Podium(stage); setShow(podium); };

// ---------------- main menu ----------------
function menu() {
  race = null; cup = null; attract(); const m = (t, d, fn, c = '') => { const b = btn('', fn, 'mi ' + c); b.append(h('b', '', t), h('span', '', d)); return b; };
  const on = m('أونلاين', 'اعمل روم والعب مع صحابك من أي مكان', online, 'hot'); on.dataset.first = 1;
  show('menu', null, h('div', 'logo', h('strong', '', 'زوبعة'), h('em', '', 'كارت')), h('nav', '', on,
    m('سباق سريع', 'إنت ضد سبع عربيات', () => pickRacer(1, l => pickTrack('quick', l))), m('كأس الزوابع', 'خمس مابات بمجموع نقط', () => pickRacer(1, l => pickTrack('cup', l))), m('العب مع اللي جنبك', 'من لاعبين لأربعة على نفس الجهاز، كل واحد بدراعه', couch),
    m('ضد الساعة', 'سابق شبحك واكسر رقمك', () => pickRacer(1, l => pickTrack('trial', l))), m('تدريب', 'لف براحتك واتعلم الدرفت', () => pickRacer(1, l => pickTrack('practice', l)))),
    h('footer', '', btn('الجراج', garage, 'sm'), btn('المتصدرين', boards, 'sm'), btn('الإعدادات', () => settings(menu), 'sm'), app ? btn('خروج', () => app.quit(), 'sm') : null, h('span', 'coins coin', String(P.coins))));
}

// ---------------- racer / garage ----------------
function pickRacer(n, done, o = {}) {
  showPodium(); const looks = P.looks; let i = 0;
  const draw = first => {
    const L = looks[i], c = CHARS[L.char], st = stats(L.char, L.kart), bar = (l, v) => h('div', 'stat', h('span', '', l), h('i', '', Object.assign(h('u'), { style: `width:${Math.max(8, Math.min(100, v))}%` })));
    const set = (k, v) => { L[k] = v; save(); draw(); }; podium.set(L);
    const grid = h('div', 'chars', CHARS.map((q, j) => { const b = h('button', j === L.char ? 'on' : '', face(j), q.name); b.onclick = () => { audio.play('move'); set('char', j); }; b.dataset.k = 'c' + j; return b; }));
    const shelf = (kind, key, items) => h('div', 'shelf ' + kind, items.map((it, j) => { const own = P[kind].includes(j), b = h('button', (L[key] === j ? 'on ' : '') + (own ? '' : 'lock'), it, own ? null : h('small', 'coin', String(COST[kind](j)))); b.dataset.k = kind + j; b.onclick = () => { if (own) { audio.play('move'); return set(key, j); } const cost = COST[kind](j); if (P.coins < cost) { audio.play('backfire'); return toast(`محتاج ${cost - P.coins} عملة كمان. اكسبها من السباقات.`); } P.coins -= cost; P[kind].push(j); audio.play('win'); set(key, j); }; return b; }));
    const next = btn(o.garage ? 'تمام' : i < n - 1 ? 'اللاعب اللي بعده' : 'يلا', () => { if (i < n - 1) { i++; draw(true); } else done(looks.slice(0, n)); }, 'hot go'), keep = document.activeElement?.dataset?.k;
    if (first) next.dataset.first = 1;
    show('racer', () => { if (i) { i--; draw(true); } else (o.back || menu)(); }, head(n > 1 ? `لاعب ${i + 1}: اختار` : o.garage ? 'الجراج' : 'اختار متسابقك', P.coins),
      h('section', 'panel', grid, h('div', 'bio', h('h2', '', c.name), h('p', '', c.desc)), bar('سرعة', 50 + st.speed * 28), bar('تسارع', 50 + st.accel * 8), bar('لف', 50 + st.turn * 220), h('h3', '', 'العربية'), shelf('karts', 'kart', KARTS.map(k => k.name)), h('h3', '', 'اللون'), shelf('paints', 'paint', PAINTS.map(p => Object.assign(h('i'), { style: `background:#${p.toString(16).padStart(6, '0')}` }))), h('h3', '', 'الطاقية'), shelf('hats', 'hat', HATS), next));
    if (keep) ui.querySelector(`[data-k="${keep}"]`)?.focus();
  }; draw(true);
}
const garage = () => pickRacer(1, menu, { garage: true });

// ---------------- track select ----------------
const maps = TRACKS.map(d => { const p = buildPath(d), c = document.createElement('canvas'), W = c.width = 200, H = c.height = 130, b = p.bounds, k = Math.min((W - 28) / (b.maxx - b.minx), (H - 28) / (b.maxz - b.minz)), g = c.getContext('2d'); g.lineJoin = 'round'; for (const [s, w] of [['#1b1030', 14], [{ oasis: '#ffb703', souq: '#c77dff', harbor: '#4cc9f0', snow: '#f1faff', sweets: '#ff8fc0' }[d.theme], 8]]) { g.beginPath(); for (let i = 0; i < p.n; i += 4) g.lineTo(W / 2 - (p.x[i] - (b.minx + b.maxx) / 2) * k, H / 2 - (p.z[i] - (b.minz + b.maxz) / 2) * k); g.closePath(); g.strokeStyle = s; g.lineWidth = w; g.stroke(); } return c.toDataURL(); });
const card = (i, on, fn) => { const d = TRACKS[i], b = h('button', 'card ' + d.theme + (on ? ' on' : ''), h('div', 'pic', Object.assign(h('img'), { src: `img/${d.theme}.jpg`, alt: '' }), Object.assign(h('img', 'mapi'), { src: maps[i], alt: '' })), h('b', '', d.name), h('span', '', d.desc), h('small', '', '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars))); b.onclick = () => { audio.unlock(); audio.play('ok'); fn(i); }; return b; };
const opt = load('opts', { laps: 3, bots: 7, diff: 1, cls: 1 });
function pickTrack(mode, looks, srcs) {
  attract(); const o = opt, sv = () => localStorage.setItem('zk.opts', JSON.stringify(o)), solo = mode === 'trial' || mode === 'practice', n = looks.length, base = mode, types = base === 'split' ? [['split', 'سباق'], ['battle', 'معركة'], ['cup', 'كأس']] : base === 'quick' ? [['quick', 'سباق'], ['battle', 'معركة']] : null, tk = base === 'split' ? 'kind' : 'kind1'; if (types) mode = types.some(t => t[0] === o[tk]) ? o[tk] : base; const again = () => pickTrack(base, looks, srcs), go = i => { if (mode === 'cup') { cup = { i: 0, pts: {}, looks, srcs }; launch('cup', 0, looks, srcs); } else launch(mode, i, looks, srcs); };
  const O = [types ? labelled('نوع اللعب', choice(types, mode, v => { o[tk] = v; sv(); again(); })) : null, base === 'split' ? labelled('بوتس معاكم؟', choice([[0, 'لأ، إحنا بس'], [2, '2'], [4, '4'], [8 - n, String(8 - n)]].filter((a, i, l) => l.findIndex(b => b[0] === a[0]) === i), Math.min(o.sbots ?? 0, 8 - n), v => { o.sbots = v; sv(); })) : null, labelled('السرعة', choice(CLASSES.map((c, i) => [i, c.name]), o.cls, v => { o.cls = v; sv(); if (mode === 'trial') pickTrack(mode, looks, srcs); }))]; if (!solo) O.push(labelled('الصعوبة', choice([[0, 'سهل'], [1, 'متوسط'], [2, 'صعب']], o.diff, v => { o.diff = v; sv(); }))); if (mode === 'battle') O.push(labelled('الفوز بكام ضربة', choice([[3, '3'], [5, '5'], [8, '8'], [12, '12']], o.hits ?? 5, v => { o.hits = v; sv(); }))); else if (!solo) O.push(labelled('اللفات', choice([[1, '1'], [2, '2'], [3, '3'], [5, '5']], o.laps, v => { o.laps = v; sv(); })));
  const cards = mode === 'cup' ? h('div', 'cards cup', TRACKS.map((_, i) => { const c = card(i, false, () => {}); c.disabled = true; return c; })) : h('div', 'cards', TRACKS.map((d, i) => { const c = card(i, false, go), r = P.trial[d.id + '-' + o.cls]; if (mode === 'trial') c.append(h('small', '', 'رقمك ' + fmt(r?.time))); return c; }));
  show('track', () => base === 'split' ? couch() : pickRacer(1, l => pickTrack(base, l)), head({ battle: 'معركة: اختار الساحة', cup: 'كأس الزوابع', trial: 'ضد الساعة', practice: 'تدريب' }[mode] || 'اختار الماب'), h('div', 'opts', O.filter(Boolean)), mode === 'battle' ? h('p', '', 'مفيش لفات هنا. لم الصناديق واضرب التانيين، وأول واحد يكمّل الضربات يكسب.') : null, cards, mode === 'cup' ? btn('ابدأ الكأس', () => go(0), 'hot go') : null); if (mode === 'cup' && document.activeElement?.closest?.('.cards')) ui.querySelector('.go')?.focus();
}

// ---------------- friends on one machine ----------------
// Everyone joins by pressing a button on their own controller (or keyboard half) and picks a racer at the same time.
const WHO = ['لاعب 1', 'لاعب 2', 'لاعب 3', 'لاعب 4'];
let crew = [], tally = [];
const JOINKEYS = ['مسافة', 'Shift يمين أو Enter', 'U', 'Num 0'], crewSrc = () => crew.map((m, i) => m.id[0] === 'k' ? { keys: [S.keys[+m.id.slice(1)]], pad: null, padMap: S.pads[i] } : { keys: [], pad: +m.id.slice(1), padMap: S.pads[i] });
const crewReady = () => crew.length > 1 && crew.every(m => m.ready), crewGo = () => { crew.forEach(m => { m.ready = false; }); pickTrack('split', P.looks.slice(0, crew.length), crewSrc()); };
function crewSet(i, d) {                          // d: racer, kart or colour step; racers already taken are skipped
  const L = P.looks[i], step = (list, v, n) => list[(list.indexOf(v) + n + list.length * 2) % list.length]; if (d.char != null) { const taken = P.looks.slice(0, crew.length).filter((_, j) => j !== i).map(q => q.char); do L.char = (L.char + (d.char || 1) + CHARS.length) % CHARS.length; while (taken.includes(L.char)); } if (d.kart) L.kart = step(P.karts, L.kart, d.kart); if (d.paint) L.paint = step(P.paints, L.paint, d.paint); save(); audio.play('move');
}
/** One button from one device: k is l r u d a b s. Returns false when the device has nothing to do with this screen. */
function crewPress(id, k) {
  const i = crew.findIndex(m => m.id === id), m = crew[i];
  if (!m) { if (k !== 'a' && k !== 's') { if (k === 'b') { menu(); return true; } return false; } if (crew.length > 3) return true; crew.push({ id, ready: false }); tally = []; const n = crew.length - 1; if (P.looks.slice(0, n).some(q => q.char === P.looks[n].char)) crewSet(n, { char: 1 }); audio.play('got'); couch(); return true; }
  if (k === 'a' || k === 's') { if (crewReady()) { audio.play('ok'); crewGo(); return true; } m.ready = !m.ready; audio.play(m.ready ? 'ok' : 'back'); }
  else if (k === 'b') { audio.play('back'); if (m.ready) m.ready = false; else { crew.splice(i, 1); P.looks.push(...P.looks.splice(i, 1)); tally = []; } }
  else if (!m.ready) crewSet(i, { l: { char: -1 }, r: { char: 1 }, u: { kart: 1 }, d: { paint: 1 } }[k]); else return true;
  couch(); return true;
}
function crewKey(code) {
  for (let i = 0; i < 4; i++) { const K = S.keys[i], id = 'k' + i, on = crew.some(m => m.id === id), a = Object.keys(K).find(q => K[q] === code && code !== 'none'), k = a && { left: 'l', right: 'r', gas: 'u', brake: 'd', hop: 'a', item: 'a', turbo: 'b' }[a]; if (k && (on || k === 'a')) return crewPress(id, k); } return false;
}
function couch() {
  showPodium(); podium.team(P.looks.slice(0, crew.length), Math.min(4, Math.max(2, crew.length + (crew.length > 1 ? 1 : 0)))); const L = pads(), slots = podium.slots, ready = crewReady(), tap = (t, f) => { const b = h('button', '', t); b.tabIndex = -1; b.onclick = f; return b; };
  const cards = Array.from({ length: slots }, (_, i) => { const m = crew[i], q = P.looks[i]; let c; if (!m) c = h('div', 'mate empty', h('strong', '', i < 2 ? 'دوس ✕ عشان تدخل' : 'فيه حد كمان؟ دوس ✕'), h('span', '', i === crew.length ? `أو من الكيبورد: ${JOINKEYS.filter((_, j) => !crew.some(e => e.id === 'k' + j)).slice(0, 2).join(' · ')}` : ''));
    else c = h('div', 'mate' + (m.ready ? ' ready' : ''), h('header', '', h('b', '', WHO[i]), h('span', '', m.id[0] === 'k' ? `كيبورد ${+m.id.slice(1) + 1}` : `دراع ${L.findIndex(p => p.index === +m.id.slice(1)) + 1}`)), h('div', 'turn', tap('◀', () => crewPress(m.id, 'l')), h('h2', '', CHARS[q.char].name), tap('▶', () => crewPress(m.id, 'r'))), h('p', '', m.ready ? 'جاهز!' : KARTS[q.kart].name), h('small', '', m.ready ? '△ لو عايز تغيّر' : 'شمال ويمين: المتسابق · فوق: العربية · تحت: اللون · ✕ جاهز')); c.style.setProperty('--team', TEAM[i]); return c; });
  show('couch', () => { crew.forEach(m => { m.ready = false; }); menu(); }, head('العب مع اللي جنبك', L.length ? `${L.length === 1 ? 'دراع واحد ظاهر' : L.length === 2 ? 'دراعين ظاهرين' : L.length + ' دراعات ظاهرة'}. كل واحد يدوس ✕ على دراعه.` : 'وصّل الدراعات ودوس أي زرار، أو العبوا من الكيبورد.'), h('div', 'mates', cards), h('div', 'crewgo', ready ? btn('يلا نختار المضمار  ✕', crewGo, 'hot go') : h('p', '', crew.length < 2 ? 'لازم لاعبين اتنين على الأقل' : 'مستنيين الكل يدوس جاهز'))); if (!ready) document.activeElement?.blur();
}
let padT = 0; addEventListener('gamepadconnected', () => { if (performance.now() - padT > 1500) toast('الدراع اتوصل'); padT = performance.now();   // two-port adapters announce themselves twice
  if (screen === 'couch') couch(); }); addEventListener('gamepaddisconnected', e => { toast('الدراع اتفصل'); crew = crew.filter(m => m.id !== 'p' + e.gamepad.index); if (screen === 'couch') couch(); if (race && !race.netRace) pause(); });
const soloSrc = () => ({ keys: [S.keys[0], { ...S.keys[1], hop: 'none', turbo: 'none', item: 'none', back: 'none' }], pad: 'any', padMap: S.pads[0] });

// ---------------- offline races ----------------
function launch(mode, track, looks, srcs) {
  setShow(null); lastTrack = track; document.getElementById('hud').hidden = false;      // clear the previous race before the new one draws its HUD
  const n = looks.length, solo = mode === 'trial' || mode === 'practice', bots = solo ? 0 : srcs ? Math.min(opt.sbots ?? 0, 8 - n) : 7, used = new Set(looks.map(l => l.char)), free = CHARS.map((_, i) => i).filter(i => !used.has(i)).sort(() => Math.random() - 0.5), seats = [];
  for (let i = 0; i < bots; i++) { const c = free.length ? free.shift() : i % 8; seats.push({ char: c, kart: (c + track) % 4, paint: (c * 3 + 1) % PAINTS.length, hat: 0, name: CHARS[c].name, bot: true }); } looks.forEach((l, i) => seats.push({ ...l, name: n > 1 ? WHO[i] : P.name || CHARS[l.char].name, me: i }));
  const grid = seats.map((s, kid) => ({ ...s, kid })), key = TRACKS[track].id + '-' + opt.cls, w = new World(TRACKS[track], grid, { seed: Date.now() & 0x7fffffff, laps: mode === 'practice' || mode === 'battle' ? 999 : mode === 'trial' ? 3 : opt.laps, diff: opt.diff, cls: opt.cls, items: !solo });
  if (mode === 'trial') { const k = w.karts[0]; k.item = 'chili3'; k.itemN = 3; }
  const again = () => launch(mode, track, looks, srcs); go(new Race(stage, { world: w, mode, goal: mode === 'battle' ? opt.hits ?? 5 : 0, ghost: mode === 'trial' ? P.trial[key] : null, views: grid.filter(g => !g.bot).map(g => ({ kid: g.kid, src: srcs?.[g.me] || soloSrc() })), onDone: (list, r) => results(mode, track, list, r, key, looks, srcs), again }));
}
function go(r) { race = r; ui.hidden = true; ui.replaceChildren(); screen = 'race'; document.activeElement?.blur(); setShow(r); }
function table(list, cols) { return h('ol', 'table', list.map((e, i) => { const li = h('li', e.me ? 'me' : '', h('b', '', String(i + 1)), h('span', '', e.char != null ? face(e.char) : null, e.name), ...cols(e, i).map(c => h('em', '', c))); li.style.animationDelay = i * 60 + 'ms'; return li; })); }
function reward(place, solo) { const c = solo ? 10 : [50, 35, 25][place - 1] || 15; P.coins += c; P.races++; if (place === 1 && !solo) P.wins++; save(); return c; }
const chips = n => h('p', 'tally', Array.from({ length: n }, (_, i) => { const e = h('span', '', `${WHO[i]}: ${tally[i] || 0} فوز`); e.style.setProperty('--team', TEAM[i]); return e; }));
function results(mode, track, list, r, key, looks, srcs) {
  const crewN = srcs ? looks.length : 0, first = l => l.find(e => e.me); if (crewN) { const w = WHO.indexOf(first(list).name); tally[w] = (tally[w] || 0) + 1; }
  document.getElementById('hud').hidden = true; audio.setEngines(0); audio.music('menu'); if (mode !== 'trial') { showPodium(); podium.trio(list); } const place = list.findIndex(e => e.me) + 1, exit = () => { document.getElementById('hud').hidden = false; menu(); };
  if (mode === 'trial') { const t = list[0].time, old = P.trial[key], rec = !old || t < old.time; if (rec) P.trial[key] = { time: t, best: list[0].best, data: r.rec, look: looks[0] }; const c = reward(1, true); return show('results', exit, h('section', 'panel', h('h1', '', rec ? 'رقم جديد!' : fmt(t)), h('p', '', `الوقت ${fmt(t)}  ·  أحسن لفة ${fmt(list[0].best)}${old ? '  ·  القديم ' + fmt(old.time) : ''}`), h('p', 'coins coin', `+${c}`), btn('تاني', () => { document.getElementById('hud').hidden = false; r.again(); }, 'hot'), btn('القائمة', exit))); }
  const c = reward(place), cols = [];
  if (mode === 'cup') {
    list.forEach((e, i) => { cup.pts[e.kid] = (cup.pts[e.kid] || 0) + PTS[i]; }); const tot = [...list].sort((a, b) => cup.pts[b.kid] - cup.pts[a.kid]), last = cup.i === TRACKS.length - 1, win = tot.findIndex(e => e.me) + 1; if (last) { const b = [150, 90, 60][win - 1] || 20; P.coins += b; save(); audio.play(win <= 3 ? 'win' : 'lose'); }
    return show('results', exit, h('section', 'panel', h('h1', '', crewN ? last ? `${tot[0].name} كسب الكأس!` : `${TRACKS[track].name}: ${list[0].name} الأول` : last ? win === 1 ? 'الكأس بتاعك!' : `المركز ${win} في الكأس` : `${TRACKS[track].name}: المركز ${place}`), table(tot, e => [`+${PTS[list.indexOf(e)]}`, `${cup.pts[e.kid]} نقطة`]), crewN ? chips(crewN) : null, h('p', 'coins coin', `+${c}`), last ? btn('القائمة', exit, 'hot') : btn(`اللي بعده: ${TRACKS[track + 1].name}`, () => { document.getElementById('hud').hidden = false; cup.i++; launch('cup', cup.i, looks, srcs); }, 'hot')));
  }
  show('results', exit, h('section', 'panel', h('h1', '', crewN ? `${first(list).name} كسب!` : place === 1 ? 'المركز الأول!' : `المركز ${place}`), crewN ? chips(crewN) : null, table(list, e => mode === 'battle' ? [`${e.hits} ضربة`] : [fmt(e.time), 'لفة ' + fmt(e.best)]), h('p', 'coins coin', `+${c}`), row(btn('تاني', () => { document.getElementById('hud').hidden = false; r.again(); }, 'hot'), btn('ماب تاني', () => { document.getElementById('hud').hidden = false; pickTrack(srcs ? 'split' : mode === 'battle' ? 'quick' : mode, looks, srcs); }), srcs ? btn('غيّروا المتسابقين', () => { document.getElementById('hud').hidden = false; couch(); }) : null, btn('القائمة', exit))));
}
function pause() {
  if (!race || !ui.hidden) return; const net_ = race.netRace; race.paused = true; const resume = () => { race.paused = false; ui.hidden = true; ui.replaceChildren(); screen = 'race'; document.activeElement?.blur(); keys.clear(); };
  show('pause', resume, h('section', 'panel', h('h1', '', net_ ? 'السباق مستمر' : 'وقفة'), btn('كمّل', resume, 'hot'), net_ ? null : btn('من الأول', () => race.again()), btn('الإعدادات', () => settings(() => { ui.hidden = true; pause(); })), btn(net_ ? 'اخرج من الروم' : 'القائمة', () => { if (net_) { net.send({ t: 'leave' }); room = null; seat = null; race = null; online(); } else menu(); }, 'back')));
}

// ---------------- settings ----------------
let tab = 'video', pl = 0, dev = null;
/** Drawing of a controller whose buttons light up as they are pressed. */
function padView() {
  const at = [[250, 92], [272, 70], [228, 70], [250, 48], [70, 14], [250, 14], [70, -8], [250, -8], [140, 66], [180, 66], [112, 108], [208, 108], [70, 50], [70, 88], [51, 69], [89, 69]], d = h('div', 'padv');
  d.innerHTML = `<svg viewBox="0 -22 320 176" aria-hidden="true"><path class="bd" d="M62 26h196c34 0 48 40 54 84 5 38-22 52-42 24l-22-30H72l-22 30c-20 28-47 14-42-24 6-44 20-84 54-84z"/>${at.map(([x, y], i) => i < 4 || i > 9 && i < 12 ? `<circle data-b="${i}" cx="${x}" cy="${y}" r="${i > 9 ? 17 : 11}"/>` : i < 8 ? `<rect data-b="${i}" x="${x - 26}" y="${y - 8}" width="52" height="15" rx="6"/>` : i < 10 ? `<rect data-b="${i}" x="${x - 12}" y="${y - 5}" width="24" height="10" rx="5"/>` : `<rect data-b="${i}" x="${x - 9}" y="${y - 9}" width="18" height="18" rx="4"/>`).join('')}<circle class="st" cx="112" cy="108" r="8"/>${at.slice(0, 8).map(([x, y], i) => `<text x="${x}" y="${y + (i < 4 ? 5 : 4)}">${PADN[i]}</text>`).join('')}</svg>`;
  const out = h('p', '', ''), all = [...d.querySelectorAll('[data-b]')], st = d.querySelector('.st'); d.append(out);
  const t = setInterval(() => { if (!d.isConnected) return clearInterval(t); const L = pads(); let hit = null; const on = new Set(); let x = 0, y = 0; for (const p of L) { const s = std(p); s.b.forEach((v, i) => { if (v) { on.add(i); hit = p; } }); if (s.x || s.y) { x = s.x; y = s.y; hit = p; } } for (const e of all) e.classList.toggle('on', on.has(+e.dataset.b)); st.setAttribute('cx', 112 + x * 8); st.setAttribute('cy', 108 - y * 8); const act = [...on].map(i => { const a = ACTIONS.find(([k]) => S.pads[pl][k] === i); return PADN[i] + (a ? ': ' + a[1] : ''); }).join('  ·  '); out.textContent = L.length ? act || (hit ? 'العصاية' : 'دوس أي زرار عشان تجربه') : 'مفيش دراع ظاهر. وصّله ودوس أي زرار فيه.'; }, 33); return d;
}
/** Teaches the game the button order of an unusual controller: ten prompts, one press each. */
function teach(box, done) {
  const names = PADN.slice(0, 10), got = []; let pad = null, armed = false; capturing = true; const p = h('p', 'teach'), draw = () => { p.textContent = `دوس ${names[got.length]}   (${got.length + 1} من ${names.length})`; }; box.replaceChildren(p, h('small', '', 'Esc للإلغاء')); draw();
  const end = () => { clearInterval(t); removeEventListener('keydown', kd, true); capturing = false; done(); }, kd = e => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') end(); }; addEventListener('keydown', kd, true);
  const t = setInterval(() => { if (!box.isConnected) return end(); for (const q of pads()) { if (pad && q.id !== pad.id) continue; const i = q.buttons.findIndex(b => b.pressed); if (i >= 0) { if (armed && !got.includes(i)) { pad = q; got.push(i); armed = false; audio.play('move'); if (got.length === names.length) { const rest = q.buttons.map((_, k) => k).filter(k => !got.includes(k)); S.cal[q.id] = cal[q.id] = [...got, ...rest]; save(); toast('الدراع اتظبط'); return end(); } draw(); } return; } } armed = true; }, 25);
}
function settings(back = menu) {
  const re = () => settings(back), ch = (k, o) => choice(o, S[k], v => { S[k] = v; save(); apply(); }), yn = [[false, 'لأ'], [true, 'أيوه']], slide = k => { const e = Object.assign(h('input'), { type: 'range', min: 0, max: 1, step: 0.05, value: S[k] }); e.oninput = () => { S[k] = +e.value; audio.unlock(); apply(); save(); if (k === 'sfx') audio.play('move'); }; return e; }; let body;
  if (tab === 'video') body = [labelled('الجودة', ch('quality', [[0, 'خفيف'], [1, 'متوسط'], [2, 'عالي']])), labelled('الدقة', ch('scale', [[0.5, '50%'], [0.75, '75%'], [1, '100%']])), labelled('شكل زمان (بكسل)', ch('retro', yn)), labelled('حد الفريمات', ch('cap', [[30, '30'], [60, '60'], [0, 'من غير']])), app ? labelled('VSync (بيتطبق بعد إعادة التشغيل)', choice(yn, S.vsync, v => { S.vsync = v; save(); app.vsync(v); })) : null, labelled('ملء الشاشة', choice(yn, !!document.fullscreenElement, v => { v ? document.documentElement.requestFullscreen() : document.exitFullscreen(); })), labelled('اعرض الفريمات', ch('showFps', yn)), h('small', '', 'الجودة بتتطبق من السباق اللي بعده.')];
  if (tab === 'audio') body = [labelled('المؤثرات', slide('sfx')), labelled('المزيكا', slide('music'))];
  dev ??= pads().length ? 'pads' : 'keys';
  if (tab === 'controls') { const map = dev === 'keys' ? S.keys[pl] : S.pads[pl], nm = dev === 'keys' ? keyName : padName;
    body = [labelled('اللاعب', choice([0, 1, 2, 3].map(i => [i, String(i + 1)]), pl, v => { pl = v; re(); })), labelled('الجهاز', choice([['keys', 'كيبورد'], ['pads', 'دراع']], dev, v => { dev = v; re(); })), dev === 'pads' ? padView() : null, h('div', 'binds', ACTIONS.map(([a, l]) => { const b = h('button', 'bind', h('span', '', l), h('kbd', '', nm(map[a]))); b.onclick = () => capture(b, a); return b; })), h('small', '', dev === 'pads' ? `الدراعات الموصلة: ${pads().map(p => p.id.split('(')[0].trim()).join('، ') || 'مفيش. وصّل الدراع ودوس أي زرار'}. أي كتف ينط ويدرفت، والكتف التاني تيربو. فوق + السلاح بيحدف قدام، وتحت + السلاح ورا.` : 'دوس على أي زرار عشان تغيّره. تيربو + السلاح بيحدف قدام. Esc بيوقف اللعبة.'), btn('رجّع الأصلي', () => { if (dev === 'keys') S.keys[pl] = { ...DEF_KEYS[pl] }; else S.pads[pl] = { ...DEF_PAD }; save(); re(); }, 'sm')]; if (dev === 'pads') { const box = h('div', 'row', btn('الزراير مش مظبوطة؟ علّمني الدراع', () => teach(box, re), 'sm'), pads().some(p => cal[p.id]) ? btn('انسى اللي اتعلمته', () => { for (const p of pads()) { delete cal[p.id]; delete S.cal[p.id]; } save(); re(); }, 'sm') : null); body.push(box); } }
  const capture = (b, a) => { b.lastChild.textContent = '…'; b.classList.add('wait'); capturing = true; let id; const end = () => { capturing = false; removeEventListener('keydown', kd, true); clearInterval(id); re(); }; const set = v => { const t = dev === 'keys' ? S.keys : S.pads, m = { ...t[pl] }, o = Object.keys(m).find(k => m[k] === v); if (o) m[o] = m[a]; m[a] = v; t[pl] = m; save(); end(); };
    const kd = e => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') return end(); if (dev === 'keys') set(e.code); }; addEventListener('keydown', kd, true); let armed = false; id = setInterval(() => { if (dev !== 'pads') return; const d = pads().map(p => std(p).b.findIndex(v => v > 0)).find(i => i >= 0); if (d === undefined) armed = true; else if (armed) set(d); }, 30); };
  show('settings', back, head('الإعدادات'), choice([['video', 'الصورة'], ['audio', 'الصوت'], ['controls', 'التحكم']], tab, v => { tab = v; re(); }), h('section', 'panel', body));
}
let capturing = false;

// ---------------- online ----------------
const net = new Net(); let me = null, room = null, pid = 0, seat = null, pass = '', friendsL = [], chat = [], wantBoards = null;
const ERR = { no_room: 'مفيش روم بالرقم ده', bad_pass: 'الباسورد غلط', full: 'الروم كامل', racing: 'السباق شغال، استنى يخلص', not_ready: 'لسه فيه حد مش جاهز', bad_name: 'الاسم من 3 لـ14 حرف أو رقم أو _', weak_pass: 'الباسورد أقل حاجة 8 حروف', name_taken: 'الاسم ده محجوز', bad_login: 'الاسم أو الباسورد غلط', slow_down: 'محاولات كتير، استنى دقيقة', old_game: 'نسخة اللعبة عندك مختلفة عن السيرفر. حدّث اللعبة أو اعمل ريفرش للصفحة', no_player: 'مفيش لاعب بالرقم ده', full_server: 'السيرفر زحمة، جرب بعد شوية' };
const srv = () => S.server || SERVER || location.origin, wsUrl = () => srv().replace(/\/+$/, '').replace(/^http/, 'ws') + '/ws', token = () => localStorage.getItem('zk.token.' + srv()), look = () => P.looks[0], isLocal = () => /localhost|127\.0\.0\.1/.test(srv());
async function ensure() { if (net.up) return true; try { await net.connect(wsUrl()); if (token()) net.send({ t: 'resume', token: token() }); return true; } catch { return false; } }
async function online() {
  attract(); if (!net.up) { show('online', menu, head('أونلاين'), h('section', 'panel', h('p', '', 'بنتصل بالسيرفر…'))); if (!(await ensure())) { if (screen !== 'online') return; return show('online', menu, head('أونلاين'), h('section', 'panel', h('h2', '', 'السيرفر مش بيرد'), h('p', '', srv()), btn('جرب تاني', online, 'hot'), serverBox())); } if (screen !== 'online') return; }
  if (room) return lobby(); net.send({ t: 'friends' }); const q = new URLSearchParams(location.hash.slice(1)), id = field('رقم الروم', q.get('room') || '', { maxLength: 5, className: 'code', dir: 'ltr' }), pw = field('الباسورد', '', { dir: 'ltr' }), np = field('باسورد الروم', pass || Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''), { dir: 'ltr' }), nm = field('اسمك', P.name, { maxLength: 14 }); nm.oninput = () => { P.name = nm.value; save(); };
  const base = () => ({ name: P.name, ...look() }), join = () => { pass = pw.value; net.send({ t: 'join', id: id.value, pass: pw.value, ...base() }); }; id.onkeydown = pw.onkeydown = e => { if (e.key === 'Enter') join(); };
  show('online', () => { net.close(); me = null; menu(); }, head('أونلاين', isLocal() ? 'متصل بسيرفر على جهازك' : 'متصل'), isLocal() ? h('p', 'warn', 'السيرفر ده على جهازك إنت، فصحابك من شبكة تانية مش هيشوفوه. شوف «السيرفر» تحت.') : null, h('div', 'cols',
    h('section', 'panel', h('h2', '', 'العب دلوقتي'), me ? h('p', '', `أهلًا ${me.name}`) : labelled('اسمك', nm), btn('مباراة سريعة', () => net.send({ t: 'quick', ...base() }), 'hot'), btn('غيّر المتسابق', () => pickRacer(1, online, { garage: true, back: online })), h('h2', '', 'ادخل روم'), row(id, pw), btn('ادخل', join), h('h2', '', 'اعمل روم'), row(np, btn('اعمل روم', () => { pass = np.value; net.send({ t: 'create', pass, opts: { bots: 4 }, ...base() }); }))),
    h('section', 'panel', account()), h('section', 'panel', serverBox())));
}
function account() {
  if (me) { const id = field('ZK-XXXXXX', '', { maxLength: 9, dir: 'ltr' }), s = me.stats; return [h('h2', '', me.name), h('p', '', 'رقمك ', h('kbd', '', me.id)), h('p', '', `${s.races} سباق  ·  ${s.wins} فوز  ·  ${s.points} نقطة`), h('h2', '', 'صحابك'), h('ul', 'friends', friendsL.length ? friendsL.map(f => h('li', f.on ? 'on' : '', h('span', '', f.name), h('small', '', f.mutual ? f.on ? 'أونلاين' : 'مش موجود' : 'لسه مضافكش'), room && f.on ? btn('اعزم', () => { net.send({ t: 'invite', id: f.id }); toast('العزومة اتبعتت'); }, 'sm') : null, btn('شيل', () => net.send({ t: 'friend', id: f.id, del: true }), 'sm back'))) : h('li', '', 'ضيف صاحبك برقمه، وهو يضيفك كمان عشان تقدروا تتعازموا.')), row(id, btn('ضيف', () => net.send({ t: 'friend', id: id.value }), 'sm')), btn('خروج من الحساب', () => { net.send({ t: 'logout', token: token() }); localStorage.removeItem('zk.token.' + srv()); }, 'sm back')]; }
  const n = field('اسم المستخدم', '', { maxLength: 14, autocomplete: 'username' }), p = field('الباسورد', '', { type: 'password', maxLength: 72, autocomplete: 'current-password' }); return [h('h2', '', 'حسابك'), h('p', '', 'الحساب بيحفظ نتايجك وصحابك. وتقدر تلعب من غيره كضيف.'), labelled('الاسم', n), labelled('الباسورد', p), row(btn('دخول', () => net.send({ t: 'login', name: n.value, pass: p.value })), btn('حساب جديد', () => net.send({ t: 'register', name: n.value, pass: p.value }))), location.protocol === 'http:' && !isLocal() ? h('small', '', 'الاتصال ده مش مشفّر، متستخدمش باسورد بتستعمله في مكان تاني.') : null];
}
function serverBox() {
  const a = field('https://…', S.server, { maxLength: 120, dir: 'ltr' }), out = h('div', 'lan'); return [h('h2', '', 'السيرفر'), h('p', '', 'عشان تلعب مع حد في مدينة تانية لازم سيرفر على الإنترنت. الخطوات في ملف DEPLOY.md. حط عنوانه هنا عند كل اللاعيبة.'), row(a, btn('اتصل', () => { const v = a.value.trim(); if (v && !/^https?:\/\/[^\s/]+/.test(v)) return toast('العنوان لازم يبدأ بـ http أو https'); S.server = v.replace(/\/+$/, ''); save(); net.close(); me = null; room = null; online(); }, 'sm')),
    app ? btn('افتح جهازي لنفس الشبكة', async () => { const u = await app.lan(); out.textContent = u.length ? 'خلي صحابك على نفس الواي فاي يكتبوا: ' + u.join('  أو  ') : 'مفيش شبكة'; }, 'sm') : null, out];
}
function lobby() {
  attract(); const host = room.host === pid, mine = room.players.find(p => p.pid === pid); if (!mine) return; const o = room.opts, up = d => net.send({ t: 'opts', opts: d }), ci = field('اكتب رسالة', chat.draft || '', { maxLength: 120, className: 'chatin' }); ci.oninput = () => { chat.draft = ci.value; }; ci.onkeydown = e => { if (e.key === 'Enter' && ci.value.trim()) { chat.draft = ''; net.send({ t: 'chat', s: ci.value }); ci.value = ''; } }; const typing = document.activeElement?.classList.contains('chatin');
  const invite = () => { const t = `زوبعة كارت\nالسيرفر: ${srv()}\nالروم: ${room.id}${room.locked ? `\nالباسورد: ${pass}` : ''}`; navigator.clipboard.writeText(t).then(() => toast('الدعوة اتنسخت، ابعتها لصاحبك'), () => toast(t)); }, ro = (l, opts, v, k) => labelled(l, host ? choice(opts, v, x => up({ [k]: x })) : h('b', '', opts.find(q => q[0] === v)?.[1] ?? String(v)));
  show('lobby', () => { net.send({ t: 'leave' }); room = null; seat = null; chat = []; online(); }, head(room.pub ? 'مباراة عامة' : 'الروم بتاعك'), h('div', 'cols',
    h('section', 'panel', h('div', 'ticket', h('span', '', 'رقم الروم'), h('strong', '', room.id), room.locked ? h('span', '', 'الباسورد ', h('kbd', '', pass || '؟')) : null, btn('انسخ الدعوة', invite, 'sm')), room.auto ? h('p', 'warn', `السباق هيبدأ لوحده خلال ${room.auto} ثانية`) : null, h('ul', 'players', room.players.map(p => h('li', p.ready || p.pid === room.host ? 'ready' : '', face(p.char), h('span', '', p.name + (p.pid === pid ? ' (إنت)' : '')), h('small', '', `${CHARS[p.char].name} · ${p.pts} نقطة`), h('em', '', p.pid === room.host ? 'المضيف' : p.ready ? 'جاهز' : 'لسه')))),
      row(host ? btn('ابدأ السباق', () => net.send({ t: 'start' }), 'hot') : btn(mine.ready ? 'مش جاهز' : 'جاهز', () => net.send({ t: 'set', ready: !mine.ready }), 'hot'), btn('غيّر المتسابق', () => pickRacer(1, () => { net.send({ t: 'set', ...look() }); lobby(); }, { garage: true, back: lobby })))),
    h('section', 'panel', h('div', 'cards mini', TRACKS.map((_, i) => { const c = card(i, i === o.track, () => up({ track: i })); c.disabled = !host; return c; })), ro('السرعة', CLASSES.map((c, i) => [i, c.name]), o.cls, 'cls'), ro('اللفات', [1, 2, 3, 5].map(i => [i, String(i)]), o.laps, 'laps'), ro('عربيات الكمبيوتر', [0, 2, 4, 7].map(i => [i, String(i)]), o.bots, 'bots'), ro('الصعوبة', [[0, 'سهل'], [1, 'متوسط'], [2, 'صعب']], o.diff, 'diff'), ro('الأسلحة', [[true, 'أيوه'], [false, 'لأ']], o.items, 'items')),
    h('section', 'panel', h('div', 'chat', chat.map(c => h('p', '', h('b', '', c.name + ': '), c.s))), ci, me ? account().slice(3, 5) : null))); const cb = ui.querySelector('.chat'); cb.scrollTop = 1e6; if (typing) { ci.focus(); ci.setSelectionRange(99, 99); }
}
const inLobby = () => screen === 'lobby' || screen === 'online';
net.on('auth', m => { me = m.user; if (m.token) { localStorage.setItem('zk.token.' + srv(), m.token); toast('أهلًا ' + me.name); } net.send({ t: 'friends' }); if (screen === 'online') online(); }).on('noauth', () => { me = null; friendsL = []; if (screen === 'online') online(); })
  .on('err', m => { toast(ERR[m.c] || 'حصلت مشكلة'); audio.play('backfire'); if (seat && !room) { seat = null; if (race) { race = null; online(); } } }).on('joined', m => { pid = m.you; seat = { seat: m.seat, id: m.id }; chat = race ? chat : []; }).on('room', m => { const first = !room; room = m; if (m.state === 'lobby' && !race && (first || screen === 'lobby') && screen !== 'results') lobby(); })
  .on('friends', m => { friendsL = m.list; me = m.me; if (screen === 'lobby') lobby(); else if (screen === 'online' && !['INPUT'].includes(document.activeElement?.tagName)) online_(); else if (screen === 'online') online_(true); })
  .on('invite', m => toast(`${m.from} بيعزمك على روم ${m.id}`, ['ادخل', async () => { if (race && !race.netRace) menu(); if (!room) net.send({ t: 'join', id: m.id, name: P.name, ...look() }); }]))
  .on('chat', m => { chat.push(m); chat.length > 60 && chat.shift(); if (screen === 'lobby') lobby(); else if (race) toast(`${m.name}: ${m.s}`); }).on('left', m => { if (race || inLobby()) toast(m.quit ? `${m.name} خرج` : `${m.name} الاتصال قطع عنده`); }).on('back', m => toast(`${m.name} رجع`))
  .on('start', m => { if (net.ver !== RULES) { net.send({ t: 'leave' }); room = seat = null; toast(ERR.old_game); online(); return; } audio.unlock(); setShow(null); const nr = new NetRace(net, m, pid); document.getElementById('hud').hidden = false; go(new Race(stage, { world: nr.world, net: nr, netRace: true, mode: 'online', views: [{ kid: (nr.me || nr.world.karts[0]).kid, src: soloSrc() }] })); if (nr.live) race.live(); setTimeout(() => net.send({ t: 'loaded' }), 100); })
  .on('go', () => { if (race?.netRace) { race.net.live = true; race.live(); } }).on('st', m => { race?.netRace && race.net.state(m); }).on('ev', m => { race?.netRace && race.net.world.applyEvent(m.ev); })
  .on('results', m => { if (!race?.netRace) return; const place = m.list.findIndex(e => e.pid === pid) + 1, c = reward(place || 8); race = null; document.getElementById('hud').hidden = true; audio.setEngines(0); audio.music('menu'); const f = () => { document.getElementById('hud').hidden = false; lobby(); }; show('results', f, h('section', 'panel', h('h1', '', place === 1 ? 'المركز الأول!' : `المركز ${place}`), table(m.list.map(e => ({ ...e, me: e.pid === pid })), e => [e.time ? fmt(e.time) : 'ماكملش', `+${e.time ? e.pts : 0}`]), h('p', 'coins coin', `+${c}`), btn('ارجع للروم', f, 'hot'))); })
  .on('boards', m => wantBoards?.(m)).on('down', dropped);
const online_ = keep => { const a = ui.querySelectorAll('.cols > .panel')[1]; if (a) a.replaceChildren(...account().flat().filter(Boolean)); };
async function dropped() {
  const s = seat; me = null; if (!room && !race?.netRace) { if (screen === 'online') online(); return; } room = null; if (!race?.netRace) { seat = null; toast('الاتصال قطع'); if (inLobby()) online(); return; }
  race.views[0].msg('الاتصال قطع، بنحاول نرجّعك…', 1e9); race.net.live = false; for (let i = 0; i < 8 && race?.netRace; i++) { if (await ensure()) { net.send({ t: 'join', ...s }); return; } await new Promise(r => setTimeout(r, 1500)); } toast('ماقدرناش نرجع للسباق'); seat = null; if (race) { race = null; online(); }
}

// ---------------- leaderboards ----------------
let bt = 0;
async function boards() {
  attract(); const local = h('section', 'panel', h('h2', '', 'أرقامك على الجهاز'), table(TRACKS.map(t => ({ name: t.name, r: P.trial[t.id + '-' + opt.cls] })), e => [fmt(e.r?.time), 'لفة ' + fmt(e.r?.best)]), h('p', '', `${P.races} سباق  ·  ${P.wins} فوز`)), on = h('section', 'panel', h('p', '', 'بنتصل…')), draw = m => { on.replaceChildren(h('h2', '', 'أحسن لفات أونلاين'), choice(TRACKS.map((t, i) => [i, t.name]), bt, v => { bt = v; ask(); }), m.best.length ? table(m.best, e => [CHARS[e.char].name, fmt(e.time)]) : h('p', '', 'لسه محدش سجل هنا. العب أونلاين بحساب وخد أول مركز.'), h('h2', '', 'أكتر نقط'), m.top.length ? table(m.top, e => [`${e.wins} فوز`, `${e.points} نقطة`]) : h('p', '', 'القايمة فاضية.')); }, ask = () => net.send({ t: 'boards', key: TRACKS[bt].id + '-' + opt.cls }); wantBoards = m => { if (screen === 'boards') draw(m); };
  show('boards', menu, head('المتصدرين', 'سرعة ' + CLASSES[opt.cls].name), h('div', 'cols', local, on)); if (await ensure()) ask(); else on.replaceChildren(h('p', '', 'السيرفر مش بيرد دلوقتي.'));
}

// ---------------- menu navigation with arrows or a gamepad ----------------
function nav(dx, dy) {
  const all = [...ui.querySelectorAll('button:not(:disabled),input')].filter(e => e.offsetParent), c = document.activeElement; if (!all.includes(c)) { all[0]?.focus(); return; } const a = c.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2; let best = null, bd = 1e9;
  for (const e of all) { if (e === c) continue; const b = e.getBoundingClientRect(), x = b.x + b.width / 2 - ax, y = b.y + b.height / 2 - ay, f = x * dx + y * dy; if (f < 4) continue; const s = Math.abs(dx ? y : x), d = f + s * 2.5; if (d < bd) { bd = d; best = e; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); audio.play('move'); }
}
addEventListener('keydown', e => {
  audio.unlock(); if (capturing) return; const inp = e.target.tagName === 'INPUT'; if (screen === 'couch' && !ui.hidden && !e.repeat && crewKey(e.code)) { e.preventDefault(); return; } if (e.code === 'Escape') { if (race && ui.hidden) return pause(); if (!ui.hidden && backTo) { audio.play('back'); backTo(); } return; } if (ui.hidden) return;
  const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code]; if (d && !(inp && d[0])) { e.preventDefault(); nav(...d); }
}); addEventListener('pointerdown', audio.unlock);
const held = {}; setInterval(() => { for (const p of pads()) { const q = std(p), { x, y } = q, b = i => q.b[i] > 0, ps = isPS(p), st = { l: x < -0.6 || b(14), r: x > 0.6 || b(15), u: y > 0.5 || b(12), d: y < -0.5 || b(13), a: b(0) || (ps && b(1)), b: ps ? b(3) || b(2) : b(1), s: b(9) }; const o = held[p.index] || {}; for (const k in st) { const t = performance.now(); if (st[k] && (!o[k] || ('lrud'.includes(k) && t > o[k]))) { o[k] = t + (o[k] ? 130 : 380); if (capturing) continue; if (screen === 'couch' && !ui.hidden) { crewPress('p' + p.index, k); continue; } if (ui.hidden) { if (k === 's') pause(); } else if (k === 'a') { const e = document.activeElement; if (ui.contains(e)) e.click(); else nav(0, 1); } else if (k === 'b' || (k === 's' && screen === 'pause')) backTo?.(); else if (k !== 's') nav({ l: -1, r: 1 }[k] || 0, { u: -1, d: 1 }[k] || 0); } else if (!st[k]) o[k] = 0; } held[p.index] = o; } }, 16);
document.addEventListener('visibilitychange', () => { if (document.hidden && race && !race.netRace) pause(); });

apply(); if (app) app.vsync(S.vsync); document.fonts.load('34px Lalezar', 'زوبعة').catch(() => {}).finally(() => { document.getElementById('boot').remove(); if (location.hash.includes('room=')) online(); else menu(); });
window.__zk = { stage, get race() { return race; }, get room() { return room; }, net, P, S, opt, launch, menu };
