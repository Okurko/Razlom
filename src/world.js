import { THREE, G, V, rnd, box, mat, glow, canvasTex, waveCloth } from './core.js';
import { setSnow, setDust, setRain } from './fx.js';
import { setAmbience } from './audio.js';
import { flagTexture, machineModel } from './models.js';
import { surface, fbm } from './textures.js';
const AMB={arena:'wind',city:'city',ice:'winter',port:'wind',canyon:'wind',forest:'forest',village:'forest',island:'wind',castle:'wind',western:'wind',winter:'winter',swamp:'swamp',space:'space',industrial:'city',airport:'wind',stadium:'city',cyber:'city'};
// вид поверхности земли и размер одной плитки текстуры (метры)
const GTEX={arena:['concrete',8],city:['asphalt',7],ice:['snow',10],port:['concrete',6],canyon:['sand',9],forest:['grass',8],village:['grass',9],island:['sand',9],castle:['grass',9],western:['sand',9],winter:['snow',10],swamp:['grass',9],space:['rock',8],industrial:['concrete',8],airport:['asphalt',8],stadium:['grass',9],cyber:['asphalt',7],war:['sand',8]};
export const MAPS = {
  arena:  { name:'Полигон',  sky:['#3f74b5','#c9dcea'], fog:0x9fb8cc, ground:'#6d7268', wall:0x4a5258, fogD:0.0058, sun:[42,78,24], sunCol:0xfff1d6, sunI:2.7, wallR:0.82, wallM:0.08, clouds:0.55 },
  city:   { name:'Квартал',  sky:['#4b5668','#c2a98d'], fog:0x93857a, ground:'#4a4b4e', wall:0x6a5f57, fogD:0.0075, sun:[52,48,20], sunCol:0xffd9ae, sunI:2.4, wallR:0.9, wallM:0.05, clouds:0.4 },
  ice:    { name:'Ледокол',  sky:['#6f9cc4','#eef6fb'], fog:0xcfe2ee, ground:'#bcd3e6', wall:0x55748f, fogD:0.0048, sun:[28,86,34], sunCol:0xeaf4ff, sunI:2.35, wallR:0.45, wallM:0.28, clouds:0.35 },
  port:   { name:'Порт',     sky:['#3a6fa8','#d8e2e6'], fog:0xaebfc8, ground:'#7f858b', wall:0x5d6e7d, fogD:0.0048, sun:[50,55,-40], sunCol:0xfff0dc, sunI:2.7, wallR:0.55, wallM:0.45, clouds:0.6 },
  canyon: { name:'Каньон',   sky:['#3d5f9a','#f0b27a'], fog:0xd29a72, ground:'#b06c40', wall:0x8a4f35, fogD:0.0078, sun:[64,30,26], sunCol:0xffc184, sunI:2.6, wallR:0.95, wallM:0.02, clouds:0.22 },
  forest: { name:'Сосновый бор', sky:['#4a7db5','#cfe3d8'], fog:0x9fc4b8, ground:'#5a6b42', wall:0x6b5a48, fogD:0.006, sun:[38,72,26], sunCol:0xfff1d6, sunI:2.6, wallR:0.95, wallM:0, clouds:0.5 },
  village:{ name:'Деревня',  sky:['#5580b8','#e6d9bd'], fog:0xc4bda4, ground:'#7a8a52', wall:0x9a8a76, fogD:0.0055, sun:[48,58,22], sunCol:0xffe8c0, sunI:2.5, wallR:0.9, wallM:0.02, clouds:0.45 },
  island: { name:'Остров',   sky:['#2f7fc4','#bfe8f2'], fog:0xa8d4e4, ground:'#c9b183', wall:0x8a6a4a, fogD:0.0042, sun:[35,80,30], sunCol:0xfff4e0, sunI:2.8, wallR:0.9, wallM:0.02, clouds:0.35 },
  castle: { name:'Замок',    sky:['#5a6f9e','#cfd6de'], fog:0xaebac6, ground:'#6d7a52', wall:0x7d838c, fogD:0.0065, sun:[-38,52,30], sunCol:0xfff0dc, sunI:2.4, wallR:0.9, wallM:0.05, clouds:0.5 },
  western:{ name:'Дикий Запад', sky:['#5a4a7a','#f2a35e'], fog:0xd89a68, ground:'#b57a48', wall:0x8a6248, fogD:0.007, sun:[-58,26,18], sunCol:0xffab66, sunI:2.6, wallR:0.95, wallM:0.02, clouds:0.15 },
  winter: { name:'Север',    sky:['#7fa8d8','#eef4fa'], fog:0xd4e2ee, ground:'#dfe8f2', wall:0x7a6a58, fogD:0.005, sun:[30,42,20], sunCol:0xeaf2ff, sunI:2.3, wallR:0.85, wallM:0.05, clouds:0.6 },
  swamp:  { name:'Болото',   sky:['#5a6a5e','#b8c4a8'], fog:0x9aa888, ground:'#5c6142', wall:0x5a5040, fogD:0.011, sun:[20,38,15], sunCol:0xd8e8c8, sunI:1.9, wallR:0.95, wallM:0, clouds:0.8 },
  space:  { name:'Луна',     sky:['#05070f','#2c3548'], fog:0x232b3e, ground:'#8a8d92', wall:0x9aa0a8, fogD:0.003, sun:[-30,55,-20], sunCol:0xdfe8ff, sunI:1.7, wallR:0.6, wallM:0.4, clouds:0 },
  industrial:{ name:'Завод', sky:['#6a5a52','#d8a878'], fog:0xb08a64, ground:'#6e6258', wall:0x7a7268, fogD:0.0085, sun:[45,34,20], sunCol:0xffc084, sunI:2.4, wallR:0.85, wallM:0.15, clouds:0.35 },
  airport:{ name:'Аэропорт', sky:['#4a86c8','#d4e6f2'], fog:0xb4ccdc, ground:'#6f7f5e', wall:0x8a929c, fogD:0.0048, sun:[52,66,24], sunCol:0xfff0d8, sunI:2.7, wallR:0.8, wallM:0.1, clouds:0.4 },
  stadium:{ name:'Стадион',  sky:['#3f7ac0','#cfe4f4'], fog:0xaac8de, ground:'#56824c', wall:0x9aa0a8, fogD:0.0045, sun:[40,85,18], sunCol:0xfff4e4, sunI:2.8, wallR:0.85, wallM:0.05, clouds:0.3 },
  cyber:  { name:'Неон-сити', sky:['#141a33','#4a2c50'], fog:0x352a48, ground:'#23252c', wall:0x2c303c, fogD:0.007, sun:[-50,26,-30], sunCol:0xff9ad5, sunI:2.3, wallR:0.7, wallM:0.3, clouds:0.1 },
  war:    { name:'Фронт',    sky:['#5a6a7d','#d8a878'], fog:0xb08a68, ground:'#5a4a38', wall:0x6a6258, fogD:0.009, sun:[55,24,15], sunCol:0xff9a58, sunI:2.3, wallR:0.95, wallM:0.02, clouds:0.3 }
};
let root, sky, hemi, sun, facadeMats=[], mapLights=[], geoDisposables=[], lampPoolMat=null, flashlight, shadowSize=2048;
const mapFlags=[];
const sunDir=V(0.4,0.75,0.25).normalize();
const SHADOW_EXT=44;
const sh=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex();
function mkTex(cv,srgb,repeat=36) {
  const t=new THREE.CanvasTexture(cv);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(repeat,repeat); t.anisotropy=8;
  if (srgb) t.colorSpace=THREE.SRGBColorSpace;
  return t;
}
function deriveMaps(hc,strength) {
  const s=hc.width, src=hc.getContext('2d').getImageData(0,0,s,s).data, lum=new Float32Array(s*s);
  for (let i=0;i<s*s;i++) lum[i]=(src[i*4]*0.299+src[i*4+1]*0.587+src[i*4+2]*0.114)/255;
  const nc=document.createElement('canvas'), rc=document.createElement('canvas');
  nc.width=nc.height=rc.width=rc.height=s;
  const nctx=nc.getContext('2d'), nd=nctx.createImageData(s,s);
  const rctx=rc.getContext('2d'), rd=rctx.createImageData(s,s);
  const L=(x,y)=>lum[(((y+s)%s)*s)+((x+s)%s)];
  for (let y=0;y<s;y++) for (let x=0;x<s;x++) {
    const i=y*s+x, o=i*4;
    let nx=-(L(x+1,y)-L(x-1,y))*strength, ny=(L(x,y+1)-L(x,y-1))*strength, nz=1;
    const il=1/Math.hypot(nx,ny,nz);
    nd.data[o]=(nx*il*0.5+0.5)*255; nd.data[o+1]=(ny*il*0.5+0.5)*255; nd.data[o+2]=(nz*il*0.5+0.5)*255; nd.data[o+3]=255;
    const g=Math.round(238-lum[i]*48);
    rd.data[o]=rd.data[o+1]=rd.data[o+2]=g; rd.data[o+3]=255;
  }
  nctx.putImageData(nd,0,0); rctx.putImageData(rd,0,0);
  return { nrm:nc, rgh:rc };
}
function speckle(base, kind) {
  const ac=document.createElement('canvas'); ac.width=ac.height=512;
  const c=ac.getContext('2d',{willReadFrequently:true}), s=512;
  const wrapped=(x,y,draw)=>{ for (const ox of [-s,0,s]) for (const oy of [-s,0,s]) { c.save(); c.translate(x+ox,y+oy); draw(); c.restore(); } };
  c.fillStyle=base; c.fillRect(0,0,s,s);
  for (let i=0;i<80;i++) {
    const x=rnd(s), y=rnd(s), rx=rnd(60,18), ry=rx*rnd(0.8,0.35), rot=rnd(Math.PI), dark=Math.random()<0.55;
    wrapped(x,y,()=>{ c.fillStyle=dark?`rgba(20,18,14,${rnd(0.07,0.03)})`:`rgba(255,255,255,${rnd(0.06,0.025)})`; c.beginPath(); c.ellipse(0,0,rx,ry,rot,0,7); c.fill(); });
  }
  if (kind==='city') for (let i=0;i<14;i++) { const x=rnd(s), y=rnd(s); wrapped(x,y,()=>{ c.fillStyle=`rgba(10,10,12,${rnd(0.16,0.07)})`; c.beginPath(); c.ellipse(0,0,rnd(40,12),rnd(26,9),rnd(Math.PI),0,7); c.fill(); }); }
  for (let i=0;i<9000;i++){ c.fillStyle=Math.random()<0.5?'rgba(0,0,0,0.1)':'rgba(255,255,255,0.08)'; const r=rnd(2.5,1); c.fillRect(rnd(s),rnd(s),r,r); }
  c.lineWidth=1.2;
  for (let i=0;i<(kind==='ice'?16:6);i++) {
    let x=rnd(s), y=rnd(s);
    c.strokeStyle=kind==='ice'?`rgba(90,150,190,${rnd(0.32,0.16)})`:`rgba(0,0,0,${rnd(0.09,0.04)})`;
    c.beginPath(); c.moveTo(x,y);
    for (let j=0;j<4;j++) { x+=rnd(16,-16); y+=rnd(16,-16); c.lineTo(x,y); }
    c.stroke();
  }
  if (kind==='canyon') for (let i=0;i<700;i++){ const x=rnd(s), y=rnd(s); c.fillStyle=Math.random()<0.5?'rgba(70,38,20,0.25)':'rgba(255,220,170,0.18)'; c.beginPath(); c.arc(x,y,rnd(3.5,1.2),0,7); c.fill(); }
  const {nrm,rgh}=deriveMaps(ac, kind==='ice'?1.1:2.4);
  return { map:mkTex(ac,true), normalMap:mkTex(nrm,false), roughnessMap:mkTex(rgh,false) };
}
let facadeNormalTex=null;
function facadeNormal() {
  if (facadeNormalTex) return facadeNormalTex;
  const hc=document.createElement('canvas'); hc.width=hc.height=256;
  const c=hc.getContext('2d',{willReadFrequently:true});
  c.fillStyle='#c8c8c8'; c.fillRect(0,0,256,256);
  for (let j=0;j<8;j++) for (let i=0;i<4;i++) {
    const x=16+i*64, y=6+j*32;
    c.fillStyle='#3a3a3a'; c.fillRect(x,y,32,20);
    c.fillStyle='#8a8a8a'; c.fillRect(x+3,y+3,26,14);
  }
  c.fillStyle='#666'; for (let y=0;y<=256;y+=32) c.fillRect(0,y,256,1.5);
  facadeNormalTex=mkTex(deriveMaps(hc,2.2).nrm,false,1);
  return facadeNormalTex;
}
function facade(base) {
  const seed=[...base].reduce((a,ch)=>a*31+ch.charCodeAt(0)|0,7);
  function pass(emissive) {
    return (c,s)=>{
      let st=seed;
      const sr=()=>{ st=(st*1664525+1013904223)|0; return ((st>>>0)%10000)/10000; };
      if (emissive) { c.fillStyle='#000'; c.fillRect(0,0,s,s); }
      else { c.fillStyle=base; c.fillRect(0,0,s,s); }
      for (let j=0;j<8;j++) for (let i=0;i<4;i++) {
        const lit=sr()<0.27, tone=sr(), glint=sr();
        const x=16+i*64, y=6+j*32;
        if (emissive) {
          if (lit) { c.fillStyle=`rgba(255,${170+tone*50|0},${70+tone*60|0},${0.55+tone*0.45})`; c.fillRect(x,y,32,20); }
        } else {
          c.fillStyle=lit?'#55432c':tone<0.6?'#18222e':tone<0.85?'#26384a':'#33475c'; c.fillRect(x,y,32,20);
          c.fillStyle='rgba(255,255,255,0.14)'; c.fillRect(x,y,32,3+glint*4);
          c.fillStyle='rgba(0,0,0,0.35)'; c.fillRect(x+15,y,2,20);
        }
      }
      if (!emissive) {
        c.fillStyle='rgba(0,0,0,0.16)';
        for (let y=0;y<=s;y+=32) c.fillRect(0,y,s,1.5);
        for (let x=0;x<=s;x+=64) c.fillRect(x,0,1.5,s);
        for (let i=0;i<40;i++) { const x=sr()*s; c.fillStyle=`rgba(0,0,0,${0.04+sr()*0.07})`; c.fillRect(x,sr()*s,2+sr()*5,14+sr()*50); }
      }
    };
  }
  return { map:canvasTex(256,pass(false)), emissive:canvasTex(256,pass(true)) };
}
export function initWorld(scene) {
  hemi=new THREE.HemisphereLight(0xdfeaff,0x50463c,0.85); scene.add(hemi);
  sun=new THREE.DirectionalLight(0xfff0d8,2.7);
  sun.castShadow=true; sun.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(sun.shadow.camera,{left:-SHADOW_EXT,right:SHADOW_EXT,top:SHADOW_EXT,bottom:-SHADOW_EXT,near:10,far:340});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-0.00015; sun.shadow.normalBias=0.05;
  scene.add(sun, sun.target);
  sky=new THREE.Mesh(new THREE.SphereGeometry(500,48,24), new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false, fog:false,
    uniforms:{
      top:{value:new THREE.Color()}, low:{value:new THREE.Color()}, stars:{value:0},
      uSunDir:{value:sunDir.clone()}, uSunColor:{value:new THREE.Color(0xfff1d6)}, uSunI:{value:1},
      uClouds:{value:0.5}, uTime:{value:0}
    },
    vertexShader:'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`
      uniform vec3 top; uniform vec3 low; uniform float stars;
      uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunI;
      uniform float uClouds; uniform float uTime;
      varying vec3 vP;
      float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float vnoise(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x), mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x), f.y);
      }
      float fbm(vec2 p){
        float v=0., a=.55;
        for(int i=0;i<4;i++){ v+=a*vnoise(p); p=p*2.07+vec2(19.7,7.3); a*=.5; }
        return v;
      }
      void main(){
        vec3 p=normalize(vP);
        vec3 c=mix(low,top,pow(max(p.y,0.),0.55));
        c=mix(c, low*0.7, smoothstep(0.,-0.3,p.y));
        float sd=max(dot(p,uSunDir),0.);
        c+=uSunColor*uSunI*(pow(sd,20.)*0.22 + pow(sd,160.)*0.65);
        c+=uSunColor*uSunI*smoothstep(0.99935,0.99965,sd)*2.4;
        if(uClouds>0.001 && p.y>0.001){
          vec2 cuv=p.xz/(abs(p.y)+0.22)*1.25 + vec2(uTime*0.01, uTime*0.004);
          float cov=smoothstep(0.60,0.80,fbm(cuv)) * uClouds * smoothstep(0.03,0.3,p.y);
          vec3 cloudCol=mix(low*1.25+vec3(0.38), uSunColor, 0.22) * (0.55+0.45*uSunI);
          c=mix(c, cloudCol, cov*0.75);
        }
        if(stars>0.001 && p.y>0.02){
          vec2 sc=vec2(atan(p.z,p.x), asin(clamp(p.y,-1.,1.)))*57.2958;
          vec2 cell=floor(sc/2.4), f=fract(sc/2.4);
          vec2 ctr=vec2(hash21(cell), hash21(cell+19.7));
          float star=smoothstep(0.16,0.03,length(f-ctr)) * step(0.992, hash21(cell+7.3));
          c+=vec3(0.6,0.65,0.8)*star*stars*smoothstep(0.03,0.4,p.y);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false; sky.userData.noAO=true;
  scene.add(sky);
  // фонарик игрока: всегда в сцене, чтобы шейдеры не пересобирались
  flashlight=new THREE.SpotLight(0xfff2d8,0,45,0.5,0.6,1.2);
  flashlight.position.set(0.25,-0.15,-1.6); flashlight.target.position.set(0,-0.1,-3);
  G.camera.add(flashlight, flashlight.target);
}
export function updateWorld(center) {
  const texel=2*SHADOW_EXT/shadowSize;
  const sx=Math.round(center.x/texel)*texel, sz=Math.round(center.z/texel)*texel;
  sun.position.set(sx,0,sz).addScaledVector(sunDir,110);
  sun.target.position.set(sx,0,sz);
  sky.position.set(center.x,0,center.z);
  for (const f of mapFlags) waveCloth(f,performance.now()/1000);
  if (sky) sky.material.uniforms.uTime.value=performance.now()/1000;
}
export function setShadowQuality(size) {
  shadowSize=size;
  if (!sun) return;
  sun.shadow.mapSize.set(size,size);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map=null; }
  root?.traverse(o=>{ if (o.userData.decor) o.visible=size>1024; });
}
function refreshEnv() {
  try {
    const pm=new THREE.PMREMGenerator(G.renderer);
    const es=new THREE.Scene(), u=sky.material.uniforms;
    const top=new THREE.Color(u.top.value), low=new THREE.Color(u.low.value);
    const geo=new THREE.SphereGeometry(60,24,16), pos=geo.attributes.position, cols=new Float32Array(pos.count*3), cc=new THREE.Color();
    for (let i=0;i<pos.count;i++) {
      const y=pos.getY(i)/60;
      cc.copy(low).lerp(top,Math.pow(Math.max(y,0),0.55));
      if (y<0) cc.multiplyScalar(0.72);
      cols[i*3]=cc.r; cols[i*3+1]=cc.g; cols[i*3+2]=cc.b;
    }
    geo.setAttribute('color',new THREE.BufferAttribute(cols,3));
    const domeMat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide});
    domeMat.color.setRGB(1.15,1.15,1.15);
    es.add(new THREE.Mesh(geo,domeMat));
    const sunMat=new THREE.MeshBasicMaterial();
    sunMat.color.copy(sun.color).multiplyScalar(G.opt.night?2.5:12);
    const sunBall=new THREE.Mesh(new THREE.SphereGeometry(3,12,8),sunMat);
    sunBall.position.copy(sunDir).multiplyScalar(45); es.add(sunBall);
    const rt=pm.fromScene(es,0.04);
    if (G.scene.environment?.dispose) G.scene.environment.dispose();
    G.scene.environment=rt.texture; pm.dispose();
    es.traverse(o=>{ o.geometry?.dispose(); if (o.material) o.material.dispose(); });
  } catch {}
}
export function setNight(night) {
  G.opt.night=night;
  const m=MAPS[G.map]||MAPS.arena, u=sky.material.uniforms;
  u.top.value.set(night?'#050916':m.sky[0]);
  u.low.value.set(night?'#1c2741':m.sky[1]);
  u.stars.value=night?1:0;
  u.uClouds.value=night?0:m.clouds;
  if (night) { sunDir.set(-0.45,0.62,-0.28).normalize(); sun.color.set(0x8fb0ff); sun.intensity=0.55; u.uSunI.value=0.45; }
  else { sunDir.set(...m.sun).normalize(); sun.color.set(m.sunCol); sun.intensity=m.sunI; u.uSunI.value=1; }
  if (G.opt.rain) { sun.intensity*=0.45; u.uSunI.value*=0.5; }
  u.uSunDir.value.copy(sunDir);
  u.uSunColor.value.copy(sun.color);
  G.scene.fog=new THREE.FogExp2(new THREE.Color(night?'#1c2741':m.sky[1]), (night?Math.max(0.0095,m.fogD*1.7):m.fogD)*(G.opt.rain?1.7:1));
  hemi.intensity=(night?0.5:0.85)*(G.opt.rain?0.75:1);
  hemi.color.set(night?'#2a3a5f':'#e6efff');
  hemi.groundColor.set(night?'#11151c':m.ground);
  if ('environmentIntensity' in G.scene) G.scene.environmentIntensity=night?0.1:0.38;
  for (const f of facadeMats) f.emissiveIntensity=night?1.6:0.12;
  if (lampPoolMat) lampPoolMat.opacity=night?0.5:0;
  for (const l of mapLights) l.intensity=night?260:0;
  if (flashlight) flashlight.intensity=night?60:0;
  for (const p of G.props) if (p.def.lamp) p.mesh.children.forEach(ch=>{ if (ch.isPointLight) ch.intensity=night?36:14; });
  setRain(!!G.opt.rain);
  setAmbience(G.opt.rain?'rain':(night&&G.map!=='space'?'night':(AMB[G.map]||'wind')));
  refreshEnv();

}
function solid(x,y,z,w,h,d,material) {
  const mesh=material?box(root,w,h,d,material,x,y+h/2,z):null;
  G.solids.push({ pos:V(x,y,z), hw:w/2, hd:d/2, h });
  return mesh;
}
const rockMatFor=c=>mat(c,{roughness:1,metalness:0,flatShading:true,envMapIntensity:0.25});
function rockMesh(x,z,w,h,d,color,rot=0,shadows=true,strata=true) {
  const geo=new THREE.CylinderGeometry(0.66,1.02,h,7,1); geoDisposables.push(geo);
  { // ломаем идеальный конус: радиальная рябь по углу/высоте (шов цилиндра не рвётся — функции периодичны по углу)
    const pa=geo.attributes.position, s1=rot*3.7+1.3, s2=rot*7.1+4.2;
    for (let i=0;i<pa.count;i++) {
      const vx=pa.getX(i), vy=pa.getY(i), vz=pa.getZ(i), ang=Math.atan2(vz,vx), yn=(vy+h/2)/h;
      const rf=1+0.15*Math.sin(ang*3+s1)+0.09*Math.sin(ang*7+yn*9+s2)+0.05*Math.sin(ang*11-yn*5+s1);
      pa.setX(i,vx*rf); pa.setZ(i,vz*rf); pa.setY(i,vy+Math.pow(Math.max(yn,0),3)*Math.sin(ang*4+s2)*h*0.05);
    }
    geo.computeVertexNormals();
  }
  const mesh=new THREE.Mesh(geo,rockMatFor(color));
  mesh.scale.set(w/2,1,d/2); mesh.position.set(x,h/2,z); mesh.rotation.y=rot;
  mesh.castShadow=shadows; mesh.receiveShadow=shadows; root.add(mesh);
  if (strata) {
    const rAt=f=>1.02+(0.66-1.02)*f;
    for (const f of [0.36,0.66]) {
      const bh=h*0.08, bg=new THREE.CylinderGeometry(rAt(f+0.04)*1.05,rAt(f-0.04)*1.05,bh,7,1); geoDisposables.push(bg);
      const band=new THREE.Mesh(bg,rockMatFor(sh(color,0.72)));
      band.position.y=-h/2+h*f; band.rotation.y=rnd(0.3,-0.3); band.receiveShadow=true; mesh.add(band);
    }
    const cg=new THREE.CylinderGeometry(0.7,0.64,h*0.09,7,1); geoDisposables.push(cg);
    const cap=new THREE.Mesh(cg,rockMatFor(sh(color,1.18)));
    cap.position.y=h/2-h*0.045; cap.receiveShadow=true; mesh.add(cap);
  }
  return mesh;
}
const pebbleGeo=new THREE.DodecahedronGeometry(0.5,0);
const grassGeo=new THREE.ConeGeometry(0.16,0.6,5); grassGeo.translate(0,0.3,0);
const shardGeo=new THREE.ConeGeometry(0.2,1,5); shardGeo.translate(0,0.5,0);
const scatterMat=new THREE.MeshStandardMaterial({roughness:1,metalness:0,flatShading:true});
function scatterMesh(geo,count,place) {
  const im=new THREE.InstancedMesh(geo,scatterMat,count);
  const o=new THREE.Object3D(), cc=new THREE.Color();
  for (let i=0;i<count;i++) {
    const t=place();
    if (!t) { o.position.set(0,-10,0); o.scale.setScalar(0.001); }
    else {
      o.position.set(t.x,0,t.z); o.rotation.set(t.tilt||0,t.rot||0,t.tilt2||0); o.scale.set(t.s,t.s*(t.sy||1),t.s);
      if (t.col!=null) im.setColorAt(i,cc.set(t.col));
    }
    o.updateMatrix(); im.setMatrixAt(i,o.matrix);
  }
  im.instanceMatrix.needsUpdate=true; if (im.instanceColor) im.instanceColor.needsUpdate=true;
  im.frustumCulled=false; im.receiveShadow=true; im.userData.decor=true; im.visible=shadowSize>1024; root.add(im); return im;
}
function addBackdrop() {
  const id=G.map;
  if (id==='city'||id==='cyber') {
    const cols=['#6a5f55','#565e68','#71604f','#4d565e'];
    for (let i=0;i<28;i++) {
      const a=i/28*Math.PI*2+rnd(0.15,-0.15), r=rnd(250,165), w=rnd(34,20), h=rnd(55,22);
      const t=facade(cols[i%4]); t.map.repeat.set(w/10,h/10); t.emissive.repeat.set(w/10,h/10);
      const fm=new THREE.MeshStandardMaterial({map:t.map, emissiveMap:t.emissive, emissive:0xffffff, emissiveIntensity:0.12, roughness:0.9, metalness:0.05});
      facadeMats.push(fm);
      const m=box(root,w,h,w,fm,Math.cos(a)*r,h/2,Math.sin(a)*r); m.castShadow=false; m.receiveShadow=false;
    }
  } else if (id==='ice') {
    for (let i=0;i<20;i++) { const a=i/20*Math.PI*2+rnd(0.2,-0.2), r=rnd(260,170), w=rnd(52,24); rockMesh(Math.cos(a)*r,Math.sin(a)*r,w,rnd(30,10),w*rnd(1.3,0.7),0xcfe0ef,rnd(Math.PI),false,false); }
  } else if (id==='canyon'||id==='western') {
    for (let i=0;i<26;i++) { const a=i/26*Math.PI*2+rnd(0.2,-0.2), r=rnd(210,145), w=rnd(55,26); rockMesh(Math.cos(a)*r,Math.sin(a)*r,w,rnd(46,16),w*rnd(1.3,0.7),i%3?0x9a5a3a:0xb87348,rnd(Math.PI),false,false); }
  } else {
    const hc={forest:0x46543e,winter:0xdfe8f2,swamp:0x39402f,island:0x4f7d4a,space:0x777b82,industrial:0x6a6066,war:0x6a6055,port:0x51606a}[id]||0x6d7672;
    for (let i=0;i<18;i++) { const a=i/18*Math.PI*2+rnd(0.25,-0.25), r=rnd(260,180), w=rnd(60,30); rockMesh(Math.cos(a)*r,Math.sin(a)*r,w,rnd(24,8),w*rnd(1.4,0.8),i%2?hc:sh(hc,0.8),rnd(Math.PI),false,false); }
  }
}
function ramp(x,z,yaw,w,len,height,color) {
  const g=new THREE.BufferGeometry(), a=w/2, b=len/2;
  const p=[[-a,0,b],[a,0,b],[a,height,-b],[-a,height,-b],[-a,0,-b],[a,0,-b]];
  const f=[0,1,2, 0,2,3, 4,3,2, 4,2,5, 0,3,4, 1,5,2];
  g.setAttribute('position',new THREE.Float32BufferAttribute(f.flatMap(i=>p[i]),3)); g.computeVertexNormals(); geoDisposables.push(g);
  const m=new THREE.Mesh(g, mat(color,{side:THREE.DoubleSide})); m.position.set(x,0,z); m.rotation.y=yaw; m.castShadow=m.receiveShadow=true;
  root.add(m);
  G.ramps.push({ pos:V(x,0,z), yaw, w, len, height, fixed:true });
}
const clearSpawn=(x,z,r=9)=>Math.hypot(x,z-20)>r;
function disc(x,z,r,color,y=0.04,rough=0.6,metal=0) {
  const g=new THREE.CylinderGeometry(r,r,0.08,24); geoDisposables.push(g);
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,envMapIntensity:0.9}));
  m.position.set(x,y,z); m.receiveShadow=true; root.add(m); return m;
}
function cylTower(x,z,r,h,color,rTop) {
  const g=new THREE.CylinderGeometry(rTop??r*0.85,r,h,12); geoDisposables.push(g);
  const m=new THREE.Mesh(g,mat(color,{roughness:0.85,metalness:0.1,flatShading:true}));
  m.position.set(x,h/2,z); m.castShadow=m.receiveShadow=true; root.add(m);
  solid(x,0,z,r*2,h,r*2,null); return m;
}
function gRoof(x,y,z,w,h,d,color,alongZ=true) {
  const geo=new THREE.CylinderGeometry(1,1,1,3,1); geo.rotateX(-Math.PI/2); geoDisposables.push(geo);
  const m=new THREE.Mesh(geo,mat(color,{roughness:0.85,metalness:0.05,flatShading:true}));
  const W=alongZ?w:d, L=alongZ?d:w;
  m.scale.set(W*0.577,h/1.5,L); m.position.set(x,y+h/3,z);
  if (!alongZ) m.rotation.y=Math.PI/2;
  m.castShadow=m.receiveShadow=true; root.add(m); return m;
}
function pine(x,z,s=1,snowy=false) {
  const tm=mat(0x5c4430,{roughness:1,flatShading:true});
  const tg=new THREE.CylinderGeometry(0.13*s,0.2*s,1.8*s,8); geoDisposables.push(tg);
  const trunk=new THREE.Mesh(tg,tm); trunk.position.set(x,0.9*s,z); trunk.castShadow=trunk.receiveShadow=true; root.add(trunk);
  solid(x,0,z,0.42*s,1.9*s,0.42*s,null);
  const greens=[0x2e5d33,0x3a6b3a,0x27492c];
  for (let i=0;i<3;i++) {
    const cg=new THREE.ConeGeometry((1.55-i*0.38)*s,1.7*s,8); geoDisposables.push(cg);
    const cone=new THREE.Mesh(cg,mat(snowy&&i===2?0xe8f0f6:greens[i],{roughness:1,flatShading:true}));
    cone.position.set(x,(1.9+i*1.05)*s,z); cone.rotation.y=rnd(Math.PI); cone.castShadow=cone.receiveShadow=true; root.add(cone);
  }
}
function palm(x,z,s=1) {
  const tm=mat(0x8a6a48,{roughness:1,flatShading:true});
  const tg=new THREE.CylinderGeometry(0.1*s,0.17*s,3.6*s,8); geoDisposables.push(tg);
  const trunk=new THREE.Mesh(tg,tm); trunk.position.set(x+0.35*s,1.8*s,z); trunk.rotation.z=0.16; trunk.castShadow=trunk.receiveShadow=true; root.add(trunk);
  solid(x,0,z,0.5*s,3.2*s,0.5*s,null);
  const tx=x+0.65*s, ty=3.55*s;
  for (let i=0;i<7;i++) {
    const a=i/7*Math.PI*2+rnd(0.4,-0.4);
    const f=box(root,1.8*s,0.05,0.2*s,mat(0x3f7d33,{roughness:1,flatShading:true}),tx+Math.cos(a)*0.85*s,ty-0.25*s,z+Math.sin(a)*0.85*s);
    f.rotation.set(0,-a,0.5);
  }
  for (let i=0;i<2;i++) {
    const bg=new THREE.SphereGeometry(0.16*s,10,8); geoDisposables.push(bg);
    const b=new THREE.Mesh(bg,tm); b.position.set(tx+(i?0.2:-0.15)*s,ty-0.25*s,z+(i?0.1:-0.12)*s); b.castShadow=true; root.add(b);
  }
}
function deadTree(x,z,s=1) {
  const tm=mat(0x4a4038,{roughness:1,flatShading:true});
  const tg=new THREE.CylinderGeometry(0.06*s,0.18*s,3*s,7); geoDisposables.push(tg);
  const trunk=new THREE.Mesh(tg,tm); trunk.position.set(x,1.5*s,z); trunk.rotation.z=0.14; trunk.castShadow=true; root.add(trunk);
  solid(x,0,z,0.45*s,2.6*s,0.45*s,null);
  for (let i=0;i<3;i++) {
    const bg=new THREE.CylinderGeometry(0.02*s,0.06*s,1.5*s,6); geoDisposables.push(bg);
    const b=new THREE.Mesh(bg,tm); b.position.set(x+(i-1)*0.55*s,(2.4+i*0.35)*s,z+(i%2?0.3:-0.2)*s); b.rotation.z=(i-1)*0.8; b.castShadow=true; root.add(b);
  }
}
function cactus(x,z,s=1) {
  const gm=mat(0x3f7d46,{roughness:0.9,flatShading:true});
  const cg=new THREE.CapsuleGeometry(0.24*s,1.5*s,4,10); geoDisposables.push(cg);
  const body=new THREE.Mesh(cg,gm); body.position.set(x,1.1*s,z); body.castShadow=body.receiveShadow=true; root.add(body);
  solid(x,0,z,0.55*s,2.1*s,0.55*s,null);
  for (const sd of [-1,1]) {
    const hg=new THREE.CylinderGeometry(0.09*s,0.09*s,0.55*s,8); geoDisposables.push(hg);
    const h=new THREE.Mesh(hg,gm); h.rotation.z=Math.PI/2; h.position.set(x+sd*0.42*s,1.15*s,z); h.castShadow=true; root.add(h);
    const vg=new THREE.CapsuleGeometry(0.1*s,0.45*s,4,8); geoDisposables.push(vg);
    const v=new THREE.Mesh(vg,gm); v.position.set(x+sd*0.68*s,1.5*s,z); v.castShadow=true; root.add(v);
  }
}
function mapFlag(x,y,z,color,w=1.8,h=1.1,tex=null) {
  const pg=new THREE.CylinderGeometry(0.04,0.06,3.4,8); geoDisposables.push(pg);
  const pole=new THREE.Mesh(pg,mat(0x3a4046,{roughness:0.5,metalness:0.7}));
  pole.position.set(x,y+1.7,z); pole.castShadow=true; root.add(pole);
  const cg=new THREE.PlaneGeometry(w,h,12,7); cg.translate(w/2,0,0); geoDisposables.push(cg);
  const cloth=new THREE.Mesh(cg,tex?new THREE.MeshStandardMaterial({map:flagTexture(tex),side:THREE.DoubleSide,roughness:0.85}):mat(color,{roughness:0.85,side:THREE.DoubleSide}));
  cloth.position.set(x+0.06,y+2.8,z); cloth.castShadow=true; root.add(cloth); mapFlags.push(cloth);
}
const stars=[];
function spawnStars() {
  stars.length=0;
  const sm=mat(0xffc93a,{emissive:0xffb020,emissiveIntensity:1.35,roughness:0.3,metalness:0.6});
  for (let i=0;i<8;i++) {
    let x=0, z=0, y=1.4, tries=0;
    do {
      x=rnd(100,-100); z=rnd(100,-100); y=1.4;
      for (const s of G.solids) if (Math.abs(x-s.pos.x)<=s.hw&&Math.abs(z-s.pos.z)<=s.hd) { const top=s.pos.y+s.h; if (top>y&&top<6) y=top+1.2; }
    } while (tries++<24 && G.solids.some(s=>Math.abs(x-s.pos.x)<=s.hw+0.4&&Math.abs(z-s.pos.z)<=s.hd+0.4&&s.pos.y+s.h>y-0.4));
    const g=new THREE.OctahedronGeometry(0.45); geoDisposables.push(g);
    const m=new THREE.Mesh(g,sm); m.position.set(x,y,z); root.add(m);
    stars.push({m,y0:y,taken:false,ph:rnd(6)});
  }
  G.starPos=stars.map(s=>s.m.position);
}
export function starTick(p) {
  let n=0; const t=performance.now()/1000;
  for (const s of stars) {
    if (s.taken) continue;
    s.m.rotation.y=t*2+s.ph; s.m.position.y=s.y0+Math.sin(t*2+s.ph)*0.18;
    const dx=p.x-s.m.position.x, dz=p.z-s.m.position.z, dy=(p.y+1.1)-s.m.position.y;
    if (dx*dx+dz*dz<2&&Math.abs(dy)<2.2) { s.taken=true; s.m.visible=false; n++; }
  }
  return n;
}
export function loadMap(id) {
  const m=MAPS[id]||MAPS.arena; G.map=MAPS[id]?id:'arena';
  if (root) {
    G.scene.remove(root);
    for (const g of geoDisposables) g.dispose();
    root.traverse(o=>{
      if (!o.material) return;
      for (const mt of Array.isArray(o.material)?o.material:[o.material]) {
        if (mt.map) mt.map.dispose();
        if (mt.emissiveMap && mt.emissiveMap!==mt.map) mt.emissiveMap.dispose();
        if (mt.normalMap && mt.normalMap!==mt.map) mt.normalMap.dispose();
        if (mt.roughnessMap && mt.roughnessMap!==mt.map) mt.roughnessMap.dispose();
        if (mt.map || mt.emissiveMap || mt.normalMap || mt.roughnessMap) mt.dispose();
      }
    });
  }
  facadeMats=[]; mapLights=[]; geoDisposables=[]; lampPoolMat=null; mapFlags.length=0; stars.length=0;
  root=new THREE.Group(); G.scene.add(root);
  G.solids.length=0; G.ramps=G.ramps.filter(r=>!r.fixed);
  const [gKind,gTile]=GTEX[G.map]||['concrete',8];
  const surf=surface(gKind), gRep=600/gTile;
  const gMap=surf.map.clone(), gNrm=surf.normalMap.clone();
  for (const t of [gMap,gNrm]) { t.repeat.setScalar(gRep); t.needsUpdate=true; }
  const gRgh=new THREE.CanvasTexture(deriveMaps(surf.map.image,2.2).rgh);
  gRgh.wrapS=gRgh.wrapT=THREE.RepeatWrapping; gRgh.repeat.setScalar(gRep); gRgh.anisotropy=8;
  const groundGeo=new THREE.PlaneGeometry(600,600,160,160); geoDisposables.push(groundGeo);
  { // крупные пятна поверх плитки, чтобы не было видно повторов
    const p=groundGeo.attributes.position, cols=new Float32Array(p.count*3);
    for (let i=0;i<p.count;i++) {
      const n=fbm(p.getX(i)/600+0.5,p.getY(i)/600+0.5,12,4), k=G.map==='ice'?0.9+n*0.2:0.62+n*0.76;
      cols[i*3]=k; cols[i*3+1]=k*(G.map==='ice'?1:0.99); cols[i*3+2]=k*(G.map==='ice'?1.02:0.96);
    }
    groundGeo.setAttribute('color',new THREE.BufferAttribute(cols,3));
  }
  const gns=G.map==='ice'?0.35:G.map==='canyon'?1:0.7;
  const ground=new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color:m.ground, map:gMap, normalMap:gNrm, normalScale:new THREE.Vector2(gns,gns), roughnessMap:gRgh, roughness:G.map==='ice'?0.5:1, metalness:G.map==='ice'?0.05:0, vertexColors:true, envMapIntensity:G.map==='ice'?0.7:0.35 }));
  ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; root.add(ground);
  const wgt=speckle('#d9d9d9','arena');
  const wmap=wgt.map.clone(); wmap.repeat.set(20,1); wmap.needsUpdate=true;
  const wnrm=wgt.normalMap.clone(); wnrm.repeat.set(20,1); wnrm.needsUpdate=true;
  const wallMat=new THREE.MeshStandardMaterial({ color:m.wall, map:wmap, normalMap:wnrm, normalScale:new THREE.Vector2(0.5,0.5), roughness:m.wallR, metalness:m.wallM, envMapIntensity:0.4 });
  for (const [x,z,w,d] of [[0,-121,244,4],[0,121,244,4],[-121,0,4,244],[121,0,4,244]]) solid(x,0,z,w,9,d,wallMat);
  addBackdrop();
  if (G.map==='arena') {
    for (const [x,z] of [[-30,-20],[30,-20],[-30,30],[30,30]]) {
      solid(x,0,z,9,3,9,mat(0x7a8288)); ramp(x,z+9.5,0,5,10,3,0x8d949a);
      box(root,9.2,0.25,9.2,0xe6a21f,x,3.02,z);
    }
    for (let i=-2;i<=2;i++) solid(i*14,0,-55,6,1.4,1.2,mat(0x5d6469));
    solid(-70,0,0,3,14,3,mat(0x394047)); box(root,2,2,2,glow(0xffa928),-70,15,0);
    solid(70,0,0,3,14,3,mat(0x394047)); box(root,2,2,2,glow(0x37d0c0),70,15,0);
    for (const [lx,col] of [[-70,0xffa928],[70,0x37d0c0]]) { const pl=new THREE.PointLight(col,0,48,1.8); pl.position.set(lx,15,0); root.add(pl); mapLights.push(pl); }
  } else if (G.map==='city') {
    const colors=['#8a7568','#6e7680','#94846a','#77615c'];
    for (let gx=-3;gx<=3;gx++) for (let gz=-3;gz<=3;gz++) {
      if (gx===0||gz===0) continue;
      const h=rnd(26,9), w=rnd(20,14), x=gx*30+(gx>0?-4:4), z=gz*30+(gz>0?-4:4);
      const t=facade(colors[(gx*7+gz*3+42)%4]); t.map.repeat.set(w/10,h/10); t.emissive.repeat.set(w/10,h/10);
      const nt=facadeNormal().clone(); nt.repeat.set(w/10,h/10); nt.needsUpdate=true;
      const fm=new THREE.MeshStandardMaterial({map:t.map, emissiveMap:t.emissive, emissive:0xffffff, emissiveIntensity:0.12, normalMap:nt, normalScale:new THREE.Vector2(0.55,0.55), roughness:0.85, metalness:0.05, envMapIntensity:0.35});
      facadeMats.push(fm);
      solid(x,0,z,w,h,w,fm);
      box(root,w+1,0.6,w+1,0x2f3235,x,h+0.3,z);
      if (h>17) box(root,0.35,0.35,0.35,glow(0xff2a20),x+w/2-1,h+0.78,z+w/2-1);
    }
    for (let i=-100;i<=100;i+=10) { box(root,0.3,0.02,4,0xd8d2bd,0,0.02,i); box(root,4,0.02,0.3,0xd8d2bd,i,0.02,0); }
    for (const cz of [-20,20]) for (let i=-3;i<=3;i++) { box(root,1.1,0.02,3.4,0xd8d2bd,i*1.9,0.02,cz); box(root,3.4,0.02,1.1,0xd8d2bd,cz,0.02,i*1.9); }
    const pc=document.createElement('canvas'); pc.width=pc.height=128;
    const pctx=pc.getContext('2d'), pg=pctx.createRadialGradient(64,64,4,64,64,64);
    pg.addColorStop(0,'rgba(255,255,255,0.9)'); pg.addColorStop(0.5,'rgba(255,255,255,0.35)'); pg.addColorStop(1,'rgba(255,255,255,0)');
    pctx.fillStyle=pg; pctx.fillRect(0,0,128,128);
    const ptex=new THREE.CanvasTexture(pc); ptex.colorSpace=THREE.SRGBColorSpace;
    lampPoolMat=new THREE.MeshBasicMaterial({map:ptex,color:0xffc37a,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
    const poolGeo=new THREE.CircleGeometry(3.4,20); geoDisposables.push(poolGeo);
    for (let i=-90;i<=90;i+=30) for (const sx of [-7,7]) {
      solid(sx,0,i+8,0.3,6,0.3,mat(0x2a2d30)); box(root,1,0.25,0.5,glow(0xffd98a),sx,6,i+8);
      const pool=new THREE.Mesh(poolGeo,lampPoolMat); pool.rotation.x=-Math.PI/2; pool.position.set(sx,0.03,i+8); pool.renderOrder=1; root.add(pool);
    }
  } else if (G.map==='ice') {
    solid(0,0,-70,50,6,34,mat(0x7d2f2a)); solid(0,6,-70,30,6,22,mat(0xd9dee3)); solid(0,12,-75,18,5,10,mat(0x2b4257));
    for (let x=-7;x<=7;x+=3.5) box(root,2.4,1.4,0.2,glow(0xbfe6ff),x,15,-69.9);
    solid(-10,12,-66,3,10,3,mat(0xc9402f)); solid(10,12,-66,3,10,3,mat(0xc9402f));
    ramp(-19,-45,0,8,16,6,0x66707a); ramp(19,-45,0,8,16,6,0x66707a);
    for (let i=0;i<30;i++) {
      const x=rnd(105,-105), z=rnd(105,-40), s=rnd(8,2), h=s*rnd(1.3,0.4), d=s*rnd(1.2,0.6);
      rockMesh(x,z,s,h,d,0xbfdcf0,rnd(Math.PI),true,false);
      solid(x,0,z,s,h,d,null);
    }
    scatterMesh(shardGeo,120,()=>{
      for (let t=0;t<12;t++) {
        const x=rnd(110,-110), z=rnd(110,-110);
        if (Math.abs(x)<30&&z<-42) continue;
        if (Math.hypot(x,z-20)<7) continue;
        return {x,z,s:rnd(1.2,0.5),sy:rnd(2.4,0.7),rot:rnd(Math.PI*2),tilt:rnd(0.25,-0.25),col:Math.random()<0.5?0xdceefc:0xa9cbe4};
      }
      return null;
    });
  } else if (G.map==='port') {
    const cols=[0xb5412f,0x2f6b9a,0xc99a2e,0x3f8a5a,0x8a8f96,0x7a3f6a,0xd5d0c4];
    const cmat=cols.map(c=>mat(c,{roughness:0.55,metalness:0.45,envMapIntensity:0.7}));
    const container=(x,y,z,yaw,ci)=>{
      const long=yaw?2.5:6, deep=yaw?6:2.5;
      solid(x,y,z,long,2.6,deep,cmat[ci%cmat.length]);
      for (let k=-2;k<=2;k++) { const rib=yaw?[2.56,2.5,0.14]:[0.14,2.5,2.56]; box(root,rib[0],rib[1],rib[2],0x1d2023,yaw?x:x+k*1.2,y+1.3,yaw?z+k*1.2:z).castShadow=false; }
      box(root,long+0.05,0.12,deep+0.05,0x22282e,x,y+2.62,z).castShadow=false;
    };
    let n=0;
    for (const x of [-84,-60,-36,36,60,84]) for (const z of [-96,-78,-44,-26,70,88]) {
      if (Math.abs(x)<30 && Math.abs(z-20)<24) continue;
      const stack=1+((x*3+z*7+n)%3+3)%3, yaw=(n++)%3===0?1:0;
      for (let h=0;h<stack;h++) container(x,h*2.6,z,yaw,n+h);
    }
    // портальный кран
    const steel=mat(0xd8a31c,{roughness:0.5,metalness:0.55,envMapIntensity:0.8});
    for (const sx of [-16,16]) for (const sz of [-4,4]) solid(sx,0,-62+sz,1.2,24,1.2,steel);
    solid(0,24,-62,36,2,12,steel);
    box(root,38,0.6,13,0x22282e,0,26.2,-62); box(root,3,3,3,glow(0xffd23a),0,27.8,-62);
    for (let x=-14;x<=14;x+=7) box(root,0.5,6,0.5,0x22282e,x,29.3,-62).castShadow=false;
    mapFlag(14,26,-62,0xd8a31c,2,1.2);
    // склад
    const wh=mat(0x8d98a3,{roughness:0.55,metalness:0.5,envMapIntensity:0.7});
    solid(0,0,-108,70,10,12,wh); box(root,71,0.8,13,0x2f353b,0,10.4,-108);
    for (let x=-26;x<=26;x+=13) box(root,8,7,0.3,0x363d44,x,3.5,-101.8);
    for (let x=-30;x<=30;x+=10) box(root,1.4,0.5,0.4,glow(0xfff0c8),x,9,-101.7);
    // грузовая рампа и платформы
    ramp(-12,-10,0,6,12,2.6,0x8a9099); solid(-12,0,-20,6,2.6,8,mat(0x9aa0a6,{roughness:0.7,metalness:0.3}));
    solid(14,0,-12,10,1.2,10,mat(0xa0a6ac,{roughness:0.7,metalness:0.3})); ramp(14,-2,Math.PI,6,8,1.2,0x8a9099);
    for (let i=0;i<10;i++) { const a=i/10*Math.PI*2, x=Math.cos(a)*100, z=Math.sin(a)*100; solid(x,0,z,0.5,9,0.5,mat(0x59636d,{roughness:0.6,metalness:0.4})); box(root,1.6,0.4,0.9,glow(0xfff0c8),x,9.2,z); }
    for (let x=-110;x<=110;x+=11) box(root,0.35,0.015,8,0xe6c23a,x,0.02,36).castShadow=false;
    scatterMesh(pebbleGeo,180,()=>{
      for (let t=0;t<12;t++) { const x=rnd(112,-112), z=rnd(112,-112); if (Math.hypot(x,z-20)>7) return {x,z,s:rnd(0.8,0.3),rot:rnd(Math.PI*2),col:Math.random()<0.5?0x6e7378:0x8b9096}; }
      return null;
    });
  } else if (G.map==='forest') {
    let placed=0;
    for (let t=0;t<700&&placed<85;t++) { const x=rnd(112,-112), z=rnd(112,-112); if (!clearSpawn(x,z,7)||Math.hypot(x,z+8)<8) continue; pine(x,z,rnd(1.6,0.8)); placed++; }
    for (let i=0;i<14;i++) { const a=i/14*Math.PI*2+rnd(0.2,-0.2), r=rnd(38,24), x=Math.cos(a)*r, z=Math.sin(a)*r-2; if (clearSpawn(x,z,7)&&Math.hypot(x-26,z-30)>11&&Math.hypot(x+20,z+18)>9) pine(x,z,rnd(1.5,1)); }
    for (let i=0;i<10;i++) { const x=rnd(105,-105), z=rnd(105,-105); if (!clearSpawn(x,z,12)) continue; const s=rnd(4,1.5); rockMesh(x,z,s,s*0.7,s,0x7d8288,rnd(Math.PI),true,false); solid(x,0,z,s,s*0.7,s,null); }
    disc(26,30,9,0x2e5a66,0.04,0.15,0.1);
    for (let i=0;i<4;i++) { const a=i/4*Math.PI*2; const lg=new THREE.CylinderGeometry(0.16,0.16,2.2,8); geoDisposables.push(lg); const log=new THREE.Mesh(lg,mat(0x8a6a42,{roughness:1})); log.rotation.z=Math.PI/2; log.rotation.y=a; log.position.set(Math.cos(a)*1.6,0.16,-8+Math.sin(a)*1.6); log.castShadow=log.receiveShadow=true; root.add(log); }
    for (const [lx,lz] of [[-22.7,-20.7],[-17.3,-20.7],[-22.7,-15.3],[-17.3,-15.3]]) solid(lx,0,lz,0.5,7,0.5,mat(0x7a5c38,{roughness:1}));
    solid(-20,7,-18,6.5,0.5,6.5,mat(0x8a6a42,{roughness:1}));
    for (const [rx,rz,rw,rd] of [[-20,-21,6.5,0.25],[-20,-15,6.5,0.25],[-23.1,-18,0.25,6.5],[-16.9,-18,0.25,6.5]]) box(root,rw,0.9,rd,0x6e5432,rx,8,rz);
    ramp(-20,-6.75,0,3,16,7,0x8a6a42);
    mapFlag(-22.5,7.5,-20,0xe0a81e,1.2,0.7);
    box(root,1.2,0.5,1.2,glow(0xffa038),0,0.3,-8);
  } else if (G.map==='village') {
    const wallCols=[0xd8cfc0,0xb08a6a,0xa8b09a,0xc0a888], roofCols=[0x8a4f35,0x6e5a48,0x93543a,0x5f6e5a];
    for (const side of [-1,1]) for (const [i,z] of [-62,-44,-26,26,44,62].entries()) {
      const x=side*14, w=9, d=8, h=4.2;
      solid(x,0,z,w,h,d,mat(wallCols[i%4],{roughness:0.9}));
      gRoof(x,h,z,w+1.2,2.8,d+1.2,roofCols[i%4],true);
      box(root,0.5,1.4,0.5,0x8a8078,x+2,5.4,z+2);
      box(root,0.16,2.2,1.1,0x4a3826,x-side*(w/2+0.06),1.1,z);
      for (const dz of [-2.2,2.2]) box(root,0.1,1,0.9,glow(0xffd98a),x-side*(w/2+0.04),2.3,z+dz);
    }
    solid(0,0,-80,11,7,16,mat(0xe2ddd2,{roughness:0.9}));
    gRoof(0,7,-80,12.5,4.5,17.5,0x5a6e7a,true);
    solid(0,0,-66,5,15,5,mat(0xd8d2c4,{roughness:0.9}));
    { const cg=new THREE.ConeGeometry(3.6,6,4); geoDisposables.push(cg); const sp=new THREE.Mesh(cg,mat(0x42505e,{roughness:0.8,flatShading:true})); sp.position.set(0,18,-66); sp.rotation.y=Math.PI/4; sp.castShadow=true; root.add(sp);
      box(root,0.18,2.2,0.18,glow(0xffd98a),0,22,-66); box(root,1.4,0.18,0.18,glow(0xffd98a),0,22.2,-66); }
    cylTower(3.5,-6,1.1,1.1,0x8a8478);
    box(root,0.18,1.8,0.18,0x6e5432,2.7,1.9,-6); box(root,0.18,1.8,0.18,0x6e5432,4.3,1.9,-6);
    gRoof(3.5,2.9,-6,3.4,1,2.6,0x8a4f35,true);
    mapFlag(-6,0,-3,0,1.8,1.1,'flag_russia');
    mapFlag(7.5,0,-3,0,1.8,1.1,'flag_ukraine');
    for (const sx of [-8.5,8.5]) for (const [z0,z1] of [[-84,-48],[-40,-16],[-8,10],[30,54],[62,86]]) {
      const len=z1-z0, zc=(z0+z1)/2;
      solid(sx,0,zc,0.22,1.1,len,mat(0x7a6238,{roughness:1}));
      box(root,0.1,0.12,len,0x8a6f42,sx,0.95,zc); box(root,0.1,0.12,len,0x8a6f42,sx,0.55,zc);
    }
    for (let i=0;i<7;i++) box(root,1.3,0.28,46,[0x6d9a44,0xa8a052,0x7da654][i%3],42+i*2.4,0.14,-18);
    for (const hz of [-22,2,26]) { const cg=new THREE.ConeGeometry(1.7,3,9); geoDisposables.push(cg); const hm=new THREE.Mesh(cg,mat(0xc8a85e,{roughness:1,flatShading:true})); hm.position.set(-38,1.5,hz); hm.castShadow=hm.receiveShadow=true; root.add(hm); solid(-38,0,hz,2,2,2,null); }
    for (let i=0;i<9;i++) { const x=rnd(105,-105), z=rnd(105,-60); if (clearSpawn(x,z,11)&&Math.abs(x)>16) pine(x,z,rnd(1.3,0.8)); }
  } else if (G.map==='island') {
    disc(0,0,240,0x1d6f8f,-0.02,0.12,0.05);
    { const ig=new THREE.CylinderGeometry(46,53,0.5,36); geoDisposables.push(ig); const isl=new THREE.Mesh(ig,mat(0xc9b183,{roughness:0.95})); isl.position.y=-0.19; isl.receiveShadow=true; root.add(isl); }
    for (let i=0;i<13;i++) { const a=rnd(Math.PI*2), r=rnd(42,16), x=Math.cos(a)*r, z=Math.sin(a)*r-4; if (clearSpawn(x,z,10)) palm(x,z,rnd(1.2,0.8)); }
    for (const [hx,hz] of [[-16,-16],[18,-24],[-14,30]]) {
      if (!clearSpawn(hx,hz,10)) continue;
      cylTower(hx,hz,3,2.6,0xb08a5e,2.7);
      const cg=new THREE.ConeGeometry(4,2.6,10); geoDisposables.push(cg);
      const roof=new THREE.Mesh(cg,mat(0xa88a4f,{roughness:1,flatShading:true})); roof.position.set(hx,3.9,hz); roof.castShadow=true; root.add(roof);
      box(root,0.9,1.7,0.14,0x2b2018,hx,0.85,hz+2.95);
    }
    solid(53,0.16,6,18,0.2,2.8,mat(0x8a6a42,{roughness:1}));
    for (let i=0;i<5;i++) { const pg=new THREE.CylinderGeometry(0.13,0.13,1.4,7); geoDisposables.push(pg); const post=new THREE.Mesh(pg,mat(0x6e5432,{roughness:1})); post.position.set(45+i*4,-0.3,6+(i%2?1.1:-1.1)); root.add(post); }
    box(root,0.95,0.95,0.95,0xa57a45,60,0.75,5.2); box(root,0.95,0.95,0.95,0x70502c,60,1.7,5.4);
    mapFlag(61.5,0.35,7.5,0x149a8a,1.4,0.85);
    solid(64,0,12,3.2,1.8,10,mat(0x7a4a30,{roughness:0.9}));
    box(root,2.2,1.1,3,0xe8e2d2,64,2.3,13.5);
    { const mg=new THREE.CylinderGeometry(0.07,0.09,4.4,8); geoDisposables.push(mg); const mast=new THREE.Mesh(mg,mat(0x6e5432,{roughness:1})); mast.position.set(64,3.6,11); mast.castShadow=true; root.add(mast); }
    for (let i=0;i<5;i++) { const a=rnd(Math.PI*2), r=rnd(85,58); const m=rockMesh(Math.cos(a)*r,Math.sin(a)*r,rnd(9,5),rnd(5,3),rnd(8,5),0x6e7a7d,rnd(Math.PI),false,false); m.position.y-=1.4; }
  } else if (G.map==='castle') {
    const stone=0x7d838c, stoneD=0x5f666f;
    for (const [wx,wz,ww,wd] of [[-34,-10,2.5,68],[34,-10,2.5,68],[0,-44,70.5,2.5]]) solid(wx,0,wz,ww,9,wd,mat(stone,{roughness:0.95}));
    solid(-37.5,0,14,13,9,2.5,mat(stone,{roughness:0.95})); solid(37.5,0,14,13,9,2.5,mat(stone,{roughness:0.95}));
    for (let x=-32;x<=32;x+=4) if (Math.abs(x)>4) box(root,1.4,1.1,2.7,stoneD,x,9.5,-44);
    for (const sx of [-1,1]) for (let z=-40;z<=20;z+=4) box(root,2.7,1.1,1.4,stoneD,sx*34,9.5,z);
    for (const [tx,tz] of [[-34,-44],[34,-44],[-34,24],[34,24]]) {
      cylTower(tx,tz,4.2,13,stone);
      const cg=new THREE.ConeGeometry(5,4.5,10); geoDisposables.push(cg);
      const rf=new THREE.Mesh(cg,mat(0x42505e,{roughness:0.85,flatShading:true})); rf.position.set(tx,15.2,tz); rf.castShadow=true; root.add(rf);
    }
    for (const sx of [-1,1]) {
      cylTower(sx*5.5,24,3,11,stone);
      const cg=new THREE.ConeGeometry(3.8,4,10); geoDisposables.push(cg);
      const rf=new THREE.Mesh(cg,mat(0x42505e,{roughness:0.85,flatShading:true})); rf.position.set(sx*5.5,13,24); rf.castShadow=true; root.add(rf);
    }
    solid(0,9,24,8,3,2.5,mat(stoneD,{roughness:0.95}));
    for (let i=-2;i<=2;i++) box(root,0.28,4.4,0.28,0x2b2f36,i*1.1,2.2,24);
    solid(0,0,-30,13,17,13,mat(stone,{roughness:0.95}));
    { const cg=new THREE.ConeGeometry(10,8,4); geoDisposables.push(cg); const rf=new THREE.Mesh(cg,mat(0x5a3a34,{roughness:0.9,flatShading:true})); rf.position.set(0,21,-30); rf.rotation.y=Math.PI/4; rf.castShadow=true; root.add(rf); }
    for (const [lx,lz] of [[-7.5,-37],[7.5,-37],[-7.5,-23],[7.5,-23]]) cylTower(lx,lz,1.8,19,stone);
    mapFlag(0,24.6,-30,0,2.6,1.5,'flag_gold');
    for (const [mx,mz,mw,md] of [[0,28.5,80,3],[0,-48.5,80,3],[-38.5,-10,3,80],[38.5,-10,3,80]]) box(root,mw,0.07,md,0x2e5a66,mx,0.04,mz);
    solid(0,0.18,27.5,5,0.25,4,mat(0x8a6a42,{roughness:1}));
    solid(-18,0,-24,9,4,7,mat(0x9a8a76,{roughness:0.95}));
    gRoof(-18,4,-24,10,2.6,8,0x6e5a48,true);
    cylTower(16,-6,1.1,1.2,0x8a8478);
    box(root,1.1,0.9,1.1,0xa57a45,-10,0.45,-16); box(root,0.9,0.9,0.9,0xb03a2e,12,0.45,10);
    for (let i=0;i<6;i++) box(root,0.5,2.2,0.5,glow(0xffa038),-31,1.1,-30+i*9);
  } else if (G.map==='western') {
    const woods=[0x9a7048,0x8a6240,0xa87c52,0x7d5a3c], roofs2=[0x6e5638,0x5f4a34,0x775f42];
    for (const side of [-1,1]) for (const [i,z] of [-58,-40,-22,34,52].entries()) {
      const x=side*12, w=8.5, d=11, h=5.5+(i%2)*1.6;
      solid(x,0,z,w,h,d,mat(woods[i%4],{roughness:1}));
      gRoof(x,h,z,w+0.6,1.8,d+0.6,roofs2[i%3],false);
      box(root,0.24,h+1.6,d,woods[(i+1)%4],x-side*(w/2+0.1),(h+1.6)/2,z);
      box(root,3.4,0.16,d,0x6e5638,x-side*(w/2+1.5),3.1,z);
      for (const pz of [-d/2+0.6,d/2-0.6]) box(root,0.22,3.1,0.22,0x5f4a30,x-side*(w/2+2.9),1.55,z+pz);
      box(root,0.12,1.1,2.2,0x2b2018,x-side*(w/2+0.2),1.3,z-d/2+2);
      for (const wz of [-2.4,0.6,3.2]) box(root,0.1,0.9,0.9,glow(0xffd98a),x-side*(w/2+0.08),3.6,z+wz);
      box(root,0.14,0.8,3.6,mat(0xd8b878,{roughness:1}),x-side*(w/2+0.16),5.2,z);
    }
    for (const [lx,lz] of [[14,-72],[18.5,-72],[14,-66],[18.5,-66]]) solid(lx,0,lz,0.4,9,0.4,mat(0x6e5638,{roughness:1}));
    cylTower(16.2,-69,2.6,10,0x8a6a48,2.4);
    { const cg=new THREE.ConeGeometry(3.2,2,8); geoDisposables.push(cg); const rf=new THREE.Mesh(cg,mat(0x5f4a34,{roughness:1,flatShading:true})); rf.position.set(16.2,11,-69); rf.castShadow=true; root.add(rf); }
    mapFlag(-12,7.1,-22,0,1.8,1,'flag_usa');
    solid(-14,0,68,9,5,10,mat(0xe2ddd2,{roughness:0.95}));
    gRoof(-14,5,68,10,2.6,11,0x5a6e7a,true);
    box(root,0.2,3.4,0.2,0xe2ddd2,-14,8.2,72);
    for (let i=0;i<9;i++) { const x=rnd(105,-105), z=rnd(100,-100); if (clearSpawn(x,z,11)&&Math.abs(x)>17) cactus(x,z,rnd(1.3,0.7)); }
    for (let i=0;i<7;i++) { const x=(i%2?1:-1)*rnd(60,25), z=rnd(100,-100); if (clearSpawn(x,z,11)) { const s=rnd(3,1.2); rockMesh(x,z,s,s*0.7,s,0x9a5a3a,rnd(Math.PI),true,false); solid(x,0,z,s,s*0.7,s,null); } }
    solid(7,0,12,3,1.4,7,mat(0x7a5c38,{roughness:1}));
    box(root,3.4,0.5,7.4,0x8a6a42,7,1.65,12);
    for (const [wx,wz] of [[5.2,9],[8.8,9],[5.2,15],[8.8,15]]) { const wg=new THREE.CylinderGeometry(0.75,0.75,0.18,12); geoDisposables.push(wg); const wm=new THREE.Mesh(wg,mat(0x5f4a30,{roughness:1})); wm.rotation.z=Math.PI/2; wm.position.set(wx,0.75,wz); wm.castShadow=true; root.add(wm); }
    for (const sx of [-1,1]) for (let z=-70;z<=70;z+=14) { if (Math.abs(z-20)<8) continue; box(root,0.18,1,0.18,0x6e5638,sx*6.4,0.5,z); }
    box(root,0.12,0.14,20,0x7a5c38,-6.4,0.85,-30); box(root,0.12,0.14,20,0x7a5c38,6.4,0.85,44);
  } else if (G.map==='winter') {
    let placed=0;
    for (let t=0;t<600&&placed<68;t++) { const x=rnd(112,-112), z=rnd(112,-112); if (!clearSpawn(x,z,8)||Math.hypot(x-34,z+2)<17) continue; pine(x,z,rnd(1.5,0.8),true); placed++; }
    for (const [hx,hz] of [[-22,-22],[26,-34],[32,28]]) {
      if (!clearSpawn(hx,hz,11)) continue;
      solid(hx,0,hz,8,3.4,6.5,mat(0x6e4e34,{roughness:1}));
      gRoof(hx,3.4,hz,9.4,2.8,7.8,0xe8eef4,true);
      box(root,0.5,1.6,0.5,0x8a8078,hx+2.4,5.4,hz);
      for (const dz of [-1.6,1.6]) box(root,0.1,0.9,0.9,glow(0xffc37a),hx-4.05,1.9,hz+dz);
      box(root,0.14,2.1,1.1,0x3a2a1c,hx,1.05,hz+3.3);
    }
    disc(34,-2,15,0xbfe0f2,0.04,0.12,0.05);
    for (let i=0;i<5;i++) { const cr=box(root,rnd(7,3),0.03,0.14,0xeaf6ff,34+rnd(8,-8),0.1,-2+rnd(8,-8)); cr.rotation.y=rnd(Math.PI); }
    for (let i=0;i<10;i++) { const x=rnd(105,-105), z=rnd(105,-105); if (!clearSpawn(x,z,12)) continue; const s=rnd(4,1.5); rockMesh(x,z,s,s*0.75,s,0xcfe0f0,rnd(Math.PI),true,false); solid(x,0,z,s,s*0.75,s,null); }
  } else if (G.map==='swamp') {
    for (const [px,pz,pr] of [[-20,6,11],[24,-18,13],[8,-42,10],[-34,-30,9],[36,26,8],[-12,-52,12]]) {
      disc(px,pz,pr,0x26392e,0.04,0.1,0.05);
      disc(px+pr*0.4,pz+pr*0.3,pr*0.55,0x2e4636,0.045,0.1,0.05);
    }
    let placed=0;
    for (let t=0;t<300&&placed<15;t++) { const x=rnd(108,-108), z=rnd(108,-108); if (clearSpawn(x,z,10)) { deadTree(x,z,rnd(1.4,0.8)); placed++; } }
    scatterMesh(grassGeo,220,()=>{
      for (let t=0;t<12;t++) { const x=rnd(112,-112), z=rnd(112,-112); if (Math.abs(x)<3.4&&z<19&&z>-38) continue; if (!clearSpawn(x,z,6)) continue; return {x,z,s:rnd(1.5,0.7),sy:rnd(1.7,0.8),rot:rnd(Math.PI*2),tilt:rnd(0.3,-0.3),col:[0x55663a,0x77683c,0x3f5230][Math.floor(Math.random()*3)]}; }
      return null;
    });
    for (let i=0;i<14;i++) {
      const bx=Math.sin(i*0.7)*2.2, bz=17-i*3.6;
      solid(bx,0.1,bz,3.2,0.16,3.4,mat(0x6e5a3c,{roughness:1}));
      if (i%3===0) for (const sx of [-1.5,1.5]) { const pg=new THREE.CylinderGeometry(0.09,0.11,1,7); geoDisposables.push(pg); const post=new THREE.Mesh(pg,mat(0x5f4a30,{roughness:1})); post.position.set(bx+sx,0.35,bz+1.5); root.add(post); }
    }
    for (const [sx,sz] of [[-28,-20],[-24,-20],[-28,-14],[-24,-14]]) { const sg=new THREE.CylinderGeometry(0.16,0.2,3,8); geoDisposables.push(sg); const st=new THREE.Mesh(sg,mat(0x5f4a30,{roughness:1})); st.position.set(sx,1.5,sz); st.castShadow=true; root.add(st); solid(sx,0,sz,0.4,3,0.4,null); }
    solid(-26,3,-17,6.4,0.3,5.4,mat(0x6e5a3c,{roughness:1}));
    solid(-26,3.3,-17,5,2.6,4,mat(0x7a6242,{roughness:1}));
    { const rf=gRoof(-26,5.9,-17,5.8,1.8,4.8,0x4f4433,true); rf.rotation.z=0.08; }
    ramp(-26,-10.5,0,2,7,3,0x6e5a3c);
    for (let i=0;i<8;i++) { const x=rnd(105,-105), z=rnd(105,-105); if (!clearSpawn(x,z,12)) continue; const s=rnd(3,1.2); rockMesh(x,z,s,s*0.6,s,0x6a6e5e,rnd(Math.PI),true,false); solid(x,0,z,s,s*0.6,s,null); }
  } else if (G.map==='space') {
    for (let i=0;i<8;i++) {
      const x=rnd(95,-95), z=rnd(100,-100); if (!clearSpawn(x,z,13)) continue;
      const r=rnd(9,4);
      disc(x,z,r,0x6f7278,0.04,1,0);
      const tg=new THREE.TorusGeometry(r,0.5,6,22); geoDisposables.push(tg);
      const rim=new THREE.Mesh(tg,mat(0x9a9da2,{roughness:1,flatShading:true})); rim.rotation.x=Math.PI/2; rim.scale.set(1,1,0.45); rim.position.set(x,0.18,z); rim.receiveShadow=true; root.add(rim);
    }
    for (let i=0;i<18;i++) { const x=rnd(110,-110), z=rnd(110,-110); if (!clearSpawn(x,z,11)) continue; const s=rnd(3.5,1); rockMesh(x,z,s,s*0.8,s,0x8a8d92,rnd(Math.PI),true,false); solid(x,0,z,s,s*0.8,s,null); }
    { const hg=new THREE.CylinderGeometry(2.2,2.2,9,14); geoDisposables.push(hg); const hab=new THREE.Mesh(hg,mat(0xd8dce2,{roughness:0.4,metalness:0.5,envMapIntensity:1.1})); hab.rotation.x=Math.PI/2; hab.position.set(-25,2.6,-25); hab.castShadow=hab.receiveShadow=true; root.add(hab);
      solid(-25,0,-25,4.6,4.4,9,null);
      for (const cz of [-28,-25,-22]) box(root,0.12,0.6,1.1,glow(0x7fe6ff),-22.7,2.8,cz);
      for (const [lx,lz] of [[-27,-28],[-23,-28],[-27,-22],[-23,-22]]) box(root,0.3,1.6,0.3,0x6e7278,lx,0.8,lz); }
    cylTower(-16,-32,1.6,4.5,0xb8bcc2,1.3);
    box(root,2.4,0.14,2.4,glow(0x7fe6ff),-16,4.6,-32);
    { const pg=new THREE.CylinderGeometry(0.18,0.3,3,8); geoDisposables.push(pg); const pole=new THREE.Mesh(pg,mat(0x9aa0a8,{metalness:0.7,roughness:0.4})); pole.position.set(18,1.5,-18); pole.rotation.z=-0.35; pole.castShadow=true; root.add(pole);
      const dg=new THREE.ConeGeometry(3,1.3,16,1,true); geoDisposables.push(dg); const dish=new THREE.Mesh(dg,mat(0xd8dce2,{roughness:0.4,metalness:0.5,side:THREE.DoubleSide})); dish.position.set(19.2,3.4,-18); dish.rotation.set(0.9,0,0.35); dish.castShadow=true; root.add(dish); }
    for (let i=0;i<3;i++) {
      const px=30+i*9, pz=-8;
      box(root,0.25,1.4,0.25,0x6e7278,px,0.7,pz);
      const panel=box(root,7,0.12,3.4,0x1c3a6e,px,1.9,pz); panel.rotation.x=-0.5; panel.material=mat(0x1c3a6e,{roughness:0.15,metalness:0.4,envMapIntensity:1.5});
      solid(px,0,pz,3,2.6,3,null);
    }
    solid(14,0,-4,3.4,1.3,5.4,mat(0xc8ccd2,{roughness:0.4,metalness:0.5,envMapIntensity:1.0}));
    box(root,0.5,1.1,0.5,0x9aa0a8,14,1.9,-4);
    box(root,0.7,0.4,0.3,glow(0x7fe6ff),14,2.5,-4);
    for (const [wx,wz] of [[12.3,-6],[15.7,-6],[12.3,-4],[15.7,-4],[12.3,-2],[15.7,-2]]) { const wg=new THREE.CylinderGeometry(0.55,0.55,0.3,12); geoDisposables.push(wg); const wm=new THREE.Mesh(wg,mat(0x2b2e33,{roughness:0.9})); wm.rotation.z=Math.PI/2; wm.position.set(wx,0.55,wz); root.add(wm); }
    { const eg=new THREE.SphereGeometry(15,20,14); geoDisposables.push(eg); const em=new THREE.MeshBasicMaterial({color:0x5f9fe0,fog:false}); const earth=new THREE.Mesh(eg,em); earth.position.set(170,105,-210); root.add(earth);
      const cg2=new THREE.SphereGeometry(15.3,12,8); geoDisposables.push(cg2); const cap=new THREE.Mesh(cg2,new THREE.MeshBasicMaterial({color:0xffffff,fog:false,transparent:true,opacity:0.5})); cap.scale.set(1,0.45,1); cap.position.set(170,100,-210); root.add(cap); }
    mapFlag(3,0,10,0xd8dce2,1.7,1);
  } else if (G.map==='industrial') {
    solid(-24,0,-18,34,9,15,mat(0x8a7a68,{roughness:0.9}));
    gRoof(-24,9,-18,35,3.5,16.5,0x5f6a72,true);
    solid(-24,0,16,26,7,12,mat(0x7a6a5a,{roughness:0.9}));
    gRoof(-24,7,16,27,3,13.5,0x525c64,true);
    for (const [chx,chz] of [[-36,-26],[36,-14]]) {
      cylTower(chx,chz,2,20,0xa8a098,1.6);
      const bg=new THREE.CylinderGeometry(1.75,1.9,3,12); geoDisposables.push(bg); const band=new THREE.Mesh(bg,mat(0xb03a2e,{roughness:0.8})); band.position.set(chx,17.5,chz); root.add(band);
      box(root,0.7,0.5,0.7,glow(0xff5030),chx,20.6,chz);
    }
    for (const [tx,tz,tc] of [[14,20,0xd8d2c4],[24,20,0xa8a098],[19,27,0xb87348]]) cylTower(tx,tz,3.4,7,tc,3.4);
    { const pg=new THREE.CylinderGeometry(0.35,0.35,12,10); geoDisposables.push(pg); const pipe=new THREE.Mesh(pg,mat(0x9aa2a8,{metalness:0.7,roughness:0.4})); pipe.rotation.z=Math.PI/2; pipe.position.set(19,2,23.5); pipe.castShadow=true; root.add(pipe); solid(19,0,23.5,12,2,0.8,null); }
    { const cx=40,cz=-38;
      const tiers=[[9.6,8.2,0.1],[8.2,7.8,4.1],[7.8,8.8,8.1]];
      for (const [rb,rt2,yc] of tiers) { const tg=new THREE.CylinderGeometry(rt2,rb,4.2,24,1,true); geoDisposables.push(tg); const tm=new THREE.Mesh(tg,mat(0xa8a29a,{roughness:0.95,side:THREE.DoubleSide})); tm.position.set(cx,yc+2,cz); tm.castShadow=tm.receiveShadow=true; root.add(tm); }
      disc(cx,cz,7.4,0x2e4a52,0.06,0.15,0.05);
      for (let i=0;i<12;i++) {
        const a=i/12*Math.PI*2; if (Math.abs(Math.sin(a)-1)<0.01&&Math.abs(Math.cos(a))<0.01) continue;
        const sx2=cx+Math.cos(a)*8.6, sz2=cz+Math.sin(a)*8.6;
        const wideX=Math.abs(Math.cos(a))<Math.abs(Math.sin(a));
        solid(sx2,0,sz2,wideX?4.6:1.4,12,wideX?1.4:4.6,null);
      }
    }
    { const dg=new THREE.CylinderGeometry(7,7,5,18); geoDisposables.push(dg); const base=new THREE.Mesh(dg,mat(0x9a948c,{roughness:0.8})); base.position.set(-38,2.5,-38); base.castShadow=base.receiveShadow=true; root.add(base); solid(-38,0,-38,13,5,13,null);
      const sg=new THREE.SphereGeometry(7,18,10,0,Math.PI*2,0,Math.PI/2); geoDisposables.push(sg); const dome=new THREE.Mesh(sg,mat(0xb8bcc2,{roughness:0.35,metalness:0.6,envMapIntensity:1.1})); dome.position.set(-38,5,-38); dome.scale.y=0.75; dome.castShadow=true; root.add(dome);
      box(root,7,0.3,0.3,glow(0xffa028),-38,5.2,-31.2); }
    mapFlag(-24,12.4,-18,0xb03a2e,2,1.2);
    for (const [lx,lz] of [[-6,-34],[8,-34],[-6,-22],[8,-22]]) solid(lx,0,lz,0.7,11,0.7,mat(0xc8a028,{roughness:0.7,metalness:0.4}));
    solid(1,10.5,-28,17,1,1.2,mat(0xc8a028,{roughness:0.7,metalness:0.4}));
    box(root,1.4,1,1.4,0x2b2f36,3,9.6,-28);
    { const cg2=new THREE.CylinderGeometry(0.05,0.05,3.4,6); geoDisposables.push(cg2); const cable=new THREE.Mesh(cg2,mat(0x1c1f22,{})); cable.position.set(3,7.6,-28); root.add(cable); }
    solid(3,4.6,-28,2.6,1.2,2.2,mat(0x8a929c,{roughness:0.7,metalness:0.4}));
    const contCols=[0xb03a2e,0x2e6ea8,0x3f8a4c,0xc8a028,0x7a4a8a];
    for (let i=0;i<8;i++) { const cxx=-44+(i%4)*6.4, czz=30+Math.floor(i/4)*3.2, cyy=Math.floor(i/5)*2.6; solid(cxx,cyy,czz,6,2.6,2.8,mat(contCols[i%5],{roughness:0.6,metalness:0.4})); }
    for (let i=0;i<6;i++) { const bx=-14+i*1.4, bz=34; cylTower(bx,bz,0.5,1.2,i%2?0xb03a2e:0x2e6ea8,0.5); }
  } else if (G.map==='airport') {
    box(root,14,0.08,210,0x33363b,-32,0.04,0);
    for (let z=-100;z<=100;z+=12) box(root,0.35,0.03,5,0xe8e8e2,-32,0.1,z);
    for (const sx of [-38.5,-25.5]) for (let z=-100;z<=100;z+=8) box(root,0.5,0.03,2.4,0xe8e8e2,sx,0.1,z);
    box(root,30,0.08,10,0x3a3e44,-8,0.04,18);
    solid(38,0,-10,16,9,44,mat(0xb8bcc2,{roughness:0.6,metalness:0.2}));
    box(root,17,2,45,0x5f6a72,38,10,-10);
    box(root,0.15,3.2,40,0x8fb8c8,29.9,5,-10);
    box(root,0.2,1,12,glow(0x7fe6ff),29.8,8.2,-10);
    solid(20,0,-42,4.5,17,4.5,mat(0xa8adb4,{roughness:0.7}));
    { const cg=new THREE.CylinderGeometry(3.6,3.6,2.6,12); geoDisposables.push(cg); const cab=new THREE.Mesh(cg,mat(0x28485e,{roughness:0.1,metalness:0.3,envMapIntensity:1.5})); cab.position.set(20,18.3,-42); cab.castShadow=true; root.add(cab);
      const rg=new THREE.CylinderGeometry(4,4,0.5,12); geoDisposables.push(rg); const rf=new THREE.Mesh(rg,mat(0x5f6a72,{roughness:0.7})); rf.position.set(20,19.8,-42); root.add(rf); }
    box(root,0.2,0.5,0.2,glow(0xff5030),20,20.4,-42);
    mapFlag(20,20.1,-42,0,1.5,0.9,'flag_uk');
    for (const [hx,hz] of [[-58,-30],[-58,24]]) {
      solid(hx,0,hz,20,1.5,18,mat(0x3a3e44,{roughness:0.9}));
      const hg=new THREE.CylinderGeometry(9,9,18,14,1,true,0,Math.PI); geoDisposables.push(hg);
      const arch=new THREE.Mesh(hg,mat(0x8a929c,{roughness:0.5,metalness:0.5,side:THREE.DoubleSide}));
      arch.rotation.set(0,0,Math.PI/2); arch.rotation.y=Math.PI/2; arch.position.set(hx,1.5,hz); arch.castShadow=arch.receiveShadow=true; root.add(arch);
      box(root,12,4,0.3,0x1c1f22,hx,3.5,hz+9.1);
    }
    { const px=28,pz=26;
      const fg=new THREE.CylinderGeometry(1.7,1.7,17,14); geoDisposables.push(fg);
      const fus=new THREE.Mesh(fg,mat(0xdfe3e8,{roughness:0.3,metalness:0.35,envMapIntensity:1.2}));
      fus.rotation.x=Math.PI/2; fus.position.set(px,3.2,pz); fus.castShadow=fus.receiveShadow=true; root.add(fus);
      solid(px,0,pz,3.4,4.6,17,null);
      const ng=new THREE.SphereGeometry(1.7,14,10); geoDisposables.push(ng);
      const nose=new THREE.Mesh(ng,fus.material); nose.scale.set(1,1,1.6); nose.position.set(px,3.2,pz-9.5); root.add(nose);
      for (let i=0;i<9;i++) box(root,0.1,0.5,0.9,glow(0xbfe0f2),px-1.72,3.7,pz-6+i*1.7);
      const tail=box(root,0.3,3.4,2.6,0x2e6ea8,px,5.6,pz+8.2); tail.rotation.x=-0.35;
      for (const sx of [-1,1]) { const wg=box(root,7.5,0.22,2.2,0xc8ccd2,px+sx*4.6,2.7,pz+0.5); wg.rotation.y=sx*0.42; const eg=new THREE.CylinderGeometry(0.65,0.65,1.8,12); geoDisposables.push(eg); const eng=new THREE.Mesh(eg,mat(0x3a4046,{roughness:0.4,metalness:0.6})); eng.rotation.x=Math.PI/2; eng.position.set(px+sx*4.2,1.9,pz-0.6); eng.castShadow=true; root.add(eng); }
      for (const [lx,lz] of [[px-1.2,pz-6],[px+1.2,pz-6],[px,pz+5]]) { box(root,0.18,1.6,0.18,0x2b2f36,lx,0.8,lz); const wg2=new THREE.CylinderGeometry(0.42,0.42,0.3,10); geoDisposables.push(wg2); const wm=new THREE.Mesh(wg2,mat(0x15171a,{roughness:0.95})); wm.rotation.z=Math.PI/2; wm.position.set(lx,0.42,lz); root.add(wm); }
    }
    for (const [tx,tz] of [[48,26],[48,32]]) cylTower(tx,tz,3,6,0xd8d2c4,3);
  } else if (G.map==='stadium') {
    { const tg=new THREE.RingGeometry(26,37,48); geoDisposables.push(tg); const track=new THREE.Mesh(tg,mat(0x9a4a38,{roughness:1})); track.rotation.x=-Math.PI/2; track.position.y=0.04; track.receiveShadow=true; root.add(track);
      for (const [ri,ro] of [[30.4,30.8],[33.4,33.8]]) { const lg=new THREE.RingGeometry(ri,ro,48); geoDisposables.push(lg); const lane=new THREE.Mesh(lg,mat(0xe8e8e2,{roughness:1})); lane.rotation.x=-Math.PI/2; lane.position.y=0.06; lane.receiveShadow=true; root.add(lane); } }
    for (const side of [-1,1]) for (let i=0;i<5;i++) solid(0,i*0.55,side*(44+i*2.3),58,0.55,2.3,mat(i%2?0x9aa0a8:0x8a929c,{roughness:0.9}));
    for (const px of [-26,-9,9,26]) solid(px,0,-54,0.6,8,0.6,mat(0x5f6a72,{roughness:0.8,metalness:0.3}));
    solid(0,7.6,-51,58,0.5,7,mat(0x42506e,{roughness:0.7,metalness:0.3}));
    for (const [fx,fz] of [[-32,-32],[32,-32],[-32,32],[32,32]]) {
      const pg=new THREE.CylinderGeometry(0.22,0.3,13,10); geoDisposables.push(pg);
      const pole=new THREE.Mesh(pg,mat(0x5f6a72,{roughness:0.6,metalness:0.5})); pole.position.set(fx,6.5,fz); pole.castShadow=true; root.add(pole);
      solid(fx,0,fz,0.7,13,0.7,null);
      const head=box(root,3,1.1,0.4,glow(0xeaf2ff),fx,13.4,fz); head.lookAt(0,0,0);
    }
    for (const [fx,fz] of [[-32,-32],[32,32]]) { const pl=new THREE.PointLight(0xdfe8ff,0,65,1.7); pl.position.set(fx,13.4,fz); root.add(pl); mapLights.push(pl); }
    solid(0,0,0,7,0.9,2.4,mat(0x8a929c,{roughness:0.8})); solid(0,0.9,0,5,0.9,1.8,mat(0xc8a028,{roughness:0.6,metalness:0.4})); solid(0,1.8,0,3,0.9,1.3,mat(0xd8d2c4,{roughness:0.7}));
    mapFlag(-5,0,-6,0,1.2,0.7,'flag_free'); mapFlag(0,0,-6.5,0,1.2,0.7,'flag_check'); mapFlag(5,0,-6,0,1.2,0.7,'flag_corps');
    { const cg=new THREE.RingGeometry(5.6,6,32); geoDisposables.push(cg); const circ=new THREE.Mesh(cg,mat(0xe8e8e2,{roughness:1})); circ.rotation.x=-Math.PI/2; circ.position.set(16,0.05,-14); circ.receiveShadow=true; root.add(circ); }
    box(root,7.3,0.03,0.3,0xe8e8e2,16,0.05,-14); box(root,0.3,0.03,7.3,0xe8e8e2,16,0.05,-14);
    for (const gx of [-20,20]) { box(root,0.18,3,0.18,0xe8e8e2,gx,1.5,-16.5); box(root,0.18,3,0.18,0xe8e8e2,gx,1.5,-11.5); box(root,0.16,0.16,5.2,0xe8e8e2,gx,3,-14); }
  } else if (G.map==='cyber') {
    const neon=[0x35e0ff,0xff4ad8,0x7dffce,0xffb84d];
    const bodyCols=[0x1e2230,0x262030,0x1c2a30,0x241e2e];
    for (let gx=-2;gx<=2;gx++) for (let gz=-2;gz<=2;gz++) {
      if (gx===0||gz===0) continue;
      const x=gx*34+(gx>0?-5:5), z=gz*34+(gz>0?-5:5), w=rnd(19,13), h=rnd(34,14), d=w;
      solid(x,0,z,w,h,d,mat(bodyCols[Math.abs(gx*3+gz)%4],{roughness:0.55,metalness:0.45,envMapIntensity:0.8}));
      const nc=neon[Math.abs(gx+gz)%4], faceX=x-Math.sign(x)*(w/2+0.06);
      box(root,0.16,h*0.72,0.16,glow(nc),faceX,h*0.42,z-d/2+0.8);
      box(root,0.16,0.3,d*0.8,glow(nc),faceX,h*0.86,z);
      for (let r2=0;r2<7;r2++) for (let c2=0;c2<4;c2++) {
        if (Math.random()<0.45) continue;
        box(root,0.08,0.55,0.75,glow(Math.random()<0.7?nc:0xe8f4ff),faceX,1.8+r2*(h-3)/7,z-d/2+1.4+c2*(d-2.8)/3);
      }
      if (h>20) box(root,0.18,0.9,w*0.55,glow(neon[Math.abs(gx-gz)%4]),faceX-0.1,h*0.93,z);
      box(root,0.3,0.6,0.3,glow(0xff3040),x+w/2-1,h+0.5,z+d/2-1);
    }
    solid(0,6.4,-24,110,1,2.4,mat(0x2c303c,{roughness:0.5,metalness:0.5}));
    for (let px=-45;px<=45;px+=15) solid(px,0,-24,1.4,6.4,1.4,mat(0x3a404c,{roughness:0.7,metalness:0.4}));
    solid(0,7.4,-24,14,0.4,6,mat(0x3a404c,{roughness:0.7,metalness:0.4}));
    box(root,110,0.18,0.18,glow(0x35e0ff),0,7.05,-22.8);
    box(root,8,2.2,0.3,glow(0xff4ad8),18,4,-24);
    box(root,8,2.2,0.3,glow(0x35e0ff),-20,4.2,-24);
    for (let i=0;i<8;i++) { const x=rnd(100,-100), z=rnd(100,-100); if (clearSpawn(x,z,10)) { const s=rnd(2.5,1); rockMesh(x,z,s,s*0.6,s,0x3a3f4a,rnd(Math.PI),true,false); solid(x,0,z,s,s*0.6,s,null); } }
  } else if (G.map==='war') {
    // поверхность поля боя — плиты на 1.7 м над землёй; траншеи — проходы между плитами на уровне земли (y=0)
    const xs=[[-122,-47],[-43,-17],[-13,13],[17,43],[47,122]];
    const zs=[[-122,-52],[-48,-2],[2,48],[52,122]];
    const slabCols=[0x6a5a44,0x63523e,0x71604a];
    let si=0;
    for (const [x0,x1] of xs) for (const [z0,z1] of zs) {
      if (x0===-13&&z0===-48) continue; // центральная ячейка — кратерное поле «ничейной земли» на уровне земли
      solid((x0+x1)/2,0,(z0+z1)/2,x1-x0,1.7,z1-z0,mat(slabCols[(si++)%3],{roughness:1}));
    }
    const exitSteps=(x,z,dx,dz)=>{ for (let i=0;i<3;i++) solid(x+dx*(0.45+i*0.9),0,z+dz*(0.45+i*0.9),dx?0.9:3,0.57*(i+1),dz?0.9:3,mat(0x6e5a44,{roughness:1})); };
    exitSteps(-17.2,20,-1,0); exitSteps(17.2,-10,1,0); exitSteps(-43.2,-30,1,0);
    exitSteps(30,-2.2,0,-1); exitSteps(-30,2.2,0,1); exitSteps(8,48.2,0,1);
    // гати (дощатые настилы) в траншеях
    for (const cx of [-15,15]) for (let z=-100;z<100;z+=10) { if (Math.random()<0.2) continue; box(root,2.6,0.07,9,0x5f4a30,cx+rnd(0.3,-0.3),0.05,z); }
    for (let x=-100;x<100;x+=10) { if (Math.random()<0.2) continue; box(root,9,0.07,2.6,0x5f4a30,x,0.055,0); }
    // брустверы с мешками перед передовыми траншеями (сторона кратерного поля)
    for (const sx of [-12.6,12.6]) for (let z=-46;z<=-4;z+=5) {
      if (Math.random()<0.22) continue;
      solid(sx,0,z,0.95,2.2,4.6,mat(0x6a5a44,{roughness:1}));
      box(root,1.05,0.34,4.6,0xa08f66,sx,2.37,z+(z%10?0.4:-0.4));
    }
    // доты в передовых траншеях
    const bunker=(bx,bz,dir)=>{
      solid(bx,0,bz,2.8,2.3,4.6,mat(0x8a8d90,{roughness:0.95}));
      solid(bx-dir*0.4,2.3,bz,3.6,0.35,5.4,mat(0x6e7276,{roughness:0.95}));
      box(root,0.14,0.5,2.4,0x15171a,bx+dir*1.45,1.9,bz);
      for (let i=0;i<3;i++) box(root,0.8,0.4,1.3,0xa08f66,bx+dir*2.1,0.25+i*0.42,bz-1.4+i*1.4);
    };
    bunker(-16.1,-25,1); bunker(16.1,8,-1);
    // кратеры и колючая проволока в «ничейной земле»
    for (let i=0;i<8;i++) {
      const x=rnd(10,-10), z=rnd(-44,-6), r=rnd(5.5,2.5);
      disc(x,z,r,0x3a2f24,0.03,1,0);
      const tg=new THREE.TorusGeometry(r,0.5,6,20); geoDisposables.push(tg);
      const rim=new THREE.Mesh(tg,mat(0x66553f,{roughness:1,flatShading:true}));
      rim.rotation.x=Math.PI/2; rim.scale.set(1,1,0.4); rim.position.set(x,0.22,z); rim.receiveShadow=true; root.add(rim);
    }
    const wire=(x,z)=>{
      for (const s of [-1,1]) { const pg=new THREE.CylinderGeometry(0.05,0.07,1.5,7); geoDisposables.push(pg); const post=new THREE.Mesh(pg,mat(0x4a4238,{roughness:1})); post.position.set(x+s*1.3,0.65,z); post.rotation.z=s*0.35; post.castShadow=true; root.add(post); }
      for (let i=0;i<3;i++) { const tg=new THREE.TorusGeometry(0.38,0.035,6,14); geoDisposables.push(tg); const coil=new THREE.Mesh(tg,mat(0x3a3f45,{roughness:0.6,metalness:0.6})); coil.position.set(x-0.7+i*0.7,0.55,z); coil.rotation.set(rnd(0.4,-0.4),rnd(Math.PI),0); coil.castShadow=true; root.add(coil); }
      solid(x,0,z,3,0.8,0.5,null);
    };
    wire(-6,-18); wire(5,-30); wire(-2,-40); wire(8,-12); wire(-9,-34);
    // разбитый танк в кратерном поле
    { const tm=machineModel('tank',0x4b5a3c,'corps'); tm.g.position.set(4,0,-26); tm.g.rotation.set(0.12,0.7,0.2); root.add(tm.g); solid(4,0,-26,4.4,3,7,null); }
    // руины домов на плитах
    const ruin=(cx,cz,w,d,wallH,col,roofCol)=>{
      const by=1.7, dir=cx>0?-1:1;
      solid(cx-dir*w/2,by,cz,0.5,wallH,d,mat(col,{roughness:0.95}));
      for (const s of [-1,1]) solid(cx-dir*w*0.14,by,cz+s*(d/2-0.25),w*0.72,wallH*0.82,0.5,mat(col,{roughness:0.95}));
      solid(cx+dir*w/2,by,cz-d*0.24,0.5,wallH*0.55,d*0.48,mat(col,{roughness:0.95}));
      solid(cx+dir*w/2,by,cz+d*0.32,0.5,wallH*0.3,d*0.32,mat(col,{roughness:0.95}));
      box(root,0.14,1,1.1,0x1c1a16,cx+dir*(w/2+0.06),by+1.9,cz-d*0.24);
      const rf=box(root,w*0.9,0.18,d*0.72,roofCol,cx-dir*w*0.08,by+wallH*0.72,cz); rf.rotation.z=dir*0.34;
      const rb=rockMesh(cx+dir*1,cz+1,2.2,1.1,2,0x8a8478,rnd(Math.PI),true,false); rb.position.y+=by;
      for (let i=0;i<4;i++) { const db=box(root,rnd(1.8,0.7),0.16,rnd(0.35,0.18),0x6e5a44,cx+rnd(2.4,-2.4),by+0.12,cz+rnd(2.4,-2.4)); db.rotation.y=rnd(Math.PI); db.rotation.z=rnd(0.3,-0.3); }
    };
    ruin(30,-30,10,9,4.4,0xb0a08e,0x8a4f35);
    ruin(-30,25,9,8,3.8,0xa89a84,0x6e5a48);
    ruin(62,-72,11,9,5,0xb8ab98,0x93543a);
    ruin(-62,68,10,9,4.2,0xa2947e,0x5f6e5a);
    ruin(0,82,10,9,4.6,0xb5a48e,0x8a4f35);
    // полуразрушенная церковь
    solid(68,1.7,18,6,6,6,mat(0xd0c8b8,{roughness:0.95}));
    solid(68.5,7.7,18,5,4,5,mat(0xc4bcae,{roughness:0.95}));
    solid(69.4,11.7,18,3.4,2.6,3.4,mat(0xb8b0a2,{roughness:0.95}));
    box(root,0.14,2.6,1.4,0x1c1a16,64.9,3.6,18);
    { const cg=new THREE.ConeGeometry(2.4,3.4,8); geoDisposables.push(cg); const sp=new THREE.Mesh(cg,mat(0x5a6e7a,{roughness:0.9,flatShading:true})); sp.position.set(75,2.6,24); sp.rotation.set(Math.PI/2,0,0.7); sp.castShadow=true; root.add(sp); }
    // артиллерийское орудие на западном плацдарме
    { const gx=-30, gz=62;
      solid(gx,1.7,gz,3.4,1,2.2,mat(0x4a5240,{roughness:0.7,metalness:0.4}));
      box(root,2.4,1.6,0.24,0x3a4234,gx,2.9,gz-0.6);
      const bg=new THREE.CylinderGeometry(0.16,0.22,4.2,12); geoDisposables.push(bg);
      const barrel=new THREE.Mesh(bg,mat(0x2e332a,{roughness:0.45,metalness:0.7}));
      barrel.position.set(gx,3.1,gz-0.8); barrel.rotation.x=1.15; barrel.castShadow=true; root.add(barrel);
      for (const s of [-1,1]) { const wg=new THREE.CylinderGeometry(0.85,0.85,0.2,14); geoDisposables.push(wg); const wm=new THREE.Mesh(wg,mat(0x2b2f36,{roughness:0.8})); wm.rotation.z=Math.PI/2; wm.position.set(gx+s*1.5,2.5,gz+0.4); wm.castShadow=true; root.add(wm); }
      for (let i=0;i<3;i++) box(root,0.7,0.55,0.7,0x6e6a3e,gx+2.6,1.95,gz-1+i*1.1);
    }
    // обломки и мусор по плато и траншеям
    for (let i=0;i<36;i++) {
      const cell=xs[Math.floor(Math.random()*5)], cellZ=zs[Math.floor(Math.random()*4)];
      const x=rnd(cell[1]-2,cell[0]+2), z=rnd(cellZ[1]-2,cellZ[0]+2);
      if (Math.abs(x)<13&&z>-48&&z<-2) continue;
      const db=box(root,rnd(2.2,0.6),0.14,rnd(0.3,0.12),[0x6e5a44,0x7a6a52,0x5a5040][i%3],x,1.82,z);
      db.rotation.y=rnd(Math.PI); db.rotation.z=rnd(0.25,-0.25);
    }
    for (let i=0;i<14;i++) { const x=rnd(100,-100), z=rnd(100,-100); if (Math.abs(x)<13&&z>-48&&z<-2) continue; const s=rnd(2.5,0.9); const rm=rockMesh(x,z,s,s*0.6,s,0x7a6a55,rnd(Math.PI),true,false); rm.position.y+=Math.abs(x)>47||Math.abs(z)>52?1.7:0; }
  } else {
    const rockCols=[0x9a5a3a,0xb87348,0x8a4f35];
    for (let i=0;i<42;i++) {
      const side=i%2?1:-1, x=side*rnd(112,34), z=rnd(112,-112), s=rnd(20,7), h=rnd(23,5), d=s*rnd(1.35,0.7);
      rockMesh(x,z,s,h,d,rockCols[i%3],rnd(Math.PI));
      solid(x,0,z,s,h,d,null);
    }
    for (let i=0;i<8;i++) {
      const x=(i%2?1:-1)*rnd(100,45), z=rnd(105,-105), s=rnd(7,4), h=rnd(18,10), d=s*rnd(1.2,0.8);
      rockMesh(x,z,s,h,d,0x8a4f35,rnd(Math.PI));
      solid(x,0,z,s,h,d,null);
    }
    for (let i=0;i<12;i++) {
      const x=rnd(22,-22), z=rnd(90,-90), s=rnd(3.5,1), h=s*0.8;
      rockMesh(x,z,s,h,s,0x7d4a33,rnd(Math.PI),true,false);
      solid(x,0,z,s,h,s,null);
    }
    ramp(0,-35,0,10,14,4,0x8a5a40);
    const clearOf=(x,z)=>Math.hypot(x,z-20)>7 && Math.hypot(x,z+35)>9;
    scatterMesh(pebbleGeo,160,()=>{
      for (let t=0;t<12;t++) { const x=rnd(112,-112), z=rnd(112,-112); if (clearOf(x,z)) return {x,z,s:rnd(0.9,0.25),sy:rnd(0.7,0.35),rot:rnd(Math.PI*2),col:Math.random()<0.5?0x8a5a3a:0xc98a5c}; }
      return null;
    });
    scatterMesh(grassGeo,240,()=>{
      for (let t=0;t<12;t++) { const x=rnd(112,-112), z=rnd(112,-112); if (clearOf(x,z)) return {x,z,s:rnd(1.3,0.6),sy:rnd(1.4,0.7),rot:rnd(Math.PI*2),tilt:rnd(0.35,-0.35),tilt2:rnd(0.35,-0.35),col:[0x6a6a35,0x8a7a3c,0x4a5228][Math.floor(Math.random()*3)]}; }
      return null;
    });
  }
  // свободная площадка вокруг точки старта (на «Фронте» спавн — на плато, фильтр снёс бы плиту)
  if (G.map!=='war') G.solids=G.solids.filter(s=>!(Math.abs(s.pos.x)<s.hw+4 && Math.abs(s.pos.z-20)<s.hd+4 && s.h<30));
  setSnow(G.map==='ice');
  setDust(G.map==='canyon'||G.map==='war');
  spawnStars();
  setNight(G.opt.night);
}
