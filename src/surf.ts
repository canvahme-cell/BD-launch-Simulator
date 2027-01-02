import * as THREE from 'three';
import { U, O, COMMON, SEA } from './env';
import type { P2 } from './mesh';
/** Shape of a launch's hull in plan, one side, stern to stem: long straight sides and a bluff round bow. */
export const BOW = { side: 9, arc: 15 };
export function bowPlan(L: number, B: number, y: number, grow = 0): P2[] {
  const k = Math.max(0, Math.min(1, (y + 1.6) / 3.15)), n = B * (1.12 - .42 * k) + grow, xf = L / 2 - .6 - (1 - k) * B * .28 + grow, xb = -L / 2 + (1 - k) * 1.5 - grow * .4, w = B / 2 * (.93 + .07 * k) + grow, o: P2[] = [];
  o.push([xb, w - 1.1]); for (let i = 1; i <= BOW.side; i++) o.push([xb + 1.1 + (xf - n - xb - 1.1) * (i - 1) / (BOW.side - 1), w]);
  for (let i = 1; i <= BOW.arc; i++) { const t = i / BOW.arc * Math.PI / 2; o.push([xf - n + Math.sin(t) * n, i === BOW.arc ? 0 : w * Math.cos(t) ** .82]); } return o;
}
export interface Wash { x: number; z: number; a: number; L: number; B: number; k: number; thr: number }
const MAX = 12;
/** White water that belongs to a hull: the roll thrown up round the bow, the lace along the sides and the boil astern. One draw call for all vessels. */
export class Surf {
  mesh: THREE.Mesh; private A: THREE.InstancedBufferAttribute; private D: THREE.InstancedBufferAttribute; private g: THREE.InstancedBufferGeometry;
  constructor() {
    const p: number[] = [], ix: number[] = [], NU = 54, NV = 9; let n = 0;
    for (const s of [1, -1]) { for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { p.push((i / NU) ** 1.25, j / NV, s); if (i < NU && j < NV) { const a = n + i * (NV + 1) + j, b = a + NV + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } } n = p.length / 3; }
    const S = 56, W = 16; for (let i = 0; i <= S; i++) for (let j = 0; j <= W; j++) { p.push((i / S) ** 1.55, j / W * 2 - 1, 0); if (i < S && j < W) { const a = n + i * (W + 1) + j, b = a + W + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('iA', this.A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); g.setAttribute('iD', this.D = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U as any, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: /* glsl */SEA + /* glsl */`attribute vec4 iA,iD;uniform sampler2D tN;varying vec2 vP;varying vec3 vW;varying vec4 vF;
      void main(){ float L=iD.x,B=iD.y,K=clamp(iD.z,0.,1.2),u=position.x,v=position.y,sd=position.z;vec2 l;float y=0.,st=0.,lift=0.;
        if(sd!=0.){ // round the bow and down the side
          float n=B*.9,xf=L*.5-.6-B*.13,w=B*.485;vec2 nr;
          float ub=.42;if(u<ub){float t=(1.-u/ub)*1.5708;l=vec2(xf-n+sin(t)*n,w*pow(max(cos(t),0.),.82));nr=normalize(vec2(sin(t)/n+.002,cos(t)/w));}
          else{float q=(u-ub)/(1.-ub);l=vec2(mix(xf-n,-L*.5+.5,q),w);nr=vec2(0.,1.);}
          float fw=smoothstep(0.,.3,u)*(1.-.55*smoothstep(.42,.75,u)),W=B*(.14+.36*fw)*(.45+.55*K);
          float cr=B*.066*K*K*(1.05*exp(-pow((u-.1)/.13,2.))+.42*exp(-pow((u-.3)/.14,2.)));
          float wob=texture2D(tN,vec2(u*2.3*sign(sd)+uT*.21,v*.3-uT*.13)).b;
          float pr=v<.35?mix(.72,1.,smoothstep(0.,.35,v)):1.-smoothstep(.35,1.,v);
          lift=cr*pr*(.55+.9*wob);y=lift+.05*(1.-v);
          l+=nr*(v*W-.35);l.x-=v*W*.8*K*smoothstep(.04,.3,u);l.y*=sd;
          st=K*(1.45*exp(-pow(max(0.,u-.12)/.2,2.))*(1.-pow(v,2.2))+1.02*exp(-v*(2.1+u*1.6))*(1.-.2*u)+.42*exp(-pow((v-.62)/.2,2.))*smoothstep(.1,.3,u)*(1.-smoothstep(.55,1.,u)));
        }else{ // the boil from the propellers
          float q=u,T=max(abs(iD.w),K*.6),w=B*mix(.42,.7,sqrt(q));l=vec2(-L*.5+1.-q*L*1.25,v*w);
          float jet=exp(-pow((abs(v)-.45)/.3,2.)),sz=B/13.;
          float wob=texture2D(tN,vec2(v*.23+iA.x*.001,q*1.15-uT*.16)).b,wb2=texture2D(tN,vec2(v*.61-uT*.05,q*2.9-uT*.42)).b,ed=1.-smoothstep(.62,1.,abs(v));
          // the screws throw up a hill of white water under the stern, a second and third standing behind it, and everything between them boils
          float hill=1.15*exp(-pow((q-.045)/.04,2.))*(.35+.75*jet)+.62*exp(-pow((q-.16)/.055,2.))*(.6+.4*jet)+.36*exp(-pow((q-.29)/.07,2.))+.2*exp(-pow((q-.43)/.08,2.));
          float boil=((wob-.42)*1.9+(wb2-.5)*1.1)*(1.-q)*(1.-q)*(.3+.7*jet);
          y=max(-.1,T*sz*ed*(hill*(.62+.38*sin(uT*3.1+v*3.+q*21.)*.5+wob*.5)+boil*1.05))+.06;st=T*(1.4*pow(1.-q,1.25)*(.45+.75*jet))*(1.-smoothstep(.8,1.,abs(v)));lift=y; }
        vec2 w2=vec2(iA.x+l.x*iA.z-l.y*iA.w,iA.y+l.x*iA.w+l.y*iA.z),q=w2+uOff;
        y+=sea(w2);
        if(uSim.z>0.){vec2 su=(w2-uSim.xy)*uSim.z;if(all(greaterThan(su,vec2(.01)))&&all(lessThan(su,vec2(.99)))){float e=texture2D(tSim,su).r*.8;y+=sd!=0.?clamp(e,-.25,mix(.3,1.2,smoothstep(.2,.9,v))):e;}}
        vP=q;vW=vec3(w2.x,y+.03,w2.y);vF=vec4(st,lift,v,sd==0.?1.:0.);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: COMMON + /* glsl */`varying vec2 vP;varying vec3 vW;varying vec4 vF;
      void main(){ float n=texture2D(tN,vP/9.+uT*.012).b*.5+texture2D(tN,vP.yx/3.4-uT*.03).b*.38+texture2D(tN,vP/1.3+uT*.05).b*.24;
        float s=clamp(vF.x,0.,1.35),a=smoothstep(.88-s*.58,1.14-s*.46,n);a*=smoothstep(.02,.16,s);
        vec3 gn=normalize(cross(dFdx(vW),dFdy(vW)));if(a<.012)discard;float n2=texture2D(tN,vP/2.1+uT*.04).b;gn*=sign(gn.y+1e-5);gn=normalize(gn+vec3(texture2D(tN,vP/2.6+uT*.03).rg-.502,0.).xzy*1.1*a);float rl=clamp(.55+dot(gn,uSun)*.55+(gn.y-.9)*1.6,.3,1.3);float sh=mix(1.,rl,mix(.35,1.,vF.w))*clamp(.7+min(vF.y,1.6)*.22+(n-.55)*.9+(n2-.5)*.55,.4,1.12);vec3 c=mix(uSilt*1.35,vec3(.97,.98,.96),smoothstep(.15,.7,a))*(uAmb*.86+uSunC*max(uSun.y,.1)*.3)*sh;
        vec3 E=vW-cameraPosition;float d=length(E);gl_FragColor=vec4(fogged(c,E/d,d),min(.96,a));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  update(list: Wash[], cam: THREE.Vector3) {
    let n = 0; const r = (w: Wash) => (w.x - O.x - cam.x) ** 2 + (w.z - O.z - cam.z) ** 2;
    for (const w of list.filter(w => (w.k > .06 || Math.abs(w.thr) > .05) && r(w) < 810000).sort((a, b) => r(a) - r(b))) { if (n >= MAX) break; this.A.setXYZW(n, w.x - O.x, w.z - O.z, Math.cos(w.a), Math.sin(w.a)); this.D.setXYZW(n++, w.L, w.B, w.k, w.thr); }
    this.g.instanceCount = n; this.A.needsUpdate = this.D.needsUpdate = true; this.mesh.visible = n > 0;
  }
}
