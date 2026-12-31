import * as THREE from 'three';
/** Small picture-in-picture: a second camera rendered at low resolution every few frames. */
export class Pip {
  cam = new THREE.PerspectiveCamera(58, 16 / 9, .5, 9000); private rt = new THREE.WebGLRenderTarget(384, 216, { type: THREE.HalfFloatType }); private sc = new THREE.Scene(); private oc = new THREE.Camera();
  constructor(private r: THREE.WebGLRenderer) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: this.rt.texture } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=vec4(texture2D(t,v).rgb,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); q.frustumCulled = false; this.sc.add(q); }
  shoot(scene: THREE.Scene, at: THREE.Vector3, to: THREE.Vector3) { const r = this.r, sh = r.shadowMap.autoUpdate; this.cam.position.copy(at); this.cam.lookAt(to); r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, this.cam); r.setRenderTarget(null); r.shadowMap.autoUpdate = sh; }
  show(b: DOMRect) { const r = this.r, h = innerHeight, ac = r.autoClear; r.autoClear = false; r.setViewport(b.left, h - b.bottom, b.width, b.height); r.setScissor(b.left, h - b.bottom, b.width, b.height); r.setScissorTest(true); r.render(this.sc, this.oc); r.setScissorTest(false); r.setViewport(0, 0, innerWidth, h); r.autoClear = ac; }
}
