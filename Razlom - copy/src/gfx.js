// Постобработка и уровни качества: GTAO на высоком качестве, Bloom и мягкий финальный шейдер.
import { THREE, G, store, setGlow } from './core.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { setShadowQuality } from './world.js';

export const QUALITY = { low:'Низкая', medium:'Средняя', high:'Высокая' };
export const gfx = { level:'high', manual:false };
let composer=null, gradePass=null, touchDevice=false;

const Grade = {
  uniforms:{ tDiffuse:{value:null}, uTime:{value:0} },
  vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:`uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 d=(vUv-0.5)*0.0012;
      vec3 c;
      c.r=texture2D(tDiffuse,vUv+d).r;
      c.g=texture2D(tDiffuse,vUv).g;
      c.b=texture2D(tDiffuse,vUv-d).b;
      float lum=dot(c,vec3(0.2126,0.7152,0.0722));
      c=mix(vec3(lum),c,1.10);                                    // насыщенность
      c=mix(c,c*c*(3.-2.*c),0.18);                               // мягкий контраст
      vec2 q=vUv-.5; c*=1.-dot(q,q)*0.28;                        // виньетка
      c=c*0.97+vec3(0.028);                                      // приподнятый чёрный
      float gr=hash(gl_FragCoord.xy+fract(uTime)*371.0)-0.5;
      c+=gr*0.014*(1.0-0.5*lum);                                 // зерно
      gl_FragColor=vec4(c,1.0);
    }`
};
// прозрачные эффекты, спрайты и небо не должны участвовать в затенении
class AOPass extends GTAOPass {
  overrideVisibility() {
    const cache=this._visibilityCache;
    this.scene.traverse(o=>{
      cache.set(o,o.visible);
      if (o.isPoints||o.isLine||o.isSprite||o.userData.noAO||(o.material&&o.material.transparent)) o.visible=false;
    });
  }
}
function build(level) {
  const { renderer, scene, camera }=G;
  composer?.passes.forEach(p=>p.dispose?.()); composer?.dispose(); composer=null; gradePass=null;
  const ratio=Math.min(devicePixelRatio||1, level==='high'?1.5:level==='medium'?1.15:1);
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth,innerHeight);
  setShadowQuality(level==='high'?4096:level==='medium'?2048:1024);
  setGlow(level==='low'?1:3);
  if (level==='low') return;
  const target=new THREE.WebGLRenderTarget(1,1,{ type:THREE.HalfFloatType, samples:level==='high'?2:0 });
  composer=new EffectComposer(renderer,target);
  composer.setPixelRatio(ratio); composer.setSize(innerWidth,innerHeight);
  composer.addPass(new RenderPass(scene,camera));
  if (level==='high') {
    const ao=new AOPass(scene,camera,innerWidth,innerHeight);
    ao.updateGtaoMaterial({ radius:0.7, distanceExponent:1.4, thickness:1, scale:1.2, samples:12 });
    ao.updatePdMaterial({ lumaPhi:10, depthPhi:2, normalPhi:3, radius:5, samples:12 });
    ao.blendIntensity=0.9;
    composer.addPass(ao);
  }
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight), 0.5, 0.45, 1.35));
  composer.addPass(new OutputPass());
  gradePass=new ShaderPass(Grade);
  composer.addPass(gradePass);
}
export function setQuality(level, manual=true) {
  if (!Object.hasOwn(QUALITY,level)) return;
  gfx.level=level; if (manual) { gfx.manual=true; store.set('quality',level); }
  build(level);
}
export function initGfx(touch) {
  touchDevice=touch;
  const saved=store.get('quality');
  const migrated=saved===1?'low':saved===1.5?'medium':saved===2?'high':saved;
  gfx.manual=Object.hasOwn(QUALITY,migrated);
  gfx.level=gfx.manual?migrated:touch?'low':'medium';
  build(gfx.level);
}
export function autoQuality() { gfx.manual=false; store.set('quality',null); setQuality(touchDevice?'low':'medium',false); }
// если кадры проседают, а игрок сам ничего не выбирал, снижаем качество
let slow=0, frames=0, time=0;
export function watchFps(dt) {
  if (gfx.manual || gfx.level==='low') return null;
  frames++; time+=dt;
  if (time<2) return null;
  slow = frames/time<34 ? slow+1 : 0; frames=0; time=0;
  if (slow<2) return null;
  slow=0; setQuality(gfx.level==='high'?'medium':'low',false);
  return QUALITY[gfx.level];
}
export function render() {
  if (G.opt.bloom && composer) {
    if (gradePass) gradePass.uniforms.uTime.value=performance.now()/1000;
    composer.render();
  } else G.renderer.render(G.scene,G.camera);
}
export function resize() { G.renderer.setSize(innerWidth,innerHeight); composer?.setSize(innerWidth,innerHeight); }
