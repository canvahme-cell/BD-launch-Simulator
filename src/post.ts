import * as THREE from 'three';
import { U } from './env';
/** Film pass for phones and computers that can afford it: the scene in high range, a soft bloom, shafts from the sun, drops on the glass, then colour. */
const V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  on = false; private rt: THREE.WebGLRenderTarget | null = null; private a: THREE.WebGLRenderTarget; private b: THREE.WebGLRenderTarget; private sc = new THREE.Scene(); private oc = new THREE.Camera(); private q: THREE.Mesh; private bright: THREE.ShaderMaterial; private blur: THREE.ShaderMaterial; private out: THREE.ShaderMaterial; private s = new THREE.Vector3(); wet = 0;
  constructor(private r: THREE.WebGLRenderer) {
    const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o); const M = (uniforms: any, f: string) => new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader: f, depthTest: false, depthWrite: false });
    this.bright = M({ t: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t;uniform vec2 px;varying vec2 v;vec3 g(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(12.));float l=max(c.r,max(c.g,c.b));return c*smoothstep(1.05,2.4,l);}void main(){gl_FragColor=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.25,1.);}`);
    this.blur = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t;uniform vec2 d;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb*.2;for(int i=1;i<5;i++){float w=i==1?.17:i==2?.12:i==3?.07:.04;vec2 o=d*float(i)*1.45;c+=(texture2D(t,v+o).rgb+texture2D(t,v-o).rgb)*w;}gl_FragColor=vec4(c,1.);}`);
    this.out = M({ t: { value: null }, tB: { value: null }, uS: { value: new THREE.Vector3() }, uSunC: U.uSunC, uT: U.uT, uW: { value: 0 }, uA: { value: 1 }, uNight: U.uNight, uGold: { value: 0 } }, `uniform sampler2D t,tB;uniform vec3 uS,uSunC;uniform float uT,uW,uA,uNight,uGold;varying vec2 v;
      float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      vec2 drops(vec2 u,float k,float sp){u.x*=uA;vec2 q=u*k;float col=floor(q.x);q.y+=uT*sp*(.4+h(vec2(col,3.)));vec2 id=floor(q),f=fract(q)-.5;float r=h(id);vec2 o=(vec2(h(id+7.),h(id+13.))-.5)*.5;vec2 d=f-o;float s=.06+.13*fract(r*17.);float m=smoothstep(s,s*.35,length(d*vec2(1.,.8)))*step(.72,r);return d*m;}
      void main(){vec2 u=v;float dm=0.;if(uW>.02){vec2 d=(drops(u,9.,.16)+drops(u+3.1,17.,.04)*.6)*uW;dm=length(d);u-=d*.42;}
      vec3 c=texture2D(t,u).rgb;vec3 b=texture2D(tB,u).rgb;c+=b*(.34-uNight*.12);
      if(uS.z>0.){vec2 d=(uS.xy-u)/14.;vec2 p=u;vec3 s=vec3(0.);float w=1.;float j=h(gl_FragCoord.xy*.7);p+=d*j;for(int i=0;i<14;i++){s+=texture2D(tB,p).rgb*w;w*=.93;p+=d;}c+=s*.03*uS.z;}
      c*=1.+dm*1.4;
      c*=mix(vec3(1.),vec3(1.05,1.,.93),uGold);float l=dot(c,vec3(.25,.6,.15));c=max(vec3(0.),mix(vec3(l),c,1.1));vec2 e=v-.5;c*=1.-dot(e,e)*.42;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(h(gl_FragCoord.xy+fract(uT)*61.)-.5)/255.;}`);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bright); this.q.frustumCulled = false; this.sc.add(this.q);
  }
  set(on: boolean, samples: number) { this.on = on; if (this.rt && (!on || this.rt.samples !== samples)) { this.rt.dispose(); this.rt = null; } if (on && !this.rt) this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }); if (!on) { this.a.setSize(4, 4); this.b.setSize(4, 4); } }
  size() { if (!this.rt) return; const d = this.r.getDrawingBufferSize(new THREE.Vector2()); this.rt.setSize(d.x, d.y); const w = Math.max(4, d.x >> 2), h = Math.max(4, d.y >> 2); this.a.setSize(w, h); this.b.setSize(w, h); (this.bright.uniforms.px.value as THREE.Vector2).set(1 / d.x, 1 / d.y); }
  get target() { return this.rt; }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.oc); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, wet: number) {
    const r = this.r; if (!this.on || !this.rt) { r.render(scene, cam); return; } r.setRenderTarget(this.rt); r.render(scene, cam); const w = this.a.width, h = this.a.height, u = this.out.uniforms, bl = this.blur.uniforms;
    this.bright.uniforms.t.value = this.rt.texture; this.pass(this.bright, this.a); for (const k of [1, 2.4]) { bl.t.value = this.a.texture; bl.d.value.set(k / w, 0); this.pass(this.blur, this.b); bl.t.value = this.b.texture; bl.d.value.set(0, k / h); this.pass(this.blur, this.a); }
    const s = this.s.copy(U.uSun.value).multiplyScalar(4000).add(cam.position), f = this.s.clone().sub(cam.position).normalize().dot(cam.getWorldDirection(new THREE.Vector3())); s.project(cam); const vis = f > .2 && Math.abs(s.x) < 1.5 && Math.abs(s.y) < 1.5 ? Math.min(1, (f - .2) * 2) * (1 - U.uCloud.value * .8) * (1 - U.uNight.value * .8) : 0;
    u.t.value = this.rt.texture; u.tB.value = this.a.texture; u.uS.value.set(s.x * .5 + .5, s.y * .5 + .5, vis); this.wet += (wet - this.wet) * .03; u.uW.value = this.wet; u.uA.value = cam.aspect; u.uGold.value = Math.max(0, 1 - Math.abs(U.uSun.value.y - .12) * 4) * (1 - U.uNight.value); this.pass(this.out, null);
  }
}
