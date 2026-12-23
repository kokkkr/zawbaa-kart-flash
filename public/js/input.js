// Keyboard and gamepad input with separate, remappable bindings for each local player.
import { noInput } from './world.js';
export const ACTIONS = [['left', 'شمال'], ['right', 'يمين'], ['gas', 'بنزين'], ['brake', 'فرامل / رجوع'], ['hop', 'نط / درفت'], ['turbo', 'تيربو'], ['item', 'استخدام السلاح'], ['back', 'بص ورا']];
export const DEF_KEYS = [
  { left: 'KeyA', right: 'KeyD', gas: 'KeyW', brake: 'KeyS', hop: 'Space', turbo: 'ShiftLeft', item: 'KeyE', back: 'KeyQ' },
  { left: 'ArrowLeft', right: 'ArrowRight', gas: 'ArrowUp', brake: 'ArrowDown', hop: 'ShiftRight', turbo: 'ControlRight', item: 'Enter', back: 'Slash' },
  { left: 'KeyJ', right: 'KeyL', gas: 'KeyI', brake: 'KeyK', hop: 'KeyU', turbo: 'KeyO', item: 'KeyP', back: 'KeyM' },
  { left: 'Numpad4', right: 'Numpad6', gas: 'Numpad8', brake: 'Numpad5', hop: 'Numpad0', turbo: 'NumpadAdd', item: 'NumpadEnter', back: 'NumpadDecimal' },
];
// Standard layout numbers: 0 A/Cross, 1 B/Circle, 2 X/Square, 3 Y/Triangle, 4 L1, 5 R1, 6 L2, 7 R2, 12-15 d-pad
export const DEF_PAD = { left: 14, right: 15, gas: 0, brake: 2, hop: 5, turbo: 4, item: 1, back: 3 };
const PADN = ['A ✕', 'B ◯', 'X ▢', 'Y △', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', '↑', '↓', '←', '→', 'Home'];
export const padName = i => PADN[i] ?? 'زر ' + i;
export const keyName = c => ({ Space: 'مسافة', ShiftLeft: 'Shift شمال', ShiftRight: 'Shift يمين', ControlLeft: 'Ctrl شمال', ControlRight: 'Ctrl يمين', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Slash: '/', NumpadAdd: 'Num +', NumpadEnter: 'Num Enter', NumpadDecimal: 'Num .' }[c] || c.replace('Key', '').replace('Digit', '').replace('Numpad', 'Num '));

export const keys = new Set();
let latch = new Set();            // keys tapped between two physics steps still count
addEventListener('keydown', e => { if (e.target.closest?.('input')) return; keys.add(e.code); latch.add(e.code); if (document.body.classList.contains('racing') && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Slash'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); latch.clear(); });
export const clearLatch = () => latch.clear();
export const pads = () => [...navigator.getGamepads()].filter(p => p && p.connected);
const btn = (p, i) => { const b = p.buttons[i]; return b ? (b.value > 0.35 || b.pressed ? Math.max(b.value, 0.5) : 0) : 0; };
const HAT = [[-1, 0, 1], [-0.714, 1, 1], [-0.428, 1, 0], [-0.143, 1, -1], [0.143, 0, -1], [0.428, -1, -1], [0.714, -1, 0], [1, -1, 1]]; // hat axis on generic pads
export function stick(p) {
  let x = Math.abs(p.axes[0]) > 0.18 ? p.axes[0] : 0, y = Math.abs(p.axes[1]) > 0.5 ? -p.axes[1] : 0;
  if (p.mapping !== 'standard' && p.axes.length > 9) { const h = HAT.find(q => Math.abs(q[0] - p.axes[9]) < 0.08); if (h) { x = x || h[1]; y = y || h[2]; } }
  return [x, y];
}
/** sources: {keys:[bindings...], pad:index|null, padMap} */
export function read(src) {
  const i = noInput(), dn = a => src.keys.some(m => keys.has(m[a]) || latch.has(m[a]));
  i.steer = (dn('right') ? 1 : 0) - (dn('left') ? 1 : 0); i.gas = dn('gas') ? 1 : 0; i.brake = dn('brake') ? 1 : 0; for (const a of ['hop', 'turbo', 'item', 'back']) i[a] = dn(a);
  const p = src.pad == null ? null : navigator.getGamepads()[src.pad];
  if (p && p.connected) {
    const m = src.padMap, [x] = stick(p), on = a => btn(p, m[a]) > 0; if (x) i.steer = Math.sign(x) * Math.abs(x) ** 1.3; if (on('left')) i.steer = -1; if (on('right')) i.steer = 1;
    if (on('gas') || (m.gas === 0 && btn(p, 7))) i.gas = 1; if (on('brake') || (m.gas === 0 && btn(p, 6))) i.brake = 1; for (const a of ['hop', 'turbo', 'item', 'back']) if (on(a)) i[a] = true;
  }
  return i;
}
export function rumble(idx, strong, ms) { const p = idx == null ? null : navigator.getGamepads()[idx]; p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.7 }).catch(() => {}); }
