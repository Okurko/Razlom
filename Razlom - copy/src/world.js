import { THREE, G, V, rnd, box, mat, glow, canvasTex } from './core.js';
import { setSnow } from './fx.js';
export const MAPS = {
  arena:  { name:'Полигон',  sky:['#3f74b5','#c9dcea'], fog:0x9fb8cc, ground:'#6d7268', wall:0x4a5258, fogD:0.0058, sun:[42,78,24], sunCol:0xfff1d6, sunI:2.7, wallR:0.82, wallM:0.08, clouds:0.55 },
  city:   { name:'Квартал',  sky:['#4b5668','#c2a98d'], fog:0x93857a, ground:'#4a4b4e', wall:0x6a5f57, fogD:0.0075, sun:[52,48,20], sunCol:0xffd9ae, sunI:2.4, wallR:0.9, wallM:0.05, clouds:0.4 },
  ice:    { name:'Ледокол',  sky:['#6f9cc4','#eef6fb'], fog:0xcfe2ee, ground:'#bcd3e6', wall:0x55748f, fogD:0.0048, sun:[28,86,34], sunCol:0xeaf4ff, sunI:2.35, wallR:0.45, wallM:0.28, clouds:0.35 },
  canyon: { name:'Каньон',   sky:['#3d5f9a','#f0b27a'], fog:0xd29a72, ground:'#a86b45', wall:0x8a4f35, fogD:0.0078, sun:[64,30,26], sunCol:0xffc184, sunI:2.6, wallR:0.95, wallM:0.02, clouds:0.22 }
};
let root, sky, hemi, sun, facadeMats=[], mapLights=[], geoDisposables=[];
const sunDir=V(0.4,0.75,0.25).normalize();
function speckle(base, kind) {
  return canvasTex(512, (c,s)=>{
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
  }, 36);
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
        const lit=sr()<0.2, tone=sr(), glint=sr();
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
  sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:10,far:340});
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
          float star=smoothstep(0.32,0.05,length(f-ctr)) * step(0.992, hash21(cell+7.3));
          c+=vec3(0.9,0.95,1.1)*star*stars*smoothstep(0.03,0.4,p.y);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;
  scene.add(sky);
}
export function updateWorld(center) {
  sun.position.set(center.x,0,center.z).addScaledVector(sunDir,110);
  sun.target.position.set(center.x,0,center.z);
  sky.position.set(center.x,0,center.z);
  if (sky) sky.material.uniforms.uTime.value=performance.now()/1000;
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
  u.uSunDir.value.copy(sunDir);
  u.uSunColor.value.copy(sun.color);
  G.scene.fog=new THREE.FogExp2(new THREE.Color(night?'#1c2741':m.sky[1]), night?Math.max(0.0095,m.fogD*1.7):m.fogD);
  hemi.intensity=night?0.5:0.85;
  hemi.color.set(night?'#2a3a5f':'#e6efff');
  hemi.groundColor.set(night?'#11151c':m.ground);
  if ('environmentIntensity' in G.scene) G.scene.environmentIntensity=night?0.1:0.38;
  for (const f of facadeMats) f.emissiveIntensity=night?1.6:0.12;
  for (const l of mapLights) l.intensity=night?260:0;
  for (const p of G.props) if (p.def.lamp) p.mesh.children.forEach(ch=>{ if (ch.isPointLight) ch.intensity=night?36:14; });
}
function solid(x,y,z,w,h,d,material) {
  const mesh=box(root,w,h,d,material,x,y+h/2,z);
  G.solids.push({ pos:V(x,y,z), hw:w/2, hd:d/2, h });
  return mesh;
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
        if (mt.map || mt.emissiveMap) mt.dispose();
      }
    });
  }
  facadeMats=[]; mapLights=[]; geoDisposables=[];
  root=new THREE.Group(); G.scene.add(root);
  G.solids.length=0; G.ramps=G.ramps.filter(r=>!r.fixed);
  const groundTex=speckle(m.ground, G.map);
  const groundGeo=new THREE.PlaneGeometry(600,600); geoDisposables.push(groundGeo);
  const ground=new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map:groundTex, bumpMap:groundTex, bumpScale:G.map==='ice'?0.06:0.35, roughness:G.map==='ice'?0.42:0.95, metalness:G.map==='ice'?0.05:0, envMapIntensity:G.map==='ice'?0.55:0.3 }));
  ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; root.add(ground);
  for (const [x,z,w,d] of [[0,-121,244,4],[0,121,244,4],[-121,0,4,244],[121,0,4,244]]) solid(x,0,z,w,9,d,mat(m.wall,{roughness:m.wallR,metalness:m.wallM}));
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
      const fm=new THREE.MeshStandardMaterial({map:t.map, emissiveMap:t.emissive, emissive:0xffffff, emissiveIntensity:0.12, roughness:0.85, metalness:0.05, envMapIntensity:0.35});
      facadeMats.push(fm);
      solid(x,0,z,w,h,w,fm);
      box(root,w+1,0.6,w+1,0x2f3235,x,h+0.3,z);
    }
    for (let i=-100;i<=100;i+=10) { box(root,0.3,0.02,4,0xd8d2bd,0,0.02,i); box(root,4,0.02,0.3,0xd8d2bd,i,0.02,0); }
    for (let i=-90;i<=90;i+=30) for (const sx of [-7,7]) { solid(sx,0,i+8,0.3,6,0.3,mat(0x2a2d30)); box(root,1,0.25,0.5,glow(0xffd98a),sx,6,i+8); }
  } else if (G.map==='ice') {
    solid(0,0,-70,50,6,34,mat(0x7d2f2a)); solid(0,6,-70,30,6,22,mat(0xd9dee3)); solid(0,12,-75,18,5,10,mat(0x2b4257));
    for (let x=-7;x<=7;x+=3.5) box(root,2.4,1.4,0.2,glow(0xbfe6ff),x,15,-69.9);
    solid(-10,12,-66,3,10,3,mat(0xc9402f)); solid(10,12,-66,3,10,3,mat(0xc9402f));
    ramp(-19,-45,0,8,16,6,0x66707a); ramp(19,-45,0,8,16,6,0x66707a);
    for (let i=0;i<34;i++) {
      const x=rnd(105,-105), z=rnd(105,-40), s=rnd(8,2);
      solid(x,0,z,s,s*rnd(1.3,0.4),s*rnd(1.2,0.6),mat(0xbfdcf0,{roughness:0.2,metalness:0.2}));
    }
  } else {
    for (let i=0;i<60;i++) {
      const side=i%2?1:-1, x=side*rnd(115,34), z=rnd(112,-112), s=rnd(18,6), h=rnd(22,5);
      solid(x,0,z,s,h,s*rnd(1.3,0.7),mat(i%3?0x9a5a3a:0xb87348,{roughness:1}));
      solid(x,h,z,s*0.6,h*0.3,s*0.6,mat(0xc98a5c,{roughness:1}));
    }
    for (let i=0;i<12;i++) { const s=rnd(3.5,1); solid(rnd(22,-22),0,rnd(90,-90),s,s*0.8,s,mat(0x7d4a33)); }
    ramp(0,-35,0,10,14,4,0x8a5a40);
  }
  // свободная площадка вокруг точки старта
  G.solids=G.solids.filter(s=>!(Math.abs(s.pos.x)<s.hw+4 && Math.abs(s.pos.z-20)<s.hd+4 && s.h<30));
  setSnow(G.map==='ice');
  setNight(G.opt.night);
}
