// The winners' podium: racers out of their karts, standing on their own feet, each with a celebration nobody else has.
import * as T from 'three';
import { Builder, bust, skinM, shiny } from './models.js';
import * as audio from './audio.js';

const S = Math.sin, C = Math.cos, PI = Math.PI, W = 5.45;                 // W: one sway every two beats of the menu tune
const cl = v => Math.min(1, Math.max(0, v)), ease = (t, a, b) => { const u = cl((t - a) / (b - a)); return u * u * (3 - 2 * u); }, hopY = (t, a, b, h) => { const u = (t - a) / (b - a); return u > 0 && u < 1 ? 4 * h * u * (1 - u) : 0; };
const GOLD = [0xffd23f, 0xfff0a8, 0xffa92e], PARTY = [0xe63946, 0xffd23f, 0x2ed8c3, 0xc98bff, 0xffffff, 0x9be15d], ROSE = [0xe63960, 0xff8fb0, 0xc41f48], DUST = [0xe8dcc8, 0xcdb89a, 0xffffff];
const geos = {}, geo = (k, f) => geos[k] ||= (() => { const b = new Builder(true); f(b); return b.geo(); })();

// suit, trim, skin or glove, shoes, width of the body
const RIG = [
  [0x2167c4, 0xffc93c, 0xfff3d8, 0xc22a2f, 1], [0x18a7b5, 0xfff0d0, 0xf2c98c, 0x8a4a22, 1], [0x4a1c85, 0xf0b91f, 0xe9fff6, 0xf0b91f, 1], [0x6b3fc4, 0xc9f2ff, 0xfff6ea, 0xff8fc0, 1.05], [0x1d7f96, 0x25d0c8, 0xf2784b, 0xffc93c, 1],
  [0x5a3520, 0xf5d79a, 0x6e4a2e, 0x2b1a10, 1], [0xc22a2f, 0xe9e2d2, 0x2b2535, 0x2b2535, 1.2], [0x2f9e6e, 0x7df0b4, 0xfff6ea, 0x8e2a4c, 1], [0x6b7f2a, 0xffe14d, 0xb99a74, 0xe8792f, 1],
];

const PROPS = {
  spikes: b => { b.ball(0x6b4430, 0.62, [0, 0, 0], 1, 12, 9); for (let i = 0; i < 46; i++) { const y = 1 - (i + 0.5) / 23, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = new T.Vector3(C(a) * r, y, S(a) * r), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d)); b.cone(i % 3 ? 0x8a5a3c : 0xf2c98c, 0.13, 0.5, d.multiplyScalar(0.74).toArray(), [e.x, e.y, e.z], 5); } },
  stick: b => { b.cyl(0x9a5a2c, 0.045, 0.045, 1.9, [0, 0, 0], [0, 0, PI / 2], 7); for (const s of [-1, 1]) b.cyl(0xffc93c, 0.058, 0.058, 0.22, [s * 0.84, 0, 0], [0, 0, PI / 2], 8); },
  shellL: b => b.ball(0x1fae93, 0.5, [0.3, -0.3, 0], [0.62, 1.25, 0.24], 12, 8).tube(0xf0b91f, [[0.02, 0.2, 0.05], [0.42, -0.1, 0.12], [0.34, -0.85, 0.04]], 0.03, 10),
  wing: b => b.ball(0xffe9a0, 0.6, [0.62, 0, 0], [1.15, 0.42, 0.03], 12, 6).tube(0xf0b91f, [[0, 0, 0.02], [0.6, 0.12, 0.03], [1.25, 0, 0.02]], 0.025, 8),
  tutu: b => { for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2; b.ball(i % 2 ? 0xff9ac8 : 0xffd3e6, 0.2, [S(a) * 0.48, (i % 2) * 0.05, C(a) * 0.48], [1, 0.3, 1.5], 7, 5, [0, a, 0]); } b.torus(0xc9f2ff, 0.33, 0.06, [0, 0.05, 0], [PI / 2, 0, 0]); },
  tentacle: b => { b.tube(0xf2784b, [[0, 0, 0], [0.35, 0.1, -0.08], [0.68, 0.42, -0.04], [0.72, 0.8, 0.04], [0.5, 1, 0.08]], 0.085, 14); for (let i = 0; i < 4; i++) b.ball(0xffd0b0, 0.05, [0.32 + i * 0.12, 0.14 + i * i * 0.07, 0.05], 1, 6, 4); },
  bar: b => { b.cyl(0xc9d1de, 0.045, 0.045, 2.7, [0, 0, 0], [0, 0, PI / 2], 8); for (const s of [-1, 1]) for (const [x, r, c] of [[0.92, 0.46, 0x2b2535], [1.06, 0.38, 0xe63946], [1.18, 0.28, 0xffc93c]]) b.cyl(c, r, r, 0.12, [s * x, 0, 0], [0, 0, PI / 2], 18); },
  cane: b => b.tube(0x8a4a22, [[0, -0.75, 0], [0, 0.05, 0], [0.02, 0.2, 0], [0.12, 0.27, 0], [0.22, 0.17, 0]], 0.04, 14).ball(0x23272f, 0.055, [0, -0.77, 0], 1, 7, 5),
  mound: b => { for (const [x, z, r] of [[0, 0, 0.42], [0.3, 0.12, 0.24], [-0.28, 0.16, 0.26], [0.05, -0.3, 0.22]]) b.rock(0x8a5a34, r, [x, 0, z], [1, 0.6, 1]); },
  cup: b => b.lathe(0xffc93c, [[0, 0.02], [0.24, 0], [0.24, 0.08], [0.08, 0.14], [0.06, 0.3], [0.2, 0.4], [0.32, 0.62], [0.35, 0.9], [0.3, 0.9], [0.26, 0.62], [0, 0.5]], [0, 0, 0], [0, 0, 0], 1, 18).torus(0xffe08a, 0.33, 0.03, [0, 0.9, 0], [PI / 2, 0, 0]).torus(0xffc93c, 0.16, 0.035, [0.38, 0.68, 0], [0, 0, -PI / 2], PI).torus(0xffc93c, 0.16, 0.035, [-0.38, 0.68, 0], [0, 0, PI / 2], PI).ball(0xe63946, 0.07, [0, 0.62, 0.31], 1, 8, 6),
  juggle: b => { b.ball(0xffffff, 0.15, [0, 0, 0], 1, 12, 9); },
};

