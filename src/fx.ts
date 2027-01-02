import * as THREE from 'three';
import { U, O } from './env';
/** Spray, mist and funnel smoke in one draw call; and a flock of river terns. */
export class Fx {
  n = 260; pts: THREE.Points; birds: THREE.InstancedMesh; private p: Float32Array; private k: Float32Array; private v = new Float32Array(260 * 4); private w = new Float64Array(260 * 2); private i = 0; private acc = 0; private sm = 0; private B: { a: number; r: number; h: number; s: number; p: number }[] = []; private c = { x: 0, z: 0 };
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry(); this.p = new Float32Array(this.n * 3); this.k = new Float32Array(this.n * 4); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('k', new THREE.BufferAttribute(this.k, 4).setUsage(THREE.DynamicDrawUsage));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uH: { value: 700 } } as any, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 k;uniform float uH;uniform vec3 uSun;varying vec4 vK;varying vec2 vL;void main(){vK=k;vL=(viewMatrix*vec4(uSun,0.)).xy;vec4 m=viewMatrix*modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(220.,k.x*uH/max(1.,-m.z));if(k.y<=0.)gl_Position=vec4(9.,9.,9.,1.);}`,
      fragmentShader: `uniform vec3 uAmb,uSunC,uSun;uniform sampler2D tC;varying vec4 vK;varying vec2 vL;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;float c0=cos(vK.w),s0=sin(vK.w);vec2 u=mat2(c0,-s0,s0,c0)*q;float n=texture2D(tC,u*.17+vK.w*.31).r+(texture2D(tC,u*.4+vK.w).g-.5)*.4;float a=smoothstep(1.,.1,r+(.62-n)*1.5)*vK.y;vec3 nn=vec3(q.x*2.,-q.y*2.,sqrt(max(0.,1.-r*r)));float l=clamp(dot(nn.xy,vL)+nn.z*.35+(n-.5)*.9,0.,1.);vec3 c=mix(vec3(.93,.94,.92),vec3(.17,.16,.155),vK.z)*(uAmb*(.75+.3*nn.y)+uSunC*(.08+.5*l));gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.pts.frustumCulled = false; this.pts.renderOrder = 6; scene.add(this.pts);
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([.45, 0, 0, -.25, 0, .02, 0, .02, .75, -.25, 0, .02, -.3, .02, .8, 0, .02, .75, 0, .02, .75, -.3, .02, .8, -.42, 0, 1.5, .45, 0, 0, 0, .02, -.75, -.25, 0, -.02, -.25, 0, -.02, 0, .02, -.75, -.3, .02, -.8, 0, .02, -.75, -.42, 0, -1.5, -.3, .02, -.8, .7, .02, 0, .05, .11, .07, .05, .11, -.07, .7, .02, 0, .1, -.08, .08, .05, .11, .07, .7, .02, 0, .05, .11, -.07, .1, -.08, -.08, .05, .11, .07, .1, -.08, .08, -.55, .03, 0, .05, .11, -.07, -.55, .03, 0, .1, -.08, -.08, .05, .11, .07, -.55, .03, 0, .05, .11, -.07, -.45, .03, 0, -.95, .03, .14, -.8, .03, 0, -.45, .03, 0, -.8, .03, 0, -.95, .03, -.14], 3));
    this.birds = new THREE.InstancedMesh(b, new THREE.ShaderMaterial({ uniforms: U as any, side: THREE.DoubleSide, vertexShader: `uniform float uT;varying float vZ;void main(){vec3 p=position;float f=sin(uT*8.+float(gl_InstanceID)*2.3)*(.45+.4*sin(uT*.7+float(gl_InstanceID)));p.y+=abs(p.z)*f*.75-step(.9,abs(p.z))*f*.25;vZ=abs(p.z);gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform vec3 uAmb,uSunC;varying float vZ;void main(){gl_FragColor=vec4(mix(vec3(.85),vec3(.2),smoothstep(1.,1.4,vZ))*(uAmb*.8+uSunC*.25),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }), 22); this.birds.frustumCulled = false; scene.add(this.birds);
    for (let i = 0; i < 22; i++) this.B.push({ a: Math.random() * 6.28, r: 18 + Math.random() * 60, h: 7 + Math.random() * 26, s: (.1 + Math.random() * .16) * (i % 3 ? 1 : -1), p: Math.random() * 9 });
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, a: number, dark: number, life: number) { const i = this.i = (this.i + 1) % this.n; this.w[i * 2] = x; this.w[i * 2 + 1] = z; this.p[i * 3 + 1] = y; this.v.set([vx, vy, vz, life], i * 4); this.k.set([size, a, dark, Math.random() * 6.28], i * 4); }
  splash(x: number, z: number, n: number, k: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * k * 2.2; this.add(x + Math.cos(a) * r, .3, z + Math.sin(a) * r, Math.cos(a) * k * 1.8, 1.5 + Math.random() * 2.6 * k, Math.sin(a) * k * 1.8, .7 + Math.random() * k, .6, 0, .7 + Math.random() * .7); } }
  update(dt: number, g: { x: number; z: number; a: number; kn: number; L: number; B: number; H: number; thr: number; st: number[][]; paddle: boolean }, v: number, wind: number, night: number, px: number, rate: number) {
    (this.pts.material as THREE.ShaderMaterial).uniforms.uH.value = px; const c = Math.cos(g.a), s = Math.sin(g.a), at = (f: number, l: number) => [g.x + c * f - s * l, g.z + s * f + c * l], R = Math.random;
    if (dt > 0 && rate) {
      const k = Math.min(1, Math.abs(g.kn) / 12); this.acc += dt * rate * (k * k * 52 + Math.abs(g.thr) * 30); this.sm += dt * (3 + Math.abs(g.thr) * 7);
      for (; this.acc > 1; this.acc--) { const sd = R() < .5 ? 1 : -1; if (R() < .68 * k && g.kn > 0) { const q = R(), n = g.B * .95, f = g.L / 2 - g.B * .14 - n * q * q * .8, r = (f - (g.L / 2 - g.B * .14 - n)) / n, [x, z] = at(f + .6, sd * (g.B * .5 * Math.sqrt(Math.max(0, 1 - r * r)) + .5)); this.add(x, .35 + R() * .5, z, c * v * .55 - s * sd * (2 + R() * 3) * k, 1.4 + R() * 2.4 * k, s * v * .55 + c * sd * (2 + R() * 3) * k, .8 + R() * 1.4, .42, 0, .55 + R() * .5); } else { const [x, z] = at(-g.L * .5 - 1 - R() * 3, sd * g.B * .24 + (R() - .5) * 2); this.add(x, .2, z, -c * g.thr * 3 + (R() - .5), 1 + R() * 3.4 * Math.abs(g.thr), -s * g.thr * 3 + (R() - .5), 1 + R() * 2, .42, 0, .6 + R() * .6); } }
      if (g.paddle && R() < Math.abs(g.thr) * dt * 26) { const [x, z] = at(-3 - R() * 5, (R() < .5 ? 1 : -1) * (g.B / 2 + 1.3)); this.splash(x, z, 2, .9); }
      for (; this.sm > 1; this.sm--) { const f = g.st[R() * g.st.length | 0], [x, z] = at(f[0], f[2]); this.add(x, f[1], z, c * v * .35 + wind * 2, 1.6 + R(), s * v * .35 + wind, 1.1, .1 + Math.abs(g.thr) * .17, 1, 2.6 + R()); }
    }
    for (let i = 0; i < this.n; i++) { const o = i * 4; if (this.v[o + 3] <= 0) { this.k[o + 1] = 0; continue; } this.v[o + 3] -= dt; const sm = this.k[o + 2]; this.v[o + 1] -= (sm ? -.1 : 6.5) * dt; this.w[i * 2] += this.v[o] * dt; this.w[i * 2 + 1] += this.v[o + 2] * dt; this.p[i * 3 + 1] += this.v[o + 1] * dt; this.k[o] += dt * (sm ? 1.9 : 1.6); this.k[o + 1] *= Math.exp(-dt * (sm ? .75 : 1.3)); if (!sm && this.p[i * 3 + 1] < 0) this.v[o + 3] = 0; this.p[i * 3] = this.w[i * 2] - O.x; this.p[i * 3 + 2] = this.w[i * 2 + 1] - O.z; }
    this.pts.geometry.attributes.position.needsUpdate = this.pts.geometry.attributes.k.needsUpdate = true;
    // terns wheel above the wash
    this.birds.visible = night < .6 && wind < .7; const [bx, bz] = at(-g.L * .35, 0); this.c.x += (bx - this.c.x) * Math.min(1, dt * .8); this.c.z += (bz - this.c.z) * Math.min(1, dt * .8); if (Math.hypot(this.c.x - bx, this.c.z - bz) > 260) this.c = { x: bx, z: bz };
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1); this.B.forEach((b, i) => { b.a += b.s * dt * 2; const r = b.r * (1 + .25 * Math.sin(b.a * 1.7 + b.p)); P.set(this.c.x + Math.cos(b.a) * r * 1.5 - O.x, b.h + Math.sin(b.a * 2.3 + b.p) * 3, this.c.z + Math.sin(b.a) * r - O.z); e.set(-.35 * Math.sign(b.s), -(b.a + Math.PI / 2 * Math.sign(b.s)), 0, 'YXZ'); this.birds.setMatrixAt(i, M.compose(P, q.setFromEuler(e), S)); }); this.birds.instanceMatrix.needsUpdate = true;
  }
}
