// Every model is built from a handful of low-poly primitives at load time, so there are no asset files.
import * as T from 'three';
import { CHARS } from './world.js';
import RACERS from './racers.js';
import SHAPES from './items.js';

export const PAINTS = [0xe63946, 0x1d7dd4, 0xffb703, 0x2a9d5c, 0x8e44c9, 0xf4f1e8, 0x23272f, 0xff6fb1, 0x18c5c0, 0xd4a017];
export const HATS = ['من غير', 'طربوش', 'مروحة', 'تاج', 'قمع'];

const C = new T.Color(), M = new T.Matrix4(), N3 = new T.Matrix3(), Q = new T.Quaternion(), EU = new T.Euler();
const V = a => new T.Vector3(...a);
/** Box with soft edges; plain boxes read as unfinished on characters and karts. */
function softBox(w, h, d, r) {
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], o = new T.Vector3();
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], c = q.map((v, k) => Math.sign(v) * (H[k] - r)); o.set(...q.map(v => Math.abs(v) > 0.4 ? Math.sign(v) : 0)).normalize(); p.setXYZ(i, c[0] + o.x * r, c[1] + o.y * r, c[2] + o.z * r); n.setXYZ(i, o.x, o.y, o.z); }
  return g;
}
export class Builder {
  constructor(soft = false) { this.p = []; this.c = []; this.n = []; this.soft = soft; }
  add(g, color, pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) {
    if (typeof sc === 'number') sc = [sc, sc, sc];
    g = g.index ? g.toNonIndexed() : g; M.compose(V(pos), Q.setFromEuler(EU.set(...rot)), V(sc)); N3.getNormalMatrix(M);
    const a = g.attributes.position, b = g.attributes.normal, v = new T.Vector3(); C.set(color);
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(M); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(b, i).applyMatrix3(N3).normalize(); this.n.push(v.x, v.y, v.z);
      const k = 0.7 + 0.36 * (v.y * 0.5 + 0.5); this.c.push(C.r * k * (1 - 0.06 * (1 - v.y)), C.g * k * (1 - 0.1 * (1 - v.y)), C.b * k);   // baked sky light: warm tops, cooler undersides
    }
    return this;
  }
  box(c, w, h, d, p, r, e = 0.07) { return this.add(this.soft && Math.min(w, h, d) > 0.09 ? softBox(w, h, d, e) : new T.BoxGeometry(w, h, d), c, p, r); }
  ball(c, r, p, s, w = this.soft ? 9 : 7, h = this.soft ? 6 : 5, rot = [0, 0, 0]) { return this.add(new T.SphereGeometry(r, w, h), c, p, rot, s); }
  cap(c, r, p, rot, s, a = Math.PI / 2) { return this.add(new T.SphereGeometry(r, 10, 4, 0, Math.PI * 2, 0, a), c, p, rot, s); }
  cyl(c, a, b, h, p, r, n = this.soft ? 9 : 7) { return this.add(new T.CylinderGeometry(a, b, h, n), c, p, r); }
  cone(c, a, h, p, r, n = 7) { return this.add(new T.ConeGeometry(a, h, n), c, p, r); }
  torus(c, r, t, p, rot, arc = Math.PI * 2) { return this.add(new T.TorusGeometry(r, t, 4, 12, arc), c, p, rot); }
  rock(c, r, p, s) { return this.add(new T.DodecahedronGeometry(r, 0), c, p, [0.3, 0.5, 0], s); }
  lathe(c, pts, p, rot, s, n = 11) { return this.add(new T.LatheGeometry(pts.map(q => new T.Vector2(...q)), n), c, p, rot, s); }
  tube(c, pts, r, seg = 10, p) { const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V)), Math.max(2, Math.round(seg * 0.6)), r, 5); this.add(g, c, p); return this.ball(c, r * 0.99, (p || [0, 0, 0]).map((v, i) => v + pts[0][i]), 1, 6, 4).ball(c, r * 0.99, (p || [0, 0, 0]).map((v, i) => v + pts.at(-1)[i]), 1, 6, 4); }
  /** Smooth hull through cross-sections [z, halfWidth, halfHeight, centreY]. */
  loft(c, secs, p, e = 2.8, K = 12) {
    const v = [], ix = []; for (const [z, w, h, y] of secs) for (let k = 0; k < K; k++) { const a = k / K * Math.PI * 2, x = Math.cos(a), q = Math.sin(a); v.push(Math.sign(x) * Math.abs(x) ** (2 / e) * w, y + Math.sign(q) * Math.abs(q) ** (2 / e) * h, z); }
    const S = secs.length; for (let i = 0; i < S - 1; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b2 = i * K + (k + 1) % K; ix.push(a, a + K, b2, b2, a + K, b2 + K); }
    for (const [i, f] of [[0, 1], [S - 1, 0]]) { const m = v.length / 3; v.push(0, secs[i][3], secs[i][0]); for (let k = 0; k < K; k++) { const a = i * K + k, b2 = i * K + (k + 1) % K; f ? ix.push(m, a, b2) : ix.push(m, b2, a); } }
    if (secs[0][0] < secs.at(-1)[0]) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return this.add(g, c, p);
  }
  geo() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.computeBoundingSphere(); return g;
  }
  mesh(mat = solid) { return new T.Mesh(this.geo(), mat); }
}
/** Sky colours picked up by shiny surfaces; each track sets its own. */
export const look = { rim: { value: new T.Color(0xbfd8ff) }, sky: { value: new T.Color(0x9fd0ff) } };
/** Lambert plus a rim light, a sun highlight and a cheap sky reflection. gloss 0..1, rim 0..1, fur = fine painted grain. */
function dress(m, { gloss = 0, rim = 0, fur = 0 }) {
  m.onBeforeCompile = s => {
    s.uniforms.rimC = look.rim; s.uniforms.skyC = look.sky;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO;uniform vec3 rimC;uniform vec3 skyC;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (fur ? `diffuseColor.rgb*=${(1 - fur).toFixed(3)}+${(fur * 2).toFixed(3)}*n3(vO*vec3(46.,17.,46.));` : ''))
      .replace('#include <opaque_fragment>', `{vec3 V=normalize(vViewPosition);float nv=saturate(dot(normal,V)),f=pow(1.-nv,3.);vec3 Rw=inverseTransformDirection(reflect(-V,normal),viewMatrix);float sk=smoothstep(-.1,.4,Rw.y);
outgoingLight+=rimC*f*${rim.toFixed(2)}*(.25+.75*sk);
#if NUM_DIR_LIGHTS > 0
float lum=smoothstep(.02,.12,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)))*${gloss.toFixed(2)};float nh=saturate(dot(normal,normalize(V+directionalLights[0].direction)));
outgoingLight+=directionalLights[0].color*(pow(nh,90.)*.45+pow(nh,18.)*.03)*lum;outgoingLight=mix(outgoingLight,skyC*(.35+.85*sk),lum*(.015+.42*f));
#endif
}
#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => `dress${gloss}-${rim}-${fur}`; return m;
}
const vc = () => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
export const solid = dress(vc(), { rim: 0.16 }), paintM = dress(vc(), { gloss: 1, rim: 0.3 }), skinM = dress(vc(), { gloss: 0.3, rim: 0.5, fur: 0.11 }), shiny = dress(vc(), { gloss: 0.8, rim: 0.45 });

const INK = 0x1a1420;
// Racers are sculpted by tools/characters.py; here they are just unpacked.
function unpack(m) {
  const raw = q => Uint8Array.from(atob(q), c => c.charCodeAt(0)).buffer, g = new T.BufferGeometry(), p = new Int16Array(raw(m.p)), c = new Uint8Array(raw(m.c)), col = new Float32Array(c.length), k = new T.Color();
  for (let i = 0; i < c.length; i += 3) { k.setRGB(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, T.SRGBColorSpace); col.set([k.r, k.g, k.b], i); }
  g.setAttribute('position', new T.Float32BufferAttribute(Float32Array.from(p, v => v / 8000), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(raw(m.n)), 3, true)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(raw(m.i)), 1)); g.computeBoundingSphere(); return g;
}

function hat(b, h) {
  if (h === 1) b.lathe(0xc21630, [[0.28, 0], [0.21, 0.36], [0, 0.38]], [0, 0.98, -0.05], [-0.12, 0, 0.1]).tube(INK, [[-0.03, 1.36, -0.09], [0.2, 1.36, -0.08], [0.27, 1.1, -0.05]], 0.018, 8).ball(0xffc93c, 0.05, [0.27, 1.07, -0.05], [1, 1.5, 1], 7, 5);
  if (h === 2) b.cap(0xffd23f, 0.38, [0, 0.93, -0.05], [0, 0, 0], [1, 0.75, 1]).cap(0xe63946, 0.385, [0, 0.93, -0.05], [0, 0, 0], [0.35, 0.76, 1.01]).cyl(0x9aa3b5, 0.025, 0.025, 0.2, [0, 1.28, -0.05]).box(0xe63946, 0.86, 0.04, 0.14, [0, 1.38, -0.05], [0.12, 0, 0], 0.02).ball(0xffffff, 0.06, [0, 1.4, -0.05], 1, 6, 4);
  if (h === 3) { b.lathe(0xffc93c, [[0.3, 0], [0.34, 0.2]], [0, 0.98, -0.04]).torus(0xe5a823, 0.31, 0.04, [0, 1, -0.04], [1.57, 0, 0]); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.cone(0xffc93c, 0.1, 0.24, [Math.sin(a) * 0.33, 1.27, Math.cos(a) * 0.33 - 0.04], [0, 0, 0], 5).ball([0xe63946, 0x18c5c0, 0x8e44c9][i % 3], 0.055, [Math.sin(a) * 0.34, 1.1, Math.cos(a) * 0.34 - 0.04], 1, 6, 4); } }
  if (h === 4) b.box(0xff7a1a, 0.66, 0.06, 0.66, [0, 0.98, -0.05], [0, 0.3, 0], 0.03).lathe(0xff7a1a, [[0.25, 0], [0.06, 0.58], [0, 0.6]], [0, 0.99, -0.05]).lathe(0xffffff, [[0.2, 0], [0.145, 0.16]], [0, 1.13, -0.05], [0, 0, 0], 1.02);
}

// ---- karts: c = paint, d = accent ----
const dark = c => new T.Color(c).multiplyScalar(0.62).getHex(), STEEL = 0xb9c2d0, IRON = 0x3a3f4c;
function chassis(b) {   // shared running gear: axles, engine, pipes, seat
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.torus(0xe8402f, 0.075, 0.02, [s * (0.44 + i * 0.045), 0.52 - i * 0.03, 0.85], [0, 1.57, 0]);
  b.cyl(0xfffdf2, 0.17, 0.17, 0.03, [0, 0.86, -1.24], [1.37, 0, 0], 12).torus(INK, 0.17, 0.02, [0, 0.86, -1.24], [-0.2, 0, 0]);
  for (const z of [0.85, -0.8]) b.cyl(IRON, 0.05, 0.05, 1.5, [0, 0.33, z], [0, 0, 1.57], 8); for (const s of [-1, 1]) for (const z of [0.72, 0.98]) b.tube(STEEL, [[s * 0.35, 0.42, z], [s * 0.72, 0.33, 0.85]], 0.028, 3);
  b.box(IRON, 0.5, 0.36, 0.36, [0, 0.66, -0.98], [0, 0, 0], 0.05); for (let i = 0; i < 4; i++) b.box(STEEL, 0.54, 0.035, 0.4, [0, 0.55 + i * 0.075, -0.98], [0, 0, 0], 0.015);
  b.cyl(STEEL, 0.13, 0.13, 0.12, [0, 0.9, -0.98]).ball(IRON, 0.1, [0, 0.98, -0.98], [1, 0.6, 1], 9, 6); for (const s of [-1, 1]) { b.tube(STEEL, [[s * 0.22, 0.62, -0.9], [s * 0.42, 0.66, -1.05], [s * 0.36, 0.58, -1.32]], 0.065, 9).lathe(STEEL, [[0.07, 0], [0.11, 0.12]], [s * 0.36, 0.58, -1.32], [-1.57, 0, 0], 1, 12).cyl(INK, 0.09, 0.09, 0.02, [s * 0.36, 0.58, -1.42], [1.57, 0, 0], 10); }
  b.loft(0x2b2633, [[-0.62, 0.3, 0.32, 0.78], [-0.5, 0.34, 0.36, 0.76]], undefined, 3).box(0x2b2633, 0.62, 0.12, 0.6, [0, 0.52, -0.25], [0, 0, 0], 0.05).cyl(IRON, 0.03, 0.03, 0.5, [0, 0.76, 0.36], [-0.75, 0, 0], 8).torus(INK, 0.19, 0.04, [0, 0.95, 0.18], [-0.75, 0, 0]).ball(0xffc93c, 0.055, [0, 0.95, 0.19], 1, 6, 4);
}
const lamps = (b, x, y, z) => { for (const s of [-1, 1]) b.ball(STEEL, 0.12, [s * x, y, z], [1, 1, 0.8]).ball(0xfff6c4, 0.095, [s * x, y, z + 0.05], [1, 1, 0.7]); };
const BODIES = [
  (b, c, d) => { b.loft(c, [[-0.95, 0.42, 0.13, 0.42], [-0.5, 0.52, 0.16, 0.42], [0.35, 0.48, 0.17, 0.44], [0.8, 0.36, 0.19, 0.47], [1.25, 0.27, 0.14, 0.42], [1.5, 0.16, 0.07, 0.36]]).loft(0xfff6e4, [[0.5, 0.11, 0.05, 0.6], [0.85, 0.1, 0.05, 0.62], [1.25, 0.08, 0.04, 0.53]]);
    for (const s of [-1, 1]) b.loft(d, [[-0.42, 0.13, 0.12, 0.4], [-0.2, 0.18, 0.17, 0.42], [0.25, 0.18, 0.17, 0.42], [0.48, 0.1, 0.09, 0.38]], [s * 0.66, 0, 0]).loft(d, [[1.32, 0.3, 0.035, 0.3], [1.55, 0.32, 0.035, 0.27]], [s * 0.4, 0, 0]).box(d, 0.05, 0.2, 0.34, [s * 0.74, 0.35, 1.44]).tube(STEEL, [[s * 0.4, 0.55, -1], [s * 0.42, 1.12, -1.18]], 0.032, 4).box(dark(d), 0.05, 0.24, 0.4, [s * 0.7, 1.2, -1.2]); b.loft(d, [[-1.38, 0.69, 0.035, 1.26], [-1.2, 0.7, 0.05, 1.2], [-1.02, 0.69, 0.03, 1.15]]); },
  (b, c, d) => { b.loft(c, [[-1, 0.3, 0.14, 0.5], [-0.75, 0.52, 0.24, 0.5], [-0.35, 0.56, 0.2, 0.45], [0.3, 0.48, 0.17, 0.43], [0.75, 0.5, 0.26, 0.5], [1.15, 0.4, 0.21, 0.46], [1.42, 0.2, 0.1, 0.42]], undefined, 2.2).loft(d, [[0.55, 0.07, 0.06, 0.73], [0.95, 0.09, 0.06, 0.71], [1.3, 0.06, 0.05, 0.57]]); lamps(b, 0.27, 0.62, 1.15);
    for (const s of [-1, 1]) b.loft(d, [[0.5, 0.05, 0.03, 0.66], [0.85, 0.15, 0.04, 0.72], [1.2, 0.05, 0.03, 0.62]], [s * 0.76, 0, 0]).loft(d, [[-1.24, 0.07, 0.03, 0.8], [-0.82, 0.24, 0.05, 0.93], [-0.38, 0.07, 0.03, 0.78]], [s * 0.88, 0, 0]).tube(STEEL, [[s * 0.52, 0.42, 0.4], [s * 0.6, 0.36, 0], [s * 0.52, 0.42, -0.45]], 0.04, 8); b.tube(STEEL, [[0.3, 0.6, -0.9], [0.32, 1.7, -1.1]], 0.02, 4).add(new T.ConeGeometry(0.2, 0.5, 3), d, [0.32, 1.6, -1.36], [-1.57, 0, 0], [0.25, 1, 1]); },
  (b, c, d) => { b.loft(c, [[-1, 0.5, 0.2, 0.5], [-0.6, 0.62, 0.25, 0.5], [0.4, 0.6, 0.24, 0.49], [0.95, 0.5, 0.25, 0.5], [1.2, 0.42, 0.18, 0.46]], undefined, 5); b.box(IRON, 1.3, 0.2, 0.16, [0, 0.36, 1.35], [0, 0, 0], 0.06); for (let i = -2; i < 3; i++) b.box(STEEL, 0.06, 0.26, 0.1, [i * 0.15, 0.55, 1.21], [0.1, 0, 0], 0.02); lamps(b, 0.42, 0.62, 1.14);
    for (const s of [-1, 1]) { b.box(d, 0.24, 0.36, 1.02, [s * 0.74, 0.5, 0], [0, 0, 0], 0.08).loft(d, [[0.45, 0.17, 0.05, 0.72], [0.85, 0.18, 0.07, 0.8], [1.25, 0.17, 0.05, 0.66]], [s * 0.74, 0, 0], 4).loft(d, [[-1.3, 0.24, 0.05, 0.8], [-0.82, 0.26, 0.07, 0.97], [-0.34, 0.24, 0.05, 0.78]], [s * 0.88, 0, 0], 4); for (let i = -1; i < 2; i++) b.ball(0xffd23f, 0.045, [s * 0.865, 0.56, i * 0.32], 1, 6, 4); b.lathe(STEEL, [[0.08, 0], [0.08, 0.55], [0.12, 0.62], [0.1, 0.64]], [s * 0.42, 0.7, -0.92]); } b.tube(STEEL, [[-0.46, 0.6, -0.68], [-0.44, 1.35, -0.72], [0.44, 1.35, -0.72], [0.46, 0.6, -0.68]], 0.05, 16); },
  (b, c, d) => { b.loft(c, [[-1, 0.34, 0.15, 0.45], [-0.5, 0.45, 0.17, 0.44], [0.2, 0.4, 0.15, 0.43], [0.8, 0.27, 0.15, 0.44], [1.4, 0.13, 0.09, 0.4], [1.85, 0.03, 0.02, 0.37]], undefined, 2.4).loft(d, [[0.4, 0.05, 0.06, 0.59], [0.95, 0.06, 0.06, 0.58], [1.55, 0.03, 0.03, 0.46]]);
    for (const s of [-1, 1]) b.loft(d, [[-0.75, 0.16, 0.16, 0.46], [-0.3, 0.2, 0.19, 0.46], [0.2, 0.15, 0.14, 0.44], [0.55, 0.05, 0.05, 0.42]], [s * 0.6, 0, 0], 2.3).loft(d, [[1.15, 0.24, 0.025, 0.36], [1.4, 0.2, 0.025, 0.34]], [s * 0.42, 0, 0]).loft(c, [[-1.4, 0.03, 0.16, 1.24], [-1.1, 0.04, 0.28, 0.98], [-0.7, 0.03, 0.08, 0.72]], [s * 0.42, 0, 0]).ball(0xffffff, 0.09, [s * 0.6, 0.65, -0.3], [1, 0.3, 1], 9, 5); b.lathe(IRON, [[0.16, 0], [0.24, 0.35]], [0, 0.56, -1.12], [-1.57, 0, 0]).ball(0xff8c1a, 0.17, [0, 0.56, -1.4], [1, 1, 0.3]).loft(d, [[-1.42, 0.45, 0.03, 1.4], [-1.18, 0.45, 0.03, 1.36]]); },
];
const cache = {}; const memo = (k, f) => cache[k] ||= f();
const wheelGeo = (r, d) => memo(`w${r}-${d}`, () => { const w = r > 0.33 ? 0.27 : 0.18, b = new Builder(true).lathe(0x24222b, [[r * 0.6, -w], [r * 0.9, -w], [r, -w * 0.6], [r, w * 0.6], [r * 0.9, w], [r * 0.6, w]], [0, 0, 0], [0, 0, 1.57], 1, 14); for (const s of [-1, 1]) { b.torus(0xf4f1e8, r * 0.76, 0.014, [s * w * 1.02, 0, 0], [0, 1.57, 0]).lathe(d, [[0, 0.03], [r * 0.24, 0.02], [r * 0.32, -0.05], [r * 0.6, -0.03], [r * 0.64, 0.01]].reverse(), [s * w * 0.9, 0, 0], [0, 0, -s * 1.57], 1, 9).ball(0xfff6e4, r * 0.15, [s * w * 1.05, 0, 0], 1, 6, 4); } for (let i = 0; i < 14; i++) b.add(new T.BoxGeometry(w * 1.7, 0.035, 0.05), 0x15131a, [0, Math.sin(i * 0.4488) * r, Math.cos(i * 0.4488) * r], [-i * 0.4488 + 1.57, 0, 0]); return b.geo(); });

export function buildKart({ char, kart = 0, paint = 0, hat: h = 0 }) {
  const ch = CHARS[char], R = RACERS[ch.id], root = new T.Group(), tilt = new T.Group(), P = PAINTS[paint] ?? PAINTS[0], D = R.trim === P ? 0xfff6e4 : R.trim; root.add(tilt);
  const body = new T.Mesh(memo(`k${kart}-${paint}-${char}`, () => { const b = new Builder(true); chassis(b); BODIES[kart](b, P, D); return b.geo(); }), paintM), part = n => new T.Mesh(memo(n + char, () => unpack(R[n])), skinM);
  const torso = part('torso'), arms = part('arms'), cheer = part('cheer'), head = part('head'); torso.position.set(0, 0.6, -0.3); arms.position.set(0, 0.93, -0.3); head.position.set(0, 1.04, -0.3); cheer.position.copy(arms.position); cheer.visible = false;
  if (h) { const m = new T.Mesh(memo('hat' + h, () => { const b = new Builder(true); hat(b, h); return b.geo(); }), solid); m.scale.setScalar(R.hat[2]); m.position.set(0, R.hat[0] - 0.98 * R.hat[2], R.hat[1] + 0.05); head.add(m); }
  tilt.add(body, torso, arms, cheer, head);
  const wheels = [[-0.82, 0.32, 0.85, 0.32], [0.82, 0.32, 0.85, 0.32], [-0.9, 0.42, -0.82, 0.42], [0.9, 0.42, -0.82, 0.42]].map(([x, y, z, r]) => { const w = new T.Mesh(wheelGeo(r, D), paintM); w.position.set(x, y, z); w.rotation.order = 'YXZ'; root.add(w); return w; });
  return { root, tilt, head, torso, arms, cheer, wheels, body };
}

const G = {
  palm: b => { b.tube(0x9a6b41, [[0, -0.6, 0], [0.12, 1.6, 0], [0.5, 3.6, 0], [1.1, 5.5, 0]], 0.23, 9); for (let i = 0; i < 6; i++) b.cyl(0x7a5230, 0.29, 0.2, 0.34, [0.02 + i * i * 0.028, 0.5 + i * 0.84, 0], [0, 0, -0.05 * i], 6);
    for (let i = 0; i < 9; i++) { const a = i * 0.698, L = 2.5 + (i % 3) * 0.3, v = [], ix = [], K = 4; for (let k = 0; k <= K; k++) { const t = k / K, d = t * L, y = 0.75 * Math.sin(t * 2.2) - t * t * 1.9, w = 0.52 * Math.sin(Math.min(1, t * 1.05 + 0.12) * Math.PI) + 0.04, sx = Math.sin(a), cz = Math.cos(a); v.push(1.1 + sx * d + cz * w, 5.5 + y - w * 0.45, cz * d - sx * w, 1.1 + sx * d, 5.5 + y, cz * d, 1.1 + sx * d - cz * w, 5.5 + y - w * 0.45, cz * d + sx * w); if (k) { const q = k * 3; ix.push(q - 3, q, q - 2, q - 2, q, q + 1, q - 2, q + 1, q - 1, q - 1, q + 1, q + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal; for (let q = 0; q < n.count; q++) if (n.getY(q) < 0) n.setXYZ(q, -n.getX(q), -n.getY(q), -n.getZ(q)); b.add(g, i % 2 ? 0x55bb3e : 0x3c9e3a); } for (let i = 0; i < 4; i++) b.ball(0xb5651d, 0.2, [1.1 + Math.sin(i * 1.6) * 0.32, 5.25, Math.cos(i * 1.6) * 0.32], 1, 6, 4); },
  bush: b => { for (const [x, y, z, r, c] of [[0, 0.5, 0, 0.9, 0x4aa83c], [0.8, 0.35, 0.2, 0.65, 0x5fc046], [-0.7, 0.35, 0.3, 0.7, 0x3d9638], [0.1, 0.9, -0.2, 0.6, 0x6fd04f]]) b.ball(c, r, [x, y, z], [1, 0.85, 1], 9, 6); for (let i = 0; i < 4; i++) b.ball([0xff6fa8, 0xffd23f][i % 2], 0.13, [Math.sin(i * 1.3) * 0.95, 0.7 + (i % 3) * 0.2, Math.cos(i * 1.3) * 0.75], 1, 5, 4); },
  tuft: b => { for (let i = 0; i < 7; i++) { const a = i * 0.9; b.cone(i % 2 ? 0x6cc046 : 0x4c9f3a, 0.11, 0.75 + (i % 3) * 0.25, [Math.sin(a) * 0.25, 0.35, Math.cos(a) * 0.25], [Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45], 3); } },
  drygrass: b => { for (let i = 0; i < 7; i++) { const a = i * 0.9; b.cone(i % 2 ? 0xd9b84c : 0xa8a03c, 0.1, 0.8 + (i % 3) * 0.25, [Math.sin(a) * 0.25, 0.35, Math.cos(a) * 0.25], [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5], 3); } },
  snowtuft: b => b.ball(0xffffff, 0.8, [0, 0.1, 0], [1.3, 0.45, 1], 9, 5).ball(0xe4f3ff, 0.5, [0.8, 0.05, 0.3], [1.2, 0.45, 1], 8, 5),
  icicle: b => { for (const [x, z, h, r] of [[0, 0, 3.2, 0.7], [0.8, 0.3, 2, 0.5], [-0.7, 0.2, 1.5, 0.45]]) b.cone(0x9fe3ff, r, h, [x, h / 2 - 0.2, z], [0, x, -x * 0.25], 5); },
  gumdrop: b => { for (const [x, z, r, c] of [[0, 0, 0.7, 0xff5d8f], [1.1, 0.2, 0.5, 0x4be3c1], [-0.8, 0.6, 0.45, 0xffd23f]]) b.cap(c, r, [x, 0, z], [0, 0, 0], [1, 1.35, 1]); },
  arch: b => { b.torus(0xc87a45, 7.5, 1.7, [0, 1.5, 0], [0, 0, 0], Math.PI).torus(0xe0a064, 7.6, 1.2, [0, 1.9, 0.5], [0, 0, 0], Math.PI); for (const s of [-1, 1]) b.rock(0xb96b3b, 2.4, [s * 7.6, 0.5, 0]).rock(0xd48f56, 1.5, [s * 9.4, 0.2, 1]); },
  rock: b => b.rock(0xd08f55, 1.3, [0, 0.5, 0], [1.2, 0.9, 1]).rock(0xb8713f, 0.75, [1.3, 0.3, 0.4]).rock(0xe3aa6d, 0.6, [-0.9, 1.1, 0.1], [1.3, 0.6, 1]).rock(0xb8713f, 0.4, [-1.4, 0.1, 0.7]),
  greyrock: b => b.rock(0x8b93a6, 1.3, [0, 0.5, 0], [1.2, 0.9, 1]).ball(0xffffff, 0.9, [0, 1.35, 0], [1.2, 0.4, 1], 7, 4),
  tent: b => b.cone(0xe63946, 2.6, 2.6, [0, 2.9, 0], [0, 0, 0], 6).cyl(0xfff1d6, 2.2, 2.4, 1.7, [0, 0.85, 0], [0, 0, 0], 6).box(0x5a3320, 1, 1.4, 0.2, [0, 0.7, 2.1]).ball(0xffc93c, 0.22, [0, 4.3, 0], 1, 6, 5),
  spiny: b => { b.cyl(0x3b8f4a, 0.35, 0.4, 2.6, [0, 1.3, 0], [0, 0, 0], 7).ball(0x3b8f4a, 0.35, [0, 2.6, 0]); for (const s of [-1, 1]) b.cyl(0x3b8f4a, 0.2, 0.2, 0.8, [s * 0.6, 1.4 + s * 0.3, 0], [0, 0, 1.57], 6).cyl(0x3b8f4a, 0.2, 0.2, 0.9, [s * 0.95, 1.8 + s * 0.3, 0], [0, 0, 0], 6); },
  house: b => { b.box(0xb98a5e, 5, 6, 5, [0, 3, 0]).box(0x8f6540, 5.4, 0.5, 5.4, [0, 6.1, 0]); for (const [x, z, r] of [[0, 2.53, 0], [0, -2.53, 0], [2.53, 0, 1.57], [-2.53, 0, 1.57]]) b.box(0xffd873, 0.9, 1.3, 0.1, [x + (r ? 0 : -1.2), 4, z + (r ? -1.2 : 0)], [0, r, 0]).box(0xffd873, 0.9, 1.3, 0.1, [x + (r ? 0 : 1.2), 4, z + (r ? 1.2 : 0)], [0, r, 0]).box(0x4b2c18, 1.2, 2.2, 0.12, [x, 1.1, z], [0, r, 0]); },
  dome: b => b.box(0x8d7fb8, 5, 4.6, 5, [0, 2.3, 0]).ball(0x2ec4a6, 2.3, [0, 4.6, 0], [1, 1.1, 1], 10, 8).cone(0xffc93c, 0.2, 1.6, [0, 7.7, 0], [0, 0, 0], 5).box(0xffd873, 1.4, 2.4, 0.1, [0, 1.6, 2.52]).box(0xffd873, 1.4, 2.4, 0.1, [0, 1.6, -2.52]),
  lampion: b => { b.cyl(0x4b2c18, 0.1, 0.14, 4.4, [0, 2.2, 0], [0, 0, 0], 5).box(0x4b2c18, 1.6, 0.12, 0.12, [0, 4.3, 0]); for (const [s, c] of [[-1, 0xff5a5f], [1, 0xffd23f]]) b.cyl(c, 0.3, 0.3, 0.6, [s * 0.7, 3.75, 0], [0, 0, 0], 6).cone(0xe0a526, 0.36, 0.3, [s * 0.7, 4.15, 0], [0, 0, 0], 6); },
  stall: b => { b.box(0x7a4a2a, 3.2, 1, 1.6, [0, 0.5, 0]); for (let i = 0; i < 6; i++) b.box(i % 2 ? 0xffffff : 0xe63946, 0.6, 0.1, 2.4, [-1.5 + i * 0.6, 2.7, 0], [0.2, 0, 0]).ball([0xff8c1a, 0x9bd14b, 0xe63946][i % 3], 0.25, [-1.3 + i * 0.52, 1.2, 0], 1, 6, 5); for (const x of [-1.6, 1.6]) b.box(0x4b2c18, 0.12, 2.7, 0.12, [x, 1.35, 0.7]); },
  lighthouse: b => { for (let i = 0; i < 6; i++) b.cyl(i % 2 ? 0xffffff : 0xe63946, 2.6 - i * 0.22, 2.8 - i * 0.22, 3, [0, 1.5 + i * 3, 0], [0, 0, 0], 10); b.cyl(0x333a4a, 2.1, 2.1, 0.4, [0, 18.2, 0]).cyl(0xfff3a0, 1, 1, 1.8, [0, 19.2, 0]).cone(0xe63946, 1.5, 1.6, [0, 20.9, 0]); },
  crates: b => b.box(0xe07a3f, 2.4, 2.2, 4.4, [0, 1.1, 0]).box(0x2f7fd1, 2.4, 2.2, 4.4, [2.6, 1.1, 0.3]).box(0x2a9d5c, 2.4, 2.2, 4.4, [1.1, 3.3, 0.1], [0, 0.1, 0]),
  boat: b => b.box(0xf4f1e8, 2, 1, 4.6, [0, 0.4, 0]).cone(0xf4f1e8, 1.42, 2, [0, 0.4, 3.2], [1.57, 0.78, 0], 4).box(0xe63946, 2.1, 0.25, 4.7, [0, 0.95, 0]).cyl(0x7a4a2a, 0.09, 0.09, 5, [0, 3.4, 0], [0, 0, 0], 5).add(new T.ConeGeometry(1.6, 4, 3), 0xfff1d6, [0, 3.7, 0.9], [0, 0, 0], [0.08, 1, 1]),
  lamp: b => b.cyl(0x333a4a, 0.09, 0.14, 4.6, [0, 2.3, 0], [0, 0, 0], 5).ball(0xfff3a0, 0.36, [0, 4.8, 0], 1, 6, 4),
  pine: b => { b.cyl(0x6b4226, 0.22, 0.28, 1.2, [0, 0.6, 0], [0, 0, 0], 6); for (let i = 0; i < 3; i++) b.cone(i % 2 ? 0x2d7a55 : 0x246848, 1.7 - i * 0.42, 1.9, [0, 1.8 + i * 1.15, 0], [0, i, 0], 7).cone(0xffffff, 0.75 - i * 0.18, 0.8, [0, 2.42 + i * 1.15, 0], [0, i, 0], 7); },
  snowman: b => { b.ball(0xffffff, 0.9, [0, 0.75, 0]).ball(0xffffff, 0.65, [0, 1.95, 0]).ball(0xffffff, 0.45, [0, 2.8, 0]).cone(0xff8c1a, 0.09, 0.5, [0, 2.8, 0.6], [1.57, 0, 0], 5).torus(0xe63946, 0.42, 0.11, [0, 2.45, 0], [1.57, 0, 0]).cyl(0x23272f, 0.32, 0.32, 0.5, [0, 3.35, 0]).cyl(0x23272f, 0.52, 0.52, 0.06, [0, 3.1, 0]); for (const s of [-1, 1]) b.ball(0x15151c, 0.06, [s * 0.16, 2.92, 0.4], 1, 5, 4); },
  cabin: b => b.box(0x8a5a3b, 4, 2.6, 4, [0, 1.3, 0]).box(0xffffff, 3.2, 0.35, 4.8, [-1.15, 3.4, 0], [0, 0, 0.75]).box(0xffffff, 3.2, 0.35, 4.8, [1.15, 3.4, 0], [0, 0, -0.75]).box(0xffd873, 0.9, 0.9, 0.1, [0, 1.6, 2.02]).box(0xffd873, 0.9, 0.9, 0.1, [0, 1.6, -2.02]).box(0x5d6577, 0.6, 1.8, 0.6, [1.2, 4, -0.8]),
  lolly: b => { const c = [0xff5d8f, 0xffc93c, 0x4be3c1, 0x9b6bff]; b.cyl(0xffffff, 0.12, 0.12, 4, [0, 2, 0], [0, 0, 0], 6); for (let i = 0; i < 4; i++) b.cyl(c[i], 1.5 - i * 0.36, 1.5 - i * 0.36, 0.36 + i * 0.07, [0, 4.8, 0], [1.57, 0, 0], 12); },
  cane: b => { for (let i = 0; i < 7; i++) b.cyl(i % 2 ? 0xffffff : 0xe63946, 0.24, 0.24, 0.62, [0, 0.3 + i * 0.6, 0], [0, 0, 0], 7); for (let i = 0; i < 6; i++) { const a = i * 0.58; b.cyl(i % 2 ? 0xe63946 : 0xffffff, 0.24, 0.24, 0.55, [0.8 - Math.cos(a) * 0.8, 4.3 + Math.sin(a) * 0.8, 0], [0, 0, -a], 7); } },
  donut: b => { b.torus(0xd9975a, 1.4, 0.62, [0, 1.8, 0]).torus(0xff7fb0, 1.4, 0.56, [0, 1.8, 0.14]); for (let i = 0; i < 9; i++) b.box([0xffffff, 0xffd23f, 0x4be3c1][i % 3], 0.1, 0.36, 0.1, [Math.sin(i * 0.7) * 1.4, 1.8 + Math.cos(i * 0.7) * 1.4, 0.72], [0, 0, i]); },
  cupcake: b => { b.cyl(0x9b6bff, 1.3, 0.95, 1.4, [0, 0.7, 0], [0, 0, 0], 9); for (let i = 0; i < 3; i++) b.ball([0xffb3d1, 0xffd6e6, 0xffffff][i], 1.35 - i * 0.38, [0, 1.6 + i * 0.6, 0], [1, 0.6, 1]); b.ball(0xe63946, 0.27, [0, 3.35, 0], 1, 6, 4); },
  ball: b => { b.add(new T.IcosahedronGeometry(1.5, 1), 0xb98a4e, [0, 0, 0]); for (let i = 0; i < 4; i++) b.torus(0x7a5a2c, 1.5, 0.08, [0, 0, 0], [i * 0.8, i * 1.3, 0]); },
  snowball: b => b.add(new T.IcosahedronGeometry(1.6, 1), 0xf4faff).rock(0xbcd6ea, 0.5, [0.9, 0.9, 0.6]).rock(0xbcd6ea, 0.5, [-1, -0.4, -0.8]),
  cart: b => { b.box(0x9b5b2e, 2.4, 0.5, 1.6, [0, 0, 0]); for (let i = 0; i < 9; i++) b.ball(i % 2 ? 0xff8c1a : 0xffa733, 0.38, [-0.8 + (i % 3) * 0.8, 0.5 + (i > 5 ? 0.4 : 0), -0.45 + Math.floor(i / 3) % 3 * 0.45], 1, 6, 4); for (const x of [-0.8, 0.8]) for (const z of [-0.9, 0.9]) b.cyl(0x4b2c18, 0.5, 0.5, 0.14, [x, -0.6, z], [1.57, 0, 0], 9); },
  hook: b => b.box(0xffb703, 2.6, 2, 2.6, [0, 0, 0]).box(0x23272f, 2.65, 0.3, 2.65, [0, 0.4, 0]).box(0x23272f, 2.65, 0.3, 2.65, [0, -0.5, 0]).cyl(0x333a4a, 0.07, 0.07, 14, [0, 8, 0], [0, 0, 0], 5),
  press: b => b.cyl(0xff5d8f, 1.4, 1.4, 1.6, [0, 0, 0], [0, 0, 0], 12).cyl(0xffffff, 1.45, 1.45, 0.3, [0, 0.3, 0], [0, 0, 0], 12).cyl(0xffffff, 1.45, 1.45, 0.3, [0, -0.4, 0], [0, 0, 0], 12).ball(0xffc93c, 0.5, [0, 1.1, 0]),
  box: b => { b.box(0x9b6bff, 1.5, 1.5, 1.5); for (const a of [[0, 0, 0], [0, 1.57, 0], [1.57, 0, 0]]) b.add(new T.BoxGeometry(1.56, 0.25, 1.56), 0xffd23f, [0, 0, 0], a); b.box(0xffffff, 0.4, 0.4, 1.64).box(0xffffff, 1.64, 0.4, 0.4); },
  date: b => b.ball(0xa8521f, 0.42, [0, 0, 0], [0.75, 1.15, 0.75], 7, 6).ball(0xffc97a, 0.13, [0.12, 0.2, 0.26], 1, 5, 4).cone(0x3fa34d, 0.2, 0.22, [0, 0.52, 0], [0, 0, 0], 5),
  meteor: b => b.rock(0xff6a1a, 0.6).cone(0xffd23f, 0.45, 1.6, [0, 0, -1], [-1.57, 0, 0], 6),
  melon: b => { b.ball(0x2f8a40, 0.75, [0, 0, 0], 1, 10, 8); for (let i = 0; i < 4; i++) b.torus(0x9bd14b, 0.74, 0.06, [0, 0, 0], [0, i * 0.785, 0]); },
  honey: b => b.cyl(0xf5a623, 1.7, 1.9, 0.1, [0, 0.06, 0], [0, 0, 0], 11).cyl(0xffcf5c, 1, 1.1, 0.1, [0.2, 0.11, 0.1], [0, 0, 0], 9),
  barrel: b => b.cyl(0x9b2f1f, 0.62, 0.62, 1.4, [0, 0.72, 0], [0, 0, 0], 9).cyl(0xffc93c, 0.66, 0.66, 0.14, [0, 0.4, 0]).cyl(0xffc93c, 0.66, 0.66, 0.14, [0, 1.05, 0]).cyl(0x23272f, 0.04, 0.04, 0.4, [0, 1.6, 0], [0, 0, 0.3], 4).ball(0xffe98a, 0.13, [-0.08, 1.85, 0], 1, 5, 4),
  storm: b => { for (let i = 0; i < 6; i++) b.torus(i % 2 ? 0xbfe9ff : 0x6fb7e8, 0.45 + i * 0.26, 0.15, [Math.sin(i * 2) * 0.15, 0.25 + i * 0.55, Math.cos(i * 2) * 0.15], [1.57, 0, 0]); },
};
G.fan = b => { b.lathe(0xffffff, [[0.36, 0], [0.4, 0.4], [0.33, 0.85], [0, 1.08]], [0, 0, 0], [0, 0, 0], 1, 7); for (const s of [-1, 1]) b.cyl(0xffffff, 0.1, 0.09, 0.7, [s * 0.46, 0.85, 0.04], [0, 0, -s * 0.35], 4).ball(0xffffff, 0.14, [s * 0.14, 0.72, 0.28], [1, 1.15, 0.6], 5, 3).ball(INK, 0.07, [s * 0.13, 0.71, 0.35], [1, 1.2, 0.5], 4, 2); b.ball(0x7a1228, 0.12, [0, 0.5, 0.33], [1, 0.8, 0.4], 5, 3); };
G.stands = b => { for (let i = 0; i < 3; i++) b.box([0xe8483c, 0xfff0d2, 0x2a9fd0][i], 12, 0.9, 1.5, [0, 0.45 + i * 0.9 - 0.45, -i * 1.5]).box(0x6b4030, 12, 4 + i * 0.9, 1.4, [0, -2.5 + i * 0.45, -i * 1.5]); for (const s of [-1, 0, 1]) b.cyl(0xf2f2f2, 0.09, 0.09, 6.4, [s * 5.8, 3, -3.9], [0, 0, 0], 6); for (let i = 0; i < 8; i++) b.box(i % 2 ? 0xffffff : 0xe8483c, 1.5, 0.14, 4.8, [-5.25 + i * 1.5, 5.9, -2.2], [0.16, 0, 0]); };
G.press2 = G.press;
export const model = name => memo('g-' + name, () => { if (SHAPES[name]) return unpack(SHAPES[name]); const b = new Builder(); G[name](b); return b.geo(); });