/** One racer standing up. Moves set the joints from scratch every frame, so any pose can follow any other. */
class Dancer {
  constructor(look, party) {
    this.char = look.char; const [suit, trim, skin, shoe, B] = RIG[look.char], g = () => new T.Group(), id = look.char, m = (k, f, mat = skinM) => new T.Mesh(geo(k + id, f), mat); this.party = party; this.B = B; this.props = {}; this.last = -1; this.t = 0;
    this.root = g(); this.pos = g(); this.flip = g(); this.hips = g(); this.root.add(this.pos); this.pos.add(this.flip); this.flip.add(this.hips); const { head, torso } = bust(look.char, look.hat); this.head = head; this.chest = g(); torso.position.y = 0.2; head.position.y = 0.64; this.chest.add(torso, head); this.hips.add(this.chest);
    this.limbs = [1, -1].map(s => {
      const sh = g(), el = g(), hip = g(), kn = g(), hand = g(); sh.position.set(s * 0.29 * B, 0.54, 0); el.position.y = -0.3; hand.position.y = -0.36; hip.position.set(s * 0.15 * B, 0.03, 0); kn.position.y = -0.24;
      sh.add(m('ua', b => b.cyl(suit, 0.105 * B, 0.09, 0.3, [0, -0.15, 0], [0, 0, 0], 10).ball(suit, 0.115 * B, [0, 0, 0], 1, 10, 7).ball(suit, 0.09, [0, -0.3, 0], 1, 9, 6)), el); el.add(m('fa', b => { b.cyl(suit, 0.09, 0.08, 0.24, [0, -0.12, 0], [0, 0, 0], 10).cyl(trim, 0.105, 0.105, 0.07, [0, -0.24, 0], [0, 0, 0], 10).ball(skin, 0.12, [0, -0.36, 0], [1, 1.1, 0.95], 10, 8); for (let i = 0; i < 3; i++) b.ball(skin, 0.045, [(i - 1) * 0.07, -0.47, 0.02], [1, 1.5, 1], 7, 5); b.ball(skin, 0.045, [0, -0.36, 0.13], [1, 1, 1.4], 7, 5); }), hand);
      hip.add(m('th', b => b.cyl(suit, 0.14 * B, 0.115 * B, 0.24, [0, -0.12, 0], [0, 0, 0], 10).ball(suit, 0.145 * B, [0, 0, 0], 1, 10, 7).ball(suit, 0.115 * B, [0, -0.24, 0], 1, 9, 6)), kn); kn.add(m('sn', b => b.cyl(suit, 0.115 * B, 0.1 * B, 0.18, [0, -0.09, 0], [0, 0, 0], 10).cyl(trim, 0.125 * B, 0.125 * B, 0.06, [0, -0.17, 0], [0, 0, 0], 10).ball(shoe, 0.15, [0, -0.25, 0.07], [0.95, 0.72, 1.55], 11, 8).ball(0xfff6e4, 0.15, [0, -0.315, 0.07], [0.98, 0.3, 1.58], 11, 5))); this.hips.add(hip); this.chest.add(sh); return { s, sh, el, hip, kn, hand };
    });
    this.shadow = new T.Mesh(geos.disc ||= new T.CircleGeometry(0.62, 20).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0x3a0f1c, transparent: true, opacity: 0.4, depthWrite: false })); this.shadow.position.y = 0.03; this.root.add(this.shadow); this.move = MOVES[look.char];
  }
  prop(name, parent = this.root, key = name) { let o = this.props[key]; if (!o) { o = this.props[key] = new T.Mesh(geo('p-' + name, PROPS[name]), ['cup', 'bar', 'shellL', 'wing'].includes(name) ? shiny : skinM); parent.add(o); } o.visible = true; return o; }
  /** out: raised to the side, fwd: swung forward, then the bend of the elbow forward and sideways. s is 1 or -1. */
  arm(s, out, fwd = 0, bend = 0, side = 0) { const l = this.limbs[s > 0 ? 0 : 1]; l.sh.rotation.set(-fwd, 0, s * out); l.el.rotation.set(-bend, 0, s * side); }
  arms(out, fwd, bend, side) { this.arm(1, out, fwd, bend, side); this.arm(-1, out, fwd, bend, side); }
  leg(s, out, fwd = 0, knee = 0) { const l = this.limbs[s > 0 ? 0 : 1]; l.hip.rotation.set(-fwd, 0, s * out); l.kn.rotation.x = knee; l.drop = (0.24 * C(fwd) + 0.2 * C(fwd - knee)) * C(out) + 0.155; }
  legs(out, fwd, knee) { this.leg(1, out, fwd, knee); this.leg(-1, out, fwd, knee); }
  at(t, f) { if (this.last < t && this.t >= t) f(); }
  boom(n, colors, y = 0.9, sp = 4) { const p = this.root.position; this.party.burst(p.x + this.x, p.y + this.y + y, p.z + this.z, n, colors, sp); }
  float(txt, color) { const p = this.root.position; this.party.note(p.x + this.x + 0.5, p.y + 2 + this.y, p.z + this.z + 0.3, txt, color); }
  land() { this.boom(14, DUST, 0.1, 2.2); audio.play('land'); }
  /** The racer's own dance at time t. idle: keep to its opening pose, waiting for the big moment. */
  pose(t, idle) {
    const M = this.move, u = idle ? (t % (M.idle * 2) > M.idle ? M.idle * 2 - t % (M.idle * 2) : t % (M.idle * 2)) : t % M.len; if (u < this.last) this.last = -1; this.t = u; if (idle) this.last = u;
    this.x = this.z = this.y = this.ry = this.rx = this.rz = this.bow = this.tilt = this.turn = this.hx = this.hy = this.hz = 0; this.hidden = false; this.squash = 1; this.stretch = 1; for (const k in this.props) this.props[k].visible = false; this.arms(0.25, 0, 0.25); this.legs(0.1);
    M.go(this, u); this.last = u; const drop = Math.max(this.limbs[0].drop, this.limbs[1].drop); this.pos.position.set(this.x, this.y + 0.95, this.z); this.pos.rotation.y = this.ry; this.flip.rotation.set(this.rx, 0, this.rz); this.hips.position.y = drop - 0.95; this.hips.visible = !this.hidden; this.hips.scale.set(2 - this.squash, this.squash, 2 - this.squash);
    this.chest.rotation.set(this.bow, this.turn, this.tilt); this.head.rotation.set(this.hx, this.hy, this.hz); for (const l of this.limbs) l.sh.scale.y = this.stretch; const up = Math.max(0, this.y); this.shadow.position.x = this.x; this.shadow.position.z = this.z; this.shadow.visible = this.y > -0.25; this.shadow.material.opacity = 0.42 / (1 + up * 1.4); this.shadow.scale.setScalar(1 + up * 0.25);
  }
}
const hipsHands = d => d.arms(0.85, 0, 0, -1.75), sway = (d, t, a = 0.13) => { d.x += S(W * t) * a; d.rz -= S(W * t) * a * 0.5; d.hz += S(W * t) * 0.14; const b = Math.abs(C(W * t)); d.legs(0.16, 0.35 * b, 0.7 * b); }, runs = (d, t, sp) => { d.leg(1, 0.05, S(t * sp) * 0.9, 0.7 + C(t * sp) * 0.6); d.leg(-1, 0.05, -S(t * sp) * 0.9, 0.7 - C(t * sp) * 0.6); };

