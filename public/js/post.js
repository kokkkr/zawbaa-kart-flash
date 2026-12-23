// Final picture: anti-aliased HDR render, soft bloom, speed blur, colour grading and tone mapping in a few cheap passes.
import * as T from 'three';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;' + fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
export class Post {
  constructor(r) {
    this.r = r; r.info.autoReset = false; const type = T.UnsignedInt101111Type ?? T.HalfFloatType, format = T.UnsignedInt101111Type ? T.RGBFormat : T.RGBAFormat, rt = o => new T.WebGLRenderTarget(4, 4, { type, format, depthBuffer: false, ...o });
    this.main = rt({ depthBuffer: true, samples: 4 }); this.a = rt(); this.b = rt(); this.c = rt(); this.d = rt(); this.w = this.h = 0;
    this.scene = new T.Scene(); this.cam = new T.Camera(); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const t = () => ({ value: null }), v2 = () => ({ value: new T.Vector2() });
    // keeps only what is brighter than a lit white surface
    this.bright = pass('uniform sampler2D m;uniform vec2 s;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 t=min(texture2D(m,u+o*s).rgb,vec3(6.));float l=max(t.r,max(t.g,t.b));c+=t*smoothstep(1.02,1.9,l)/(1.+l*.25);}gl_FragColor=vec4(c*.25,1.);}', { m: t(), s: v2() });
    this.blur = pass('uniform sampler2D m;uniform vec2 s;void main(){vec3 c=texture2D(m,u).rgb*.227;c+=(texture2D(m,u+s*1.385).rgb+texture2D(m,u-s*1.385).rgb)*.316;c+=(texture2D(m,u+s*3.231).rgb+texture2D(m,u-s*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { m: t(), s: v2() });
    this.out = pass(`uniform sampler2D m,b1,b2;uniform float bloom,speed,time,asp,fine;uniform vec3 lo,hi;
float h1(float n){return fract(sin(n)*43758.5453);}
vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,q=1.-d*d/(p+d-.76);c*=q/p;float g=1.-1./(.15*(p-q)+1.);return mix(c,vec3(q),g);}
void main(){vec2 d=u-vec2(.5,.46);float r=length(d*vec2(asp,1.));vec3 c=texture2D(m,u).rgb;
if(speed>.01){float k=speed*.021*smoothstep(.3,1.,r),j=h1(dot(u,vec2(127.1,311.7)));vec3 s=c;for(int i=1;i<7;i++)s+=texture2D(m,u-d*k*(float(i)-j*.9)).rgb;c=s/7.;}
if(bloom>0.)c+=(texture2D(b1,u).rgb*.6+texture2D(b2,u).rgb*.75)*bloom;
c=neutral(c*1.1);float l=dot(c,vec3(.25,.65,.1));c=mix(vec3(l),c,1.07);c*=mix(lo,hi,smoothstep(0.,.75,l));c=mix(c,c*c*(3.-2.*c),.12);
if(speed>.5){float a=atan(d.y,d.x*asp)*26.,z=h1(floor(a)+floor(time*16.)*7.);c+=smoothstep(.93,1.,z)*smoothstep(.42,.95,r)*(1.-abs(fract(a)*2.-1.))*(speed-.5)*.55;}
c*=1.-.26*smoothstep(.55,1.15,r);c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h1(dot(u,vec2(91.7,311.3))+time)-.5)/255.;gl_FragColor=vec4(c,1.);}`,
      { m: t(), b1: t(), b2: t(), bloom: { value: 1 }, speed: { value: 0 }, time: { value: 0 }, asp: { value: 1 }, fine: { value: 1 }, lo: { value: new T.Vector3(1, 1, 1) }, hi: { value: new T.Vector3(1, 1, 1) } });
  }
  config(q, retro) { const n = retro ? 0 : q ? 4 : 2; if (this.main.samples !== n) { this.main.dispose(); this.main.samples = n; } this.soft = q > 0 && !retro; this.main.texture.minFilter = this.main.texture.magFilter = retro ? T.NearestFilter : T.LinearFilter; }
  size(w, h) { if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.main.setSize(w, h); const k = (n, a, b) => { const x = Math.max(2, Math.round(w / n)), y = Math.max(2, Math.round(h / n)); a.setSize(x, y); b.setSize(x, y); }; k(4, this.a, this.b); k(14, this.c, this.d); }
  run(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  soften(from, a, b) { const U = this.blur.uniforms; U.m.value = from.texture; U.s.value.set(1 / a.width, 0); this.run(this.blur, b); U.m.value = b.texture; U.s.value.set(0, 1 / a.height); this.run(this.blur, a); }
  /** Renders one view of the game into the rectangle x,y,w,h of the canvas. */
  render(scene, cam, x, y, w, h, speed = 0) {
    const r = this.r, g = scene.userData.grade, U = this.out.uniforms; this.size(w, h); r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    if (this.soft) { this.bright.uniforms.m.value = this.main.texture; this.bright.uniforms.s.value.set(1 / w, 1 / h); this.run(this.bright, this.a); this.soften(this.a, this.a, this.b); this.soften(this.a, this.c, this.d); }
    U.m.value = this.main.texture; U.b1.value = this.a.texture; U.b2.value = this.c.texture; U.bloom.value = this.soft ? g?.bloom ?? 1 : 0; U.speed.value = this.soft ? speed : 0; U.time.value = (performance.now() / 1000) % 50; U.asp.value = w / h; U.lo.value.set(...(g?.lo || [1, 1, 1])); U.hi.value.set(...(g?.hi || [1, 1, 1]));
    r.setRenderTarget(null); r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); this.quad.material = this.out; r.render(this.scene, this.cam);
  }
}
