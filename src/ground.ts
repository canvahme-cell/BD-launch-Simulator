import * as THREE from 'three';
import { COMMON, SEA, U, O } from './env';
import './wake';
/** River surface: one draw call, no extra render passes. Reflections of banks and the ship are traced in the shader. */
export function makeWater() {
  const R = 84, S = 96, p: number[] = [], ix: number[] = [];
  for (let i = 0; i <= R; i++) { const t = i / R, r = i ? 1.5 + 230 * t + 14000 * t ** 7 : 0; for (let j = 0; j <= S; j++) { const a = j / S * Math.PI * 2; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U as any, defines: { HI: 1 } as Record<string, number>,
    vertexShader: SEA + `varying vec3 vW,vS;varying vec2 vP;
    void main(){vec4 w=modelMatrix*vec4(position,1.);vec2 q=w.xz+uOff;
      w.y+=sea(w.xz);
      { float p=q.x*.062+q.y*.031-uT*.9,r=q.x*-.041+q.y*.094-uT*1.05,t=q.x*.17+q.y*.13-uT*1.5;vS.z=.5*sin(p)+.32*sin(r)+.18*sin(t);float lo=.35*smoothstep(1.,2.8,uAmp),lp=q.x*.034+q.y*.021-uT*.62;vS.z+=lo*sin(lp);vS.xy=(vec2(.034,.021)*lo*cos(lp)+vec2(.062,.031)*.5*cos(p)+vec2(-.041,.094)*.32*cos(r)+vec2(.17,.13)*.18*cos(t))*(1.+.6*vS.z)*min(uAmp,2.2)*1.7; }
      #ifdef SIM
      w.y+=simY(w.xz);
      #endif
      vW=w.xyz;vP=q;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: COMMON + /* glsl */`varying vec3 vW,vS;varying vec2 vP;uniform vec4 uShip,uLamp;uniform vec3 uShipD,uShipC,uLampD;uniform sampler2D tSim,tRef;uniform vec4 uSim;uniform mat4 uRM;uniform float uMK;
    vec2 box(vec3 o,vec3 d){vec3 i=1./(d+vec3(1e-5)),a=(-uShipD-o)*i,b=(uShipD-o)*i,mn=min(a,b),mx=max(a,b);return vec2(max(max(mn.x,mn.y),mn.z),min(min(mx.x,mx.y),mx.z));}
    vec3 toShip(vec3 v){return vec3(v.x*uShip.z+v.z*uShip.w,v.y,-v.x*uShip.w+v.z*uShip.z);}
    void main(){
      vec3 E=vW-cameraPosition;float dist=length(E);vec3 I=E/dist;
      vec4 mp=mapAt(vP);float f=mp.r;
      vec3 a=texture2D(tN,vP/61.+vec2(uT*.011,uT*.004)).rgb,b=texture2D(tN,vec2(vP.y,-vP.x)/23.+vec2(uT*-.021,uT*.013)).rgb,c=texture2D(tN,vP/6.7+vec2(uT*.05,uT*-.031)).rgb;
      float near=exp(-dist/700.);
      vec2 s=((a.rg-.502)*1.1+(vec2(-b.g,b.r)+vec2(.502,-.502))*.9)*(.35+uChop)+(c.rg-.502)*(.32+uChop*.7)*near;
      s*=mix(.35,1.,near);
      // the slope of the swell itself, so that every wave has a lit face and a dark one
      float wk=exp(-dist/520.)*smoothstep(.5,.85,f),hh=vS.z;s+=vS.xy*wk;
      float wf=0.,wh=0.;
      #ifdef SIM
      vec2 su=(vW.xz-uSim.xy)*uSim.z;
      if(uSim.z>0.&&all(greaterThan(su,vec2(.01)))&&all(lessThan(su,vec2(.99)))){
        float e=uSim.w*uSim.z;vec4 w0=texture2D(tSim,su);
        vec2 g=vec2(texture2D(tSim,su+vec2(e,0.)).r-texture2D(tSim,su-vec2(e,0.)).r,texture2D(tSim,su+vec2(0.,e)).r-texture2D(tSim,su-vec2(0.,e)).r)/(2.*uSim.w);
        s+=clamp(g*2.3,-.8,.8);wf=w0.b;wh=w0.r;s+=(c.rg-.502)*min(1.,wf)*1.3; }
      #endif
      vec3 N=normalize(vec3(-s.x,1.,-s.y));
      float nv=max(dot(-I,N),.0);float F=.02+.9*pow(1.-nv,5.);F=min(F,.82);
      vec3 R=reflect(I,N);R.y=abs(R.y)+.015;R=normalize(R);
      vec3 rf=skyBase(R);
      float ck=smoothstep(.5-uCloud*.45,1.,texture2D(tN,R.xz/(R.y+.12)*.035).b*1.3);rf=mix(rf,uHor*.8,uCloud*uCloud*.75);rf=mix(rf,uHor*.72,ck*uCloud*.6);
      // reflected tree line and buildings: step along the ray over the land map
      float hit=0.;vec3 bk=vec3(0.);
      
      #ifdef HI
      #define RS 4
      #define RD(i) (float(i*i)*70.+45.)
      #else
      #define RS 2
      #define RD(i) (float(i)*230.+70.)
      #endif
      for(int i=0;i<RS;i++){float d=RD(i);vec4 g=mapLo(vP+R.xz*d);float top=(7.+g.g*6.+g.b*22.)*smoothstep(.47,.33,g.r);float k=smoothstep(top,top*.55,R.y*d)*(1.-hit);bk+=k*mix(vec3(.045,.075,.03),vec3(.2,.17,.15),g.b)*(uAmb*1.1+uSunC*.12);hit+=k;}
      rf=mix(rf,bk,hit*.85);
      float shade=1.,mr=0.;
      #ifdef MIRROR
      { vec4 rc=uRM*vec4(vW.x,0.,vW.z,1.);vec2 ru=rc.xy/rc.w,ds=vec2(s.x*.55+s.y*.25,abs(s.y)+abs(s.x))*vec2(.11,-.1)*(1.-exp(-dist/30.))*(1.+wf*1.5);
        vec4 r0=texture2D(tRef,ru+ds),r1=texture2D(tRef,ru+ds*2.1+vec2(.0,-.006)),r2=texture2D(tRef,ru+ds*.4);vec4 r=(r0*2.+r1+r2)*.25*uMK;
        mr=clamp(r.a,0.,1.);rf=mix(rf,r.rgb/max(r.a,.05)*.93,clamp(r.a,0.,1.)*.96); }
      #endif
      #ifdef HI
      vec3 so=toShip(vec3(vW.x-uShip.x,vW.y-uShipD.y*.5,vW.z-uShip.y));so.y-=0.;
      if(dot(so.xz,so.xz)<62500.){
        vec3 R2=reflect(I,normalize(vec3(-s.x*.3,1.,-s.y*.3)));R2.y=abs(R2.y);vec3 sr=toShip(R2);vec2 h=box(so,sr);
        #ifndef MIRROR
        if(h.y>max(h.x,0.)&&h.x>.0){float y=so.y+sr.y*h.x+uShipD.y*.5+.0;float dk=fract((y-2.4)/2.7);
          vec3 sc=y<2.4?uShipC:mix(vec3(.82,.82,.78),vec3(.2,.22,.24),smoothstep(.12,.2,dk)*smoothstep(.95,.8,dk)*.75);
          sc*=uAmb*.9+uSunC*.22;sc+=uNight*vec3(1.,.72,.38)*step(2.4,y)*.7*smoothstep(.15,.5,dk);
          rf=mix(rf,sc,.9*exp(-h.x/60.));}
        #endif
        vec2 q=box(so,toShip(uSun));shade=1.-.62*smoothstep(0.,9.,q.y-max(q.x,0.));
      }
      #endif
      vec3 L=uAmb*.9+uSunC*max(uSun.y,.08)*.42*shade;
      float sh=smoothstep(.95,.55,f);
      vec3 body=mix(uDeep,uSilt,.35+sh*.5+(a.b-.4)*.25)*L;
      { float dp=max(0.,(f-.5)*10.),cl=exp(-dp*1.5/max(nv,.25))*(1.-min(1.,wf));if(cl>.015){float bt=texture2D(tN,vP/3.1).b*.5+texture2D(tN,vP/.9).b*.5;vec3 bed=vec3(.36,.29,.18)*(.6+.75*bt)*L;float ca=pow(1.-abs(texture2D(tN,vP/5.3+vec2(uT*.03,uT*.02)+s*.05).b+texture2D(tN,vP/4.1-vec2(uT*.025,-uT*.03)).b-1.),9.);bed+=uSunC*ca*.13*max(uSun.y,0.)*(1.-uCloud*.8);body=mix(body,bed,cl*.8); }} // the bed shows through at the edge, with light playing on it
      body*=1.+clamp(wh*.55,-.3,.45)+clamp(hh*uAmp*.24,-.46,.7)*wk;body=mix(body,(uSilt*1.5+vec3(.05,.08,.07))*L,clamp(wf*.5,0.,.55)); // churned, aerated water
      #ifdef MIRROR
      F=mix(F,max(F,.27),mr);
      #endif
      vec3 col=mix(body,rf,F*(1.-uWet*.25)*(1.-min(.7,wf*.6)));
      { vec2 q=vec2((vW.x-uShip.x)*uShip.z+(vW.z-uShip.y)*uShip.w,-(vW.x-uShip.x)*uShip.w+(vW.z-uShip.y)*uShip.z);float bw=max(0.,q.x-uShipD.x+uShipD.z*1.8)/(uShipD.z*2.);float hd=length(max(vec2(abs(q.x)-uShipD.x-1.5,abs(q.y)-uShipD.z*sqrt(max(0.,1.-bw*bw))),0.));col*=mix(.42,1.,smoothstep(0.,uShipD.z*.55,hd)); } // the hull sits in its own shade
      float m=max(dot(R,uSun),0.);
      col+=uSunC*(pow(m,420.)*3.2*(1.-uNight*.55)+pow(m,60.)*(.11+uNight*.3))*shade*(1.-uCloud*.75);
      #ifdef HI
      if(dist<420.){ vec2 q=vP*2.3+s*1.4;vec2 id=floor(q);float k=h21(id),tw=sin(uT*(2.+k*4.)+k*40.);float g=smoothstep(.93,.99,k)*smoothstep(.55,1.,tw)*smoothstep(.22,.0,length((fract(q)-.5)*vec2(1.,1.6)));col+=uSunC*g*pow(m,9.)*2.6*(1.-uCloud*.85)*shade*exp(-dist/190.); } // glints
      #endif
      // foam: bank lap and white caps
      float lp=f+(b.b-.5)*.05-.012*sin(uT*.8+vP.x*.05+b.b*5.);float fo=smoothstep(.535,.505,lp)*.5*smoothstep(.3,.75,c.b*.6+b.b*.45);
      if(uAmp>.45&&wk>.03)fo+=smoothstep(.3,.95,hh+(b.b-.5)*.9)*smoothstep(.45,1.3,uAmp)*smoothstep(.5,.78,c.b*.5+a.b*.25+b.b*.3)*wk*.95+smoothstep(.55,1.05,hh+(c.b-.5)*.7)*smoothstep(1.4,3.,uAmp)*smoothstep(.36,.62,c.b*.6+b.b*.4)*wk*.8+smoothstep(.6,.8,texture2D(tN,vec2(dot(vP,vec2(.78,.62))/70.,dot(vP,vec2(-.62,.78))/9.)).b*.6+c.b*.4)*smoothstep(1.3,3.,uAmp)*near*.45; // crests break and the wind draws the foam out in streaks
      fo+=smoothstep(.78,1.08,a.b*.55+b.b*.55+c.b*.18)*smoothstep(.45,.95,uChop)*near*.7;
      if(uWet>.05){for(int i=0;i<2;i++){vec2 q=vP*(i==0?2.9:4.3)+float(i)*9.7;vec2 id=floor(q);float n0=floor(uT*1.5+h21(id)*7.),k=h21(id+n0*3.1),t=fract(uT*1.5+h21(id)*7.);vec2 o=(vec2(h21(id+n0),h21(id-n0))-.5)*.5;float r=length(fract(q)-.5-o),w=.035+dist*.0012;fo+=smoothstep(w,0.,abs(r-t*.24))*(1.-t)*(1.-t)*step(k,.55)*uWet*.5*exp(-dist/30.);fo+=smoothstep(.07,0.,r)*step(t,.12)*step(k,.55)*uWet*exp(-dist/40.);}}
      { float t=c.b*.55+b.b*.3+texture2D(tN,vP/2.3-vec2(uT*.06,-uT*.04)).b*.35;float w1=min(wf,1.1);fo+=smoothstep(.8-w1*.5,1.04-w1*.3,t)*smoothstep(.03,.25,wf)*.95; }
      col=mix(col,vec3(.9,.9,.85)*(uAmb*.8+uSunC*.3*shade),clamp(fo,0.,.92));
      // searchlight pool
      if(uLamp.w>0.){vec3 v=vW-uLamp.xyz;float d=length(v);col+=vec3(1.,.93,.75)*uLamp.w*smoothstep(.965,.994,dot(v/d,uLampD))*(.35+.5*c.b)/(1.+d*d*.00004)*(uSilt*2.+.12);}
      gl_FragColor=vec4(fogged(col,I,dist),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.frustumCulled = false; m.renderOrder = 2; return m;
}
/** Land: nested grids that follow the camera; shape comes from the satellite map texture. */
export function makeLand() {
  const grp = new THREE.Group(), Q = 64;
  const geom = (hole: boolean) => {
    const p: number[] = [], ix: number[] = [];
    for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) p.push(i - Q / 2, 0, j - Q / 2);
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { if (hole && i > 17 && i < 46 && j > 17 && j < 46) continue; const a = j * (Q + 1) + i, b = a + Q + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
  };
  const full = geom(false), ring = geom(true);
  for (let l = 0; l < 6; l++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uSc: { value: 11 * 2 ** l }, uFlat: { value: l > 1 ? 1 : 0 }, uDrop: { value: l * .06 } } as any,
      vertexShader: `uniform sampler2D tMap,tFin;uniform vec4 uMap,uFin;uniform vec2 uOff;uniform float uSc,uFlat,uDrop,uTide,uFlood;varying vec3 vW;varying vec2 vP;
      void main(){vec4 w=modelMatrix*vec4(position*uSc,1.);vP=w.xz+uOff;vec4 m=texture2D(tMap,vP*uMap.zw);vec2 q=(vP+uFin.xy)*uFin.zw,e=min(q,1.-q);float k=smoothstep(0.,.04,min(e.x,e.y));if(k>0.){vec4 f2=texture2D(tFin,q);m.r=mix(m.r,f2.r,k*smoothstep(.02,.25,f2.g));}float f=m.r+uTide+uFlood*(.06+m.a*.5);
        float h=f<.5?min(2.4,(.5-f)*9.):max(-5.,(.5-f)*10.);w.y=mix(h,1.6,uFlat)-uDrop;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: COMMON + /* glsl */`varying vec3 vW;varying vec2 vP;uniform float uFlat;uniform vec4 uLamp;uniform vec3 uLampD;
      void main(){vec4 m=mapAt(vP);float n=vn(vP*.09),n2=vn(vP*.9);float f=m.r+(n-.5)*.14*uFlat;
        if(f>mix(.75,.5,uFlat))discard;
        vec3 E=vW-cameraPosition;float dist=length(E);
        vec2 q=mat2(.94,.34,-.34,.94)*vP/vec2(58.,37.);vec2 id=floor(q);vec2 e=abs(fract(q)-.5);float k=h21(id);
        vec3 crop=k<.4?vec3(.17,.27,.05):k<.62?vec3(.25,.31,.08):k<.8?vec3(.36,.33,.12):k<.92?vec3(.11,.2,.05):vec3(.3,.22,.13);
        if(uSeas<0.)crop=mix(crop,k<.3?vec3(.15,.25,.06):k<.52?vec3(.33,.28,.14):k<.68?vec3(.4,.35,.05):k<.85?vec3(.3,.25,.13):vec3(.2,.27,.07),-uSeas); else crop=mix(crop,k<.7?vec3(.1,.27,.045):vec3(.14,.3,.06),uSeas*.85); // mustard and stubble, or young paddy
        crop=mix(crop,vec3(.13,.17,.05),smoothstep(.44,.49,max(e.x,e.y))*exp(-dist/900.));
        vec3 c=mix(crop,vec3(.085,.14,.035),smoothstep(.15,.7,m.g+(n-.5)*.4));
        c=mix(c,vec3(.3,.26,.21),smoothstep(.2,.8,m.b+(n-.5)*.3));
        c=mix(c,vec3(.56,.5,.37),smoothstep(.12,.55,m.a+(n-.5)*.3));
        c=mix(c,vec3(.33,.27,.18),smoothstep(.2,.42,f+(n2-.5)*.12)*.9);
        c=mix(c,vec3(.17,.14,.09),smoothstep(.4,.52,f));
        { float rd=gRoad*(1.-smoothstep(.3,.42,f));c=mix(c,mix(vec3(.34,.31,.27),vec3(.2,.2,.2),smoothstep(.75,1.,gRoad))*(.85+.3*n2),rd*.9); } // the real roads
        float ln=exp(-dist/240.);if(ln>.02){float gs=vn(vP*vec2(5.1,2.3)+vec2(sin(uT*1.3+vP.x*.2)*.25,0.))*.6+vn(vP*11.)*.4;float gr=(1.-smoothstep(.3,.42,f))*(1.-m.b);c=mix(c,mix(vec3(.07,.13,.03),vec3(.33,.42,.12),gs),gr*ln*.55);} // blades
        {float md=smoothstep(.34,.44,f)*exp(-dist/90.);float rp=vn(vP*vec2(1.6,.7)+n2*2.)*.6+vn(vP*7.)*.4;c*=1.+(rp-.5)*.7*md;c=mix(c,vec3(.12,.1,.065),smoothstep(.62,.8,vn(vP*.45+9.))*md*.5);} // ripples and damp patches in the mud
        float gust=smoothstep(.45,.8,texture2D(tN,vP/170.+vec2(uT*.035,uT*.012)).b);c*=1.+gust*(.18+uChop*.35)*(1.-m.b)*(1.-smoothstep(.3,.44,f))*exp(-dist/1500.); // wind runs over the paddy
        c*=.8+.4*mix(.5,n2,exp(-dist/160.));c*=1.-uWet*.25;
        c*=uAmb*.95+uSunC*max(uSun.y,.05)*.36;
        { float we=smoothstep(.45,.5,f);vec3 I=E/dist;float fr=pow(1.-max(-I.y,0.),4.);c=mix(c,skyBase(normalize(vec3(I.x,abs(I.y)+.05,I.z))),we*(.06+.4*fr)); } // wet mud shines
        c+=uNight*m.b*vec3(1.,.62,.28)*.07;
        if(uLamp.w>0.){vec3 v=vW-uLamp.xyz;float d=length(v);c+=vec3(.3,.28,.2)*uLamp.w*smoothstep(.965,.994,dot(v/d,uLampD))/(1.+d*d*.00004);}
        gl_FragColor=vec4(fogged(c,E/dist,dist),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const me = new THREE.Mesh(l ? ring : full, mat); me.frustumCulled = false; me.renderOrder = 1; grp.add(me);
  }
  return {
    grp, update(x: number, z: number) { grp.children.forEach((c, l) => { const s = 22 * 2 ** l; c.position.set(Math.round(x / s) * s - O.x, 0, Math.round(z / s) * s - O.z); }); },
  };
}