const MOVES = [
  { name: 'كورة الشوك', len: 8, idle: 1.4, go(d, t) {                    // shoky: smug foot tapping, then curls up and tears around the podium
    if (t < 1.9) { hipsHands(d); d.leg(1, 0.22, 0.3 + 0.16 * S(t * 13), 0.12); d.leg(-1, 0.12); d.hz = 0.16; d.hy = -0.25 + 0.12 * S(t * 2); if (t > 1.5) { const u = ease(t, 1.5, 1.9); d.legs(0.25, 1.2 * u, 2.2 * u); d.bow = 0.7 * u; d.arms(0.4, 1.2 * u, 1.4 * u); } }
    else if (t < 4.4) { d.at(1.95, () => { audio.play('spring'); d.boom(12, DUST, 0.3, 3); }); const u = (t - 1.9) / 2.5, a = ease(u, 0, 1) * PI * 6, r = 0.95 * S(u * PI) ** 0.5; d.hidden = true; d.x = S(a) * r; d.z = C(a) * r; d.y = Math.abs(S(t * 9)) * 0.35; const o = d.prop('spikes'); o.position.set(d.x, 0.75 + d.y, d.z); o.rotation.set(t * 19, a, 0, 'YXZ'); for (const q of [2.6, 3.2, 3.8]) d.at(q, () => { d.boom(6, DUST, 0.1, 2); audio.play('hop'); }); }
    else { d.at(4.42, () => { d.boom(44, [0x8a5a3c, 0xffc93c, 0xffffff], 1.1, 6); audio.play('boom'); }); d.at(5.2, () => d.land()); d.y = hopY(t, 4.4, 5.2, 1.1); if (t < 5.2) { d.ry = ease(t, 4.4, 5.1) * PI * 2; d.arms(2.2); d.legs(0.7); } else { sway(d, t); for (const s of [1, -1]) d.arm(s, 2.35, 0, 0, s * S(W * t) > 0 ? 0.5 : -0.7); d.hx = -0.12; } }
  } },
  { name: 'رقصة العصاية', len: 8.6, idle: 2.4, go(d, t) {                // barrad: fast asleep, wakes with a jump and twirls a stick like a tahtib master
    if (t < 2.6) { for (const q of [0.3, 1.1, 1.9]) d.at(q, () => { d.float('Z', '#ffffff'); audio.play('snore'); }); d.hx = 0.5 + 0.09 * S(t * 2.6); d.hz = 0.22; d.bow = 0.2 + 0.04 * S(t * 2.6); d.rz = 0.06 * S(t * 1.7); d.arms(0.12, 0.15, 0.1); }
    else if (t < 3.3) { d.at(2.62, () => { audio.play('spring'); d.float('!', '#ffd23f'); }); d.y = hopY(t, 2.6, 3.25, 0.8); d.arms(2.4, 0, 0, 0.2); d.legs(0.7, 0.2, 0.5); d.hx = -0.3; d.at(3.24, () => d.land()); }
    else { const u = t - 3.3, two = u >= 3.4, st = two ? d.prop('stick', d.chest, 'stick2') : d.prop('stick', d.limbs[0].hand); if (u < 3.4) { d.x = S(W / 2 * u) * 0.5; d.arm(1, 2.2 + 0.2 * S(W * u), 0.3); d.arm(-1, 0.85, 0, 0, -1.75); st.rotation.set(0, 0, u * 13); d.turn = 0.3 * S(W / 2 * u); d.at(4.4, () => audio.play('whirl')); d.at(5.8, () => audio.play('whirl')); } else { d.stretch = 1.5; d.arms(0.4, 2.85); st.position.set(0, 1.62, 0.3); d.x = S(W * u) * 0.12; d.turn = 0.12 * S(W * 4 * u); d.at(6.8, () => { d.boom(26, PARTY, 1.8, 5); audio.play('clap'); }); d.ry = ease(t, 7.4, 8.4) * PI * 2; }
      if (u < 3.4) st.position.set(0, 0, 0.1); const b = S(W * u); d.leg(1, 0.12, Math.max(0, b) * 0.9, Math.max(0, b) * 1.3); d.leg(-1, 0.12, Math.max(0, -b) * 0.9, Math.max(0, -b) * 1.3); d.hz = 0.12 * b; }
  } },
  { name: 'طيران الجعران', len: 8.2, idle: 1.5, go(d, t) {               // goora: polishes the shell, then opens it and takes off
    const o = ease(t, 1.6, 2.1) - ease(t, 5.6, 6), fly = ease(t, 2.1, 3) - ease(t, 4.7, 5.5); for (const s of [1, -1]) { const h = d.prop('shellL', d.chest, 'sh' + s); h.position.set(0, 0.5, -0.27); h.scale.x = s; h.rotation.set(-0.12 - o * 0.35, 0, s * o * 1.15); if (o > 0.02) { const w = d.prop('wing', d.chest, 'w' + s); w.position.set(s * 0.06, 0.4, -0.24); w.scale.set(s * o, o, o); w.rotation.set(0, s * (0.25 + 0.5 * S(t * 41)), s * 0.35); } }
    d.y = fly * 1.15 + fly * 0.08 * S(t * 5); d.ry = ease(t, 2.6, 4.8) * PI * 2; d.at(1.62, () => audio.play('shield')); d.at(2.15, () => audio.play('whirl')); d.at(3.4, () => audio.play('whirl')); d.at(5.45, () => { d.land(); d.boom(34, GOLD, 1.2, 5); audio.play('got'); });
    if (t < 1.6) { d.arm(1, 0.1, 0.75, 1.2 + 0.25 * S(t * 11), -0.7); d.arm(-1, 0.85, 0, 0, -1.75); d.hy = 0.35; d.hx = 0.15; d.hz = -0.1; d.at(0.7, () => d.float('✦', '#ffe08a')); }
    else if (t < 5.6) { d.arms(1.35 + 0.15 * S(t * 3), 0, 0, 0.25); d.legs(0.12, -0.25 * fly, 0.5 * fly); d.bow = 0.1 * fly; d.hx = -0.2 * fly; for (let q = 2.6; q < 4.9; q += 0.28) d.at(q, () => d.boom(4, GOLD, 0.6, 1.5)); }
    else { d.arms(0.4, 0.75, 1, -1.1); const b = S(W * t); d.x = b * 0.08; d.hz = 0.12 * b; d.hx = -0.15 + 0.1 * Math.abs(b); d.leg(1, 0.3, 0.1); d.leg(-1, 0.15); d.turn = 0.25; }
  } },
  { name: 'باليه فرس النهر', len: 8.4, idle: 1.3, go(d, t) {             // eshta: a full ballet solo, tutu and roses included
    const tu = d.prop('tutu', d.hips); tu.position.y = 0.08; tu.scale.setScalar(1 + 0.08 * S(t * 6)); if (t < 1.3) { d.legs(0.45, 0.35 + 0.3 * S(t * 4.8), 0.7 + 0.6 * S(t * 4.8)); d.arms(0.8 + 0.3 * S(t * 2.4), 0.3, 0.2, -0.5); d.hz = 0.12 * S(t * 2.4); }
    else if (t < 4.2) { const u = ease(t, 1.3, 1.7) - ease(t, 3.9, 4.2); d.at(1.4, () => audio.play('whirl')); d.at(2.7, () => audio.play('whirl')); d.ry = ease(t, 1.4, 4.1) * PI * 12; d.arms(0.8 + 1.65 * u, 0.2, 0, 0.55 * u); d.leg(1, 0.95 * u, 0.9 * u, 2 * u); d.leg(-1, 0); d.y = 0.06 * u; d.hx = -0.1; }
    else if (t < 5.2) { d.at(4.25, () => audio.play('spring')); const u = ease(t, 4.2, 4.45) - ease(t, 4.95, 5.15); d.y = hopY(t, 4.25, 5.15, 1); d.x = 0.8 * S(ease(t, 4.2, 5.15) * PI); d.ry = 1.1 * u; d.leg(1, 0, 1.45 * u); d.leg(-1, 0, -1.4 * u); d.arms(1.5, 0, 0, 0.35); d.at(5.14, () => d.land()); d.hx = -0.2; }
    else { d.at(5.5, () => audio.play('clap')); for (const q of [5.5, 5.8, 6.1, 6.5]) d.at(q, () => d.party.rain(d.root.position, 16, ROSE)); const u = ease(t, 5.3, 6) - ease(t, 7.4, 8); d.leg(1, 0.15, 0.7 * u, 1.3 * u); d.leg(-1, 0.2, -0.35 * u, 0.95 * u); d.bow = 0.55 * u; d.hx = 0.2 * u; d.arms(1.25, -0.2 * u, 0, 0.25); d.hz = 0.1 * S(t * 3); }
  } },
  { name: 'ساحر الكور', len: 8, idle: 1.1, go(d, t) {                    // tamnya: four more arms pop out and juggle
    const o = ease(t, 1.1, 1.45) * (1 + 0.25 * S(cl((t - 1.1) / 0.7) * PI)) * (1 - ease(t, 7.6, 7.95)); d.at(1.15, () => { audio.play('spring'); d.boom(16, [0xf2784b, 0x25d0c8], 1, 4); }); if (o > 0.02) for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, w = d.prop('tentacle', d.chest, 't' + i); w.position.set(s * 0.12, 0.28 - (i > 1) * 0.16, -0.2); w.scale.set(s * o, o, o); w.rotation.z = s * ((i > 1 ? -0.75 : -0.1) + 0.28 * S(t * 7 + i * 1.7)); }
    if (t < 1.1) { d.hz = 0.2 * S(t * 5.7); d.arms(0.5, 0.9, 0.9 + 0.2 * S(t * 20), -0.5); d.bow = 0.08; }
    else if (t < 5.6) { const a = ease(t, 1.5, 2.1), up = ease(t, 5, 5.6); d.arm(1, 0.55, 0.5 + 0.25 * S(t * 9), 1, 0.2); d.arm(-1, 0.55, 0.5 - 0.25 * S(t * 9), 1, 0.2); d.hx = -0.18; d.hy = 0.35 * S(t * 4.5); const b = Math.abs(S(t * 4.5)); d.legs(0.25, 0.25 * b, 0.5 * b);
      for (let i = 0; i < 7; i++) { const p = (t * 0.85 + i / 7) % 1, u = i % 2 ? p : 1 - p, q = d.prop('juggle', d.root, 'j' + i); q.material = JUG[i]; q.position.set((u - 0.5) * 2.1, (0.95 + 4 * 1.75 * p * (1 - p)) * a + up * 2.2, 0.5 - up * 0.5); q.scale.setScalar(Math.max(0.01, a * (1 + 0.5 * up))); } for (let q = 1.7; q < 5; q += 0.55) d.at(q, () => audio.play('move')); }
    else { d.at(5.62, () => { d.boom(60, PARTY, 3.6, 6); audio.play('boom'); }); sway(d, t, 0.16); d.arms(2.3 + 0.2 * S(W * 2 * t), 0, 0, 0.3); d.ry = ease(t, 6.5, 7.4) * PI * 2; }
  } },
  { name: 'لفة الطيار', len: 8.6, idle: 1.2, go(d, t) {                  // booma: never smiles; the head turns all the way round, then a dogfight with nobody
    if (t < 3.4) { d.arms(0.4, 0.75, 1, -1.1); d.leg(1, 0.22); d.leg(-1, 0.22); d.hx = 0.1; d.hy = ease(t, 1.3, 2.9) * PI * 4 + (t < 1.2 ? 0.2 * S(t * 5.2) : 0); d.at(1.35, () => audio.play('whirl')); d.at(2.95, () => d.float('!', '#ffe08a')); }
    else if (t < 6.4) { d.at(3.42, () => audio.play('ghost')); d.at(4.8, () => audio.play('whirl')); const u = ease(t, 3.4, 6.4), a = u * PI * 4, r = 0.85 * (ease(t, 3.4, 3.8) - ease(t, 6, 6.4)), f = ease(t, 4.2, 4.8) - ease(t, 5.8, 6.35); d.x = S(a) * r; d.z = C(a) * r; d.ry = a + PI / 2 * r / 0.85; d.y = f * 0.8; d.arms(1.55); d.rz = 0.38 * r; d.bow = 0.5 * r; d.hx = -0.35 * r; if (f < 0.4) runs(d, t, 17); else d.legs(0.1, -0.7, 0.2); for (let q = 3.7; q < 6.2; q += 0.16) d.at(q, () => d.boom(2, [0xffffff, 0xdfe6f5], 0.8, 0.5)); d.at(6.34, () => d.land()); }
    else { d.at(6.7, () => { audio.play('got'); d.boom(24, [0xd7263d, 0xffffff, 0x23272f], 1.6, 5); }); const u = ease(t, 6.5, 6.75); d.arm(1, 0.25 + 1.45 * u, 0.25 * u, 0, 1.95 * u); d.arm(-1, 0.06); d.legs(0.03); d.hx = 0.08; d.y = hopY(t, 7.6, 7.9, 0.12) + hopY(t, 8.05, 8.35, 0.12); }
  } },
  { name: 'بطل الحديد', len: 8.2, idle: 1.8, go(d, t) {                  // sakhr: flexes, lifts far too much and drops it
    if (t < 1.9) { const s = S(t * 3.5); d.arm(1, 1.5, 0, 0, 1.35 + 0.35 * s); d.arm(-1, 1.5, 0, 0, 1.35 - 0.35 * s); d.turn = 0.35 * s; d.hy = 0.35 * s; d.legs(0.35, 0.15, 0.3); d.squash = 1 + 0.02 * S(t * 7); }
    else if (t < 5.3) { const dn = ease(t, 1.9, 2.4) - ease(t, 2.6, 3.4), up = ease(t, 2.6, 3.4), fall = ease(t, 4.9, 5.05), sh = (up - fall) * 0.035 * S(t * 60), b = d.prop('bar'); d.legs(0.4, 1.1 * dn + 0.2, 1.9 * dn + 0.4); d.bow = 0.55 * dn; d.stretch = 1 + 0.55 * up * (1 - fall); d.arms(0.3 + 0.15 * up, 1.05 + 1.95 * up * (1 - fall)); b.position.set(sh, 0.5 + 1.95 * up - 1.95 * ease(t, 4.88, 5.02) + hopY(t, 5.02, 5.28, 0.25), 0.62 - 0.12 * up); b.rotation.z = 0.05 * S(t * 11) * up; d.hx = -0.15 * up; d.hz = sh * 2; d.x = sh; d.at(2.6, () => audio.play('shield')); d.at(3.6, () => audio.play('drum')); d.at(5.02, () => { audio.play('boom'); d.party.shake = 0.5; d.boom(40, DUST, 0.2, 6); }); }
    else { const s = S(t * 15); d.arm(1, 0.5, 0.8, 1.55 + 0.35 * s, -0.7); d.arm(-1, 0.5, 0.8, 1.55 - 0.35 * s, -0.7); d.hx = -0.35; d.hz = 0.08 * S(t * 24); const q = Math.abs(S(W * t)); d.legs(0.4, 0.3 * q, 0.6 * q); for (const k of [5.6, 6.18, 6.76, 7.34]) d.at(k, () => audio.play('bump')); d.at(5.7, () => d.boom(30, PARTY, 2, 6)); }
  } },
  { name: 'تيتة بريك دانس', len: 9, idle: 1.8, go(d, t) {                // lamba: bad back, slow cane... and then a head spin
    const c = d.prop('cane'), thrown = t > 1.95 && t < 6.6; if (t < 1.95) { d.bow = 0.42; d.hx = -0.3; const b = Math.max(0, S(t * 7)); d.arm(1, 0.25, 0.7, 0.35); d.arm(-1, 0.55, -0.55, 0, -1.1); d.leg(1, 0.1, 0.25 * b, 0.35 * b); d.leg(-1, 0.1, 0.3, 0.5); d.hz = 0.05 * S(t * 21); c.position.set(0.5, 0.78 + 0.06 * b, 0.52); c.rotation.set(0, 0, 0); d.at(0.4, () => audio.play('bump')); d.at(1.3, () => audio.play('bump')); }
    if (thrown) { const u = (t - 1.95) / 4.65; c.position.set(0.5 + 0.35 * S(u * PI), 1.3 + 4 * 4.2 * u * (1 - u), 0.3); c.rotation.z = t * 11; }
    if (t >= 1.95 && t < 5.9) { d.at(2, () => audio.play('spring')); const u = ease(t, 2, 2.6) - ease(t, 5.2, 5.85), spin = ease(t, 2.5, 5.3); d.at(2.8, () => { audio.play('whirl'); audio.play('clap'); }); d.at(4, () => audio.play('whirl')); d.y = hopY(t, 1.95, 2.6, 0.9) + hopY(t, 5.2, 5.88, 0.9) + 0.26 * u; d.rx = PI * u; d.ry = spin * PI * 14; d.arms(1.75 * u + 0.2, 0, 0, 0.35); d.leg(1, 0.95 * u, 0.5 * S(t * 9) * u, 0.5 * u); d.leg(-1, 0.95 * u, -0.5 * S(t * 9) * u, 0.5 * u); d.at(5.86, () => d.land()); for (let q = 2.8; q < 5.1; q += 0.4) d.at(q, () => d.boom(5, PARTY, 0.2, 3)); }
    else if (t >= 5.9) { d.arm(1, 2.2, 0.3); d.hx = -0.2; if (!thrown) { d.at(6.62, () => { audio.play('got'); d.boom(30, ROSE.concat(GOLD), 2, 5); }); c.position.set(0.84, 1.5 + 0.02 * S(t * 9), 0.28); c.rotation.z = 0.3; d.arm(-1, 0.55, 1.55, 1.7 + 0.3 * S(t * 38), -0.7); d.hx = -0.25; d.hz = 0.1 * S(t * 5); for (const q of [6.8, 7.8]) d.at(q, () => { audio.play('zagh'); d.float('♪', '#ff9ac8'); }); d.at(7.3, () => d.float('♫', '#ffd23f')); const b = Math.abs(S(W * t)); d.legs(0.12, 0.3 * b, 0.6 * b); } }
  } },
  { name: 'الحفار', len: 8.4, idle: 1.2, go(d, t) {                      // bunduq: digs straight through the podium and comes back with treasure
    const m = t > 1.3 && t < 3.9; if (t < 1.25) { d.arm(1, 2.3 + 0.35 * S(t * 15.7), 0.1); d.arm(-1, 0.85, 0, 0, -1.75); d.hz = 0.14 * S(t * 5.2); d.y = Math.abs(S(t * 7.85)) * 0.1; }
    if (t >= 1.25 && t < 3.6) { const u = ease(t, 1.4, 2.5); d.y = -2.6 * u; d.x = 0.05 * S(t * 47) * (1 - u); d.bow = 0.4; d.arm(1, 0.3, 1 + 0.6 * S(t * 26), 0.5); d.arm(-1, 0.3, 1 - 0.6 * S(t * 26), 0.5); d.hidden = t > 2.55; for (let q = 1.4; q < 2.5; q += 0.14) d.at(q, () => { const y = d.y; d.y = 0; d.boom(5, [0x8a5a34, 0x5f3b20, 0xc99a5e], 0.2, 4); d.y = y; }); d.at(1.42, () => audio.play('wall')); d.at(1.9, () => audio.play('wall')); }
    if (m) { const o = d.prop('mound'), a = ease(t, 2.6, 3.5) * PI * 2, r = 0.8 * S(cl((t - 2.6) / 0.9) * PI); o.position.set(S(a) * r, 0.05 * S(t * 50), C(a) * r); o.scale.setScalar(ease(t, 1.35, 1.7) * (1 - ease(t, 3.7, 3.9))); d.at(2.8, () => audio.play('bump')); d.at(3.2, () => audio.play('bump')); }
    if (t >= 3.6) { d.at(3.62, () => { audio.play('boom'); audio.play('got'); d.boom(46, GOLD.concat([0x8a5a34]), 2.8, 7); }); const u = cl((t - 3.6) / 1.1); d.y = t < 4.7 ? 4 * 1.6 * u * (1 - u) - 1.2 * (1 - u) ** 4 : 0; d.rx = -ease(t, 3.75, 4.55) * PI * 2; d.stretch = 1.75; d.arms(0.32, 2.95); const o = d.prop('cup', d.chest, 'cup'); o.position.set(0, 1.86, 0.24); o.rotation.z = 0.1 * S(W * t); d.at(4.7, () => d.land()); if (t > 4.7) { const b = S(W * t); d.x = b * 0.25; d.rz = -b * 0.1; d.leg(1, 0.15 + 0.5 * Math.max(0, b), 0.3 * Math.max(0, b)); d.leg(-1, 0.15 + 0.5 * Math.max(0, -b), 0.3 * Math.max(0, -b)); d.y = Math.abs(C(W * t)) * 0.07; d.at(5.3, () => audio.play('clap')); d.ry = ease(t, 6.9, 7.8) * PI * 2; } else d.legs(0.2, 0.9 * S(u * PI), 1.6 * S(u * PI)); }
  } },
];
const JUG = [0xe63946, 0xffd23f, 0x2ed8c3, 0xc98bff, 0x9be15d, 0xff9a2e, 0x4cc9f0].map(c => new T.MeshLambertMaterial({ color: c }));

