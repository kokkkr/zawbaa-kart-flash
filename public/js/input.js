// Keyboard and gamepad input with separate, remappable bindings for each local player.
import { noInput } from './world.js';
export const ACTIONS = [['left', 'شمال'], ['right', 'يمين'], ['gas', 'بنزين'], ['brake', 'فرامل / رجوع'], ['hop', 'نط / درفت'], ['turbo', 'تيربو'], ['item', 'استخدام السلاح'], ['back', 'بص ورا'], ['view', 'قرب / بعد الكاميرا'], ['map', 'الخريطة / العداد']];
export const DEF_KEYS = [
  { left: 'KeyA', right: 'KeyD', gas: 'KeyW', brake: 'KeyS', hop: 'Space', turbo: 'ShiftLeft', item: 'KeyE', back: 'KeyQ', view: 'KeyC', map: 'KeyV' },
  { left: 'ArrowLeft', right: 'ArrowRight', gas: 'ArrowUp', brake: 'ArrowDown', hop: 'ShiftRight', turbo: 'ControlRight', item: 'Enter', back: 'Slash', view: 'none', map: 'none' },
  { left: 'KeyJ', right: 'KeyL', gas: 'KeyI', brake: 'KeyK', hop: 'KeyU', turbo: 'KeyO', item: 'KeyP', back: 'KeyM', view: 'none', map: 'none' },
  { left: 'Numpad4', right: 'Numpad6', gas: 'Numpad8', brake: 'Numpad5', hop: 'Numpad0', turbo: 'NumpadAdd', item: 'NumpadEnter', back: 'NumpadDecimal', view: 'none', map: 'none' },
];
// Standard layout numbers: 0 A/Cross, 1 B/Circle, 2 X/Square, 3 Y/Triangle, 4 L1, 5 R1, 6 L2, 7 R2, 12-15 d-pad
// Classic kart layout: cross gas, square brake, circle weapon, either shoulder hops and the other one fires the turbo.
export const DEF_PAD = { left: 14, right: 15, gas: 0, brake: 2, item: 1, hop: 5, turbo: 4, back: 7, view: 6, map: 3 };
export const PADN = ['✕', '◯', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', '↑', '↓', '←', '→', 'Home'];
const XBN = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'];
/** Button name as printed on that controller. */
export const padName = (i, xbox) => i === 'none' ? '—' : (xbox && XBN[i]) || (PADN[i] ?? 'زر ' + i);
/** Gives action a to button or key v; whatever was there takes a's old place, so nothing is lost by accident. */
export function assign(map, a, v) { const o = v !== 'none' && Object.keys(map).find(k => map[k] === v); if (o && o !== a) map[o] = map[a]; map[a] = v; }
export const keyName = c => ({ Space: 'مسافة', ShiftLeft: 'Shift شمال', ShiftRight: 'Shift يمين', ControlLeft: 'Ctrl شمال', ControlRight: 'Ctrl يمين', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Slash: '/', NumpadAdd: 'Num +', NumpadEnter: 'Num Enter', NumpadDecimal: 'Num .', none: '—' }[c] || c.replace('Key', '').replace('Digit', '').replace('Numpad', 'Num '));

export const keys = new Set();
let latch = new Set();            // keys tapped between two physics steps still count
addEventListener('keydown', e => { if (e.target.closest?.('input')) return; keys.add(e.code); latch.add(e.code); if (document.body.classList.contains('racing') && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Slash'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); latch.clear(); });
export const clearLatch = () => latch.clear();
// Many USB adapters report buttons in their own order. Each row lists the raw number of: cross circle square triangle L1 R1 L2 R2 select start L3 R3
const PROFILES = [[/0810.*(0001|0003)/i, [2, 1, 3, 0, 6, 7, 4, 5, 8, 9, 10, 11]]], GENERIC = [2, 1, 3, 0, 4, 5, 6, 7, 8, 9, 10, 11];
/** Orders taught by the player in the settings, by controller id. */
export const cal = {};
export const isPS = p => p.mapping !== 'standard' || /054c|playstation|dualshock|dualsense/i.test(p.id);
/** Any controller read as if it had the standard layout: b[0..16] pressure, left stick x/y (up positive), right stick up/down. */
export function std(p) {
  const m = cal[p.id] || (p.mapping === 'standard' ? null : (PROFILES.find(q => q[0].test(p.id)) || [0, GENERIC])[1]), b = Array.from({ length: 17 }, (_, i) => btn(p, m && i < 12 ? m[i] : i)); let hx = 0, hy = 0;
  if (p.mapping !== 'standard' && p.axes.length > 9) { const h = HAT.find(q => Math.abs(q[0] - p.axes[9]) < 0.08); if (h) { hx = h[1]; hy = h[2]; } }
  if (hy > 0) b[12] = 1; if (hy < 0) b[13] = 1; if (hx < 0) b[14] = 1; if (hx > 0) b[15] = 1; const ry = p.mapping === 'standard' ? 3 : /0810/.test(p.id) ? 2 : 5;
  return { b, x: Math.abs(p.axes[0]) > 0.18 ? p.axes[0] : 0, y: Math.abs(p.axes[1]) > 0.5 ? -p.axes[1] : 0, ry: Math.abs(p.axes[ry] || 0) > 0.6 ? -p.axes[ry] : 0 };
}
export const pads = () => [...navigator.getGamepads()].filter(p => p && p.connected);
const btn = (p, i) => { const b = p.buttons[i]; return b ? (b.value > 0.35 || b.pressed ? Math.max(b.value, 0.5) : 0) : 0; };
const HAT = [[-1, 0, 1], [-0.714, 1, 1], [-0.428, 1, 0], [-0.143, 1, -1], [0.143, 0, -1], [0.428, -1, -1], [0.714, -1, 0], [1, -1, 1]]; // hat axis on generic pads
/** src: {keys: [bindings...], pad: index | 'any' | null, maps}: maps has one layout per controller, in the order they are plugged in. */
export function read(src) {
  const i = noInput(), dn = a => src.keys.some(m => keys.has(m[a]) || latch.has(m[a]));
  i.steer = (dn('right') ? 1 : 0) - (dn('left') ? 1 : 0); i.gas = dn('gas') ? 1 : 0; i.brake = dn('brake') ? 1 : 0; for (const a of ['hop', 'turbo', 'item', 'back', 'view', 'map']) i[a] = dn(a); i.up = i.turbo;
  const all = src.pad == null ? [] : pads(); for (const [n, p] of all.entries()) { if (src.pad !== 'any' && p.index !== src.pad) continue;
    const m = src.maps[n] || src.maps[0], s = std(p), on = a => s.b[m[a]] > 0; if (s.x) i.steer = Math.sign(s.x) * Math.abs(s.x) ** 1.3; if (on('left')) i.steer = -1; if (on('right')) i.steer = 1;
    if (on('gas') || s.ry > 0) i.gas = 1; if (on('brake') || s.ry < 0) i.brake = 1; for (const a of ['item', 'back', 'view', 'map']) if (on(a)) i[a] = true; if (s.b[12] || s.y > 0) i.up = true; if (s.b[13] || s.y < 0) i.down = true;
    if (!(m.hop > 3 && m.hop < 8 && m.turbo > 3 && m.turbo < 8)) { if (on('hop')) i.hop = true; if (on('turbo')) i.turbo = true; continue; }   // moved off the shoulders: each button does only its own job
    // whichever shoulder goes down first hops and holds the slide; the other one is the turbo until both are up
    const h = (src.sh ||= {}), A = on('hop'), B = on('turbo'), k = p.index; if (!A && !B) h[k] = null; else if (!h[k]) h[k] = A ? 'hop' : 'turbo'; if (h[k] && h[k] !== 'up' && !on(h[k])) h[k] = 'up';
    if (h[k] === 'hop' || h[k] === 'turbo') { i.hop = true; if (A && B) i.turbo = true; }
  }
  return i;
}
export function rumble(idx, strong, ms) { for (const p of idx == null ? [] : pads()) if (idx === 'any' || p.index === idx) p.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.7 }).catch(() => {}); }
