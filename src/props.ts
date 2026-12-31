import * as THREE from 'three';
import * as geo from './geo';
import { COMMON, U, O } from './env';
import { Geo, canvas, rng, FONT } from './mesh';
import { GHATS } from './data';
import { solidMat, glow, nightMats, person } from './ship';
const LIT = /* glsl */`vec3 lit(vec3 c,vec3 n){float d=dot(n,uSun);return c*(uAmb*(.75+.3*n.y)+uSunC*(max(d,0.)*.75+max(d+.4,0.)*.12)*.55);}`;
const TAIL = `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;
// ---- plants
function blob(g: Geo, x: number, y: number, z: number, r: number, sy: number, col: string, r0: () => number) {
  const I = new THREE.IcosahedronGeometry(1, 1), p = I.attributes.position, off = new Map<string, number>(), v: number[][] = [];
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(2)).join(); if (!off.has(k)) off.set(k, .78 + r0() * .42); const s = off.get(k)! * r; v.push([x + p.getX(i) * s, y + p.getY(i) * s * sy, z + p.getZ(i) * s]); }
  for (let i = 0; i < v.length; i += 3) g.tri(v[i], v[i + 1], v[i + 2], col);
}
function frond(g: Geo, y: number, a: number, len: number, up: number, drop: number, w: number, col: string) {
  const c = Math.cos(a), s = Math.sin(a), n = 3, pt = (t: number, k: number) => { const r = len * t, h = y + up * t - drop * t * t, ww = w * Math.sin(Math.min(1, t + .12) * 2.8) * k; return [c * r - s * ww, h - Math.abs(ww) * .35, s * r + c * ww]; };
  for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n; g.quad(pt(t, 0), pt(u, 0), pt(u, 1), pt(t, 1), col); g.quad(pt(t, -1), pt(u, -1), pt(u, 0), pt(t, 0), col); }
}
function plants() {
  const r = rng(5), out: Geo[] = [];
  let g = new Geo(); g.cyl(0, -.5, 0, .38, .22, 4.6, '#5b4630', 5); for (const [x, y, z, s] of [[0, 7.4, 0, 3.1], [2, 6.1, .8, 2.3], [-1.8, 6, -1, 2.4], [.2, 5.8, 2, 2.1]]) blob(g, x, y, z, s, .82, ['#3f6b22', '#4b7a2a', '#36601f'][r() * 3 | 0], r); out.push(g);
  g = new Geo(); g.cyl(0, -.5, 0, .24, .15, 9.4, '#8a7658', 5, [.8, .3]); for (let i = 0; i < 11; i++) { const q = new Geo(); frond(q, 8.9, i * .571 + r() * .3, 3.6 + r() * .7, 1.5 + (i % 3) * .7, 3.3, .55, i % 2 ? '#5c8a2c' : '#4b7726'); for (let k = 0; k < q.p.length; k += 3) { q.p[k] += .8; q.p[k + 2] += .3; } g.p.push(...q.p); g.n.push(...q.n); g.u.push(...q.u); g.c.push(...q.c); } out.push(g);
  g = new Geo(); for (const [x, z, h] of [[0, 0, 2.6], [1.3, .7, 2], [-1, 1, 1.7]]) { const a0 = r() * 6; g.cyl(x, -.3, z, .16, .11, h, '#8d9a4e', 5); for (let i = 0; i < 7; i++) { const q = new Geo(); frond(q, h - .4, a0 + i * .9, 2.4, 2.2, 2.6, .42, i % 2 ? '#7da63a' : '#6a9630'); for (let k = 0; k < q.p.length; k += 3) { q.p[k] += x; q.p[k + 2] += z; } g.p.push(...q.p); g.n.push(...q.n); g.u.push(...q.u); g.c.push(...q.c); } } out.push(g);
  g = new Geo(); for (let i = 0; i < 16; i++) { const a = i * .39 * 3, l = 1.2 + r() * 1.9, h = 7 + r() * 3, x = Math.cos(a) * .5, z = Math.sin(a) * .5; g.bar([x, 0, z], [x + Math.cos(a) * l * .5, h * .7, z + Math.sin(a) * l * .5], .06, '#8fa04c'); const tx = x + Math.cos(a) * l * .8, tz = z + Math.sin(a) * l * .8; g.tri([tx - .9, h * .55, tz], [tx + .9, h * .6, tz + .4], [tx + Math.cos(a) * 1.2, h + .4, tz + Math.sin(a) * 1.2], '#6f9a35'); g.tri([tx, h * .5, tz - .9], [tx + .3, h * .62, tz + .9], [tx + Math.cos(a), h + .1, tz + Math.sin(a)], '#5d8a2d'); } out.push(g);
  return out.map(q => q.done(true));
}
function inst(base: THREE.BufferGeometry, cap: number, attrs: Record<string, number>) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  for (const k in attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * attrs[k]), attrs[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return g;
}
const SWAY = `float sw=uChop*.5+.12;p.xz+=vec2(sin(uT*1.3+i0.x*.13),cos(uT*1.1+i0.z*.17))*sw*.05*p.y*step(2.,p.y);`;
export class Scenery {
  grp = new THREE.Group(); near: THREE.Mesh[] = []; far!: THREE.Mesh; bld!: THREE.Mesh; hut!: THREE.Mesh; town!: THREE.Points;
  radius = 2800; nearR = 330; private job: Generator<void, void> | null = null; private at = new THREE.Vector2(1e9, 0); private anchor = new THREE.Vector2(); private keep = 1;
  avoid: { x: number; z: number; r: number }[] = [];
  buf: { far: Float32Array; farB: Float32Array; nf: number; n: Float32Array[]; nb: Float32Array[]; nn: number[]; b: Float32Array; bd: Float32Array; nb2: number; h: Float32Array; hd: Float32Array; nh: number; t: Float32Array; nt: number };
  static CAP = { far: 24000, near: 420, b: 2600, h: 900, t: 700 };
  constructor(r: THREE.WebGLRenderer) {
    const pl = plants(), C = Scenery.CAP;
    // bake an impostor atlas once, so distant trees cost two triangles each
    const rt = new THREE.WebGLRenderTarget(1024, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 });
    const sc = new THREE.Scene(), bm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, vertexShader: `varying vec3 vC,vN;varying float vY;void main(){vC=color;vN=normal;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 vC,vN;varying float vY;void main(){vec3 n=normalize(vN);float k=.62+.34*n.y+.22*n.x;gl_FragColor=vec4(sqrt(vC*k*(.7+.04*vY)),1.);}` });
    const cam = new THREE.OrthographicCamera(-24, 24, 12, 0, -20, 20);
    pl.forEach((g, i) => { const m = new THREE.Mesh(g, bm); m.position.x = -18 + i * 12; sc.add(m); });
    r.setRenderTarget(rt); r.setClearColor('#3a5226', 0); r.clear(); r.render(sc, cam); r.setRenderTarget(null); r.setClearColor(0, 1);
    pl.forEach((g) => {
      const m = new THREE.Mesh(inst(g, C.near, { i0: 4, i1: 3 }), new THREE.ShaderMaterial({ uniforms: U as any, vertexColors: true, side: THREE.DoubleSide,
        vertexShader: `attribute vec4 i0;attribute vec3 i1;uniform float uT,uChop;varying vec3 vC,vN,vW;void main(){vec3 p=position*i0.w;float c=cos(i1.x),s=sin(i1.x);mat2 r=mat2(c,-s,s,c);p.xz=r*p.xz;${SWAY}vN=normal;vN.xz=r*vN.xz;vC=color*i1.z*(.7+.04*position.y);vec4 w=modelMatrix*vec4(p+i0.xyz,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: COMMON + LIT + `varying vec3 vC,vN,vW;void main(){vec3 E=vW-cameraPosition;float d=length(E);vec3 n=normalize(vN);if(!gl_FrontFacing)n=mix(-n,n,.6);gl_FragColor=vec4(fogged(lit(vC,n),E/d,d),1.);${TAIL}
        }` })); m.frustumCulled = false; this.near.push(m); this.grp.add(m);
    });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-6, 0, 0, 6, 0, 0, 6, 12, 0, -6, 12, 0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]);
    this.far = new THREE.Mesh(inst(q, C.far, { i0: 4, i1: 3 }), new THREE.ShaderMaterial({ uniforms: { ...U, tA: { value: rt.texture } } as any, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 i0;attribute vec3 i1;uniform float uT,uChop;varying vec2 vU;varying vec3 vW;varying float vK;void main(){vec4 b=modelMatrix*vec4(i0.xyz,1.);vec2 e=normalize(cameraPosition.xz-b.xz);vec3 p=position*i0.w;p.x*=i1.x;p.x+=sin(uT*1.3+i0.x*.13)*(uChop*.5+.12)*.05*p.y;b.xyz+=vec3(e.y*p.x,p.y,-e.x*p.x);vW=b.xyz;vU=vec2((uv.x+i1.y)*.25,uv.y);vK=i1.z;gl_Position=projectionMatrix*viewMatrix*b;}`,
      fragmentShader: COMMON + `uniform sampler2D tA;varying vec2 vU;varying vec3 vW;varying float vK;void main(){vec4 t=texture2D(tA,vU);if(t.a<.42)discard;vec3 E=vW-cameraPosition;float d=length(E);vec3 c=t.rgb/max(t.a,.5);c*=c*vK;c*=uAmb*.88+uSunC*(.17+.2*max(-dot(E/d,uSun),0.));gl_FragColor=vec4(fogged(c,E/d,d),1.);${TAIL}
      }` })); this.far.frustumCulled = false; this.grp.add(this.far);
    // buildings: one box, everything else is drawn by the shader
    const bx = new Geo(); bx.box(0, .5, 0, 1, 1, 1, '#ffffff'); bx.box(.2, 1.02, .15, .3, .05, .3, '#d8d0c0'); bx.box(-.25, 1.02, -.2, .16, .06, .16, '#303436');
    const bv = (h: string) => `attribute vec3 i0;attribute vec4 i1;attribute float i2;varying vec3 vN,vW,vC;varying vec2 vF;varying float vS;void main(){vec3 p=position*i1.xyz;float c=cos(i1.w),s=sin(i1.w);mat2 r=mat2(c,-s,s,c);vF=vec2(abs(normal.x)>.5?p.z:p.x,p.y);${h}p.xz=r*p.xz;vN=normal;vN.xz=r*vN.xz;vC=color;vS=i2;vec4 w=modelMatrix*vec4(p+i0,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
    this.bld = new THREE.Mesh(inst(bx.done(), C.b, { i0: 3, i1: 4, i2: 1 }), new THREE.ShaderMaterial({ uniforms: U as any, vertexColors: true, vertexShader: bv(''),
      fragmentShader: COMMON + LIT + /* glsl */`varying vec3 vN,vW,vC;varying vec2 vF;varying float vS;void main(){vec3 E=vW-cameraPosition;float d=length(E);
        float k=fract(vS*7.31);vec3 b=k<.22?vec3(.56,.5,.4):k<.4?vec3(.42,.2,.14):k<.55?vec3(.5,.52,.5):k<.68?vec3(.3,.42,.46):k<.82?vec3(.6,.42,.3):vec3(.62,.6,.55);vec3 c=b*vC;vec3 em=vec3(0.);
        if(abs(vN.y)<.5){vec2 q=vF/vec2(2.6+4.*fract(vS*13.7),3.1);vec2 g=fract(q),id=floor(q);float aa=clamp(d*.0016,.02,.4);
          float w=smoothstep(.2-aa,.2+aa,g.x)*smoothstep(.8+aa,.8-aa,g.x)*smoothstep(.3-aa,.3+aa,g.y)*smoothstep(.8+aa,.8-aa,g.y);w*=mix(1.,.45,smoothstep(300.,1400.,d));
          float r=h21(id+vS*91.);c=mix(c,vec3(.07,.09,.1),w*.88);c*=1.-.35*smoothstep(.12,.04,g.y)*exp(-d/900.);if(k>.3&&k<.75)c=mix(c,vec3(.72,.7,.62),smoothstep(.16,.1,g.y)*.7);c*=.85+.15*vn(vF*.35+vS*40.);
          em=(r<.5?vec3(1.,.7,.34):vec3(.85,.9,1.))*w*step(.52,h21(id+vS*37.))*uNight*.85;}
        gl_FragColor=vec4(fogged(lit(c,normalize(vN))+em,E/d,d),1.);${TAIL}
      }` })); this.bld.frustumCulled = false; this.grp.add(this.bld);
    const hg = new Geo(); hg.box(0, .3, 0, 1, .6, .8, '#ffffff'); const a = [-.6, .55, .55], b = [.6, .55, .55], c = [.6, 1, 0], e = [-.6, 1, 0]; hg.quad(a, b, c, e, '#ff0000'); hg.quad([.6, .55, -.55], [-.6, .55, -.55], e, c, '#ff0000'); hg.tri([.5, .6, .4], [.5, .6, -.4], [.5, .97, 0], '#ffffff'); hg.tri([-.5, .6, -.4], [-.5, .6, .4], [-.5, .97, 0], '#ffffff');
    this.hut = new THREE.Mesh(inst(hg.done(), C.h, { i0: 3, i1: 4, i2: 1 }), new THREE.ShaderMaterial({ uniforms: U as any, vertexColors: true, side: THREE.DoubleSide, vertexShader: bv(''),
      fragmentShader: COMMON + LIT + `varying vec3 vN,vW,vC;varying vec2 vF;varying float vS;void main(){vec3 E=vW-cameraPosition;float d=length(E);bool roof=vC.g<.5;float k=fract(vS*5.7);
        vec3 c=roof?(k<.45?vec3(.42,.45,.46):k<.75?vec3(.36,.17,.1):vec3(.2,.34,.42)):(k<.5?vec3(.4,.32,.22):vec3(.3,.42,.4));float s=sin(vF.x*9.);c*=1.-.14*s*exp(-d/90.);vec3 em=vec3(0.);
        if(!roof){float w=step(.35,fract(vF.x/2.6))*step(fract(vF.x/2.6),.65)*step(.5,vF.y)*step(vF.y,1.9);c=mix(c,vec3(.08),w*.8);em=vec3(1.,.6,.25)*w*uNight*step(.4,k);}
        gl_FragColor=vec4(fogged(lit(c,normalize(vN))+em,E/d,d),1.);${TAIL}
      }` })); this.hut.frustumCulled = false; this.grp.add(this.hut);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(C.t * 3), 3).setUsage(THREE.DynamicDrawUsage)); tg.setDrawRange(0, 0);
    this.town = new THREE.Points(tg, new THREE.PointsMaterial({ map: glow(), size: 9, color: '#ffbe70', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.town.frustumCulled = false; this.town.renderOrder = 5; this.grp.add(this.town);
    this.buf = { far: new Float32Array(C.far * 4), farB: new Float32Array(C.far * 3), nf: 0, n: pl.map(() => new Float32Array(C.near * 4)), nb: pl.map(() => new Float32Array(C.near * 3)), nn: [0, 0, 0, 0], b: new Float32Array(C.b * 3), bd: new Float32Array(C.b * 5), nb2: 0, h: new Float32Array(C.h * 3), hd: new Float32Array(C.h * 5), nh: 0, t: new Float32Array(C.t * 3), nt: 0 };
  }
  private *build(x: number, z: number) {
    const B = this.buf, C = Scenery.CAP, W = geo.W, D = geo.tex.image.data as unknown as Uint8Array, N = geo.N, wx = geo.win.x, wz = geo.win.z, R = this.radius;
    B.nf = B.nb2 = B.nh = B.nt = 0; B.nn.fill(0); let want = 0;
    const ci = Math.floor((x - wx) / W.dx), cj = Math.floor((z - wz) / W.dy), rj = Math.ceil(R / W.dy), ri = Math.ceil(R / W.dx), gx = Math.floor(wx / W.dx + .5), gz = Math.floor(wz / W.dy + .5);
    const wet = (i: number, j: number) => i < 0 || j < 0 || i >= N || j >= N || D[(j * N + i) * 4] > 128;
    // rows from the middle outwards, so nearby scenery always wins the space
    for (let q = 0; q <= rj * 2; q++) {
      const j = cj + (q & 1 ? -(q + 1 >> 1) : q >> 1); if (j < 9 || j > N - 10) continue;
      for (let i = Math.max(9, ci - ri); i <= Math.min(N - 10, ci + ri); i++) {
        const o = (j * N + i) * 4; if (D[o] > 40) continue;
        const t = D[o + 1] / 85, bu = D[o + 2] / 85; if (t < 1 && bu < 1) continue;
        const dx = (i - ci) * W.dx, dz = (j - cj) * W.dy, d = Math.hypot(dx, dz); if (d > R) continue;
        const e = d < 700 ? 8 : d < 1500 ? 5 : 3, sh = wet(i + e, j) || wet(i - e, j) || wet(i, j + e) || wet(i, j - e) || wet(i + e - 1, j + e - 1) || wet(i - e + 1, j - e + 1) || wet(i + e - 1, j - e + 1) || wet(i - e + 1, j + e - 1) || (e > 3 && (wet(i + 2, j) || wet(i - 2, j) || wet(i, j + 2) || wet(i, j - 2)));
        if (!sh && (d > 420 || t < 2)) { if (!(bu > 1 && e > 3)) continue; if (d > 900) continue; }
        const r = rng((gx + i) * 73856093 ^ (gz + j) * 19349663), cxw = wx + i * W.dx, czw = wz + j * W.dy;
        if (this.avoid.some(a => Math.abs(cxw + 17 - a.x) < a.r && Math.abs(czw + 18 - a.z) < a.r && Math.hypot(cxw + 17 - a.x, czw + 18 - a.z) < a.r)) continue;
        if (bu >= 1 && r() < bu * .42) {
          const city = czw < 24500 && cxw < 52000, X = cxw + 17 + (r() - .5) * 12, Z = czw + 18 + (r() - .5) * 12, big = bu > 1.5;
          if (geo.water(X, Z) < .12) {
            if ((city && big) || (big && r() < .35)) { if (B.nb2 < C.b) { const k = B.nb2++, fl = city ? 3 + Math.floor(r() ** 1.5 * 9) : 1 + Math.floor(r() * 4); B.b.set([X - x, 2, Z - z], k * 3); B.bd.set([11 + r() * 13, fl * 3.1 + .6, 10 + r() * 12, (r() - .5) * .3 + .5, r()], k * 5); if (B.nt < C.t && r() < .3) B.t.set([X - x + 12, 7, Z - z + 12], B.nt++ * 3); } }
            else if (B.nh < C.h) { const k = B.nh++; B.h.set([X - x, 2.1, Z - z], k * 3); B.hd.set([9 + r() * 7, 5 + r() * 1.6, 7 + r() * 3, r() * 3, r()], k * 5); if (B.nt < C.t && r() < .22) B.t.set([X - x + 8, 5, Z - z + 5], B.nt++ * 3); }
          }
        }
        if (t >= 1) {
          const n = d < 700 ? 1 + t * 1.6 : d < 1700 ? 1 + t * .7 : t * .8, big = d > 1700 ? 1.45 : 1;
          for (let k = 0; k < n; k++) {
            const a = r(), b2 = r(), kd = r(), s = (.72 + r() * .62), tint = .78 + r() * .45, rot = r() * 6.28; if (r() > this.keep) continue;
            const X = cxw + a * W.dx, Z = czw + b2 * W.dy, f = geo.water(X, Z); if (f > .3) continue;
            const ty = kd < .5 ? 0 : kd < .78 ? 1 : kd < .88 ? 2 : 3, y = geo.height(f) - .15; want++;
            if (d < this.nearR && B.nn[ty] < C.near) { const c = B.nn[ty]++; B.n[ty].set([X - x, y, Z - z, s], c * 4); B.nb[ty].set([rot, 0, tint], c * 3); }
            else if (B.nf < C.far) { const c = B.nf++; B.far.set([X - x, y, Z - z, s * big], c * 4); B.farB.set([(rot > 3.14 ? 1 : -1) * big, ty, tint], c * 3); }
          }
        }
      }
      if (q % 2) yield;
    }
    const up = (m: THREE.Mesh, k: string, a: Float32Array, n: number, st = 0, off = 0) => { const at = m.geometry.attributes[k] as THREE.BufferAttribute; if (!st) (at.array as Float32Array).set(a.subarray(0, n * at.itemSize)); else for (let i = 0; i < n; i++) for (let j = 0; j < at.itemSize; j++) (at.array as Float32Array)[i * at.itemSize + j] = a[i * st + off + j]; at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n; };
    this.near.forEach((m, i) => { up(m, 'i0', B.n[i], B.nn[i]); up(m, 'i1', B.nb[i], B.nn[i]); m.visible = B.nn[i] > 0; });
    up(this.far, 'i0', B.far, B.nf); up(this.far, 'i1', B.farB, B.nf);
    up(this.bld, 'i0', B.b, B.nb2); up(this.bld, 'i1', B.bd, B.nb2, 5, 0); up(this.bld, 'i2', B.bd, B.nb2, 5, 4); up(this.hut, 'i0', B.h, B.nh); up(this.hut, 'i1', B.hd, B.nh, 5, 0); up(this.hut, 'i2', B.hd, B.nh, 5, 4);
    const tp = this.town.geometry.attributes.position as THREE.BufferAttribute; (tp.array as Float32Array).set(B.t.subarray(0, B.nt * 3)); tp.needsUpdate = true; this.town.geometry.setDrawRange(0, B.nt);
    this.anchor.set(x, z);
  }
  reset() { this.job = null; this.at.set(1e9, 0); }
  update(x: number, z: number, all = false) {
    if (!this.job && Math.hypot(x - this.at.x, z - this.at.y) > 90) { this.at.set(x, z); this.job = this.build(x, z); }
    if (this.job) { const t = performance.now(); while (all || performance.now() - t < 1.4) if (this.job.next().done) { this.job = null; break; } }
    this.grp.position.set(this.anchor.x - O.x, 0, this.anchor.y - O.z);
    const p = this.town.material as THREE.PointsMaterial; p.opacity = U.uNight.value * .8; this.town.visible = p.opacity > .02;
  }
}
// ---- ghats
export interface Ghat { id: string; x: number; z: number; nx: number; nz: number; grp: THREE.Group; crowd: THREE.InstancedMesh; len: number }
/** Local point (along quay, up, out over the river) to world. */
export const local = (g: { x: number; z: number; nx: number; nz: number }, a: number, out: number) => ({ x: g.x + g.nz * a + g.nx * out, z: g.z - g.nx * a + g.nz * out });
export function board(text: string, sub: string, bg: string) {
  return canvas(1024, 192, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffe7a6'; c.lineWidth = 8; c.strokeRect(9, 9, w - 18, h - 18); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `800 92px ${FONT}`; c.fillText(text, w / 2, 80, w - 50); c.font = `600 40px ${FONT}`; c.fillStyle = '#ffe7a6'; c.fillText(sub, w / 2, 154, w - 50); });
}
export function makeGhat(id: string): Ghat {
  const [x, z, nx, nz] = geo.W.ghats[id], g = GHATS[id], S = new Geo(), big = g.size, half = big === 3 ? 190 : 42 + big * 14, grp = new THREE.Group();
  for (let a = -half; a < half - 1; a += 38) { // pontoons
    const c = a + 19; S.box(c, .55, 13, 36.6, 1.7, 14, '#3f4a4d'); S.box(c, 1.45, 13, 36.8, .16, 14.2, '#77796f');
    for (let i = -1; i <= 1; i++) { S.box(c + i * 13, 3.2, 8, .22, 3.5, .22, '#d8dcd6'); S.box(c + i * 13, 3.2, 17, .22, 3.5, .22, '#d8dcd6'); }
    S.box(c, 5.05, 12.4, 36, .14, 11.8, '#2f7f63'); S.box(c, 5.0, 18.3, 36, .5, .1, '#c8202f'); for (let i = 0; i < 6; i++) S.cyl(c - 15 + i * 6, 1.5, 19.3, .22, .22, .75, '#e5b021', 6);
    for (let i = 0; i < 5; i++) S.cyl(c - 15 + i * 7.4, .3, 20.2, .62, .62, .9, '#171717', 7);
    S.box(c, 1.6, -3, 5, .22, 20, '#8a8c84'); for (const s of [-2.5, 2.5]) S.box(c + s, 2.2, -3, .12, 1.1, 20, '#e8c23a');
  }
  for (let i = 0; i < big * 7; i++) { const a = (i / (big * 7) - .5) * half * 1.7; S.box(a, 2.1, 15 + (i % 3), 1.1, 1, 1, ['#a8743c', '#3c7f8d', '#b8483c'][i % 3], i); S.cyl(a + 1.7, 1.55, 14 + (i % 2) * 2, .45, .5, .7, '#d8c49a', 7); }
  const tl = big === 3 ? 260 : big === 2 ? 80 : 36, th = big === 3 ? 13 : big === 2 ? 8 : 4.4, tz = -30;
  S.box(0, 1.9, -20, tl + 60, .3, 26, '#8b877c'); S.box(0, 2 + th / 2, tz, tl, th, 17, '#e9dfc4');
  for (let y = 0; y < Math.floor(th / 4.2); y++) { S.box(0, 2 + y * 4.2 + 4.1, tz + 9.2, tl + 1.5, .4, 2.6, '#c8202f'); for (let a = -tl / 2 + 3; a < tl / 2; a += 6.4) { S.box(a, 2 + y * 4.2 + 2, tz + 9.8, .5, 4, .5, '#fbf6e6'); S.box(a + 3.2, 2 + y * 4.2 + 1.9, tz + 8.55, 3.6, 2.4, .1, '#38505a'); } }
  S.box(0, 2 + th + .3, tz, tl + 3, .6, 19, '#b9b4a4');
  for (let i = 0; i < 6 * big; i++) { const a = (i / (6 * big) - .5) * (tl + 50); S.box(a, 3.3, -13, 2.6, .1, 2.6, ['#c8202f', '#1f62a8', '#e0a52a', '#2f8a5b'][i % 4], .1 * (i % 5)); for (const s of [-1, 1]) S.box(a + s * 1.1, 2.6, -13, .08, 1.5, .08, '#8a6a44'); S.box(a, 2.5, -13.3, 2.1, .7, 1, '#9a6b3e'); }
  const m = new THREE.Mesh(S.done(), solidMat()); m.receiveShadow = m.castShadow = true; grp.add(m);
  const tx = board(g.bn + (id === 'dhaka' ? '' : ' লঞ্চ ঘাট'), id === 'dhaka' ? 'ঢাকা নদী বন্দর  •  SADARGHAT' : g.en.toUpperCase(), '#0f5b46'), sm = new THREE.MeshLambertMaterial({ map: tx, emissiveMap: tx, emissive: '#fff', emissiveIntensity: 0 }); nightMats.push(sm);
  const wS = big === 3 ? 44 : 22, sg = new THREE.Mesh(new THREE.PlaneGeometry(wS, wS * .1875), sm); sg.position.set(0, 2 + th + wS * .094 + .7, tz + 9.4); grp.add(sg);
  const s2 = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.44), sm); s2.position.set(0, 6.4, 18.4); grp.add(s2);
  const lp: number[] = []; for (let a = -half + 8; a < half; a += 19) lp.push(a, 4.8, 17); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const lm = new THREE.PointsMaterial({ map: glow(), size: 11, color: '#fff0cc', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const pts = new THREE.Points(lg, lm); pts.renderOrder = 5; pts.onBeforeRender = () => { lm.opacity = U.uNight.value; }; grp.add(pts);
  const n = [0, 50, 90, 190][big], cr = new THREE.InstancedMesh(person(), new THREE.MeshLambertMaterial({ vertexColors: true }), n), r = rng(x | 0), M = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const q = r() < .65, a = (r() - .5) * half * 1.9; M.makeRotationY(r() * 6.28).setPosition(a, q ? 1.55 : 2.05, q ? 8 + r() * 11 : -21 + r() * 9); cr.setMatrixAt(i, M); cr.setColorAt(i, c.setHSL(r(), .55, .3 + r() * .4)); }
  grp.add(cr); grp.rotation.y = Math.atan2(nx, nz);
  return { id, x, z, nx, nz, grp, crowd: cr, len: half };
}
export function freeGroup(o: THREE.Object3D) { o.traverse(q => { const m = q as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mt = m.material as any; if (mt && mt !== solidMat()) { mt.map && mt.map !== glow() && mt.map.dispose(); const i = nightMats.indexOf(mt); if (i >= 0) nightMats.splice(i, 1); mt.dispose(); } }); o.removeFromParent(); }
// ---- bridges, at surveyed positions
export interface Span { b: geo.Bridge; grp: THREE.Group; piers: { x: number; z: number }[] }
export const pierList = (b: geo.Bridge) => { const p: { x: number; z: number; t: number }[] = [], sp = /পায়রা/.test(b.name || '') ? 130 : 58, c = Math.cos(b.a), s = Math.sin(b.a); // a wide navigation span sits over the channel
  const half = Math.max(56, sp / 2), add = (t: number) => p.push({ x: b.x + c * t, z: b.z + s * t, t }); for (let t = -half; t > -b.l - sp * 2; t -= sp) add(t); p.reverse(); for (let t = half; t < b.r + sp * 2; t += sp) add(t); return p; };
export function makeBridge(b: geo.Bridge): Span {
  const S = new Geo(), pr = pierList(b), a0 = pr[0].t - 60, a1 = pr[pr.length - 1].t + 60, H = 18.5, L = a1 - a0, mid = (a0 + a1) / 2, payra = /পায়রা/.test(b.name || ''), grp = new THREE.Group(), w = b.rail ? 9 : 17;
  const col = b.rail ? '#8f9793' : '#b9b7ab';
  S.box(mid, H + .9, 0, L, 1.2, w, col); S.box(mid, H - .3, 0, L, 1.4, w * .55, '#8e8d84'); for (const s of [1, -1]) { S.box(mid, H + 2, s * (w / 2 - .2), L, 1, .3, b.rail ? '#7b8a86' : '#d9d5c4'); }
  for (const p of pr) { for (const s of [1, -1]) S.box(p.t, H / 2 - 2, s * w * .25, 2.2, H + 4, 2.6, '#a3a196'); S.box(p.t, H - 1.3, 0, 3, 1.4, w * .85, '#9b998e'); S.box(p.t, .8, 0, 6, 1.8, w * .8, '#7d7b70'); S.box(p.t, 2.2, 0, 6.1, .5, w * .81, '#e6b422');
    if (payra) { S.box(p.t, H + 10, 0, 1.6, 18, 1, '#ddd9ca'); for (let i = 1; i < 8; i++) for (const s of [1, -1]) S.bar([p.t, H + 19 - i * .7, 0], [p.t + s * i * 7.6, H + 1.5, 0], .09, '#e8c23a'); }
    if (b.rail) for (const s of [1, -1]) S.box(p.t, H + 4.5, s * 4, .3, 6, .3, '#6b7774'); }
  for (let t = a0; t < a1; t += 29) for (const s of [1, -1]) if (!b.rail) S.bar([t, H + 1.5, s * (w / 2 - .4)], [t, H + 9, s * (w / 2 - 1.6)], .1, '#8b9290');
  const cols = ['#c8202f', '#1f62a8', '#e8e6de', '#2f8a5b']; if (!b.rail) for (let i = 0; i < 9; i++) { const t = a0 + 40 + i * L / 9.5, big = i % 3 === 0; S.box(t, H + (big ? 3.3 : 2.5), i % 2 ? 4 : -4, big ? 10 : 4.4, big ? 3 : 1.6, 2.4, cols[i % 4]); }
  const m = new THREE.Mesh(S.done(), solidMat()); m.castShadow = true; grp.add(m);
  if (b.name) for (const s of [1, -1]) { const nm = b.name.replace(/.*\((.*)\)/, '$1').replace('Patuakhali Bridge', 'পটুয়াখালী সেতু'), q = new THREE.Mesh(new THREE.PlaneGeometry(26, 4.9), new THREE.MeshLambertMaterial({ map: board(nm, 'সর্বোচ্চ উচ্চতা সীমা মেনে চলুন', '#0f4f7a') })); q.position.set(0, H + 1.6, s * (w / 2 + .1)); if (s < 0) q.rotation.y = Math.PI; grp.add(q); }
  const lp: number[] = []; for (let t = a0; t < a1; t += 29) for (const s of [1, -1]) lp.push(t, H + 9, s * (w / 2 - 1.8)); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); const lm = new THREE.PointsMaterial({ map: glow(), size: 13, color: '#ffc47a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), pts = new THREE.Points(lg, lm); pts.onBeforeRender = () => { lm.opacity = U.uNight.value; }; pts.renderOrder = 5; grp.add(pts);
  grp.rotation.y = -b.a; return { b, grp, piers: pr };
}