const N = 340, M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P3 = new T.Vector3(), S3 = new T.Vector3(), COL = new T.Color();
/** Three stands, whoever is on them, confetti, and the camera work of the ceremony. */
export class Party {
  constructor(scene, step) {
    this.scene = scene; this.g = new T.Group(); this.g.visible = false; scene.add(this.g); this.on = false; this.who = []; this.shake = 0; this.cam = new T.Vector3(); this.look = new T.Vector3();
    this.at = [[0, 1.45], [-3.7, 0.55], [3.7, 0]]; const face = (n, c) => { const k = document.createElement('canvas'); k.width = k.height = 128; const g = k.getContext('2d'); g.font = '118px Lalezar'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = '#1b1030'; g.strokeText(n, 64, 72); g.fillStyle = c; g.fillText(n, 64, 72); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; return t; };
    this.stands = this.at.map(([x, y], i) => { const r = i ? 1.65 : 1.8, o = step(x, y, r), n = new T.Mesh(new T.CylinderGeometry(r * 1.035, r * 1.05, 1.2, 14, 1, true, -0.38, 0.76), new T.MeshBasicMaterial({ map: face(i + 1, ['#ffd23f', '#dfe6f5', '#ffab6b'][i]), transparent: true })); n.position.set(x, y - 0.95, 0); const beam = new T.Mesh(new T.CylinderGeometry(0.5, r * 0.98, 7, 24, 1, true), new T.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); beam.position.set(x, y + 3.5, 0); const g = new T.Group(); g.add(o, n, beam); g.beam = beam; this.g.add(g); return g; });
    this.im = new T.InstancedMesh(new T.PlaneGeometry(0.13, 0.19), new T.MeshBasicMaterial({ side: T.DoubleSide }), N); this.im.frustumCulled = false; this.bits = Array.from({ length: N }, () => ({ l: 0 })); this.bi = 0; for (let i = 0; i < N; i++) this.im.setColorAt(i, COL.set(0xffffff)); this.g.add(this.im); this.notes = [];
  }
  burst(x, y, z, n, colors, sp = 4) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 0.9 + 0.1, s = sp * (0.4 + Math.random() * 0.6); this.bit(x, y, z, C(a) * s * (1 - u * 0.5), s * u, S(a) * s * (1 - u * 0.5), colors, 1.2 + Math.random() * 1.4); } }
  rain(p, n, colors, w = 1.6) { for (let i = 0; i < n; i++) this.bit(p.x + (Math.random() - 0.5) * 2 * w, p.y + 3.6 + Math.random(), p.z + (Math.random() - 0.5) * 2, 0, -0.6, 0, colors, 3); }
  bit(x, y, z, vx, vy, vz, colors, l) { const i = this.bi = (this.bi + 1) % N, b = this.bits[i]; Object.assign(b, { x, y, z, vx, vy, vz, l, r: Math.random() * 6, s: (Math.random() - 0.5) * 16 }); this.im.setColorAt(i, COL.set(colors[Math.floor(Math.random() * colors.length)])); this.im.instanceColor.needsUpdate = true; }
  note(x, y, z, txt, color) { const k = txt + color, m = (this.tex ||= {})[k] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.font = '76px Lalezar,Cairo,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#1b1030'; g.strokeText(txt, 48, 52); g.fillStyle = color; g.fillText(txt, 48, 52); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })(); const s = new T.Sprite(new T.SpriteMaterial({ map: m, transparent: true, depthWrite: false })); s.position.set(x, y, z); s.scale.setScalar(0.01); this.g.add(s); this.notes.push({ s, t: 0 }); }
  /** list: racers from first to last. grand: the full ceremony, third place first; onStep(place) as each one appears, onEnd when the winner is done. */
  start(list, { grand = false, onStep, onEnd } = {}) {
    this.stop(); this.on = this.g.visible = true; this.t = 0; this.grand = grand; this.onStep = onStep; this.onEnd = onEnd; this.done = !grand; this.next = 0; this.who = list.slice(0, 3).map((e, i) => { const d = new Dancer(e, this); d.root.position.set(this.at[i][0], this.at[i][1], 0); d.root.rotation.y = [0, 0.18, -0.18][i]; d.root.scale.setScalar(1.12); d.in = grand ? 1e9 : -9; d.root.visible = !grand; this.g.add(d.root); return d; });
    this.stands.forEach((g, i) => { g.visible = i < this.who.length; g.beam.material.opacity = 0; }); let t = 0.5; this.plan = []; if (grand) { for (let i = this.who.length - 1; i > 0; i--) { this.plan.push([t, i]); t += 2.7; } this.plan.push([t, 'drum'], [t + 1.5, 0]); this.solo = t + 1.5; this.endT = this.solo + 0.8 + MOVES[this.who[0].char].len; this.focus = this.who.length - 1; } else { this.focus = -1; audio.play('win'); this.rain({ x: 0, y: 1.5, z: 0 }, 90, PARTY, 5); } this.snap = true;
  }
  /** Straight to the last picture: everybody up, everybody dancing. */
  skip() { if (this.done) return; this.done = true; this.plan = []; for (const d of this.who) if (d.in > this.t) { d.in = this.t - 0.75; } this.focus = -1; this.solo = Math.min(this.solo, this.t); const f = this.onEnd; this.onEnd = null; f?.(); }
  stop() { for (const d of this.who) { this.g.remove(d.root); d.shadow.material.dispose(); } for (const n of this.notes) { this.g.remove(n.s); n.s.material.dispose(); } this.who = []; this.notes = []; for (const b of this.bits) b.l = 0; this.on = this.g.visible = false; this.onStep = this.onEnd = null; }
  get dance() { return MOVES[this.who[0]?.char]?.name; }
  frame(dt, cam) {
    dt = Math.min(dt, 0.05); const t = this.t += dt; while (this.plan.length && t >= this.plan[0][0]) { const w = this.plan.shift()[1]; if (w === 'drum') { this.focus = 0; audio.play('drum'); this.onStep?.('drum'); continue; } this.focus = w; this.who[w].in = t; if (w) audio.play('spring'); this.onStep?.(w); }
    if (!this.done && t >= this.endT) this.skip();
    this.who.forEach((d, i) => {
      const a = t - d.in; d.root.visible = a >= 0; const lit = this.stands[i].beam.material, on = this.grand && !this.done && this.focus === i; lit.opacity += ((on ? 0.085 : 0) - lit.opacity) * Math.min(1, dt * 6); if (a < 0) return;
      const full = i === 0 || (this.grand && this.done), f = this.grand ? cl(a / 0.7) : 1, st = d.root.position; if (this.grand && f < 1) { d.pose(0.01, true); d.pos.position.y += (1 - f * f) * 5; d.arms(2.4); d.legs(0.5); d.fell = false; } else { if (this.grand && !d.fell) { d.fell = true; d.go = t; this.burst(st.x, st.y + 0.3, 0, i ? 34 : 120, i ? PARTY : GOLD.concat(PARTY), i ? 5 : 8); audio.play(i ? 'clap' : 'fanfare'); if (!i) { this.shake = 0.3; this.rain(st, 60, PARTY, 5); } } const since = t - (d.go ?? 0); if (full && !d.full) { d.full = true; d.go = t + (i && this.grand ? i * 0.4 : 0); d.last = -1; } d.pose(full ? Math.max(0, t - d.go) : since + i, !full); }
    });
    if (t > (this.tick || 0) || this.tick > t + 2) { this.tick = t + 0.35; if (this.done || this.focus === 0 && this.who[0].root.visible) this.rain({ x: 0, y: 2, z: -0.6 }, 4, PARTY, 6); }
    this.bits.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.vy -= 7 * dt; const k = Math.exp(-dt * 1.6); b.vx *= k; b.vz *= k; b.vy = Math.max(b.vy, -1.7); b.x += b.vx * dt + S(t * 3 + i) * 0.25 * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.s * dt; M4.compose(P3.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.r, b.r * 0.7, i)), S3.setScalar(Math.min(1, b.l * 2))); } else M4.makeScale(0, 0, 0); this.im.setMatrixAt(i, M4); }); this.im.instanceMatrix.needsUpdate = true;
    this.notes = this.notes.filter(n => { n.t += dt; n.s.position.y += dt * 0.7; n.s.position.x += S(n.t * 4) * dt * 0.35; n.s.scale.setScalar(0.62 * Math.min(1, n.t * 5)); n.s.material.opacity = cl(1.9 - n.t); if (n.t < 1.9) return true; this.g.remove(n.s); n.s.material.dispose(); return false; });
    // camera: close on whoever is being called, then back for the group beside the table
    const wide = innerWidth > 760, F = this.focus, k = this.snap ? 1 : Math.min(1, dt * (F === 0 ? 3.2 : 4)); this.snap = false; if (F < 0) { const s = this.panel === false || !wide ? 0 : 4.5; P3.set(s, 3.9, wide ? 16.2 : 20); S3.set(s, 1.75, 0); } else { const [x, y] = this.at[F], a = F ? (F === 1 ? -0.25 : 0.25) : S((t - this.solo) * 0.45) * 0.3, R = F ? 6.4 : 7.6; P3.set(x + S(a) * R, y + 2, C(a) * R); S3.set(x, y + (F ? 0.8 : 1.3), 0); }
    this.cam.lerp(P3, k); this.look.lerp(S3, k); this.shake = Math.max(0, this.shake - dt * 1.2); cam.position.copy(this.cam); if (this.shake) { cam.position.x += (Math.random() - 0.5) * this.shake * 0.5; cam.position.y += (Math.random() - 0.5) * this.shake * 0.5; } cam.lookAt(this.look);
  }
}
export { MOVES };
